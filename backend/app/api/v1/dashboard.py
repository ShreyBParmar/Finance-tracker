from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.dashboard import (
    DashboardExpenseBreakdownOut,
    DashboardIncomeExpenseOut,
    DashboardSpendingTrendOut,
    DashboardSummaryOut,
)
from app.schemas.transaction import TransactionOut
from app.services.dashboard_service import DashboardService
from app.utils.date_ranges import DatePreset

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryOut)
def get_summary(
    preset: DatePreset = Query(default="this_month"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryOut:
    return DashboardService(db).get_summary(current_user, preset=preset, start_date=start_date, end_date=end_date)


@router.get("/income-expense", response_model=DashboardIncomeExpenseOut)
def get_income_expense(
    months: int = Query(default=6, ge=3, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardIncomeExpenseOut:
    return DashboardService(db).get_income_expense_series(current_user, months=months)


@router.get("/expense-breakdown", response_model=DashboardExpenseBreakdownOut)
def get_expense_breakdown(
    preset: DatePreset = Query(default="this_month"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardExpenseBreakdownOut:
    return DashboardService(db).get_expense_breakdown(
        current_user, preset=preset, start_date=start_date, end_date=end_date
    )


@router.get("/spending-trend", response_model=DashboardSpendingTrendOut)
def get_spending_trend(
    preset: DatePreset = Query(default="this_month"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSpendingTrendOut:
    return DashboardService(db).get_spending_trend(
        current_user, preset=preset, start_date=start_date, end_date=end_date
    )


@router.get("/recent-transactions", response_model=List[TransactionOut])
def get_recent_transactions(
    limit: int = Query(default=8, ge=1, le=20),
    preset: DatePreset = Query(default="this_month"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[TransactionOut]:
    return DashboardService(db).get_recent_transactions(
        current_user, limit=limit, preset=preset, start_date=start_date, end_date=end_date
    )
