from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class JournalEntryCreate(BaseModel):
    """Data the client sends to create an entry (user_id comes from auth later)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=200)
    content: str = ""
    entry_date: date = Field(default_factory=date.today)


class JournalEntryUpdate(BaseModel):
    """Data the client sends to update an entry. Only send fields that change."""

    model_config = ConfigDict(str_strip_whitespace=True)

    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = None
    entry_date: date | None = None


class JournalEntryResponse(BaseModel):
    """A journal entry as returned by the API."""

    id: UUID
    user_id: UUID
    title: str
    content: str
    entry_date: date
    created_at: datetime
    updated_at: datetime