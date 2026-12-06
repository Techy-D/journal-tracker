from uuid import UUID

from pydantic import BaseModel


class CurrentUser(BaseModel):
    """The verified user, as returned by the get_current_user dependency."""

    id: UUID
    email: str | None = None
    # Kept so later batches can call Supabase *as this user* (needed for RLS).
    # Never return this in an API response.
    access_token: str


class UserMeResponse(BaseModel):
    """What GET /auth/me sends back to the client."""

    id: UUID
    email: str | None = None