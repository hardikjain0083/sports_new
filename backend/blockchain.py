"""
Git-style append-only ledger: SHA-256 linked blocks in JSON.
"""
from __future__ import annotations

import hashlib
import json
import os
import time
from pathlib import Path
from typing import Any


def _hash_block(data: str) -> str:
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def get_ledger_path() -> Path:
    base = Path(__file__).resolve().parent / "ledger"
    base.mkdir(parents=True, exist_ok=True)
    return base / "chain.json"


def load_chain(path: Path | None = None) -> list[dict[str, Any]]:
    p = path or get_ledger_path()
    if not p.exists():
        return []
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def save_chain(blocks: list[dict[str, Any]], path: Path | None = None) -> None:
    p = path or get_ledger_path()
    with open(p, "w", encoding="utf-8") as f:
        json.dump(blocks, f, indent=2)


def verify_chain(blocks: list[dict[str, Any]] | None = None) -> tuple[bool, str]:
    chain = blocks if blocks is not None else load_chain()
    if not chain:
        return True, "empty chain (valid)"
    prev = "0" * 64
    for i, b in enumerate(chain):
        if b.get("index") != i:
            return False, f"index mismatch at {i}"
        if b.get("previous_hash") != prev:
            return False, f"previous_hash broken at block {i}"
        payload = {
            "index": b["index"],
            "timestamp": b["timestamp"],
            "content_hash": b["content_hash"],
            "previous_hash": b["previous_hash"],
            "metadata": b.get("metadata", {}),
        }
        canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
        if _hash_block(canonical) != b.get("block_hash"):
            return False, f"block_hash invalid at {i}"
        prev = b["block_hash"]
    return True, "chain integrity verified"


def append_block(
    content_hash: str,
    metadata: dict[str, Any],
    path: Path | None = None,
) -> dict[str, Any]:
    chain = load_chain(path)
    index = len(chain)
    prev_hash = chain[-1]["block_hash"] if chain else "0" * 64
    ts = int(time.time())
    body = {
        "index": index,
        "timestamp": ts,
        "content_hash": content_hash,
        "previous_hash": prev_hash,
        "metadata": metadata,
    }
    canonical = json.dumps(body, sort_keys=True, separators=(",", ":"))
    block_hash = _hash_block(canonical)
    block = {**body, "block_hash": block_hash}
    chain.append(block)
    save_chain(chain, path)
    return block


def find_by_content_hash(content_hash: str) -> dict[str, Any] | None:
    for b in reversed(load_chain()):
        if b.get("content_hash") == content_hash:
            return b
    return None


def simulate_register(content_hash: str, owner: str, extra: dict[str, Any] | None = None) -> dict[str, Any]:
    meta = {"owner": owner, "action": "register", **(extra or {})}
    return append_block(content_hash, meta)


def simulate_transfer(content_hash: str, new_owner: str) -> dict[str, Any] | None:
    existing = find_by_content_hash(content_hash)
    if not existing:
        return None
    return append_block(
        content_hash,
        {"owner": new_owner, "action": "transfer", "from": existing.get("metadata", {}).get("owner")},
    )
