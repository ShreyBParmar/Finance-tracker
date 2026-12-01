from datetime import datetime
from decimal import Decimal
from typing import List, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.category import CategoryOut


class BudgetCreate(BaseModel):
    category_id: Optional[uuid.UUID] = None
    amount: Decimal = Field(..., gt=Decimal("0"), max_digits=14, decimal_places=2)
    month: int = Field(..., ge=1, le=12)
    year: int = Field(..., ge=2000, le=2100)


class BudgetUpdate(BaseModel):
    amount: Decimal = Field(..., gt=Decimal("0"), max_digits=14, decimal_places=2)


class BudgetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    category_id: Optional[uuid.UUID] = None
    amount: Decimal
    month: int
    year: int
    created_at: datetime
    updated_at: datetime
    category: Optional[CategoryOut] = None


class BudgetUtilizationItem(BaseModel):
    id: uuid.UUID
    category_id: Optional[uuid.UUID] = None
    category_name: str
    category_color: str
    category_icon: str
    budget_amount: Decimal
    spent_amount: Decimal
    remaining_amount: Decimal
    usage_percentage: Decimal
    is_overspent: bool
    month: int
    year: int


class BudgetOverviewOut(BaseModel):
    month: int
    year: int
    total_budget: Optional[BudgetUtilizationItem] = None
    category_budgets: List[BudgetUtilizationItem]
    total_allocated_categories: Decimal
    total_spent_overall: Decimal
