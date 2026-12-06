import pytest

from app.core.config import get_settings
from app.db.supabase import (
    SupabaseConfigError,
    create_user_client,
    get_supabase_client,
)


@pytest.fixture
def supabase_env(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_dummy")
    get_settings.cache_clear()
    get_supabase_client.cache_clear()
    yield
    get_settings.cache_clear()
    get_supabase_client.cache_clear()


def auth_header(client) -> str:
    return client.postgrest.session.headers["authorization"]


def test_user_client_sends_the_users_token(supabase_env):
    client = create_user_client("alice.jwt")
    assert auth_header(client) == "Bearer alice.jwt"
    # the publishable key is still sent as the apikey
    assert client.postgrest.session.headers["apikey"] == "sb_publishable_dummy"


def test_each_call_creates_a_new_client(supabase_env):
    alice = create_user_client("alice.jwt")
    bob = create_user_client("bob.jwt")
    assert alice is not bob
    assert auth_header(alice) == "Bearer alice.jwt"
    assert auth_header(bob) == "Bearer bob.jwt"


def test_shared_client_is_not_changed(supabase_env):
    shared = get_supabase_client()
    create_user_client("alice.jwt")
    assert auth_header(shared) == "Bearer sb_publishable_dummy"


def test_missing_config_raises_clear_error(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "")
    get_settings.cache_clear()
    try:
        with pytest.raises(SupabaseConfigError):
            create_user_client("alice.jwt")
    finally:
        get_settings.cache_clear()