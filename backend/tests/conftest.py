from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_current_user, get_user_client
from app.main import app
from app.schemas.auth import CurrentUser

USER_ID = UUID("11111111-1111-1111-1111-111111111111")
USER = CurrentUser(id=USER_ID, email="me@example.com", access_token="user.jwt")


class FakeQuery:
    """Stands in for supabase's query builder. Records every call."""

    def __init__(self, db, table):
        self.db = db
        self.table = table

    def _record(self, name, *args, **kwargs):
        self.db.calls.append((name, args, kwargs))
        return self

    def insert(self, *a, **k): return self._record("insert", *a, **k)
    def select(self, *a, **k): return self._record("select", *a, **k)
    def upsert(self, *a, **k): return self._record("upsert", *a, **k)
    def update(self, *a, **k): return self._record("update", *a, **k)
    def delete(self, *a, **k): return self._record("delete", *a, **k)
    def eq(self, *a, **k): return self._record("eq", *a, **k)
    def order(self, *a, **k): return self._record("order", *a, **k)
    def range(self, *a, **k): return self._record("range", *a, **k)

    def execute(self):
        if self.db.error:
            raise self.db.error
        if self.db.queue:  # one result per query, in order
            return SimpleNamespace(data=self.db.queue.pop(0))
        return SimpleNamespace(data=self.db.result)


class FakeSupabase:
    """Fake Supabase client.

    Set .result to the rows every query returns, or fill .queue with one list
    of rows per query for endpoints that run several queries.
    """

    def __init__(self):
        self.result = []
        self.queue = []
        self.error = None
        self.calls = []
        self.tables = []

    def table(self, name):
        self.tables.append(name)
        return FakeQuery(self, name)

    def args_of(self, method):
        """Arguments of every recorded call to `method`."""
        return [args for name, args, _ in self.calls if name == method]


@pytest.fixture
def fake_db():
    return FakeSupabase()


@pytest.fixture
def api(fake_db):
    """A test client that is logged in as USER and uses the fake database."""
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_user_client] = lambda: fake_db
    yield TestClient(app)
    app.dependency_overrides.clear()