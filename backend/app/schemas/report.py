from datetime import date
from decimal import Decimal
from typing import List
import uuid

from pydantic import BaseModel

from app.schemas.dashboard import MonthlyIncomeExpensePoint


class CategoryReportItem(BaseModel):
    category_id: uuid.UUID
    category_name: str
    transaction_type: str
    color: str
    total_amount: Decimal
    transaction_count: int
    percentage: Decimal


class MonthlyReportOut(BaseModel):
    month: int
    year: int
    total_income: Decimal
    total_expenses: Decimal
    net_savings: Decimal
    savings_rate: Decimal
    expense_categories: List[CategoryReportItem]
    income_categories: List[CategoryReportItem]


class CategoryWiseReportOut(BaseModel):
    start_date: date
    end_date: date
    transaction_type: str
    total_amount: Decimal
    items: List[CategoryReportItem]


class AnnualReportOut(BaseModel):
    year: int
    total_income: Decimal
    total_expenses: Decimal
    net_savings: Decimal
    monthly_breakdown: List[MonthlyIncomeExpensePoint]


class PaymentMethodReportItem(BaseModel):
    payment_method: str
    total_amount: Decimal
    transaction_count: int
    percentage: Decimal


class PaymentMethodReportOut(BaseModel):
    start_date: date
    end_date: date
    total_amount: Decimal
    items: List[PaymentMethodReportItem]
