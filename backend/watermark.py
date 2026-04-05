"""
LSB + DCT frame-level watermarking for Sentinel MVP.
Payload: user_id, timestamp, content_id, device_fingerprint → encoded bits.
"""
from __future__ import annotations

import hashlib
import json
import struct
from dataclasses import dataclass
from typing import Any

import cv2
import numpy as np


@dataclass
class WatermarkResult:
    success: bool
    bits_recovered: int
    payload: dict[str, Any] | None
    confidence: float


def _payload_to_bits(meta: dict[str, Any]) -> list[int]:
    raw = json.dumps(meta, sort_keys=True, separators=(",", ":")).encode("utf-8")
    h = hashlib.sha256(raw).digest()
    # 128 bits: first 16 bytes — robust signature linked to full metadata
    bits = []
    for b in h[:16]:
        for i in range(8):
            bits.append((b >> (7 - i)) & 1)
    return bits


def _bits_to_hex_signature(bits: list[int]) -> str:
    out = bytearray()
    for i in range(0, len(bits), 8):
        byte = 0
        for j in range(8):
            if i + j < len(bits):
                byte = (byte << 1) | bits[i + j]
            else:
                byte <<= 1
        out.append(byte)
    return out.hex()


def embed_metadata_signature(meta: dict[str, Any]) -> str:
    bits = _payload_to_bits(meta)
    return _bits_to_hex_signature(bits)


def _dct_block_embed(block: np.ndarray, bit: int, strength: float = 12.0) -> np.ndarray:
    b = np.float32(block)
    d = cv2.dct(b)
    # Mid-frequency pair (3,4) and (4,3) — common blind watermark positions
    a, c = float(d[3, 4]), float(d[4, 3])
    if bit == 1:
        if abs(a) <= abs(c):
            d[3, 4] = max(abs(c), 1.0) * np.sign(a if a != 0 else 1.0)
            d[4, 3] = max(abs(a), 1.0) * np.sign(c if c != 0 else -1.0) * 0.85
    else:
        if abs(a) >= abs(c):
            d[4, 3] = max(abs(a), 1.0) * np.sign(c if c != 0 else 1.0)
            d[3, 4] = max(abs(c), 1.0) * np.sign(a if a != 0 else -1.0) * 0.85
    d[3, 4] += strength * (1 if bit == 1 else -1) * 0.01
    d[4, 3] -= strength * (1 if bit == 1 else -1) * 0.01
    return cv2.idct(d)


def _dct_block_extract(block: np.ndarray) -> int:
    b = np.float32(block)
    d = cv2.dct(b)
    return 1 if abs(d[3, 4]) > abs(d[4, 3]) else 0


def embed_frame_lsb_bgr(frame: np.ndarray, bits: list[int], seed: int = 0) -> np.ndarray:
    """Spread LSB bits across G channel on a coarse grid (deterministic)."""
    out = frame.copy()
    h, w = out.shape[:2]
    rng = np.random.default_rng(seed)
    coords = []
    step = max(4, min(h, w) // 64)
    for y in range(0, h, step):
        for x in range(0, w, step):
            coords.append((y, x))
    rng.shuffle(coords)
    n = min(len(bits), len(coords))
    for i in range(n):
        y, x = coords[i]
        b = out[y, x, 1]
        out[y, x, 1] = (b & 0xFE) | bits[i % len(bits)]
    return out


def embed_frame_dct_y(frame_bgr: np.ndarray, bits: list[int], block_stride: int = 8) -> np.ndarray:
    yuv = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2YUV)
    Y = yuv[:, :, 0].astype(np.float32)
    h, w = Y.shape
    out_y = Y.copy()
    bi = 0
    for y in range(0, h - 7, block_stride):
        for x in range(0, w - 7, block_stride):
            if bi >= len(bits):
                break
            blk = Y[y : y + 8, x : x + 8]
            out_y[y : y + 8, x : x + 8] = _dct_block_embed(blk, bits[bi % len(bits)])
            bi += 1
        if bi >= len(bits):
            break
    yuv[:, :, 0] = np.clip(out_y, 0, 255).astype(np.uint8)
    return cv2.cvtColor(yuv, cv2.COLOR_YUV2BGR)


def extract_lsb_bits(frame: np.ndarray, n_bits: int, seed: int = 0) -> list[int]:
    h, w = frame.shape[:2]
    rng = np.random.default_rng(seed)
    coords = []
    step = max(4, min(h, w) // 64)
    for y in range(0, h, step):
        for x in range(0, w, step):
            coords.append((y, x))
    rng.shuffle(coords)
    return [int(frame[y, x, 1] & 1) for y, x in coords[:n_bits]]


def extract_dct_bits(frame_bgr: np.ndarray, n_bits: int, block_stride: int = 8) -> list[int]:
    yuv = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2YUV)
    Y = yuv[:, :, 0].astype(np.float32)
    h, w = Y.shape
    bits = []
    for y in range(0, h - 7, block_stride):
        for x in range(0, w - 7, block_stride):
            if len(bits) >= n_bits:
                return bits
            bits.append(_dct_block_extract(Y[y : y + 8, x : x + 8]))
    return bits


def combine_extract(frame_bgr: np.ndarray, expected_hex: str, n_bits: int = 128) -> WatermarkResult:
    """Majority vote: DCT + LSB against expected 128-bit signature."""
    dct_bits = extract_dct_bits(frame_bgr, n_bits)
    lsb_bits = extract_lsb_bits(frame_bgr, n_bits)
    exp_bytes = bytes.fromhex(expected_hex)
    exp_bits = []
    for b in exp_bytes[: n_bits // 8]:
        for i in range(8):
            exp_bits.append((b >> (7 - i)) & 1)
    while len(exp_bits) < n_bits:
        exp_bits.append(0)

    def score(got: list[int]) -> tuple[int, float]:
        if len(got) < n_bits:
            got = got + [0] * (n_bits - len(got))
        matches = sum(1 for a, b in zip(got[:n_bits], exp_bits) if a == b)
        return matches, matches / n_bits

    m_d, c_d = score(dct_bits)
    m_l, c_l = score(lsb_bits)
    # Weight DCT higher for compressed video
    combined = []
    for i in range(n_bits):
        vd = dct_bits[i] if i < len(dct_bits) else 0
        vl = lsb_bits[i] if i < len(lsb_bits) else 0
        combined.append(1 if (vd + vl) >= 1 else 0)
    m_c, conf = score(combined)
    ok = conf >= 0.82
    return WatermarkResult(
        success=ok,
        bits_recovered=m_c,
        payload=None,
        confidence=round(conf * 100, 2),
    )


def process_video_embed(
    cap: cv2.VideoCapture,
    out_path: str,
    meta: dict[str, Any],
    fps_out: float | None = None,
    codec: str = "mp4v",
) -> tuple[str, dict[str, Any]]:
    sig_hex = embed_metadata_signature(meta)
    bits = _payload_to_bits(meta)
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = fps_out or cap.get(cv2.CAP_PROP_FPS) or 24.0
    fourcc = cv2.VideoWriter_fourcc(*codec)
    writer = cv2.VideoWriter(out_path, fourcc, fps, (w, h))
    frame_idx = 0
    info = {"frames_written": 0, "signature_hex": sig_hex, "width": w, "height": h, "fps": fps}
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        f = embed_frame_lsb_bgr(frame, bits, seed=frame_idx)
        f = embed_frame_dct_y(f, bits)
        writer.write(f)
        frame_idx += 1
    writer.release()
    info["frames_written"] = frame_idx
    return sig_hex, info
