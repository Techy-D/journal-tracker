import pytest
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from app.main import app
from tests.conftest import USER_ID

ENTRY_ID = "22222222-2222-2222-2222-222222222222"
OTHER_USER_ID = "99999999-9999-9999-9999-999999999999"
ENTRY = {
    "id": ENTRY_ID,
    "user_id": str(USER_ID),
    "title": "My day",
    "content": "It was good.",
    "entry_date": "2026-12-07",
    "created_at": "2026-12-07T10:00:00+00:00",
    "updated_at": "2026-12-07T10:00:00+00:00",
}
BASE = "/api/v1/journal"


# ---------- create ----------

def test_create_entry(api, fake_db):
    fake_db.result = [ENTRY]
    response = api.post(
        BASE, json={"title": "My day", "content": "It was good.", "entry_date": "2026-12-07"}
    )
    assert response.status_code == 201
    assert response.json()["id"] == ENTRY_ID
    assert fake_db.tables == ["journal_entries"]
    (payload,) = fake_db.args_of("insert")[0]
    assert payload == {
        "title": "My day",
        "content": "It was good.",
        "entry_date": "2026-12-07",
        "user_id": str(USER_ID),
    }


def test_user_id_comes_from_current_user_not_body(api, fake_db):
    fake_db.result = [ENTRY]
    api.post(BASE, json={"title": "Sneaky", "user_id": OTHER_USER_ID})
    (payload,) = fake_db.args_of("insert")[0]
    assert payload["user_id"] == str(USER_ID)
    assert OTHER_USER_ID not in str(payload)


def test_create_rejects_blank_title(api):
    assert api.post(BASE, json={"title": "   "}).status_code == 422


# ---------- list ----------

def test_list_entries_newest_first_and_only_mine(api, fake_db):
    fake_db.result = [ENTRY]
    response = api.get(BASE)
    assert response.status_code == 200
    assert [e["id"] for e in response.json()] == [ENTRY_ID]
    assert ("user_id", str(USER_ID)) in fake_db.args_of("eq")
    orders = [(a, k) for name, a, k in fake_db.calls if name == "order"]
    assert orders[0] == (("entry_date",), {"desc": True})
    assert orders[1] == (("created_at",), {"desc": True})


def test_list_pagination(api, fake_db):
    api.get(f"{BASE}?limit=10&offset=20")
    assert fake_db.args_of("range") == [(20, 29)]


def test_list_empty(api, fake_db):
    assert api.get(BASE).json() == []


# ---------- retrieve ----------

def test_get_entry(api, fake_db):
    fake_db.result = [ENTRY]
    response = api.get(f"{BASE}/{ENTRY_ID}")
    assert response.status_code == 200
    assert response.json()["title"] == "My day"
    eqs = fake_db.args_of("eq")
    assert ("id", ENTRY_ID) in eqs and ("user_id", str(USER_ID)) in eqs


def test_get_entry_not_found(api, fake_db):
    fake_db.result = []  # missing, or owned by someone else (RLS hides it)
    response = api.get(f"{BASE}/{ENTRY_ID}")
    assert response.status_code == 404


def test_invalid_uuid_returns_422(api):
    assert api.get(f"{BASE}/not-a-uuid").status_code == 422


# ---------- update ----------

def test_update_only_sends_supplied_fields(api, fake_db):
    fake_db.result = [{**ENTRY, "title": "New title"}]
    response = api.patch(f"{BASE}/{ENTRY_ID}", json={"title": "New title"})
    assert response.status_code == 200
    assert response.json()["title"] == "New title"
    assert fake_db.args_of("update") == [({"title": "New title"},)]
    eqs = fake_db.args_of("eq")
    assert ("id", ENTRY_ID) in eqs and ("user_id", str(USER_ID)) in eqs


@pytest.mark.parametrize("body", [{}, {"title": None}])
def test_update_with_nothing_to_change_returns_400(api, fake_db, body):
    response = api.patch(f"{BASE}/{ENTRY_ID}", json=body)
    assert response.status_code == 400
    assert fake_db.calls == []


def test_update_not_found(api, fake_db):
    fake_db.result = []
    response = api.patch(f"{BASE}/{ENTRY_ID}", json={"content": "x"})
    assert response.status_code == 404


# ---------- delete ----------

def test_delete_entry(api, fake_db):
    fake_db.result = [ENTRY]
    response = api.delete(f"{BASE}/{ENTRY_ID}")
    assert response.status_code == 204
    assert response.content == b""
    eqs = fake_db.args_of("eq")
    assert ("id", ENTRY_ID) in eqs and ("user_id", str(USER_ID)) in eqs


def test_delete_entry_not_found(api, fake_db):
    fake_db.result = []
    assert api.delete(f"{BASE}/{ENTRY_ID}").status_code == 404


# ---------- errors and authentication ----------

def test_database_error_returns_generic_500(api, fake_db):
    fake_db.error = APIError({"message": "secret internal detail", "code": "XX000"})
    response = api.get(BASE)
    assert response.status_code == 500
    assert response.json() == {"detail": "Database error"}


@pytest.mark.parametrize(
    "method, path, body",
    [
        ("post", BASE, {"title": "x"}),
        ("get", BASE, None),
        ("get", f"{BASE}/{ENTRY_ID}", None),
        ("patch", f"{BASE}/{ENTRY_ID}", {"title": "x"}),
        ("delete", f"{BASE}/{ENTRY_ID}", None),
    ],
)
def test_every_endpoint_requires_authentication(method, path, body):
    app.dependency_overrides.clear()
    client = TestClient(app)  # no overrides, no Authorization header
    response = client.request(method, path, json=body)
    assert response.status_code == 401