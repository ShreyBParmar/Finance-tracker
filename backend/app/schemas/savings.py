from datetime import date, datetime
from decimal import Decimal
from typing import Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field, field_validator


class SavingsGoalCreate(BaseModel):
    goal_name: str = Field(..., min_length=1, max_length=150)
    target_amount: Decimal = Field(..., gt=Decimal("0"), max_digits=14, decimal_places=2)
    target_date: Optional[date] = None
    description: Optional[str] = Field(default=None, max_length=500)

    @field_validator("goal_name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Goal name cannot be empty")
        return cleaned


class SavingsGoalUpdate(BaseModel):
    goal_name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    target_amount: Optional[Decimal] = Field(default=None, gt=Decimal("0"), max_digits=14, decimal_places=2)
    target_date: Optional[date] = None
    description: Optional[str] = Field(default=None, max_length=500)

    @field_validator("goal_name")
    @classmethod
    def strip_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Goal name cannot be empty")
        return cleaned


class SavingsContributionCreate(BaseModel):
    amount: Decimal = Field(..., gt=Decimal("0"), max_digits=14, decimal_places=2)
    contribution_date: date = Field(default_factory=date.today)
    note: Optional[str] = Field(default=None, max_length=500)


class SavingsContributionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    goal_id: uuid.UUID
    amount: Decimal
    contribution_date: date
    note: Optional[str] = None
    created_at: datetime


class SavingsGoalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    goal_name: str
    target_amount: Decimal
    target_date: Optional[date] = None
    description: Optional[str] = None
    current_saved: Decimal
    remaining_amount: Decimal
    progress_percentage: Decimal
    is_completed: bool
    created_at: datetime
    updated_at: datetime
