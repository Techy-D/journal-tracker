from functools import lru_cache

from supabase import Client, ClientOptions, create_client

from app.core.config import get_settings


class SupabaseConfigError(RuntimeError):
    """Raised when Supabase credentials are missing from the configuration."""


def _get_credentials() -> tuple[str, str]:
    """Return (url, publishable_key), or raise a clear error if either is missing."""
    settings = get_settings()

    missing = []
    if not settings.supabase_url.strip():
        missing.append("SUPABASE_URL")
    if not settings.supabase_publishable_key.strip():
        missing.append("SUPABASE_PUBLISHABLE_KEY")
    if missing:
        raise SupabaseConfigError(
            f"Missing required Supabase configuration: {', '.join(missing)}. "
            "Set them in backend/.env (see .env.example)."
        )

    return settings.supabase_url, settings.supabase_publishable_key


@lru_cache
def get_supabase_client() -> Client:
    """Shared client with no user attached. Only for checking tokens (auth)."""
    url, key = _get_credentials()
    return create_client(url, key)


def create_user_client(access_token: str) -> Client:
    """Create a NEW client that acts as the logged-in user.

    The user's JWT is sent to Supabase, so PostgreSQL Row Level Security sees
    the real user (auth.uid()). A new client is created for every request and
    is never shared, so one user's token can never leak into another request.
    """
    url, key = _get_credentials()
    options = ClientOptions(headers={"Authorization": f"Bearer {access_token}"})
    return create_client(url, key, options=options)