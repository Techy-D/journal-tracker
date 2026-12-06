from datetime import date

import pytest
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from app.main import app
from tests.conftest import USER_ID

HABIT_ID = "33333333-3333-3333-3333-333333333333"
OTHER_USER_ID = "99999999-9999-9999-9999-999999999999"
OTHER_HABIT_ID = "88888888-8888-8888-8888-888888888888"
HABIT = {
    "id": HABIT_ID,
    "user_id": str(USER_ID),
    "name": "Read",
    "description": "20 pages a day",
    "is_active": True,
    "created_at": "2026-12-07T10:00:00+00:00",
    "updated_at": "2026-12-07T10:00:00+00:00",
}
LOG = {
    "id": "44444444-4444-4444-4444-444444444444",
    "habit_id": HABIT_ID,
    "user_id": str(USER_ID),
    "log_date": "2026-12-07",
    "completed": True,
    "created_at": "2026-12-07T10:00:00+00:00",
}
BASE = "/api/v1/habits"
LOGS = f"{BASE}/{HABIT_ID}/logs"


def assert_owned(fake_db, **filters):
    """Every given column=value filter was applied (ownership checks)."""
    eqs = fake_db.args_of("eq")
    for column, value in filters.items():
        assert (column, value) in eqs, f"missing filter {column}={value}"


# ---------- create habit ----------

def test_create_habit(api, fake_db):
    fake_db.result = [HABIT]
    response = api.post(BASE, json={"name": "  Read  ", "description": "20 pages a day"})
    assert response.status_code == 201
    assert response.json()["id"] == HABIT_ID
    assert fake_db.tables == ["habits"]
    (payload,) = fake_db.args_of("insert")[0]
    assert payload == {
        "name": "Read",  # trimmed
        "description": "20 pages a day",
        "is_active": True,  # default
        "user_id": str(USER_ID),
    }


def test_create_habit_user_id_comes_from_current_user_not_body(api, fake_db):
    fake_db.result = [HABIT]
    api.post(BASE, json={"name": "Sneaky", "user_id": OTHER_USER_ID})
    (payload,) = fake_db.args_of("insert")[0]
    assert payload["user_id"] == str(USER_ID)
    assert OTHER_USER_ID not in str(payload)


@pytest.mark.parametrize("name", ["   ", "", "x" * 101])
def test_create_habit_rejects_bad_name(api, name):
    assert api.post(BASE, json={"name": name}).status_code == 422


# ---------- list habits ----------

def test_list_habits_newest_first_and_only_mine(api, fake_db):
    fake_db.result = [HABIT]
    response = api.get(BASE)
    assert response.status_code == 200
    assert [h["id"] for h in response.json()] == [HABIT_ID]
    assert_owned(fake_db, user_id=str(USER_ID))
    assert [a for a, k in [(a, k) for n, a, k in fake_db.calls if n == "order"]] == [("created_at",)]
    assert fake_db.args_of("range") == [(0, 49)]
    assert "is_active" not in [column for column, _ in fake_db.args_of("eq")]


@pytest.mark.parametrize("value, expected", [("true", "true"), ("false", "false")])
def test_list_habits_filter_by_is_active(api, fake_db, value, expected):
    api.get(f"{BASE}?is_active={value}")
    assert ("is_active", expected) in fake_db.args_of("eq")


def test_list_habits_rejects_bad_is_active(api):
    assert api.get(f"{BASE}?is_active=maybe").status_code == 422


def test_list_habits_pagination(api, fake_db):
    api.get(f"{BASE}?limit=10&offset=20")
    assert fake_db.args_of("range") == [(20, 29)]


@pytest.mark.parametrize("query", ["limit=0", "limit=101", "offset=-1"])
def test_list_habits_rejects_bad_pagination(api, query):
    assert api.get(f"{BASE}?{query}").status_code == 422


# ---------- retrieve habit ----------

def test_get_habit(api, fake_db):
    fake_db.result = [HABIT]
    response = api.get(f"{BASE}/{HABIT_ID}")
    assert response.status_code == 200
    assert response.json()["name"] == "Read"
    assert_owned(fake_db, id=HABIT_ID, user_id=str(USER_ID))


