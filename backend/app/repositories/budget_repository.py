from typing import List, Optional
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.budget import Budget


class BudgetRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_for_user(
        self,
        user_id: uuid.UUID,
        month: Optional[int] = None,
        year: Optional[int] = None,
    ) -> List[Budget]:
        stmt = select(Budget).options(joinedload(Budget.category)).where(Budget.user_id == user_id)
        if month is not None:
            stmt = stmt.where(Budget.month == month)
        if year is not None:
            stmt = stmt.where(Budget.year == year)
        stmt = stmt.order_by(Budget.year.desc(), Budget.month.desc(), Budget.category_id.is_(None).desc())
        return list(self.db.scalars(stmt).all())

    def get_by_id_for_user(self, budget_id: uuid.UUID, user_id: uuid.UUID) -> Optional[Budget]:
        return self.db.scalar(
            select(Budget)
            .options(joinedload(Budget.category))
            .where(Budget.id == budget_id, Budget.user_id == user_id)
        )

    def get_existing(
        self,
        user_id: uuid.UUID,
        category_id: Optional[uuid.UUID],
        month: int,
        year: int,
    ) -> Optional[Budget]:
        stmt = select(Budget).where(
            Budget.user_id == user_id,
            Budget.month == month,
            Budget.year == year,
        )
        if category_id is None:
            stmt = stmt.where(Budget.category_id.is_(None))
        else:
            stmt = stmt.where(Budget.category_id == category_id)
        return self.db.scalar(stmt)

    def create(self, budget: Budget) -> Budget:
        self.db.add(budget)
        self.db.flush()
        return budget

    def delete(self, budget: Budget) -> None:
        self.db.delete(budget)
        self.db.flush()
