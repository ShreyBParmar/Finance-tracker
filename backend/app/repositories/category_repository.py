from typing import List, Optional
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.enums import TransactionType
from app.models.transaction import Transaction

DEFAULT_INCOME_CATEGORIES = [
    ("Salary", "briefcase", "#10b981"),
    ("Freelancing", "laptop", "#06b6d4"),
    ("Business", "building-2", "#3b82f6"),
    ("Investments", "trending-up", "#8b5cf6"),
    ("Gifts", "gift", "#ec4899"),
    ("Other Income", "plus-circle", "#14b8a6"),
]

DEFAULT_EXPENSE_CATEGORIES = [
    ("Food", "utensils", "#f97316"),
    ("Transportation", "car", "#3b82f6"),
    ("Shopping", "shopping-bag", "#ec4899"),
    ("Housing", "home", "#8b5cf6"),
    ("Education", "graduation-cap", "#0ea5e9"),
    ("Healthcare", "heart-pulse", "#ef4444"),
    ("Entertainment", "film", "#a855f7"),
    ("Utilities", "zap", "#eab308"),
    ("Travel", "plane", "#14b8a6"),
    ("Other Expenses", "receipt", "#64748b"),
]


class CategoryRepository:
    def __init__(self, db: Session):
        self.db = db

    def seed_defaults_for_user(self, user_id: uuid.UUID) -> List[Category]:
        categories: List[Category] = []
        for name, icon, color in DEFAULT_INCOME_CATEGORIES:
            categories.append(
                Category(
                    user_id=user_id,
                    name=name,
                    transaction_type=TransactionType.INCOME.value,
                    icon=icon,
                    color=color,
                    is_default=True,
                )
            )
        for name, icon, color in DEFAULT_EXPENSE_CATEGORIES:
            categories.append(
                Category(
                    user_id=user_id,
                    name=name,
                    transaction_type=TransactionType.EXPENSE.value,
                    icon=icon,
                    color=color,
                    is_default=True,
                )
            )
        self.db.add_all(categories)
        self.db.flush()
        return categories

    def list_by_user(
        self, user_id: uuid.UUID, transaction_type: Optional[str] = None
    ) -> List[Category]:
        stmt = select(Category).where(Category.user_id == user_id)
        if transaction_type:
            stmt = stmt.where(Category.transaction_type == transaction_type)
        stmt = stmt.order_by(Category.transaction_type.asc(), Category.is_default.desc(), Category.name.asc())
        return list(self.db.scalars(stmt).all())

    def get_by_id_for_user(self, category_id: uuid.UUID, user_id: uuid.UUID) -> Optional[Category]:
        return self.db.scalar(
            select(Category).where(Category.id == category_id, Category.user_id == user_id)
        )

    def get_by_name_and_type(
        self, user_id: uuid.UUID, name: str, transaction_type: str
    ) -> Optional[Category]:
        return self.db.scalar(
            select(Category).where(
                Category.user_id == user_id,
                func.lower(Category.name) == name.strip().lower(),
                Category.transaction_type == transaction_type,
            )
        )

    def count_transactions(self, category_id: uuid.UUID, user_id: uuid.UUID) -> int:
        count = self.db.scalar(
            select(func.count(Transaction.id)).where(
                Transaction.category_id == category_id,
                Transaction.user_id == user_id,
            )
        )
        return int(count or 0)

    def create(self, category: Category) -> Category:
        self.db.add(category)
        self.db.flush()
        return category

    def delete(self, category: Category) -> None:
        self.db.delete(category)
        self.db.flush()
