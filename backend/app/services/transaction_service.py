from datetime import date
import math
from typing import Optional
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import AppException, NotFoundException
from app.models.transaction import Transaction
from app.models.user import User
from app.repositories.category_repository import CategoryRepository
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.transaction import PaginatedTransactions, TransactionCreate, TransactionOut, TransactionUpdate
from app.services.notification_service import NotificationService


class TransactionService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = TransactionRepository(db)
        self.category_repo = CategoryRepository(db)
        self.notification_service = NotificationService(db)

    def list_transactions(
        self,
        user: User,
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
    ) -> PaginatedTransactions:
        items, total = self.repo.list_paginated(
            user.id,
            transaction_type=transaction_type,
            category_id=category_id,
            payment_method=payment_method,
            start_date=start_date,
            end_date=end_date,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            page_size=page_size,
        )
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedTransactions(
            items=[TransactionOut.model_validate(item) for item in items],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_transaction(self, user: User, transaction_id: uuid.UUID) -> TransactionOut:
        tx = self.repo.get_by_id_for_user(transaction_id, user.id)
        if not tx:
            raise NotFoundException("Transaction not found")
        return TransactionOut.model_validate(tx)

    def create_transaction(self, user: User, payload: TransactionCreate) -> TransactionOut:
        category = self.category_repo.get_by_id_for_user(payload.category_id, user.id)
        if not category:
            raise NotFoundException("Category not found")
        if category.transaction_type != payload.transaction_type.value:
            raise AppException(
                f"Selected category '{category.name}' is for {category.transaction_type}, "
                f"not {payload.transaction_type.value}"
            )

        tx = Transaction(
            user_id=user.id,
            category_id=payload.category_id,
            title=payload.title,
            amount=payload.amount,
            transaction_type=payload.transaction_type.value,
            payment_method=payload.payment_method.value,
            transaction_date=payload.transaction_date,
            description=payload.description,
            notes=payload.notes,
        )
        self.repo.create(tx)
        self.db.flush()

        if tx.transaction_type == "expense":
            self.notification_service.check_and_create_budget_alerts(
                user, tx.transaction_date.month, tx.transaction_date.year
            )

        self.db.commit()
        created = self.repo.get_by_id_for_user(tx.id, user.id)
        return TransactionOut.model_validate(created)

    def update_transaction(
        self, user: User, transaction_id: uuid.UUID, payload: TransactionUpdate
    ) -> TransactionOut:
        tx = self.repo.get_by_id_for_user(transaction_id, user.id)
        if not tx:
            raise NotFoundException("Transaction not found")

        new_type = payload.transaction_type.value if payload.transaction_type else tx.transaction_type
        new_category_id = payload.category_id if payload.category_id else tx.category_id

        category = self.category_repo.get_by_id_for_user(new_category_id, user.id)
        if not category:
            raise NotFoundException("Category not found")
        if category.transaction_type != new_type:
            raise AppException(
                f"Selected category '{category.name}' is for {category.transaction_type}, not {new_type}"
            )

        if payload.title is not None:
            tx.title = payload.title
        if payload.amount is not None:
            tx.amount = payload.amount
        if payload.transaction_type is not None:
            tx.transaction_type = payload.transaction_type.value
        if payload.category_id is not None:
            tx.category_id = payload.category_id
        if payload.payment_method is not None:
            tx.payment_method = payload.payment_method.value
        if payload.transaction_date is not None:
            tx.transaction_date = payload.transaction_date
        if payload.description is not None:
            tx.description = payload.description
        if payload.notes is not None:
            tx.notes = payload.notes

        self.repo.update(tx)
        self.db.flush()

        if tx.transaction_type == "expense":
            self.notification_service.check_and_create_budget_alerts(
                user, tx.transaction_date.month, tx.transaction_date.year
            )

        self.db.commit()
        updated = self.repo.get_by_id_for_user(tx.id, user.id)
        return TransactionOut.model_validate(updated)

    def delete_transaction(self, user: User, transaction_id: uuid.UUID) -> None:
        tx = self.repo.get_by_id_for_user(transaction_id, user.id)
        if not tx:
            raise NotFoundException("Transaction not found")
        self.repo.delete(tx)
        self.db.commit()
