"""Local SQLite index of recorded segments and the upload queue. Survives restarts and power cuts."""
from __future__ import annotations

import json
import sqlite3
import threading
from pathlib import Path


class Store:
    def __init__(self, data_dir: Path):
        data_dir.mkdir(parents=True, exist_ok=True)
        self.dir = data_dir
        self.lock = threading.Lock()
        self.db = sqlite3.connect(data_dir / "box.sqlite3", check_same_thread=False, isolation_level=None)
        self.db.execute("pragma journal_mode=wal")
        self.db.execute("pragma synchronous=normal")
        self.db.execute("""create table if not exists segments (
            path text primary key, camera_id text not null, start_ms integer not null, duration_ms integer not null,
            size integer not null, sha256 text not null, session_id text,
            state text not null default 'local',  -- local | queued | uploaded | skipped
            attempts integer not null default 0, created_ms integer not null)""")
        self.db.execute("create index if not exists segments_queue on segments(state, start_ms)")
        self.db.execute("create table if not exists kv (k text primary key, v text not null)")

    def get(self, key: str, default=None):
        with self.lock:
            row = self.db.execute("select v from kv where k=?", (key,)).fetchone()
        return json.loads(row[0]) if row else default

    def put(self, key: str, value) -> None:
        with self.lock:
            self.db.execute("insert into kv(k,v) values(?,?) on conflict(k) do update set v=excluded.v", (key, json.dumps(value)))

    def known(self, path: str) -> bool:
        with self.lock:
            return self.db.execute("select 1 from segments where path=?", (path,)).fetchone() is not None

    def add(self, **seg) -> None:
        state = "queued" if seg.get("session_id") else "local"
        with self.lock:
            self.db.execute("""insert or ignore into segments(path,camera_id,start_ms,duration_ms,size,sha256,session_id,state,created_ms)
                values(:path,:camera_id,:start_ms,:duration_ms,:size,:sha256,:session_id,:state,:created_ms)""", {**seg, "state": state})

    def next_upload(self, limit: int = 20) -> list[dict]:
        with self.lock:
            cur = self.db.execute("select * from segments where state='queued' order by start_ms limit ?", (limit,))
            cols = [c[0] for c in cur.description]
            return [dict(zip(cols, r)) for r in cur.fetchall()]

    def mark(self, path: str, state: str) -> None:
        with self.lock:
            self.db.execute("update segments set state=?, attempts=attempts+1 where path=?", (state, path))

    def pending(self, camera_id: str | None = None) -> int:
        q, a = "select count(*) from segments where state='queued'", ()
        if camera_id:
            q, a = q + " and camera_id=?", (camera_id,)
        with self.lock:
            return self.db.execute(q, a).fetchone()[0]

    def recent(self, camera_id: str, n: int = 5) -> list[dict]:
        with self.lock:
            cur = self.db.execute("select start_ms,duration_ms,size from segments where camera_id=? order by start_ms desc limit ?", (camera_id, n))
            return [dict(start_ms=a, duration_ms=b, size=c) for a, b, c in cur.fetchall()]

    def all_rows(self) -> list[dict]:
        with self.lock:
            cur = self.db.execute("select path,camera_id,start_ms,duration_ms,session_id,state from segments")
            cols = [c[0] for c in cur.description]
            return [dict(zip(cols, r)) for r in cur.fetchall()]

    def forget(self, path: str) -> None:
        with self.lock:
            self.db.execute("delete from segments where path=?", (path,))
