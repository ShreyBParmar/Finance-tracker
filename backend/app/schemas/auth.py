from datetime import datetime
import re
from typing import Optional
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


def validate_password_strength(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long")
    if not re.search(r"[A-Z]", password):
        raise ValueError("Password must contain at least one uppercase letter")
    if not re.search(r"[a-z]", password):
        raise ValueError("Password must contain at least one lowercase letter")
    if not re.search(r"\d", password):
        raise ValueError("Password must contain at least one digit")
    if not re.search(r"[^A-Za-z0-9]", password):
        raise ValueError("Password must contain at least one special character")
    return password


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def check_passwords(self) -> "RegisterRequest":
        validate_password_strength(self.password)
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        self.full_name = self.full_name.strip()
        self.email = self.email.lower().strip()
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

    @model_validator(mode="after")
    def normalize(self) -> "LoginRequest":
        self.email = self.email.lower().strip()
        return self


class ForgotPasswordRequest(BaseModel):
    email: EmailStr

    @model_validator(mode="after")
    def normalize(self) -> "ForgotPasswordRequest":
        self.email = self.email.lower().strip()
        return self


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def check_passwords(self) -> "ResetPasswordRequest":
        validate_password_strength(self.new_password)
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: EmailStr
    preferred_currency: str
    theme: str
    budget_alerts_enabled: bool
    goal_alerts_enabled: bool
    monthly_summary_enabled: bool
    created_at: datetime
    updated_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class MessageResponse(BaseModel):
    message: str
    reset_token: Optional[str] = None
