"""
Sentinel — Flask API for watermarking, detection, and ledger verification.
"""
from __future__ import annotations

import hashlib
import json
import os
import tempfile
import time
import uuid
from pathlib import Path

import cv2
import numpy as np
from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from PIL import Image
from werkzeug.utils import secure_filename

import blockchain as chain_mod
import db
import detect as detect_mod
import web_3_gateway
import ai_engine
from watermark import combine_extract, embed_metadata_signature, process_video_embed

load_dotenv()

app = Flask(__name__)
CORS(app)

UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_BYTES = 10 * 1024 * 1024  # 10MB demo limit

db.init_db()


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()





def heatmap_base64(frame_a_bgr: np.ndarray, frame_b_bgr: np.ndarray) -> str:
    import base64

    a = cv2.cvtColor(frame_a_bgr, cv2.COLOR_BGR2GRAY)
    b = cv2.cvtColor(frame_b_bgr, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(a, b)
    diff = np.clip(diff.astype(np.float32) * 8.0, 0, 255).astype(np.uint8)
    heat = cv2.applyColorMap(diff, cv2.COLORMAP_JET)
    ok, buf = cv2.imencode(".png", heat)
    if not ok:
        return ""
    return base64.b64encode(buf.tobytes()).decode("ascii")


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "sentinel"})


@app.route("/api/watermark", methods=["POST"])
def watermark():
    if "video" not in request.files:
        return jsonify({"error": "missing video file"}), 400
    f = request.files["video"]
    meta_raw = request.form.get("metadata") or "{}"
    try:
        meta = json.loads(meta_raw)
    except json.JSONDecodeError:
        return jsonify({"error": "invalid metadata JSON"}), 400

    fname = secure_filename(f.filename or "video.mp4")
    if not fname.lower().endswith((".mp4", ".mov", ".webm")):
        return jsonify({"error": "use mp4/mov/webm"}), 400

    content_id = meta.get("content_id") or str(uuid.uuid4())
    tmp_in = UPLOAD_DIR / f"in_{content_id}_{fname}"
    f.save(str(tmp_in))
    size = tmp_in.stat().st_size
    if size > MAX_BYTES:
        tmp_in.unlink(missing_ok=True)
        return jsonify({"error": f"file exceeds {MAX_BYTES // (1024*1024)}MB demo limit"}), 400

    meta_full = {
        "user_id": meta.get("user_id", "anonymous"),
        "timestamp": meta.get("timestamp", int(time.time())),
        "content_id": content_id,
        "device_fingerprint": meta.get("device_fingerprint", "unknown"),
    }
    signature_hex = embed_metadata_signature(meta_full)
    out_name = f"wm_{content_id}.mp4"
    out_path = UPLOAD_DIR / out_name

    cap = cv2.VideoCapture(str(tmp_in))
    if not cap.isOpened():
        tmp_in.unlink(missing_ok=True)
        return jsonify({"error": "could not read video"}), 400

    ok, frame0_orig = cap.read()
    if not ok:
        cap.release()
        tmp_in.unlink(missing_ok=True)
        return jsonify({"error": "empty video"}), 400
    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)

    try:
        sig, info = process_video_embed(cap, str(out_path), meta_full)
    finally:
        cap.release()

    tmp_in.unlink(missing_ok=True)

    # Action-Aware pHash samples on watermarked output
    phashes, motion_curve = detect_mod.action_aware_sample_video(str(out_path), max_samples=5)
    file_hash = file_sha256(out_path)
    verification_hash = hashlib.sha256((file_hash + signature_hex).encode()).hexdigest()

    owner = meta.get("owner") or meta_full["user_id"]
    block = chain_mod.simulate_register(
        file_hash,
        owner,
        {"content_id": content_id, "verification_hash": verification_hash},
    )

    db.insert_content(
        content_id=content_id,
        file_hash=file_hash,
        verification_hash=verification_hash,
        signature_hex=sig,
        owner=owner,
        phashes=phashes,
        created_at=time.time(),
    )

    cap2 = cv2.VideoCapture(str(out_path))
    ok0, frame0_wm = cap2.read()
    cap2.release()
    hm = ""
    if ok0 and frame0_orig is not None and frame0_wm is not None:
        if frame0_orig.shape == frame0_wm.shape:
            hm = heatmap_base64(frame0_orig, frame0_wm)

    return jsonify(
        {
            "content_id": content_id,
            "watermarked_filename": out_name,
            "signature_hex": sig,
            "verification_hash": verification_hash,
            "content_hash_on_chain": file_hash,
            "block": {
                "index": block["index"],
                "timestamp": block["timestamp"],
                "block_hash": block["block_hash"],
            },
            "payload": meta_full,
            "video_info": info,
            "phash_samples": len(phashes),
            "heatmap_base64": hm,
            "motion_curve": motion_curve,
        }
    )

