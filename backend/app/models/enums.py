from enum import StrEnum


class TransactionType(StrEnum):
    INCOME = "income"
    EXPENSE = "expense"


class PaymentMethod(StrEnum):
    CASH = "cash"
    UPI = "upi"
    CREDIT_CARD = "credit_card"
    DEBIT_CARD = "debit_card"
    BANK_TRANSFER = "bank_transfer"
    OTHER = "other"


class NotificationType(StrEnum):
    BUDGET_ALERT = "budget_alert"
    GOAL_COMPLETED = "goal_completed"
    MONTHLY_SUMMARY = "monthly_summary"
    SYSTEM = "system"
