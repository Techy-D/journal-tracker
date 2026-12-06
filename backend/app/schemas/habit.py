from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class HabitCreate(BaseModel):
    """Data the client sends to create a habit (user_id comes from auth later)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=100)
    description: str | None = None
    is_active: bool = True


class HabitUpdate(BaseModel):
    """Data the client sends to update a habit. Only send fields that change."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = None
    is_active: bool | None = None


class HabitResponse(BaseModel):
    """A habit as returned by the API."""

    id: UUID
    user_id: UUID
    name: str
    description: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class HabitLogCreate(BaseModel):
    """Data the client sends to log a habit for a day.

    habit_id comes from the URL and user_id comes from auth, never from the body.
    """

    log_date: date = Field(default_factory=date.today)
    completed: bool = True


class HabitLogUpdate(BaseModel):
    """Data the client sends to change an existing log (e.g. un-tick a day)."""

    completed: bool


class HabitLogResponse(BaseModel):
    """A habit log as returned by the API."""

    id: UUID
    habit_id: UUID
    user_id: UUID
    log_date: date
    completed: bool
    created_at: datetime