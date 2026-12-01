from decimal import Decimal
from typing import Dict

CURRENCY_SYMBOLS: Dict[str, str] = {
    "INR": "₹",
    "USD": "$",
    "EUR": "€",
    "GBP": "£",
    "JPY": "¥",
    "CAD": "C$",
    "AUD": "A$",
}


def get_currency_symbol(currency_code: str) -> str:
    return CURRENCY_SYMBOLS.get(currency_code.upper(), f"{currency_code.upper()} ")


def format_currency(amount: Decimal, currency_code: str = "INR") -> str:
    symbol = get_currency_symbol(currency_code)
    return f"{symbol}{amount:,.2f}"
