"""Preview databases: migrations run first, then Dev's data is restored on top."""
import re
from pathlib import Path

from src.database.preview import NOT_COPIED

MIGRATIONS = Path(__file__).with_name("migrations")


def test_tables_a_migration_fills_are_not_copied_from_dev():
    # A preview's own migrations already put these rows in; restoring Dev's copy on top
    # fails on the duplicate keys and the preview never starts.
    filled = set()
    for path in sorted(MIGRATIONS.glob("*.sql")):
        filled.update(re.findall(r"INSERT\s+INTO\s+([a-z_][a-z0-9_]*)", path.read_text(), re.IGNORECASE))
    assert filled, "expected some migrations to insert rows"
    assert filled - set(NOT_COPIED) == set()
