import uuid

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import UnauthorizedException
from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User
from app.repositories.user_repository import UserRepository

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve and validate the currently authenticated user from the Bearer JWT."""
    if not credentials or not credentials.credentials:
        raise UnauthorizedException("Authentication credentials were not provided")

    payload = decode_token(credentials.credentials, expected_type="access")
    if not payload or not payload.get("sub"):
        raise UnauthorizedException("Invalid or expired authentication token")

    try:
        user_id = uuid.UUID(payload["sub"])
    except ValueError as exc:
        raise UnauthorizedException("Invalid authentication token subject") from exc

    user = UserRepository(db).get_by_id(user_id)
    if not user:
        raise UnauthorizedException("Authenticated user no longer exists")

    return user
