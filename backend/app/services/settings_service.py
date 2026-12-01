from sqlalchemy.orm import Session

from app.core.exceptions import ConflictException, UnauthorizedException
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import UserOut
from app.schemas.settings import PasswordChangeRequest, PreferencesUpdateRequest, ProfileUpdateRequest


class SettingsService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)

    def get_settings(self, user: User) -> UserOut:
        return UserOut.model_validate(user)

    def update_profile(self, user: User, payload: ProfileUpdateRequest) -> UserOut:
        if payload.email:
            normalized_email = payload.email.lower().strip()
            if normalized_email != user.email:
                existing = self.user_repo.get_by_email(normalized_email)
                if existing and existing.id != user.id:
                    raise ConflictException("Email is already in use by another account")
                user.email = normalized_email

        user.full_name = payload.full_name
        self.user_repo.update(user)
        self.db.commit()
        self.db.refresh(user)
        return UserOut.model_validate(user)

    def update_preferences(self, user: User, payload: PreferencesUpdateRequest) -> UserOut:
        if payload.preferred_currency is not None:
            user.preferred_currency = payload.preferred_currency
        if payload.theme is not None:
            user.theme = payload.theme
        if payload.budget_alerts_enabled is not None:
            user.budget_alerts_enabled = payload.budget_alerts_enabled
        if payload.goal_alerts_enabled is not None:
            user.goal_alerts_enabled = payload.goal_alerts_enabled
        if payload.monthly_summary_enabled is not None:
            user.monthly_summary_enabled = payload.monthly_summary_enabled

        self.user_repo.update(user)
        self.db.commit()
        self.db.refresh(user)
        return UserOut.model_validate(user)

    def change_password(self, user: User, payload: PasswordChangeRequest) -> None:
        if not verify_password(payload.current_password, user.password_hash):
            raise UnauthorizedException("Current password is incorrect")

        user.password_hash = hash_password(payload.new_password)
        self.user_repo.update(user)
        self.db.commit()
