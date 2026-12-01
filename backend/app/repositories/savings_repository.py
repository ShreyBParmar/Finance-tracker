from decimal import Decimal
from typing import List, Optional
import uuid

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.models.savings_goal import SavingsContribution, SavingsGoal


class SavingsRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_goals_for_user(self, user_id: uuid.UUID) -> List[SavingsGoal]:
        stmt = (
            select(SavingsGoal)
            .where(SavingsGoal.user_id == user_id)
            .order_by(desc(SavingsGoal.created_at))
        )
        return list(self.db.scalars(stmt).all())

    def get_goal_for_user(self, goal_id: uuid.UUID, user_id: uuid.UUID) -> Optional[SavingsGoal]:
        return self.db.scalar(
            select(SavingsGoal).where(SavingsGoal.id == goal_id, SavingsGoal.user_id == user_id)
        )

    def sum_contributions_for_goal(self, goal_id: uuid.UUID) -> Decimal:
        total = self.db.scalar(
            select(func.coalesce(func.sum(SavingsContribution.amount), 0)).where(
                SavingsContribution.goal_id == goal_id
            )
        )
        return Decimal(str(total or 0)).quantize(Decimal("0.01"))

    def sum_all_contributions_for_user(self, user_id: uuid.UUID) -> Decimal:
        total = self.db.scalar(
            select(func.coalesce(func.sum(SavingsContribution.amount), 0))
            .join(SavingsGoal, SavingsGoal.id == SavingsContribution.goal_id)
            .where(SavingsGoal.user_id == user_id)
        )
        return Decimal(str(total or 0)).quantize(Decimal("0.01"))

    def list_contributions(self, goal_id: uuid.UUID) -> List[SavingsContribution]:
        stmt = (
            select(SavingsContribution)
            .where(SavingsContribution.goal_id == goal_id)
            .order_by(desc(SavingsContribution.contribution_date), desc(SavingsContribution.created_at))
        )
        return list(self.db.scalars(stmt).all())

    def create_goal(self, goal: SavingsGoal) -> SavingsGoal:
        self.db.add(goal)
        self.db.flush()
        return goal

    def delete_goal(self, goal: SavingsGoal) -> None:
        self.db.delete(goal)
        self.db.flush()

    def create_contribution(self, contribution: SavingsContribution) -> SavingsContribution:
        self.db.add(contribution)
        self.db.flush()
        return contribution
