from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from supabase_auth.errors import AuthApiError

from app.main import app

client = TestClient(app)
URL = "/api/v1/auth/me"
USER_ID = "11111111-1111-1111-1111-111111111111"


def mock_supabase(monkeypatch, *, get_user):
    """Replace the Supabase client used by get_current_user with a fake."""
    fake = MagicMock()
    fake.auth.get_user = get_user
    monkeypatch.setattr("app.api.deps.get_supabase_client", lambda: fake)
    return fake


def test_missing_token_returns_401():
    response = client.get(URL)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_wrong_scheme_returns_401():
    response = client.get(URL, headers={"Authorization": "Basic abc123"})
    assert response.status_code == 401


def test_empty_bearer_token_returns_401():
    response = client.get(URL, headers={"Authorization": "Bearer "})
    assert response.status_code == 401


@pytest.mark.parametrize("message", ["invalid JWT", "token is expired"])
def test_rejected_token_returns_401(monkeypatch, message):
    def reject(token):
        raise AuthApiError(message, 401, "bad_jwt")

    mock_supabase(monkeypatch, get_user=reject)
    response = client.get(URL, headers={"Authorization": "Bearer bad.token"})
    assert response.status_code == 401


def test_no_user_in_response_returns_401(monkeypatch):
    mock_supabase(monkeypatch, get_user=lambda token: None)
    response = client.get(URL, headers={"Authorization": "Bearer some.token"})
    assert response.status_code == 401


def test_auth_service_down_returns_503(monkeypatch):
    def boom(token):
        raise ConnectionError("network down")

    mock_supabase(monkeypatch, get_user=boom)
    response = client.get(URL, headers={"Authorization": "Bearer some.token"})
    assert response.status_code == 503


def test_valid_token_returns_user(monkeypatch):
    user = SimpleNamespace(id=USER_ID, email="me@example.com")
    fake = mock_supabase(
        monkeypatch, get_user=MagicMock(return_value=SimpleNamespace(user=user))
    )
    response = client.get(URL, headers={"Authorization": "Bearer good.token"})
    assert response.status_code == 200
    assert response.json() == {"id": USER_ID, "email": "me@example.com"}
    fake.auth.get_user.assert_called_once_with("good.token")


def test_health_still_works():
    assert client.get("/api/v1/health").json()["status"] == "healthy"