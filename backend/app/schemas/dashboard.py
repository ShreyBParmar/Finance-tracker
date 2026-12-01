from datetime import date
from decimal import Decimal
from typing import List, Optional
import uuid

from pydantic import BaseModel


class DashboardSummaryOut(BaseModel):
    start_date: date
    end_date: date
    total_income: Decimal
    total_expenses: Decimal
    current_balance: Decimal
    overall_balance: Decimal
    savings_amount: Decimal
    budget_amount: Optional[Decimal] = None
    budget_spent: Decimal
    budget_utilization_percentage: Optional[Decimal] = None


class MonthlyIncomeExpensePoint(BaseModel):
    month: int
    year: int
    label: str
    income: Decimal
    expense: Decimal
    net: Decimal


class ExpenseBreakdownItem(BaseModel):
    category_id: uuid.UUID
    category_name: str
    color: str
    icon: str
    amount: Decimal
    percentage: Decimal


class SpendingTrendPoint(BaseModel):
    date: date
    label: str
    amount: Decimal


class DashboardIncomeExpenseOut(BaseModel):
    months: int
    series: List[MonthlyIncomeExpensePoint]


class DashboardExpenseBreakdownOut(BaseModel):
    start_date: date
    end_date: date
    total_expenses: Decimal
    items: List[ExpenseBreakdownItem]


class DashboardSpendingTrendOut(BaseModel):
    start_date: date
    end_date: date
    series: List[SpendingTrendPoint]
