from typing import List
import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.savings import (
    SavingsContributionCreate,
    SavingsContributionOut,
    SavingsGoalCreate,
    SavingsGoalOut,
    SavingsGoalUpdate,
)
from app.services.savings_service import SavingsService

router = APIRouter(prefix="/savings-goals", tags=["Savings Goals"])


@router.get("", response_model=List[SavingsGoalOut])
def list_savings_goals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SavingsGoalOut]:
    return SavingsService(db).list_goals(current_user)


@router.post("", response_model=SavingsGoalOut, status_code=status.HTTP_201_CREATED)
def create_savings_goal(
    payload: SavingsGoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsGoalOut:
    return SavingsService(db).create_goal(current_user, payload)


@router.put("/{goal_id}", response_model=SavingsGoalOut)
def update_savings_goal(
    goal_id: uuid.UUID,
    payload: SavingsGoalUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsGoalOut:
    return SavingsService(db).update_goal(current_user, goal_id, payload)


@router.delete("/{goal_id}", response_model=MessageResponse)
def delete_savings_goal(
    goal_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    SavingsService(db).delete_goal(current_user, goal_id)
    return MessageResponse(message="Savings goal deleted successfully.")


@router.post("/{goal_id}/contributions", response_model=SavingsContributionOut, status_code=status.HTTP_201_CREATED)
def add_contribution(
    goal_id: uuid.UUID,
    payload: SavingsContributionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsContributionOut:
    return SavingsService(db).add_contribution(current_user, goal_id, payload)


@router.get("/{goal_id}/contributions", response_model=List[SavingsContributionOut])
def list_contributions(
    goal_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SavingsContributionOut]:
    return SavingsService(db).list_contributions(current_user, goal_id)
