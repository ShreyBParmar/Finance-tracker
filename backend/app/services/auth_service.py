from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import ConflictException, UnauthorizedException
from app.core.security import (
    create_access_token,
    create_password_reset_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.category_repository import CategoryRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserOut,
)


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)
        self.category_repo = CategoryRepository(db)
        self.settings = get_settings()

    def register(self, payload: RegisterRequest) -> TokenResponse:
        existing = self.user_repo.get_by_email(payload.email)
        if existing:
            raise ConflictException("An account with this email already exists")

        user = self.user_repo.create(
            full_name=payload.full_name,
            email=payload.email,
            password_hash=hash_password(payload.password),
        )
        self.category_repo.seed_defaults_for_user(user.id)
        self.db.commit()
        self.db.refresh(user)

        return self._build_token_response(user)

    def login(self, payload: LoginRequest) -> TokenResponse:
        user = self.user_repo.get_by_email(payload.email)
        if not user or not verify_password(payload.password, user.password_hash):
            raise UnauthorizedException("Invalid email or password")

        return self._build_token_response(user)

    def forgot_password(self, payload: ForgotPasswordRequest) -> MessageResponse:
        user = self.user_repo.get_by_email(payload.email)
        token = None
        if user and self.settings.DEBUG:
            token = create_password_reset_token(user.id)
        return MessageResponse(
            message="If an account with that email exists, password reset instructions have been generated.",
            reset_token=token,
        )

    def reset_password(self, payload: ResetPasswordRequest) -> MessageResponse:
        decoded = decode_token(payload.token, expected_type="reset")
        if not decoded or not decoded.get("sub"):
            raise UnauthorizedException("Invalid or expired password reset token")

        import uuid

        try:
            user_id = uuid.UUID(decoded["sub"])
        except ValueError as exc:
            raise UnauthorizedException("Invalid password reset token") from exc

        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise UnauthorizedException("User not found")

        user.password_hash = hash_password(payload.new_password)
        self.user_repo.update(user)
        self.db.commit()
        return MessageResponse(message="Password has been reset successfully.")

    def _build_token_response(self, user: User) -> TokenResponse:
        access_token = create_access_token(user.id)
        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=self.settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserOut.model_validate(user),
        )
