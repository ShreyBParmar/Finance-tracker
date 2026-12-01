from calendar import month_abbr, monthrange
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.enums import TransactionType
from app.models.user import User
from app.repositories.budget_repository import BudgetRepository
from app.repositories.savings_repository import SavingsRepository
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.dashboard import (
    DashboardExpenseBreakdownOut,
    DashboardIncomeExpenseOut,
    DashboardSpendingTrendOut,
    DashboardSummaryOut,
    ExpenseBreakdownItem,
    MonthlyIncomeExpensePoint,
    SpendingTrendPoint,
)
from app.schemas.transaction import TransactionOut
from app.utils.date_ranges import DatePreset, resolve_date_range


class DashboardService:
    def __init__(self, db: Session):
        self.db = db
        self.tx_repo = TransactionRepository(db)
        self.budget_repo = BudgetRepository(db)
        self.savings_repo = SavingsRepository(db)

    def get_summary(
        self,
        user: User,
        preset: DatePreset = "this_month",
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> DashboardSummaryOut:
        s_date, e_date = resolve_date_range(preset, start_date, end_date)

        total_income = self.tx_repo.sum_by_type_for_period(
            user.id, TransactionType.INCOME.value, s_date, e_date
        )
        total_expenses = self.tx_repo.sum_by_type_for_period(
            user.id, TransactionType.EXPENSE.value, s_date, e_date
        )
        current_balance = (total_income - total_expenses).quantize(Decimal("0.01"))

        all_income = self.tx_repo.sum_by_type_for_period(user.id, TransactionType.INCOME.value)
        all_expenses = self.tx_repo.sum_by_type_for_period(user.id, TransactionType.EXPENSE.value)
        overall_balance = (all_income - all_expenses).quantize(Decimal("0.01"))

        savings_amount = self.savings_repo.sum_all_contributions_for_user(user.id)

        # Monthly budget utilization for the reference month (end_date's month/year)
        ref_month = e_date.month
        ref_year = e_date.year
        total_budget = self.budget_repo.get_existing(user.id, None, ref_month, ref_year)

        m_start = date(ref_year, ref_month, 1)
        m_end = date(ref_year, ref_month, monthrange(ref_year, ref_month)[1])
        month_spent = self.tx_repo.sum_by_type_for_period(
            user.id, TransactionType.EXPENSE.value, m_start, m_end
        )

        budget_amount: Optional[Decimal] = None
        budget_util: Optional[Decimal] = None
        if total_budget:
            budget_amount = total_budget.amount
            if budget_amount > Decimal("0"):
                budget_util = ((month_spent / budget_amount) * Decimal("100")).quantize(Decimal("0.1"))
        else:
            # Sum category budgets if no total monthly budget is set
            cat_budgets = self.budget_repo.list_for_user(user.id, month=ref_month, year=ref_year)
            if cat_budgets:
                budget_amount = sum((b.amount for b in cat_budgets), Decimal("0.00")).quantize(Decimal("0.01"))
                if budget_amount > Decimal("0"):
                    budget_util = ((month_spent / budget_amount) * Decimal("100")).quantize(Decimal("0.1"))

        return DashboardSummaryOut(
            start_date=s_date,
            end_date=e_date,
            total_income=total_income,
            total_expenses=total_expenses,
            current_balance=current_balance,
            overall_balance=overall_balance,
            savings_amount=savings_amount,
            budget_amount=budget_amount,
            budget_spent=month_spent,
            budget_utilization_percentage=budget_util,
        )

    def get_income_expense_series(self, user: User, months: int = 6) -> DashboardIncomeExpenseOut:
        today = date.today()
        points: List[MonthlyIncomeExpensePoint] = []

        for offset in range(months - 1, -1, -1):
            m = today.month - offset
            y = today.year
            while m <= 0:
                m += 12
                y -= 1
            s_date = date(y, m, 1)
            e_date = date(y, m, monthrange(y, m)[1])

            income = self.tx_repo.sum_by_type_for_period(
                user.id, TransactionType.INCOME.value, s_date, e_date
            )
            expense = self.tx_repo.sum_by_type_for_period(
                user.id, TransactionType.EXPENSE.value, s_date, e_date
            )
            points.append(
                MonthlyIncomeExpensePoint(
                    month=m,
                    year=y,
                    label=f"{month_abbr[m]} {y}",
                    income=income,
                    expense=expense,
                    net=(income - expense).quantize(Decimal("0.01")),
                )
            )

        return DashboardIncomeExpenseOut(months=months, series=points)

    def get_expense_breakdown(
        self,
        user: User,
        preset: DatePreset = "this_month",
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> DashboardExpenseBreakdownOut:
        s_date, e_date = resolve_date_range(preset, start_date, end_date)
        transactions = self.tx_repo.list_for_period(
            user.id, start_date=s_date, end_date=e_date, transaction_type=TransactionType.EXPENSE.value
        )

        grouped: Dict[str, dict] = {}
        total_expenses = Decimal("0.00")

        for tx in transactions:
            total_expenses += tx.amount
            cid = str(tx.category_id)
            if cid not in grouped:
                grouped[cid] = {
                    "category_id": tx.category_id,
                    "category_name": tx.category.name if tx.category else "Uncategorized",
                    "color": tx.category.color if tx.category else "#64748b",
                    "icon": tx.category.icon if tx.category else "tag",
                    "amount": Decimal("0.00"),
                }
            grouped[cid]["amount"] += tx.amount

        items: List[ExpenseBreakdownItem] = []
        for entry in sorted(grouped.values(), key=lambda x: x["amount"], reverse=True):
            amt = entry["amount"].quantize(Decimal("0.01"))
            pct = (
                ((amt / total_expenses) * Decimal("100")).quantize(Decimal("0.1"))
                if total_expenses > Decimal("0")
                else Decimal("0.0")
            )
            items.append(
                ExpenseBreakdownItem(
                    category_id=entry["category_id"],
                    category_name=entry["category_name"],
                    color=entry["color"],
                    icon=entry["icon"],
                    amount=amt,
                    percentage=pct,
                )
            )

        return DashboardExpenseBreakdownOut(
            start_date=s_date,
            end_date=e_date,
            total_expenses=total_expenses.quantize(Decimal("0.01")),
            items=items,
        )

    def get_spending_trend(
        self,
        user: User,
        preset: DatePreset = "this_month",
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> DashboardSpendingTrendOut:
        s_date, e_date = resolve_date_range(preset, start_date, end_date)
        transactions = self.tx_repo.list_for_period(
            user.id, start_date=s_date, end_date=e_date, transaction_type=TransactionType.EXPENSE.value
        )

        daily_totals: Dict[date, Decimal] = defaultdict(lambda: Decimal("0.00"))
        for tx in transactions:
            daily_totals[tx.transaction_date] += tx.amount

        series: List[SpendingTrendPoint] = []
        cursor = s_date
        # Cap daily points to 366 days max
        days_count = (e_date - s_date).days
        if days_count <= 366:
            while cursor <= e_date:
                amt = daily_totals[cursor].quantize(Decimal("0.01"))
                series.append(
                    SpendingTrendPoint(
                        date=cursor,
                        label=cursor.strftime("%d %b"),
                        amount=amt,
                    )
                )
                cursor += timedelta(days=1)
        else:
            for d in sorted(daily_totals.keys()):
                series.append(
                    SpendingTrendPoint(
                        date=d,
                        label=d.strftime("%d %b %y"),
                        amount=daily_totals[d].quantize(Decimal("0.01")),
                    )
                )

        return DashboardSpendingTrendOut(start_date=s_date, end_date=e_date, series=series)

    def get_recent_transactions(
        self,
        user: User,
        limit: int = 8,
        preset: DatePreset = "this_month",
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> List[TransactionOut]:
        s_date, e_date = resolve_date_range(preset, start_date, end_date)
        items, _ = self.tx_repo.list_paginated(
            user.id,
            start_date=s_date,
            end_date=e_date,
            sort_by="transaction_date",
            sort_order="desc",
            page=1,
            page_size=limit,
        )
        return [TransactionOut.model_validate(item) for item in items]
