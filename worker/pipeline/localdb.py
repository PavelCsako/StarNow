"""O bază de date locală, pentru `python main.py --local`: merge fără Supabase și fără internet.

Imită exact bucățile din supabase-py pe care le folosește worker-ul
(table().select().eq().order().limit().single().execute(), insert, update, delete, storage.upload),
deci analyze.py, render.py și kits.py rulează la fel, doar că totul ajunge în worker/output/local/.
"""

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path


class _Result:
    def __init__(self, data):
        self.data = data


class _Query:
    def __init__(self, db: "LocalDB", table: str):
        self.db, self.table_name = db, table
        self.filters, self.order_by, self.max_rows = [], None, None
        self.action, self.payload, self.one = "select", None, False

    def select(self, *_cols):
        self.action = "select"
        return self

    def eq(self, col, value):
        self.filters.append((col, value))
        return self

    def in_(self, col, values):
        self.filters.append((col, ("in", [str(v) for v in values])))
        return self

    def order(self, col, desc=False):
        self.order_by = (col, desc)
        return self

    def limit(self, n):
        self.max_rows = n
        return self

    def single(self):
        self.one = True
        return self

    def insert(self, rows):
        self.action, self.payload = "insert", rows
        return self

    def update(self, fields):
        self.action, self.payload = "update", fields
        return self

    def delete(self):
        self.action = "delete"
        return self

    def _match(self, row) -> bool:
        for col, value in self.filters:
            if isinstance(value, tuple) and value[0] == "in":
                if str(row.get(col)) not in value[1]:
                    return False
            elif str(row.get(col)) != str(value):
                return False
        return True

    def execute(self):
        rows = self.db.tables.setdefault(self.table_name, [])
        if self.action == "insert":
            new = self.payload if isinstance(self.payload, list) else [self.payload]
            now = datetime.now(timezone.utc).isoformat()
            added = [{"id": str(uuid.uuid4()), "created_at": now, **r} for r in new]
            rows.extend(added)
            self.db.save()
            return _Result(added)
        if self.action == "update":
            changed = [r for r in rows if self._match(r)]
            for r in changed:
                r.update(self.payload)
            self.db.save()
            return _Result(changed)
        if self.action == "delete":
            gone = [r for r in rows if self._match(r)]
            self.db.tables[self.table_name] = [r for r in rows if not self._match(r)]
            self.db.save()
            return _Result(gone)
        found = [dict(r) for r in rows if self._match(r)]
        if self.order_by:
            col, desc = self.order_by
            found.sort(key=lambda r: (r.get(col) is None, r.get(col) if r.get(col) is not None else 0), reverse=desc)
        if self.max_rows is not None:
            found = found[: self.max_rows]
        if self.one:
            if len(found) != 1:
                raise ValueError(f"{self.table_name}: aștept un singur rând, am găsit {len(found)}")
            return _Result(found[0])
        return _Result(found)


class _Bucket:
    def __init__(self, root: Path, name: str):
        self.root = root / name

    def upload(self, path, file, file_options=None):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(file)
        return {"path": path}

    def download(self, path):
        return (self.root / path).read_bytes()

    def list(self, path=None, options=None):
        folder = self.root / (path or "")
        if not folder.exists():
            return []
        return [{"name": f.name, "metadata": {"size": f.stat().st_size} if f.is_file() else None}
                for f in sorted(folder.glob("*"))]

    def remove(self, paths):
        for path in paths:
            (self.root / path).unlink(missing_ok=True)
        return [{"name": p} for p in paths]


class _Storage:
    def __init__(self, root: Path):
        self.root = root

    def from_(self, bucket):
        return _Bucket(self.root, bucket)


class LocalDB:
    def __init__(self, folder: Path):
        self.folder = Path(folder)
        self.folder.mkdir(parents=True, exist_ok=True)
        self.file = self.folder / "db.json"
        self.tables = json.loads(self.file.read_text(encoding="utf-8")) if self.file.exists() else {}
        self.storage = _Storage(self.folder / "storage")

    def table(self, name):
        return _Query(self, name)

    def save(self):
        self.file.write_text(json.dumps(self.tables, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
