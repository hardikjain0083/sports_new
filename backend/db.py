"""SQLite persistence for content fingerprints and detection logs."""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

_DB: Path | None = None


def get_db_path() -> Path:
    global _DB
    if _DB is None:
        _DB = Path(__file__).resolve().parent / "sentinel.db"
    return _DB


def set_db_path(p: Path) -> None:
    global _DB
    _DB = Path(p)


def connect() -> sqlite3.Connection:
    path = get_db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with connect() as c:
        c.execute(
            """
            CREATE TABLE IF NOT EXISTS content (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content_id TEXT UNIQUE NOT NULL,
                file_hash TEXT,
                verification_hash TEXT,
                signature_hex TEXT,
                owner TEXT,
                phashes_json TEXT,
                created_at REAL
            )
            """
        )
        c.execute(
            """
            CREATE TABLE IF NOT EXISTS detections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content_id TEXT,
                platform TEXT,
                video_id TEXT,
                title TEXT,
                url TEXT,
                confidence REAL,
                hamming_min INTEGER,
                payload_json TEXT,
                created_at REAL
            )
            """
        )
        c.commit()


def insert_content(
    content_id: str,
    file_hash: str,
    verification_hash: str,
    signature_hex: str,
    owner: str,
    phashes: list[str],
    created_at: float,
) -> None:
    with connect() as c:
        c.execute(
            """
            INSERT OR REPLACE INTO content
            (content_id, file_hash, verification_hash, signature_hex, owner, phashes_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                content_id,
                file_hash,
                verification_hash,
                signature_hex,
                owner,
                json.dumps(phashes),
                created_at,
            ),
        )
        c.commit()


def get_content(content_id: str) -> dict[str, Any] | None:
    with connect() as c:
        row = c.execute("SELECT * FROM content WHERE content_id = ?", (content_id,)).fetchone()
        if not row:
            return None
        d = dict(row)
        d["phashes"] = json.loads(d.pop("phashes_json") or "[]")
        return d


def list_content() -> list[dict[str, Any]]:
    with connect() as c:
        rows = c.execute("SELECT * FROM content ORDER BY created_at DESC").fetchall()
        out = []
        for row in rows:
            d = dict(row)
            d["phashes"] = json.loads(d.pop("phashes_json") or "[]")
            out.append(d)
        return out


def log_detection(
    content_id: str | None,
    platform: str,
    video_id: str,
    title: str,
    url: str,
    confidence: float,
    hamming_min: int,
    payload: dict[str, Any],
    created_at: float,
) -> None:
    with connect() as c:
        c.execute(
            """
            INSERT INTO detections
            (content_id, platform, video_id, title, url, confidence, hamming_min, payload_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                content_id,
                platform,
                video_id,
                title,
                url,
                confidence,
                hamming_min,
                json.dumps(payload),
                created_at,
            ),
        )
        c.commit()


def list_detections(limit: int = 100) -> list[dict[str, Any]]:
    with connect() as c:
        rows = c.execute(
            "SELECT * FROM detections ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        out = []
        for row in rows:
            d = dict(row)
            d["payload"] = json.loads(d.pop("payload_json") or "{}")
            out.append(d)
        return out
