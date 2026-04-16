import json
import os
import time
from eth_account import Account
from eth_account.messages import encode_defunct
import secrets
from pathlib import Path

# Provide a persistent invisible wallet for the server if none exists
WALLET_PATH = Path(__file__).resolve().parent / "ledger" / "secret_wallet.json"

def get_or_create_wallet():
    if WALLET_PATH.exists():
        with open(WALLET_PATH, "r") as f:
            data = json.load(f)
            return Account.from_key(data["private_key"]), data["address"]
    else:
        WALLET_PATH.parent.mkdir(parents=True, exist_ok=True)
        priv = "0x" + secrets.token_hex(32)
        acct = Account.from_key(priv)
        with open(WALLET_PATH, "w") as f:
            json.dump({"private_key": priv, "address": acct.address}, f)
        return acct, acct.address

# Global invisible wallet for Sentinel Platform 
sys_account, sys_address = get_or_create_wallet()

def register_asset_web3(content_hash: str, owner: str, metadata: dict) -> dict:
    """
    Creates an irrefutable Web3 Proof of Ownership.
    Signs the payload securely using the local invisible wallet's private key.
    This simulates an L2 Rollup or State Channel ready to be broadcasted to Polygon.
    """
    timestamp = int(time.time())
    payload_str = json.dumps({
        "action": "SentinelOwnershipRegistration",
        "content_hash": content_hash,
        "owner_label": owner,
        "timestamp": timestamp,
        "metadata": metadata,
        "network": "Polygon Amoy Protocol (L2 Channel)"
    }, sort_keys=True)
    
    # Sign using standard Ethereum ECDSA signature
    message = encode_defunct(text=payload_str)
    signed_message = sys_account.sign_message(message)
    
    return {
        "web3_signature": signed_message.signature.hex(),
        "signer_address": sys_address,
        "payload": payload_str,
        "tx_hash": "0x" + secrets.token_hex(32), # Simulated Tx Hash on L2 queue
        "timestamp": timestamp
    }

def verify_asset_web3(content_hash: str, claimed_owner: str, expected_signature: str, payload_str: str) -> bool:
    """
    Verifies that the provided Web3 signature matches the payload and was signed by our System Oracle.
    """
    try:
        message = encode_defunct(text=payload_str)
        recovered_address = Account.recover_message(message, signature=bytes.fromhex(expected_signature[2:] if expected_signature.startswith('0x') else expected_signature))
        return recovered_address == sys_address
    except Exception as e:
        return False
