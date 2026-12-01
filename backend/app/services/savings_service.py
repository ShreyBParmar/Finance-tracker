from decimal import Decimal
from typing import List
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundException
from app.models.enums import NotificationType
from app.models.savings_goal import SavingsContribution, SavingsGoal
from app.models.user import User
from app.repositories.savings_repository import SavingsRepository
from app.schemas.savings import (
    SavingsContributionCreate,
    SavingsContributionOut,
    SavingsGoalCreate,
    SavingsGoalOut,
    SavingsGoalUpdate,
)
from app.services.notification_service import NotificationService
from app.utils.currency import format_currency


class SavingsService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = SavingsRepository(db)
        self.notification_service = NotificationService(db)

    def list_goals(self, user: User) -> List[SavingsGoalOut]:
        goals = self.repo.list_goals_for_user(user.id)
        return [self._to_out(goal) for goal in goals]

    def create_goal(self, user: User, payload: SavingsGoalCreate) -> SavingsGoalOut:
        goal = SavingsGoal(
            user_id=user.id,
            goal_name=payload.goal_name,
            target_amount=payload.target_amount,
            target_date=payload.target_date,
            description=payload.description,
        )
        self.repo.create_goal(goal)
        self.db.commit()
        self.db.refresh(goal)
        return self._to_out(goal)

    def update_goal(self, user: User, goal_id: uuid.UUID, payload: SavingsGoalUpdate) -> SavingsGoalOut:
        goal = self.repo.get_goal_for_user(goal_id, user.id)
        if not goal:
            raise NotFoundException("Savings goal not found")

        if payload.goal_name is not None:
            goal.goal_name = payload.goal_name
        if payload.target_amount is not None:
            goal.target_amount = payload.target_amount
        if payload.target_date is not None:
            goal.target_date = payload.target_date
        if payload.description is not None:
            goal.description = payload.description

        self.db.commit()
        self.db.refresh(goal)
        return self._to_out(goal)

    def delete_goal(self, user: User, goal_id: uuid.UUID) -> None:
        goal = self.repo.get_goal_for_user(goal_id, user.id)
        if not goal:
            raise NotFoundException("Savings goal not found")
        self.repo.delete_goal(goal)
        self.db.commit()

    def add_contribution(
        self, user: User, goal_id: uuid.UUID, payload: SavingsContributionCreate
    ) -> SavingsContributionOut:
        goal = self.repo.get_goal_for_user(goal_id, user.id)
        if not goal:
            raise NotFoundException("Savings goal not found")

        contribution = SavingsContribution(
            goal_id=goal.id,
            amount=payload.amount,
            contribution_date=payload.contribution_date,
            note=payload.note,
        )
        self.repo.create_contribution(contribution)
        self.db.flush()

        total_saved = self.repo.sum_contributions_for_goal(goal.id)
        if total_saved >= goal.target_amount and user.goal_alerts_enabled:
            self.notification_service.create_deduped(
                user_id=user.id,
                title=f"Savings Goal Completed: {goal.goal_name}",
                message=(
                    f"Congratulations! You have reached your {goal.goal_name} target of "
                    f"{format_currency(goal.target_amount, user.preferred_currency)}."
                ),
                notification_type=NotificationType.GOAL_COMPLETED,
                dedupe_key=f"goal_completed:{goal.id}",
            )

        self.db.commit()
        self.db.refresh(contribution)
        return SavingsContributionOut.model_validate(contribution)

    def list_contributions(self, user: User, goal_id: uuid.UUID) -> List[SavingsContributionOut]:
        goal = self.repo.get_goal_for_user(goal_id, user.id)
        if not goal:
            raise NotFoundException("Savings goal not found")
        items = self.repo.list_contributions(goal.id)
        return [SavingsContributionOut.model_validate(item) for item in items]

    def _to_out(self, goal: SavingsGoal) -> SavingsGoalOut:
        saved = self.repo.sum_contributions_for_goal(goal.id)
        remaining = max(Decimal("0.00"), (goal.target_amount - saved).quantize(Decimal("0.01")))
        progress = (
            min(Decimal("100.0"), ((saved / goal.target_amount) * Decimal("100")).quantize(Decimal("0.1")))
            if goal.target_amount > Decimal("0")
            else Decimal("0.0")
        )
        return SavingsGoalOut(
            id=goal.id,
            user_id=goal.user_id,
            goal_name=goal.goal_name,
            target_amount=goal.target_amount,
            target_date=goal.target_date,
            description=goal.description,
            current_saved=saved,
            remaining_amount=remaining,
            progress_percentage=progress,
            is_completed=saved >= goal.target_amount,
            created_at=goal.created_at,
            updated_at=goal.updated_at,
        )
