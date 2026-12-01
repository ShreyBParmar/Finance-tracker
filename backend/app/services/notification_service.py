from calendar import monthrange
from datetime import date
from decimal import Decimal
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundException
from app.models.enums import NotificationType, TransactionType
from app.models.notification import Notification
from app.models.user import User
from app.repositories.budget_repository import BudgetRepository
from app.repositories.notification_repository import NotificationRepository
from app.repositories.transaction_repository import TransactionRepository
from app.utils.currency import format_currency

BUDGET_THRESHOLDS = [100, 90, 75, 50]


class NotificationService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = NotificationRepository(db)
        self.budget_repo = BudgetRepository(db)
        self.tx_repo = TransactionRepository(db)

    def list_notifications(self, user: User, unread_only: bool = False) -> dict:
        items = self.repo.list_for_user(user.id, unread_only=unread_only)
        unread_count = self.repo.count_unread(user.id)
        return {"items": items, "unread_count": unread_count}

    def mark_as_read(self, user: User, notification_id: uuid.UUID) -> Notification:
        notification = self.repo.get_by_id_for_user(notification_id, user.id)
        if not notification:
            raise NotFoundException("Notification not found")
        if not notification.is_read:
            notification.is_read = True
            self.db.commit()
            self.db.refresh(notification)
        return notification

    def mark_all_read(self, user: User) -> int:
        updated = self.repo.mark_all_read(user.id)
        self.db.commit()
        return updated

    def create_deduped(
        self,
        user_id: uuid.UUID,
        title: str,
        message: str,
        notification_type: NotificationType,
        dedupe_key: str,
    ) -> None:
        if self.repo.exists_by_dedupe_key(user_id, dedupe_key):
            return
        notification = Notification(
            user_id=user_id,
            title=title,
            message=message,
            notification_type=notification_type.value,
            dedupe_key=dedupe_key,
        )
        self.repo.create(notification)

    def check_and_create_budget_alerts(self, user: User, month: int, year: int) -> None:
        if not user.budget_alerts_enabled:
            return

        budgets = self.budget_repo.list_for_user(user.id, month=month, year=year)
        if not budgets:
            return

        start_date = date(year, month, 1)
        end_date = date(year, month, monthrange(year, month)[1])

        for budget in budgets:
            spent = self.tx_repo.sum_by_type_for_period(
                user_id=user.id,
                transaction_type=TransactionType.EXPENSE.value,
                start_date=start_date,
                end_date=end_date,
                category_id=budget.category_id,
            )
            if budget.amount <= Decimal("0"):
                continue

            usage_pct = (spent / budget.amount) * Decimal("100")
            budget_label = budget.category.name if budget.category else "Total Monthly Budget"
            period_label = f"{year}-{month:02d}"

            for threshold in BUDGET_THRESHOLDS:
                if usage_pct >= Decimal(threshold):
                    dedupe_key = f"budget:{budget.id}:{period_label}:{threshold}"
                    if threshold == 100:
                        title = f"Budget Exceeded: {budget_label}"
                        message = (
                            f"You have spent {format_currency(spent, user.preferred_currency)} "
                            f"out of your {format_currency(budget.amount, user.preferred_currency)} "
                            f"{budget_label} budget ({usage_pct:.1f}% used)."
                        )
                    else:
                        title = f"Budget Alert ({threshold}%): {budget_label}"
                        message = (
                            f"Your {budget_label} budget for {period_label} has reached {usage_pct:.1f}% "
                            f"({format_currency(spent, user.preferred_currency)} of "
                            f"{format_currency(budget.amount, user.preferred_currency)})."
                        )
                    self.create_deduped(
                        user_id=user.id,
                        title=title,
                        message=message,
                        notification_type=NotificationType.BUDGET_ALERT,
                        dedupe_key=dedupe_key,
                    )
                    # Only emit the highest newly crossed threshold per check? No, dedupe_key prevents duplicates,
                    # and breaking after highest crossed threshold avoids flooding 50/75/90/100 all at once.
                    break
