from calendar import month_abbr, monthrange
import csv
from datetime import date
import io
from decimal import Decimal
from typing import Dict, List, Optional

from fpdf import FPDF
from sqlalchemy.orm import Session

from app.models.enums import TransactionType
from app.models.transaction import Transaction
from app.models.user import User
from app.repositories.savings_repository import SavingsRepository
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.dashboard import MonthlyIncomeExpensePoint
from app.schemas.report import (
    AnnualReportOut,
    CategoryReportItem,
    CategoryWiseReportOut,
    MonthlyReportOut,
    PaymentMethodReportItem,
    PaymentMethodReportOut,
)


def _sanitize_csv_cell(value: object) -> str:
    """Prevent CSV formula injection by prefixing dangerous leading characters."""
    text = str(value) if value is not None else ""
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


def _pdf_safe(text: str) -> str:
    """Convert Unicode text (like ₹) to Latin-1 safe ASCII for built-in PDF Helvetica font."""
    return text.replace("₹", "INR ").encode("latin-1", "replace").decode("latin-1")


class ReportService:
    def __init__(self, db: Session):
        self.db = db
        self.tx_repo = TransactionRepository(db)
        self.savings_repo = SavingsRepository(db)

    def get_monthly_report(self, user: User, month: int, year: int) -> MonthlyReportOut:
        s_date = date(year, month, 1)
        e_date = date(year, month, monthrange(year, month)[1])
        transactions = self.tx_repo.list_for_period(user.id, start_date=s_date, end_date=e_date)

        total_income = Decimal("0.00")
        total_expenses = Decimal("0.00")
        exp_txs: List[Transaction] = []
        inc_txs: List[Transaction] = []

        for tx in transactions:
            if tx.transaction_type == TransactionType.INCOME.value:
                total_income += tx.amount
                inc_txs.append(tx)
            else:
                total_expenses += tx.amount
                exp_txs.append(tx)

        net_savings = (total_income - total_expenses).quantize(Decimal("0.01"))
        savings_rate = (
            ((net_savings / total_income) * Decimal("100")).quantize(Decimal("0.1"))
            if total_income > Decimal("0")
            else Decimal("0.0")
        )

        return MonthlyReportOut(
            month=month,
            year=year,
            total_income=total_income.quantize(Decimal("0.01")),
            total_expenses=total_expenses.quantize(Decimal("0.01")),
            net_savings=net_savings,
            savings_rate=savings_rate,
            expense_categories=self._group_by_category(exp_txs, total_expenses),
            income_categories=self._group_by_category(inc_txs, total_income),
        )

    def get_category_wise_report(
        self,
        user: User,
        start_date: date,
        end_date: date,
        transaction_type: str = TransactionType.EXPENSE.value,
    ) -> CategoryWiseReportOut:
        transactions = self.tx_repo.list_for_period(
            user.id, start_date=start_date, end_date=end_date, transaction_type=transaction_type
        )
        total = sum((tx.amount for tx in transactions), Decimal("0.00")).quantize(Decimal("0.01"))
        return CategoryWiseReportOut(
            start_date=start_date,
            end_date=end_date,
            transaction_type=transaction_type,
            total_amount=total,
            items=self._group_by_category(transactions, total),
        )

    def get_annual_report(self, user: User, year: int) -> AnnualReportOut:
        monthly_breakdown: List[MonthlyIncomeExpensePoint] = []
        total_income = Decimal("0.00")
        total_expenses = Decimal("0.00")

        for m in range(1, 13):
            s_date = date(year, m, 1)
            e_date = date(year, m, monthrange(year, m)[1])
            inc = self.tx_repo.sum_by_type_for_period(
                user.id, TransactionType.INCOME.value, s_date, e_date
            )
            exp = self.tx_repo.sum_by_type_for_period(
                user.id, TransactionType.EXPENSE.value, s_date, e_date
            )
            total_income += inc
            total_expenses += exp
            monthly_breakdown.append(
                MonthlyIncomeExpensePoint(
                    month=m,
                    year=year,
                    label=month_abbr[m],
                    income=inc,
                    expense=exp,
                    net=(inc - exp).quantize(Decimal("0.01")),
                )
            )

        return AnnualReportOut(
            year=year,
            total_income=total_income.quantize(Decimal("0.01")),
            total_expenses=total_expenses.quantize(Decimal("0.01")),
            net_savings=(total_income - total_expenses).quantize(Decimal("0.01")),
            monthly_breakdown=monthly_breakdown,
        )

    def get_payment_method_report(
        self,
        user: User,
        start_date: date,
        end_date: date,
        transaction_type: Optional[str] = TransactionType.EXPENSE.value,
    ) -> PaymentMethodReportOut:
        transactions = self.tx_repo.list_for_period(
            user.id, start_date=start_date, end_date=end_date, transaction_type=transaction_type
        )
        grouped: Dict[str, dict] = {}
        total = Decimal("0.00")

        for tx in transactions:
            total += tx.amount
            pm = tx.payment_method
            if pm not in grouped:
                grouped[pm] = {"amount": Decimal("0.00"), "count": 0}
            grouped[pm]["amount"] += tx.amount
            grouped[pm]["count"] += 1

        items: List[PaymentMethodReportItem] = []
        for pm, data in sorted(grouped.items(), key=lambda kv: kv[1]["amount"], reverse=True):
            amt = data["amount"].quantize(Decimal("0.01"))
            pct = ((amt / total) * Decimal("100")).quantize(Decimal("0.1")) if total > Decimal("0") else Decimal("0.0")
            items.append(
                PaymentMethodReportItem(
                    payment_method=pm,
                    total_amount=amt,
                    transaction_count=data["count"],
                    percentage=pct,
                )
            )

        return PaymentMethodReportOut(
            start_date=start_date,
            end_date=end_date,
            total_amount=total.quantize(Decimal("0.01")),
            items=items,
        )

    def export_csv(
        self,
        user: User,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        transaction_type: Optional[str] = None,
    ) -> str:
        transactions = self.tx_repo.list_for_period(
            user.id, start_date=start_date, end_date=end_date, transaction_type=transaction_type
        )
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(
            [
                "Date",
                "Title",
                "Type",
                "Category",
                "Payment Method",
                f"Amount ({user.preferred_currency})",
                "Description",
                "Notes",
            ]
        )
        for tx in transactions:
            writer.writerow(
                [
                    tx.transaction_date.isoformat(),
                    _sanitize_csv_cell(tx.title),
                    tx.transaction_type,
                    _sanitize_csv_cell(tx.category.name if tx.category else ""),
                    tx.payment_method,
                    f"{tx.amount:.2f}",
                    _sanitize_csv_cell(tx.description or ""),
                    _sanitize_csv_cell(tx.notes or ""),
                ]
            )
        return output.getvalue()

    def export_pdf(
        self,
        user: User,
        start_date: date,
        end_date: date,
    ) -> bytes:
        transactions = self.tx_repo.list_for_period(user.id, start_date=start_date, end_date=end_date)
        total_income = sum(
            (tx.amount for tx in transactions if tx.transaction_type == TransactionType.INCOME.value),
            Decimal("0.00"),
        )
        total_expenses = sum(
            (tx.amount for tx in transactions if tx.transaction_type == TransactionType.EXPENSE.value),
            Decimal("0.00"),
        )
        net = total_income - total_expenses
        currency = user.preferred_currency

        pdf = FPDF()
        pdf.set_auto_page_break(auto=True, margin=15)
        pdf.add_page()

        # Header
        pdf.set_font("Helvetica", "B", 18)
        pdf.cell(0, 10, _pdf_safe("Personal Finance Tracker - Financial Report"), ln=True)
        pdf.set_font("Helvetica", "", 10)
        pdf.set_text_color(100, 116, 139)
        pdf.cell(0, 6, _pdf_safe(f"Account: {user.full_name} ({user.email})"), ln=True)
        pdf.cell(0, 6, _pdf_safe(f"Period: {start_date.isoformat()} to {end_date.isoformat()}"), ln=True)
        pdf.ln(6)

        # Summary box
        pdf.set_text_color(15, 23, 42)
        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(0, 8, "Summary", ln=True)
        pdf.set_font("Helvetica", "", 10)
        pdf.cell(60, 7, _pdf_safe(f"Total Income: {currency} {total_income:,.2f}"), border=1)
        pdf.cell(65, 7, _pdf_safe(f"Total Expenses: {currency} {total_expenses:,.2f}"), border=1)
        pdf.cell(65, 7, _pdf_safe(f"Net Balance: {currency} {net:,.2f}"), border=1, ln=True)
        pdf.ln(8)

        # Transactions table
        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(0, 8, f"Transactions ({len(transactions)})", ln=True)

        pdf.set_font("Helvetica", "B", 9)
        pdf.set_fill_color(241, 245, 249)
        pdf.cell(24, 7, "Date", border=1, fill=True)
        pdf.cell(58, 7, "Title", border=1, fill=True)
        pdf.cell(34, 7, "Category", border=1, fill=True)
        pdf.cell(22, 7, "Type", border=1, fill=True)
        pdf.cell(26, 7, "Method", border=1, fill=True)
        pdf.cell(26, 7, f"Amount ({currency})", border=1, fill=True, ln=True)

        pdf.set_font("Helvetica", "", 8)
        for tx in transactions[:200]:
            cat_name = tx.category.name if tx.category else "-"
            pdf.cell(24, 6, tx.transaction_date.isoformat(), border=1)
            pdf.cell(58, 6, _pdf_safe(tx.title[:30]), border=1)
            pdf.cell(34, 6, _pdf_safe(cat_name[:18]), border=1)
            pdf.cell(22, 6, tx.transaction_type.title(), border=1)
            pdf.cell(26, 6, tx.payment_method.replace("_", " ").title()[:14], border=1)
            pdf.cell(26, 6, f"{tx.amount:,.2f}", border=1, align="R", ln=True)

        return bytes(pdf.output())

    def _group_by_category(self, transactions: List[Transaction], total: Decimal) -> List[CategoryReportItem]:
        grouped: Dict[str, dict] = {}
        for tx in transactions:
            cid = str(tx.category_id)
            if cid not in grouped:
                grouped[cid] = {
                    "category_id": tx.category_id,
                    "category_name": tx.category.name if tx.category else "Uncategorized",
                    "transaction_type": tx.transaction_type,
                    "color": tx.category.color if tx.category else "#64748b",
                    "amount": Decimal("0.00"),
                    "count": 0,
                }
            grouped[cid]["amount"] += tx.amount
            grouped[cid]["count"] += 1

        items: List[CategoryReportItem] = []
        for data in sorted(grouped.values(), key=lambda x: x["amount"], reverse=True):
            amt = data["amount"].quantize(Decimal("0.01"))
            pct = ((amt / total) * Decimal("100")).quantize(Decimal("0.1")) if total > Decimal("0") else Decimal("0.0")
            items.append(
                CategoryReportItem(
                    category_id=data["category_id"],
                    category_name=data["category_name"],
                    transaction_type=data["transaction_type"],
                    color=data["color"],
                    total_amount=amt,
                    transaction_count=data["count"],
                    percentage=pct,
                )
            )
        return items
