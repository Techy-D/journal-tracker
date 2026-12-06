from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from supabase import Client

from app.api.deps import get_current_user, get_user_client
from app.schemas.auth import CurrentUser
from app.schemas.habit import (
    HabitCreate,
    HabitLogCreate,
    HabitLogResponse,
    HabitLogUpdate,
    HabitResponse,
    HabitUpdate,
)

router = APIRouter(prefix="/habits", tags=["Habits"])

HABITS = "habits"
HABIT_LOGS = "habit_logs"

# Habit columns that can never be null (description can be cleared with null).
NOT_NULL_HABIT_FIELDS = {"name", "is_active"}


def _first_or_404(rows: list[dict], message: str) -> dict:
    """Return the first row, or 404 if there is none.

    "Not found" and "belongs to someone else" look identical on purpose,
    so nobody can find out which ids exist.
    """
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, message)
    return rows[0]


def _get_habit_or_404(db: Client, habit_id: UUID, user: CurrentUser) -> dict:
    """Make sure the habit exists and belongs to the logged-in user."""
    result = (
        db.table(HABITS)
        .select("id")
        .eq("id", str(habit_id))
        .eq("user_id", str(user.id))
        .execute()
    )
    return _first_or_404(result.data, "Habit not found")


# ---------------------------------------------------------------------------
# Habits
# ---------------------------------------------------------------------------


@router.post("", response_model=HabitResponse, status_code=status.HTTP_201_CREATED)
def create_habit(
    payload: HabitCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Create a habit for the logged-in user."""
    data = payload.model_dump(mode="json")
    data["user_id"] = str(user.id)  # always from the verified token, never the body
    result = db.table(HABITS).insert(data).execute()
    return _first_or_404(result.data, "Habit not found")


@router.get("", response_model=list[HabitResponse])
def list_habits(
    is_active: bool | None = Query(None, description="Only active or only inactive"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """List the logged-in user's habits, newest first."""
    query = db.table(HABITS).select("*").eq("user_id", str(user.id))
    if is_active is not None:
        query = query.eq("is_active", str(is_active).lower())  # "true" / "false"
    result = (
        query.order("created_at", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
    )
    return result.data


@router.get("/{habit_id}", response_model=HabitResponse)
def get_habit(
    habit_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Get one of the logged-in user's habits."""
    result = (
        db.table(HABITS)
        .select("*")
        .eq("id", str(habit_id))
        .eq("user_id", str(user.id))
        .execute()
    )
    return _first_or_404(result.data, "Habit not found")


@router.patch("/{habit_id}", response_model=HabitResponse)
def update_habit(
    habit_id: UUID,
    payload: HabitUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Update only the fields that were sent."""
    changes = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True, mode="json").items()
        if value is not None or key not in NOT_NULL_HABIT_FIELDS
    }
    if not changes:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No fields to update")

    result = (
        db.table(HABITS)
        .update(changes)
        .eq("id", str(habit_id))
        .eq("user_id", str(user.id))
        .execute()
    )
    return _first_or_404(result.data, "Habit not found")


@router.delete("/{habit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_habit(
    habit_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Delete one of the logged-in user's habits (its logs are deleted too)."""
    # Supabase returns the deleted rows, so an empty result means "not found".
    result = (
        db.table(HABITS)
        .delete()
        .eq("id", str(habit_id))
        .eq("user_id", str(user.id))
        .execute()
    )
    _first_or_404(result.data, "Habit not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Habit logs (one per habit per day)
# ---------------------------------------------------------------------------


@router.post("/{habit_id}/logs", response_model=HabitLogResponse)
def log_habit(
    habit_id: UUID,
    payload: HabitLogCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Log a habit for a day. Logging the same day again updates that day's log.

    Returns 200 whether the log was created or updated (it is an upsert).
    """
    _get_habit_or_404(db, habit_id, user)

    data = payload.model_dump(mode="json")
    data["habit_id"] = str(habit_id)
    data["user_id"] = str(user.id)  # always from the verified token, never the body
    result = db.table(HABIT_LOGS).upsert(data, on_conflict="habit_id,log_date").execute()
    return _first_or_404(result.data, "Habit log not found")


@router.get("/{habit_id}/logs", response_model=list[HabitLogResponse])
def list_habit_logs(
    habit_id: UUID,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Completion history for a habit, newest day first."""
    _get_habit_or_404(db, habit_id, user)

    result = (
        db.table(HABIT_LOGS)
        .select("*")
        .eq("habit_id", str(habit_id))
        .eq("user_id", str(user.id))
        .order("log_date", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
    )
    return result.data


@router.patch("/{habit_id}/logs/{log_date}", response_model=HabitLogResponse)
def update_habit_log(
    habit_id: UUID,
    log_date: date,
    payload: HabitLogUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: Client = Depends(get_user_client),
):
    """Change the completed status of the log for one day."""
    result = (
        db.table(HABIT_LOGS)
        .update({"completed": payload.completed})
        .eq("habit_id", str(habit_id))
        .eq("log_date", log_date.isoformat())
        .eq("user_id", str(user.id))
        .execute()
    )
    return _first_or_404(result.data, "Habit log not found")