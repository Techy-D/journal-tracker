from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from supabase import Client

from app.api.deps import get_current_user, get_user_client
from app.schemas.auth import CurrentUser
from app.schemas.journal import (
    JournalEntryCreate,
    JournalEntryResponse,
    JournalEntryUpdate,
)

router = APIRouter(prefix="/journal", tags=["Journal"])

TABLE = "journal_entries"


def _first_or_404(rows: list[dict]) -> dict:
    """Return the first row, or 404 if there is none.

    "Not found" and "belongs to someone else" look identical on purpose,
    so nobody can find out which entry ids exist.
    """
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Journal entry not found")
    return rows[0]


@router.post("", response_model=JournalEntryResponse, status_code=status.HTTP_201_CREATED)
def create_entry(
    payload: JournalEntryCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Create a journal entry for the logged-in user."""
    data = payload.model_dump(mode="json")
    data["user_id"] = str(user.id)  # always from the verified token, never the body
    result = db.table(TABLE).insert(data).execute()
    return _first_or_404(result.data)


@router.get("", response_model=list[JournalEntryResponse])
def list_entries(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """List the logged-in user's entries, newest first."""
    result = (
        db.table(TABLE)
        .select("*")
        .eq("user_id", str(user.id))
        .order("entry_date", desc=True)
        .order("created_at", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
    )
    return result.data


@router.get("/{entry_id}", response_model=JournalEntryResponse)
def get_entry(
    entry_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Get one of the logged-in user's entries."""
    result = (
        db.table(TABLE)
        .select("*")
        .eq("id", str(entry_id))
        .eq("user_id", str(user.id))
        .execute()
    )
    return _first_or_404(result.data)


@router.patch("/{entry_id}", response_model=JournalEntryResponse)
def update_entry(
    entry_id: UUID,
    payload: JournalEntryUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Update only the fields that were sent."""
    # None means "not provided": none of these columns can be set to null.
    changes = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True, mode="json").items()
        if value is not None
    }
    if not changes:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No fields to update")

    result = (
        db.table(TABLE)
        .update(changes)
        .eq("id", str(entry_id))
        .eq("user_id", str(user.id))
        .execute()
    )
    return _first_or_404(result.data)


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(
    entry_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Delete one of the logged-in user's entries."""
    result = (
        db.table(TABLE)
        .delete()
        .eq("id", str(entry_id))
        .eq("user_id", str(user.id))
        .execute()
    )
    _first_or_404(result.data)
    return Response(status_code=status.HTTP_204_NO_CONTENT)