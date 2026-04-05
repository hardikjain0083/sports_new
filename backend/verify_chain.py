#!/usr/bin/env python3
"""CLI: verify ledger integrity (sub-second on laptop)."""
import json
import sys
from pathlib import Path

# Allow running from backend/ or repo root
sys.path.insert(0, str(Path(__file__).resolve().parent))

import blockchain  # noqa: E402


def main() -> int:
    path = Path(__file__).resolve().parent / "ledger" / "chain.json"
    blocks = []
    if path.exists():
        with open(path, encoding="utf-8") as f:
            blocks = json.load(f)
    ok, msg = blockchain.verify_chain(blocks)
    print(msg)
    print(f"blocks: {len(blocks)}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
