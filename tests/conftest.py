import os
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo


@pytest.fixture
def postgres_state(monkeypatch):
    dsn = os.environ.get("SUTRADHAR_TEST_DATABASE_URL")
    if not dsn:
        pytest.skip("Set SUTRADHAR_TEST_DATABASE_URL to run PostgreSQL integration tests")
    schema = "sutradhar_test_" + uuid4().hex
    config = conninfo_to_dict(dsn)
    config["options"] = f"-c search_path={schema}"
    with psycopg.connect(dsn, autocommit=True, connect_timeout=5) as admin:
        admin.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(schema)))
        try:
            monkeypatch.setenv("DATABASE_URL", make_conninfo(**config))
            yield
        finally:
            admin.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(sql.Identifier(schema)))
