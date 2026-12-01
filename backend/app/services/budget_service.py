from calendar import monthrange
from datetime import date
from decimal import Decimal
from typing import List, Optional
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import AppException, ConflictException, NotFoundException
from app.models.budget import Budget
from app.models.enums import TransactionType
from app.models.user import User
from app.repositories.budget_repository import BudgetRepository
from app.repositories.category_repository import CategoryRepository
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.budget import (
    BudgetCreate,
    BudgetOut,
    BudgetOverviewOut,
    BudgetUpdate,
    BudgetUtilizationItem,
)
from app.services.notification_service import NotificationService


class BudgetService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = BudgetRepository(db)
        self.category_repo = CategoryRepository(db)
        self.tx_repo = TransactionRepository(db)
        self.notification_service = NotificationService(db)

    def list_budgets(
        self, user: User, month: Optional[int] = None, year: Optional[int] = None
    ) -> List[BudgetOut]:
        budgets = self.repo.list_for_user(user.id, month=month, year=year)
        return [BudgetOut.model_validate(b) for b in budgets]

    def create_budget(self, user: User, payload: BudgetCreate) -> BudgetOut:
        if payload.category_id is not None:
            category = self.category_repo.get_by_id_for_user(payload.category_id, user.id)
            if not category:
                raise NotFoundException("Category not found")
            if category.transaction_type != TransactionType.EXPENSE.value:
                raise AppException("Budgets can only be set for expense categories")

        existing = self.repo.get_existing(user.id, payload.category_id, payload.month, payload.year)
        if existing:
            label = "Total monthly budget" if payload.category_id is None else "Category budget"
            raise ConflictException(f"{label} already exists for {payload.year}-{payload.month:02d}")

        budget = Budget(
            user_id=user.id,
            category_id=payload.category_id,
            amount=payload.amount,
            month=payload.month,
            year=payload.year,
        )
        self.repo.create(budget)
        self.db.flush()

        self.notification_service.check_and_create_budget_alerts(user, payload.month, payload.year)
        self.db.commit()

        created = self.repo.get_by_id_for_user(budget.id, user.id)
        return BudgetOut.model_validate(created)

    def update_budget(self, user: User, budget_id: uuid.UUID, payload: BudgetUpdate) -> BudgetOut:
        budget = self.repo.get_by_id_for_user(budget_id, user.id)
        if not budget:
            raise NotFoundException("Budget not found")

        budget.amount = payload.amount
        self.db.flush()

        self.notification_service.check_and_create_budget_alerts(user, budget.month, budget.year)
        self.db.commit()

        updated = self.repo.get_by_id_for_user(budget.id, user.id)
        return BudgetOut.model_validate(updated)

    def delete_budget(self, user: User, budget_id: uuid.UUID) -> None:
        budget = self.repo.get_by_id_for_user(budget_id, user.id)
        if not budget:
            raise NotFoundException("Budget not found")
        self.repo.delete(budget)
        self.db.commit()

    def get_overview(self, user: User, month: int, year: int) -> BudgetOverviewOut:
        budgets = self.repo.list_for_user(user.id, month=month, year=year)
        start_date = date(year, month, 1)
        end_date = date(year, month, monthrange(year, month)[1])

        total_spent_overall = self.tx_repo.sum_by_type_for_period(
            user_id=user.id,
            transaction_type=TransactionType.EXPENSE.value,
            start_date=start_date,
            end_date=end_date,
        )

        total_budget_item: Optional[BudgetUtilizationItem] = None
        category_items: List[BudgetUtilizationItem] = []
        total_allocated_categories = Decimal("0.00")

        for b in budgets:
            spent = (
                total_spent_overall
                if b.category_id is None
                else self.tx_repo.sum_by_type_for_period(
                    user_id=user.id,
                    transaction_type=TransactionType.EXPENSE.value,
                    start_date=start_date,
                    end_date=end_date,
                    category_id=b.category_id,
                )
            )
            remaining = (b.amount - spent).quantize(Decimal("0.01"))
            usage_pct = (
                ((spent / b.amount) * Decimal("100")).quantize(Decimal("0.1"))
                if b.amount > Decimal("0")
                else Decimal("0.0")
            )

            item = BudgetUtilizationItem(
                id=b.id,
                category_id=b.category_id,
                category_name=b.category.name if b.category else "Total Monthly Budget",
                category_color=b.category.color if b.category else "#0f172a",
                category_icon=b.category.icon if b.category else "wallet",
                budget_amount=b.amount,
                spent_amount=spent,
                remaining_amount=remaining,
                usage_percentage=usage_pct,
                is_overspent=spent > b.amount,
                month=month,
                year=year,
            )

            if b.category_id is None:
                total_budget_item = item
            else:
                total_allocated_categories += b.amount
                category_items.append(item)

        return BudgetOverviewOut(
            month=month,
            year=year,
            total_budget=total_budget_item,
            category_budgets=category_items,
            total_allocated_categories=total_allocated_categories.quantize(Decimal("0.01")),
            total_spent_overall=total_spent_overall,
        )
