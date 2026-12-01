from typing import List, Optional
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import AppException, ConflictException, NotFoundException
from app.models.category import Category
from app.models.user import User
from app.repositories.category_repository import CategoryRepository
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.category import CategoryCreate, CategoryOut, CategoryUpdate


class CategoryService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = CategoryRepository(db)
        self.tx_repo = TransactionRepository(db)

    def list_categories(self, user: User, transaction_type: Optional[str] = None) -> List[CategoryOut]:
        categories = self.repo.list_by_user(user.id, transaction_type=transaction_type)
        result: List[CategoryOut] = []
        for cat in categories:
            count = self.repo.count_transactions(cat.id, user.id)
            out = CategoryOut.model_validate(cat)
            out.transaction_count = count
            result.append(out)
        return result

    def create_category(self, user: User, payload: CategoryCreate) -> CategoryOut:
        existing = self.repo.get_by_name_and_type(user.id, payload.name, payload.transaction_type.value)
        if existing:
            raise ConflictException(
                f"Category '{payload.name}' already exists for {payload.transaction_type.value}"
            )

        category = Category(
            user_id=user.id,
            name=payload.name,
            transaction_type=payload.transaction_type.value,
            icon=payload.icon,
            color=payload.color,
            is_default=False,
        )
        self.repo.create(category)
        self.db.commit()
        self.db.refresh(category)
        out = CategoryOut.model_validate(category)
        out.transaction_count = 0
        return out

    def update_category(self, user: User, category_id: uuid.UUID, payload: CategoryUpdate) -> CategoryOut:
        category = self.repo.get_by_id_for_user(category_id, user.id)
        if not category:
            raise NotFoundException("Category not found")

        if payload.name is not None and payload.name.lower() != category.name.lower():
            existing = self.repo.get_by_name_and_type(user.id, payload.name, category.transaction_type)
            if existing and existing.id != category.id:
                raise ConflictException(
                    f"Category '{payload.name}' already exists for {category.transaction_type}"
                )
            category.name = payload.name

        if payload.icon is not None:
            category.icon = payload.icon
        if payload.color is not None:
            category.color = payload.color

        self.db.commit()
        self.db.refresh(category)
        out = CategoryOut.model_validate(category)
        out.transaction_count = self.repo.count_transactions(category.id, user.id)
        return out

    def delete_category(
        self,
        user: User,
        category_id: uuid.UUID,
        reassign_to_category_id: Optional[uuid.UUID] = None,
    ) -> None:
        category = self.repo.get_by_id_for_user(category_id, user.id)
        if not category:
            raise NotFoundException("Category not found")

        tx_count = self.repo.count_transactions(category.id, user.id)
        if tx_count > 0:
            if not reassign_to_category_id:
                raise AppException(
                    f"Cannot delete category '{category.name}' because it is used by {tx_count} transaction(s). "
                    "Please reassign those transactions to another category first."
                )
            if reassign_to_category_id == category.id:
                raise AppException("Cannot reassign transactions to the same category being deleted")

            target = self.repo.get_by_id_for_user(reassign_to_category_id, user.id)
            if not target:
                raise NotFoundException("Target reassignment category not found")
            if target.transaction_type != category.transaction_type:
                raise AppException(
                    f"Reassignment category must have transaction_type '{category.transaction_type}'"
                )

            self.tx_repo.reassign_category(user.id, category.id, target.id)

        self.repo.delete(category)
        self.db.commit()