def test_get_habit_not_found(api, fake_db):
    fake_db.result = []  # missing, or owned by someone else (RLS hides it)
    assert api.get(f"{BASE}/{OTHER_HABIT_ID}").status_code == 404


def test_invalid_habit_uuid_returns_422(api):
    assert api.get(f"{BASE}/not-a-uuid").status_code == 422


# ---------- update habit ----------

def test_update_habit_only_sends_supplied_fields(api, fake_db):
    fake_db.result = [{**HABIT, "name": "Read more"}]
    response = api.patch(f"{BASE}/{HABIT_ID}", json={"name": "Read more"})
    assert response.status_code == 200
    assert response.json()["name"] == "Read more"
    assert fake_db.args_of("update") == [({"name": "Read more"},)]
    assert_owned(fake_db, id=HABIT_ID, user_id=str(USER_ID))


def test_update_habit_can_deactivate(api, fake_db):
    fake_db.result = [{**HABIT, "is_active": False}]
    api.patch(f"{BASE}/{HABIT_ID}", json={"is_active": False})
    assert fake_db.args_of("update") == [({"is_active": False},)]


def test_update_habit_can_clear_description(api, fake_db):
    fake_db.result = [{**HABIT, "description": None}]
    response = api.patch(f"{BASE}/{HABIT_ID}", json={"description": None})
    assert response.status_code == 200
    assert fake_db.args_of("update") == [({"description": None},)]


@pytest.mark.parametrize("body", [{}, {"name": None}, {"is_active": None}])
def test_update_habit_with_nothing_to_change_returns_400(api, fake_db, body):
    response = api.patch(f"{BASE}/{HABIT_ID}", json=body)
    assert response.status_code == 400
    assert fake_db.calls == []


def test_update_habit_not_found(api, fake_db):
    fake_db.result = []
    assert api.patch(f"{BASE}/{HABIT_ID}", json={"name": "x"}).status_code == 404


# ---------- delete habit ----------

def test_delete_habit(api, fake_db):
    fake_db.result = [HABIT]  # Supabase returns the deleted row
    response = api.delete(f"{BASE}/{HABIT_ID}")
    assert response.status_code == 204
    assert response.content == b""
    assert len(fake_db.args_of("delete")) == 1
    assert_owned(fake_db, id=HABIT_ID, user_id=str(USER_ID))


def test_delete_habit_not_found(api, fake_db):
    fake_db.result = []
    assert api.delete(f"{BASE}/{HABIT_ID}").status_code == 404


# ---------- log a habit (upsert) ----------

def test_log_habit_uses_upsert_on_habit_and_date(api, fake_db):
    fake_db.queue = [[{"id": HABIT_ID}], [LOG]]  # ownership check, then upsert
    response = api.post(LOGS, json={"log_date": "2026-12-07", "completed": True})
    assert response.status_code == 200
    assert response.json()["log_date"] == "2026-12-07"
    assert fake_db.tables == ["habits", "habit_logs"]
    assert fake_db.args_of("insert") == []  # never a plain insert: no duplicates
    assert_owned(fake_db, id=HABIT_ID, user_id=str(USER_ID))  # ownership check
    (payload,) = fake_db.args_of("upsert")[0]
    assert payload == {
        "log_date": "2026-12-07",
        "completed": True,
        "habit_id": HABIT_ID,
        "user_id": str(USER_ID),
    }
    (upsert_kwargs,) = [k for n, _, k in fake_db.calls if n == "upsert"]
    assert upsert_kwargs == {"on_conflict": "habit_id,log_date"}


def test_log_habit_defaults_to_today_and_completed(api, fake_db):
    fake_db.queue = [[{"id": HABIT_ID}], [LOG]]
    api.post(LOGS, json={})
    (payload,) = fake_db.args_of("upsert")[0]
    assert payload["log_date"] == date.today().isoformat()
    assert payload["completed"] is True


