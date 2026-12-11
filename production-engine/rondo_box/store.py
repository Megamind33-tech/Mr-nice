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
        self.db.execute("""create table if not exists bookmarks (
            id text primary key, kind text not null, note text, at_ms integer not null, pre_ms integer not null,
            post_ms integer not null, session_id text, created_ms integer not null,
            state text not null default 'waiting')  -- waiting | cut | deleted""")
        self.db.execute("""create table if not exists replays (
            bookmark_id text not null, camera_id text not null, path text, start_ms integer, duration_ms integer,
            size integer, sha256 text, partial integer not null default 0,
            state text not null default 'local',  -- local | queued | uploaded | skipped | missing (no footage)
            primary key (bookmark_id, camera_id))""")
        self._suggestions_table()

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

    # ---------------------------------------------------------------- bookmarks and replays
    def _rows(self, q: str, a=()) -> list[dict]:
        with self.lock:
            cur = self.db.execute(q, a)
            cols = [c[0] for c in cur.description]
            return [dict(zip(cols, r)) for r in cur.fetchall()]

    def add_bookmark(self, **b) -> None:
        with self.lock:
            self.db.execute("""insert into bookmarks(id,kind,note,at_ms,pre_ms,post_ms,session_id,created_ms)
                values(:id,:kind,:note,:at_ms,:pre_ms,:post_ms,:session_id,:created_ms)""", b)

    def bookmarks(self, state: str | None = None, limit: int = 200) -> list[dict]:
        if state:
            return self._rows("select * from bookmarks where state=? order by at_ms limit ?", (state, limit))
        return self._rows("select * from bookmarks where state!='deleted' order by at_ms desc limit ?", (limit,))

    def bookmark(self, bid: str) -> dict | None:
        rows = self._rows("select * from bookmarks where id=?", (bid,))
        return rows[0] if rows else None

    def update_bookmark(self, bid: str, **fields) -> None:
        sets = ",".join(f"{k}=:{k}" for k in fields)
        with self.lock:
            self.db.execute(f"update bookmarks set {sets} where id=:id", {**fields, "id": bid})

    def keep_windows(self) -> list[tuple[int, int]]:
        """Footage the rolling buffer must keep: every marked moment that has not been deleted."""
        return [(r["at_ms"] - r["pre_ms"], r["at_ms"] + r["post_ms"]) for r in self._rows("select at_ms,pre_ms,post_ms from bookmarks where state!='deleted'")]

    def pieces(self, camera_id: str, start_ms: int, end_ms: int) -> list[tuple[int, int, str]]:
        rows = self._rows("select start_ms,duration_ms,path from segments where camera_id=? and start_ms<? and start_ms+duration_ms>? order by start_ms",
                          (camera_id, end_ms, start_ms))
        return [(r["start_ms"], r["duration_ms"], r["path"]) for r in rows]

    def indexed_end(self, camera_id: str) -> int | None:
        rows = self._rows("select max(start_ms+duration_ms) e from segments where camera_id=?", (camera_id,))
        return rows[0]["e"] if rows else None

    def put_replay(self, **r) -> None:
        with self.lock:
            self.db.execute("""insert into replays(bookmark_id,camera_id,path,start_ms,duration_ms,size,sha256,partial,state)
                values(:bookmark_id,:camera_id,:path,:start_ms,:duration_ms,:size,:sha256,:partial,:state)
                on conflict(bookmark_id,camera_id) do update set path=excluded.path,start_ms=excluded.start_ms,duration_ms=excluded.duration_ms,
                size=excluded.size,sha256=excluded.sha256,partial=excluded.partial,state=excluded.state""", r)

    def replays(self, bookmark_id: str | None = None) -> list[dict]:
        if bookmark_id:
            return self._rows("select * from replays where bookmark_id=?", (bookmark_id,))
        return self._rows("select * from replays")

    def next_replay_upload(self) -> list[dict]:
        return self._rows("""select r.*, b.kind, b.note, b.at_ms, b.session_id from replays r join bookmarks b on b.id=r.bookmark_id
            where r.state='queued' order by b.at_ms limit 5""")

    def mark_replay(self, bookmark_id: str, camera_id: str, state: str) -> None:
        with self.lock:
            self.db.execute("update replays set state=? where bookmark_id=? and camera_id=?", (state, bookmark_id, camera_id))

    # ---------------------------------------------------------------- AI suggestions (Phase 3)
    def _suggestions_table(self) -> None:
        with self.lock:
            self.db.execute("""create table if not exists suggestions (
                id text primary key, kind text not null, confidence real not null, at_ms integer not null,
                camera_id text, session_id text, model text not null, why text not null,
                state text not null default 'pending',  -- pending | accepted | rejected
                decided_ms integer, decided_via text, mark_id text, synced integer not null default 0, created_ms integer not null)""")

    def add_suggestion(self, **s) -> None:
        self._suggestions_table()
        with self.lock:
            self.db.execute("""insert into suggestions(id,kind,confidence,at_ms,camera_id,session_id,model,why,created_ms)
                values(:id,:kind,:confidence,:at_ms,:camera_id,:session_id,:model,:why,:created_ms)""", s)

    def suggestions(self, state: str | None = None, limit: int = 100) -> list[dict]:
        self._suggestions_table()
        if state:
            return self._rows("select * from suggestions where state=? order by at_ms desc limit ?", (state, limit))
        return self._rows("select * from suggestions order by at_ms desc limit ?", (limit,))

    def suggestion(self, sid: str) -> dict | None:
        self._suggestions_table()
        rows = self._rows("select * from suggestions where id=?", (sid,))
        return rows[0] if rows else None

    def decide_suggestion(self, sid: str, state: str, via: str, mark_id: str | None, now_ms: int) -> None:
        with self.lock:
            self.db.execute("update suggestions set state=?, decided_ms=?, decided_via=?, mark_id=?, synced=0 where id=? and state='pending'",
                            (state, now_ms, via, mark_id, sid))

    def unsynced_suggestions(self, limit: int = 50) -> list[dict]:
        self._suggestions_table()
        return self._rows("select * from suggestions where synced=0 and session_id is not null order by at_ms limit ?", (limit,))

    def mark_synced(self, ids: list[str]) -> None:
        with self.lock:
            self.db.executemany("update suggestions set synced=1 where id=?", [(i,) for i in ids])
