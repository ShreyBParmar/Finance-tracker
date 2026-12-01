import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.notification import NotificationListOut, NotificationOut
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=NotificationListOut)
def list_notifications(
    unread_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationListOut:
    data = NotificationService(db).list_notifications(current_user, unread_only=unread_only)
    return NotificationListOut(
        items=[NotificationOut.model_validate(item) for item in data["items"]],
        unread_count=data["unread_count"],
    )


@router.patch("/read-all", response_model=MessageResponse)
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    count = NotificationService(db).mark_all_read(current_user)
    return MessageResponse(message=f"Marked {count} notification(s) as read.")


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationOut:
    notification = NotificationService(db).mark_as_read(current_user, notification_id)
    return NotificationOut.model_validate(notification)
