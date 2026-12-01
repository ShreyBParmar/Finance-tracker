from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.schemas.auth import validate_password_strength

SUPPORTED_CURRENCIES = ("INR", "USD", "EUR", "GBP", "JPY", "CAD", "AUD")


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: Optional[EmailStr] = None

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters")
        return cleaned


class PreferencesUpdateRequest(BaseModel):
    preferred_currency: Optional[Literal["INR", "USD", "EUR", "GBP", "JPY", "CAD", "AUD"]] = None
    theme: Optional[Literal["light", "dark"]] = None
    budget_alerts_enabled: Optional[bool] = None
    goal_alerts_enabled: Optional[bool] = None
    monthly_summary_enabled: Optional[bool] = None


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_passwords(self) -> "PasswordChangeRequest":
        validate_password_strength(self.new_password)
        if self.new_password != self.confirm_password:
            raise ValueError("New passwords do not match")
        if self.current_password == self.new_password:
            raise ValueError("New password must be different from current password")
        return self
