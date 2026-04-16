"""
Perceptual hashing (pHash) + YouTube Data API v3 search (optional).
"""
from __future__ import annotations

import io
import os
import time
from typing import Any

import imagehash
import requests
import cv2
import numpy as np
from PIL import Image


def frame_phash_pil(rgb_image: Image.Image) -> imagehash.ImageHash:
    return imagehash.phash(rgb_image, hash_size=16)


def hamming(a: imagehash.ImageHash, b: imagehash.ImageHash) -> int:
    return a - b


def phash_from_bytes(data: bytes) -> imagehash.ImageHash:
    im = Image.open(io.BytesIO(data)).convert("RGB")
    return frame_phash_pil(im)


def compare_to_stored(stored_hex_list: list[str], suspect: imagehash.ImageHash) -> tuple[int, float]:
    """Return (min_hamming, confidence 0-100) — lower Hamming = more similar."""
    if not stored_hex_list:
        return 256, 0.0
    best = 256
    for h in stored_hex_list:
        try:
            ref = imagehash.hex_to_hash(h)
        except Exception:
            continue
        d = hamming(ref, suspect)
        if d < best:
            best = d
    # 256-bit hash: map distance to confidence (tunable)
    max_bits = 16 * 16  # 256
    conf = max(0.0, min(100.0, (1.0 - best / max_bits) * 100))
    return best, conf

def action_aware_sample_video(path: str, max_samples: int = 5) -> tuple[list[str], list[float]]:
    """
    Computes frame differences to find motion spikes, then samples
    pHashes at the peak action frames.
    Returns (hashes, motion_curve).
    """
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        return [], []
    
    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    
    motion_curve = []
    prev_gray = None
    frames = []
    
    idx = 0
    # Read video and track motion
    while True:
        ok, frame = cap.read()
        if not ok: break
        
        # Resize slightly for faster processing
        small = cv2.resize(frame, (320, 240))
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        
        if prev_gray is not None:
            diff = cv2.absdiff(gray, prev_gray)
            motion_curve.append(float(np.mean(diff)))
        else:
            motion_curve.append(0.0)
            
        prev_gray = gray
        frames.append(frame)
        idx += 1
        # Limit to 3 mins to save memory
        if idx > fps * 180: break

    cap.release()

    if not frames:
        return [], []

    # Find peaks for sampling
    peaks = []
    motion_sorted_indices = np.argsort(motion_curve)[::-1]
    
    min_dist = int(fps * 1.5) # Force 1.5s separation between hashes
    for i in motion_sorted_indices:
        if len(peaks) >= max_samples:
            break
        if not any(abs(i - p) < min_dist for p in peaks):
            peaks.append(int(i))
            
    if len(peaks) < max_samples:
        step = max(1, len(frames) // max_samples)
        for i in range(0, len(frames), step):
            if len(peaks) >= max_samples:
                break
            if i not in peaks:
                peaks.append(i)
                
    peaks.sort()
    
    hashes = []
    for p in peaks:
        rgb = cv2.cvtColor(frames[p], cv2.COLOR_BGR2RGB)
        pil = Image.fromarray(rgb)
        h = frame_phash_pil(pil)
        hashes.append(str(h))
        
    return hashes, motion_curve


def youtube_search(
    api_key: str,
    query: str,
    max_results: int = 10,
) -> list[dict[str, Any]]:
    url = "https://www.googleapis.com/youtube/v3/search"
    params = {
        "part": "snippet",
        "q": query,
        "type": "video",
        "maxResults": max_results,
        "key": api_key,
    }
    r = requests.get(url, params=params, timeout=30)
    r.raise_for_status()
    data = r.json()
    items = data.get("items", [])
    out = []
    for it in items:
        vid = it.get("id", {}).get("videoId")
        sn = it.get("snippet", {})
        out.append(
            {
                "video_id": vid,
                "title": sn.get("title", ""),
                "description": sn.get("description", ""),
                "channel_title": sn.get("channelTitle", ""),
                "published_at": sn.get("publishedAt", ""),
            }
        )
    return out


def fetch_thumbnail_phash(video_id: str) -> imagehash.ImageHash | None:
    for qual in ("maxresdefault", "hqdefault", "mqdefault", "default"):
        url = f"https://img.youtube.com/vi/{video_id}/{qual}.jpg"
        try:
            r = requests.get(url, timeout=15)
            if r.status_code == 200 and len(r.content) > 1000:
                return phash_from_bytes(r.content)
        except requests.RequestException:
            continue
    return None


def run_detection_against_content(
    content_row: dict[str, Any],
    api_key: str | None,
    search_query: str,
) -> list[dict[str, Any]]:
    """Search YouTube and score thumbnails vs stored pHashes (5 samples)."""
    phashes: list[str] = content_row.get("phashes") or []
    if not api_key:
        return [
            {
                "error": "YOUTUBE_API_KEY not set",
                "matches": [],
            }
        ]
    results = youtube_search(api_key, search_query)
    detections = []
    now = time.time()
    for v in results:
        vid = v.get("video_id")
        if not vid:
            continue
        sus = fetch_thumbnail_phash(vid)
        if sus is None:
            continue
        h_min, conf = compare_to_stored(phashes, sus)
        detections.append(
            {
                "platform": "youtube",
                "video_id": vid,
                "title": v.get("title"),
                "url": f"https://www.youtube.com/watch?v={vid}",
                "confidence": round(conf, 2),
                "hamming_min": h_min,
                "flag_review": conf >= 85.0,
                "timestamp_note": "thumbnail vs keyframe pHashes; full video would refine overlap",
            }
        )
    return detections
