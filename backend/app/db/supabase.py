from functools import lru_cache

from supabase import Client, create_client

from app.core.config import get_settings


class SupabaseConfigError(RuntimeError):
    """Raised when Supabase credentials are missing from the configuration."""


@lru_cache
def get_supabase_client() -> Client:
    """Create the Supabase client once and reuse it everywhere."""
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

    return create_client(settings.supabase_url, settings.supabase_publishable_key)