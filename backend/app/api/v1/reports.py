from calendar import monthrange
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.enums import TransactionType
from app.models.user import User
from app.schemas.report import (
    AnnualReportOut,
    CategoryWiseReportOut,
    MonthlyReportOut,
    PaymentMethodReportOut,
)
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["Reports"])


def _default_month_bounds() -> tuple[date, date]:
    today = date.today()
    return date(today.year, today.month, 1), date(today.year, today.month, monthrange(today.year, today.month)[1])


@router.get("/monthly", response_model=MonthlyReportOut)
def get_monthly_report(
    month: int = Query(default_factory=lambda: date.today().month, ge=1, le=12),
    year: int = Query(default_factory=lambda: date.today().year, ge=2000, le=2100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MonthlyReportOut:
    return ReportService(db).get_monthly_report(current_user, month=month, year=year)


@router.get("/category-wise", response_model=CategoryWiseReportOut)
def get_category_wise_report(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    transaction_type: TransactionType = Query(default=TransactionType.EXPENSE),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CategoryWiseReportOut:
    default_start, default_end = _default_month_bounds()
    return ReportService(db).get_category_wise_report(
        current_user,
        start_date=start_date or default_start,
        end_date=end_date or default_end,
        transaction_type=transaction_type.value,
    )


@router.get("/annual", response_model=AnnualReportOut)
def get_annual_report(
    year: int = Query(default_factory=lambda: date.today().year, ge=2000, le=2100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnnualReportOut:
    return ReportService(db).get_annual_report(current_user, year=year)


@router.get("/payment-methods", response_model=PaymentMethodReportOut)
def get_payment_method_report(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    transaction_type: Optional[TransactionType] = Query(default=TransactionType.EXPENSE),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaymentMethodReportOut:
    default_start, default_end = _default_month_bounds()
    return ReportService(db).get_payment_method_report(
        current_user,
        start_date=start_date or default_start,
        end_date=end_date or default_end,
        transaction_type=transaction_type.value if transaction_type else None,
    )


@router.get("/export/csv")
def export_csv_report(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    transaction_type: Optional[TransactionType] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    csv_content = ReportService(db).export_csv(
        current_user,
        start_date=start_date,
        end_date=end_date,
        transaction_type=transaction_type.value if transaction_type else None,
    )
    filename = f"transactions_{date.today().isoformat()}.csv"
    return StreamingResponse(
        iter([csv_content]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/pdf")
def export_pdf_report(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    default_start, default_end = _default_month_bounds()
    s_date = start_date or default_start
    e_date = end_date or default_end
    pdf_bytes = ReportService(db).export_pdf(current_user, start_date=s_date, end_date=e_date)
    filename = f"financial_report_{s_date.isoformat()}_to_{e_date.isoformat()}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