@app.route("/api/protect", methods=["POST"])
def protect_omnimedia():
    meta_raw = request.form.get("metadata") or "{}"
    try:
        meta = json.loads(meta_raw)
    except json.JSONDecodeError:
        meta = {}
        
    content_id = meta.get("content_id") or str(uuid.uuid4())
    owner = meta.get("owner", "anonymous")
    content_type = request.form.get("type", "video")
    
    file_hash = "0"*64
    ai_vector = []
    
    if content_type == "text":
        text_data = request.form.get("text_content", "")
        if not text_data: return jsonify({"error": "No text"}), 400
        file_hash = hashlib.sha256(text_data.encode()).hexdigest()
        ai_vector = ai_engine.ai_core.get_text_embedding(text_data)
        
    elif content_type == "image":
        if "image" not in request.files: return jsonify({"error": "No image"}), 400
        f = request.files["image"]
        img_np = np.frombuffer(f.read(), np.uint8)
        frame = cv2.imdecode(img_np, cv2.IMREAD_COLOR)
        file_hash = hashlib.sha256(img_np).hexdigest()
        ai_vector = ai_engine.ai_core.get_image_embedding(frame)
        
    elif content_type == "video":
        if "video" not in request.files: return jsonify({"error": "No video"}), 400
        # Just use our existing route logic for Video demo purposes
        return watermark()
        
    else:
        return jsonify({"error": "Unknown type"}), 400

    # Web3 Registration
    web3_data = web_3_gateway.register_asset_web3(
        file_hash, owner, {"content_id": content_id, "type": content_type}
    )
    
    db.insert_content(
        content_id=content_id, 
        file_hash=file_hash, 
        verification_hash=file_hash, 
        signature_hex="N/A", 
        owner=owner, 
        phashes=[], 
        created_at=time.time()
    )

    return jsonify({
        "success": True,
        "content_id": content_id,
        "web3_receipt": web3_data,
        "ai_vector_preview": ai_vector[:5] if len(ai_vector)>0 else [],
        "content_hash": file_hash,
        "type": content_type
    })


@app.route("/api/uploads/<path:name>", methods=["GET"])
def get_upload(name):
    return send_from_directory(UPLOAD_DIR, name, as_attachment=True)


@app.route("/api/detect", methods=["POST"])
def detect():
    data = request.get_json(force=True, silent=True) or {}
    content_id = data.get("content_id")
    search_query = data.get("query") or data.get("search_query") or ""
    if not content_id:
        return jsonify({"error": "content_id required"}), 400
    row = db.get_content(content_id)
    if not row:
        return jsonify({"error": "unknown content_id"}), 404
    api_key = os.environ.get("YOUTUBE_API_KEY")
    q = search_query or row.get("content_id", "")
    matches = detect_mod.run_detection_against_content(row, api_key, q)
    if matches and isinstance(matches[0], dict) and matches[0].get("error"):
        return jsonify({"detections": [], "notice": matches[0]["error"]})
    now = time.time()
    for m in matches:
        if m.get("flag_review"):
            db.log_detection(
                content_id=content_id,
                platform=m.get("platform", "youtube"),
                video_id=m.get("video_id", ""),
                title=m.get("title", ""),
                url=m.get("url", ""),
                confidence=float(m.get("confidence", 0)),
                hamming_min=int(m.get("hamming_min", 0)),
                payload=m,
                created_at=now,
            )
    return jsonify({"detections": matches, "content_id": content_id})