def test_log_habit_ids_come_from_url_and_current_user_not_body(api, fake_db):
    fake_db.queue = [[{"id": HABIT_ID}], [LOG]]
    api.post(LOGS, json={"user_id": OTHER_USER_ID, "habit_id": OTHER_HABIT_ID})
    (payload,) = fake_db.args_of("upsert")[0]
    assert payload["user_id"] == str(USER_ID)
    assert payload["habit_id"] == HABIT_ID
    assert OTHER_USER_ID not in str(payload) and OTHER_HABIT_ID not in str(payload)


def test_log_habit_that_is_not_mine_returns_404_and_writes_nothing(api, fake_db):
    fake_db.queue = [[]]  # ownership check finds nothing
    response = api.post(LOGS, json={})
    assert response.status_code == 404
    assert fake_db.args_of("upsert") == []


def test_log_habit_rejects_bad_date(api):
    assert api.post(LOGS, json={"log_date": "not-a-date"}).status_code == 422


# ---------- habit history ----------

def test_list_habit_logs_newest_first(api, fake_db):
    fake_db.queue = [[{"id": HABIT_ID}], [LOG]]
    response = api.get(LOGS)
    assert response.status_code == 200
    assert [log["id"] for log in response.json()] == [LOG["id"]]
    assert fake_db.tables == ["habits", "habit_logs"]
    assert_owned(fake_db, habit_id=HABIT_ID, user_id=str(USER_ID))
    orders = [(a, k) for n, a, k in fake_db.calls if n == "order"]
    assert orders == [(("log_date",), {"desc": True})]
    assert fake_db.args_of("range") == [(0, 49)]


def test_list_habit_logs_pagination(api, fake_db):
    fake_db.queue = [[{"id": HABIT_ID}], []]
    api.get(f"{LOGS}?limit=7&offset=14")
    assert fake_db.args_of("range") == [(14, 20)]


def test_list_habit_logs_for_habit_that_is_not_mine_returns_404(api, fake_db):
    fake_db.queue = [[]]
    assert api.get(LOGS).status_code == 404
    assert fake_db.tables == ["habits"]  # never queried the logs


# ---------- update a daily log ----------

def test_update_habit_log(api, fake_db):
    fake_db.result = [{**LOG, "completed": False}]
    response = api.patch(f"{LOGS}/2026-12-07", json={"completed": False})
    assert response.status_code == 200
    assert response.json()["completed"] is False
    assert fake_db.tables == ["habit_logs"]
    assert fake_db.args_of("update") == [({"completed": False},)]
    assert_owned(
        fake_db, habit_id=HABIT_ID, log_date="2026-12-07", user_id=str(USER_ID)
    )


def test_update_habit_log_not_found(api, fake_db):
    fake_db.result = []
    assert api.patch(f"{LOGS}/2026-12-07", json={"completed": True}).status_code == 404


def test_update_habit_log_requires_completed(api, fake_db):
    assert api.patch(f"{LOGS}/2026-12-07", json={}).status_code == 422
    assert fake_db.calls == []


def test_update_habit_log_rejects_bad_date_in_url(api):
    assert api.patch(f"{LOGS}/not-a-date", json={"completed": True}).status_code == 422


# ---------- errors and authentication ----------

def test_database_error_returns_generic_500(api, fake_db):
    fake_db.error = APIError({"message": "secret internal detail", "code": "XX000"})
    response = api.get(BASE)
    assert response.status_code == 500
    assert response.json() == {"detail": "Database error"}


@pytest.mark.parametrize(
    "method, path, body",
    [
        ("post", BASE, {"name": "x"}),
        ("get", BASE, None),
        ("get", f"{BASE}/{HABIT_ID}", None),
        ("patch", f"{BASE}/{HABIT_ID}", {"name": "x"}),
        ("delete", f"{BASE}/{HABIT_ID}", None),
        ("post", LOGS, {}),
        ("get", LOGS, None),
        ("patch", f"{LOGS}/2026-12-07", {"completed": True}),
    ],
)
def test_every_endpoint_requires_authentication(method, path, body):
    app.dependency_overrides.clear()
    client = TestClient(app)  # no overrides, no Authorization header
    response = client.request(method, path, json=body)
    assert response.status_code == 401