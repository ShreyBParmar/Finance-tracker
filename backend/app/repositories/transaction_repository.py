from datetime import date
from decimal import Decimal
from typing import List, Optional, Tuple
import uuid

from sqlalchemy import asc, desc, func, or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.models.transaction import Transaction


class TransactionRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id_for_user(self, transaction_id: uuid.UUID, user_id: uuid.UUID) -> Optional[Transaction]:
        stmt = (
            select(Transaction)
            .options(joinedload(Transaction.category))
            .where(Transaction.id == transaction_id, Transaction.user_id == user_id)
        )
        return self.db.scalar(stmt)

    def list_paginated(
        self,
        user_id: uuid.UUID,
        *,
        transaction_type: Optional[str] = None,
        category_id: Optional[uuid.UUID] = None,
        payment_method: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        search: Optional[str] = None,
        sort_by: str = "transaction_date",
        sort_order: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[Transaction], int]:
        filters = [Transaction.user_id == user_id]

        if transaction_type:
            filters.append(Transaction.transaction_type == transaction_type)
        if category_id:
            filters.append(Transaction.category_id == category_id)
        if payment_method:
            filters.append(Transaction.payment_method == payment_method)
        if start_date:
            filters.append(Transaction.transaction_date >= start_date)
        if end_date:
            filters.append(Transaction.transaction_date <= end_date)
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    Transaction.title.ilike(pattern),
                    Transaction.description.ilike(pattern),
                    Transaction.notes.ilike(pattern),
                )
            )

        total = int(self.db.scalar(select(func.count(Transaction.id)).where(*filters)) or 0)

        sort_column = Transaction.amount if sort_by == "amount" else Transaction.transaction_date
        order_fn = asc if sort_order == "asc" else desc

        stmt = (
            select(Transaction)
            .options(joinedload(Transaction.category))
            .where(*filters)
            .order_by(order_fn(sort_column), desc(Transaction.created_at))
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        items = list(self.db.scalars(stmt).all())
        return items, total

    def list_for_period(
        self,
        user_id: uuid.UUID,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        transaction_type: Optional[str] = None,
    ) -> List[Transaction]:
        filters = [Transaction.user_id == user_id]
        if start_date:
            filters.append(Transaction.transaction_date >= start_date)
        if end_date:
            filters.append(Transaction.transaction_date <= end_date)
        if transaction_type:
            filters.append(Transaction.transaction_type == transaction_type)

        stmt = (
            select(Transaction)
            .options(joinedload(Transaction.category))
            .where(*filters)
            .order_by(desc(Transaction.transaction_date), desc(Transaction.created_at))
        )
        return list(self.db.scalars(stmt).all())

    def sum_by_type_for_period(
        self,
        user_id: uuid.UUID,
        transaction_type: str,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        category_id: Optional[uuid.UUID] = None,
    ) -> Decimal:
        filters = [
            Transaction.user_id == user_id,
            Transaction.transaction_type == transaction_type,
        ]
        if start_date:
            filters.append(Transaction.transaction_date >= start_date)
        if end_date:
            filters.append(Transaction.transaction_date <= end_date)
        if category_id:
            filters.append(Transaction.category_id == category_id)

        result = self.db.scalar(select(func.coalesce(func.sum(Transaction.amount), 0)).where(*filters))
        return Decimal(str(result or 0)).quantize(Decimal("0.01"))

    def reassign_category(
        self, user_id: uuid.UUID, from_category_id: uuid.UUID, to_category_id: uuid.UUID
    ) -> int:
        result = self.db.execute(
            update(Transaction)
            .where(Transaction.user_id == user_id, Transaction.category_id == from_category_id)
            .values(category_id=to_category_id)
        )
        return result.rowcount or 0

    def create(self, transaction: Transaction) -> Transaction:
        self.db.add(transaction)
        self.db.flush()
        return transaction

    def update(self, transaction: Transaction) -> Transaction:
        self.db.add(transaction)
        self.db.flush()
        return transaction

    def delete(self, transaction: Transaction) -> None:
        self.db.delete(transaction)
        self.db.flush()
