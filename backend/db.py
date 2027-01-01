import os
from contextlib import contextmanager
from pathlib import Path
import psycopg
from psycopg.rows import dict_row

BASE_DIR = Path(__file__).resolve().parent
ENV_FILE = BASE_DIR / ".env"


def _load_env_file() -> None:
    if not ENV_FILE.exists():
        return
    for raw_line in ENV_FILE.read_text(encoding="utf-8-sig").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ[key] = value


_load_env_file()


def get_database_url() -> str:
    _load_env_file()
    return os.getenv("DATABASE_URL", "").strip()


def is_db_configured() -> bool:
    return bool(get_database_url())


@contextmanager
def get_db_connection():
    url = get_database_url()
    if not url:
        raise RuntimeError("DATABASE_URL is not configured")
    conn = psycopg.connect(url, row_factory=dict_row)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
