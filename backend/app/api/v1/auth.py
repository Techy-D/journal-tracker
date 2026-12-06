from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.schemas.auth import CurrentUser, UserMeResponse

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.get("/me", response_model=UserMeResponse)
def read_me(user: CurrentUser = Depends(get_current_user)) -> UserMeResponse:
    """Return the logged-in user's id and email."""
    return UserMeResponse(id=user.id, email=user.email)