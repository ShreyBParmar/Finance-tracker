from datetime import date
from typing import Literal, Optional
import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.enums import PaymentMethod, TransactionType
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.transaction import PaginatedTransactions, TransactionCreate, TransactionOut, TransactionUpdate
from app.services.transaction_service import TransactionService

router = APIRouter(prefix="/transactions", tags=["Transactions"])


@router.get("", response_model=PaginatedTransactions)
def list_transactions(
    transaction_type: Optional[TransactionType] = Query(default=None),
    category_id: Optional[uuid.UUID] = Query(default=None),
    payment_method: Optional[PaymentMethod] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    search: Optional[str] = Query(default=None, max_length=100),
    sort_by: Literal["transaction_date", "amount"] = Query(default="transaction_date"),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedTransactions:
    return TransactionService(db).list_transactions(
        current_user,
        transaction_type=transaction_type.value if transaction_type else None,
        category_id=category_id,
        payment_method=payment_method.value if payment_method else None,
        start_date=start_date,
        end_date=end_date,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    return TransactionService(db).create_transaction(current_user, payload)


@router.get("/{transaction_id}", response_model=TransactionOut)
def get_transaction(
    transaction_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    return TransactionService(db).get_transaction(current_user, transaction_id)


@router.put("/{transaction_id}", response_model=TransactionOut)
def update_transaction(
    transaction_id: uuid.UUID,
    payload: TransactionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TransactionOut:
    return TransactionService(db).update_transaction(current_user, transaction_id, payload)


@router.delete("/{transaction_id}", response_model=MessageResponse)
def delete_transaction(
    transaction_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    TransactionService(db).delete_transaction(current_user, transaction_id)
    return MessageResponse(message="Transaction deleted successfully.")