@app.route("/api/monitor/detections", methods=["GET"])
def monitor_detections():
    return jsonify({"items": db.list_detections(200)})


@app.route("/api/monitor/content", methods=["GET"])
def monitor_content():
    return jsonify({"items": db.list_content()})


@app.route("/api/monitor/hotspots", methods=["GET"])
def monitor_hotspots():
    """Demo geographic heat for broadcast-style map (simulated)."""
    import random

    rng = random.Random(42)
    cities = [
        ("São Paulo", -23.55, -46.63),
        ("London", 51.51, -0.13),
        ("Los Angeles", 34.05, -118.24),
        ("Mumbai", 19.08, 72.88),
        ("Lagos", 6.52, 3.38),
        ("Berlin", 52.52, 13.41),
    ]
    pts = []
    for name, la, lo in cities:
        pts.append(
            {
                "city": name,
                "lat": la + rng.uniform(-0.4, 0.4),
                "lng": lo + rng.uniform(-0.4, 0.4),
                "intensity": round(rng.uniform(0.35, 1.0), 2),
            }
        )
    return jsonify({"points": pts, "simulated": True})


@app.route("/api/verify", methods=["GET", "POST"])
def verify():
    if request.method == "POST":
        data = request.get_json(force=True, silent=True) or {}
        h = data.get("hash") or data.get("content_hash")
    else:
        h = request.args.get("hash")
    if not h:
        return jsonify({"error": "hash required"}), 400
    block = chain_mod.find_by_content_hash(h)
    if not block:
        return jsonify({"registered": False, "message": "hash not found on ledger"})
    ok, msg = chain_mod.verify_chain()
    return jsonify(
        {
            "registered": True,
            "valid_chain": ok,
            "chain_message": msg,
            "certificate": {
                "block_index": block["index"],
                "timestamp": block["timestamp"],
                "content_hash": block["content_hash"],
                "block_hash": block["block_hash"],
                "owner": block.get("metadata", {}).get("owner"),
                "metadata": block.get("metadata", {}),
            },
        }
    )


@app.route("/api/chain/verify", methods=["GET"])
def chain_verify():
    ok, msg = chain_mod.verify_chain()
    blocks = chain_mod.load_chain()
    return jsonify({"valid": ok, "message": msg, "length": len(blocks)})


@app.route("/api/extract", methods=["POST"])
def extract():
    """Test extraction on an uploaded clip (same session payload must be known for full decode)."""
    if "video" not in request.files:
        return jsonify({"error": "missing video"}), 400
    sig_expected = request.form.get("signature_hex")
    if not sig_expected:
        return jsonify({"error": "signature_hex required"}), 400
    f = request.files["video"]
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".mp4")
    tmp.close()
    f.save(tmp.name)
    cap = cv2.VideoCapture(tmp.name)
    ok, frame = cap.read()
    cap.release()
    try:
        os.unlink(tmp.name)
    except OSError:
        pass
    if not ok:
        return jsonify({"error": "could not read frame"}), 400
    result = combine_extract(frame, sig_expected)
    return jsonify(
        {
            "success": result.success,
            "confidence": result.confidence,
            "bits_matched": result.bits_recovered,
        }
    )


@app.route("/api/enforce/dmca", methods=["POST"])
def dmca_template():
    data = request.get_json(force=True, silent=True) or {}
    content_id = data.get("content_id")
    infringing_url = data.get("url", "")
    row = db.get_content(content_id) if content_id else None
    owner = row.get("owner", "[OWNER]") if row else "[OWNER]"
    work = content_id or "[CONTENT_ID]"
    hashes = f"SHA-256 content: {row.get('file_hash') if row else 'N/A'}; verification: {row.get('verification_hash') if row else 'N/A'}"
    text = f"""DMCA Takedown Notice

Copyright owner: {owner}
Original work identifier: {work}

Infringing URL: {infringing_url}

Evidence:
- Perceptual hash match and/or watermark forensic signature on file.
- Cryptographic proof: {hashes}
- Ledger block reference: verify via Sentinel Verify API with content hash.

I have a good faith belief that use of the material is not authorized.
"""
    return jsonify({"template": text.strip()})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=os.environ.get("FLASK_DEBUG") == "1")
