from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import Client
from supabase_auth.errors import AuthError

from app.db.supabase import SupabaseConfigError, create_user_client, get_supabase_client
from app.schemas.auth import CurrentUser

# auto_error=False lets us return our own 401 (instead of FastAPI's default).
bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> CurrentUser:
    """Verify the Bearer token with Supabase Auth and return the user.

    Use in any endpoint with: user: CurrentUser = Depends(get_current_user)
    """
    if credentials is None or not credentials.credentials.strip():
        raise _unauthorized("Missing authentication token")

    token = credentials.credentials.strip()

    try:
        client = get_supabase_client()
        # Sends the token to the Supabase Auth server, which checks the
        # signature and expiry. We never decode the JWT ourselves.
        response = client.auth.get_user(token)
    except SupabaseConfigError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc))
    except AuthError:
        # Supabase rejected the token (invalid, expired, malformed, ...).
        raise _unauthorized("Invalid or expired token")
    except Exception:
        # Network problems etc.: not the user's fault, so not a 401.
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Could not reach the authentication service",
        )

    if response is None or response.user is None:
        raise _unauthorized("Invalid or expired token")

    user = response.user
    return CurrentUser(id=user.id, email=user.email, access_token=token)


def get_user_client(user: CurrentUser = Depends(get_current_user)) -> Client:
    """A fresh Supabase client that acts as the logged-in user (RLS applies).

    Use in endpoints with: db: Client = Depends(get_user_client)
    """
    return create_user_client(user.access_token)