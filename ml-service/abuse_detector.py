"""
abuse_detector.py — Standalone Flask service for real-time toxic message detection.
Runs on port 5001 (separate from the existing FastAPI ML service on port 8000).

Endpoints:
  GET  /health    — service + model status
  POST /detect    — { "text": "..." } → { "is_toxic", "score", "bad_word", "method" }

Strategy:
  1. Try Toxic-BERT (unitary/toxic-bert) transformer model first.
  2. If model not loaded or inference errors → keyword fallback from bad_words.txt.
"""

import os
import re
import time
import logging
from pathlib import Path

from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

# ─── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("abuse_detector")

# ─── App setup ────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)

PORT = int(os.getenv("ABUSE_PORT", 5001))
MODEL_NAME = os.getenv("ABUSE_MODEL", "unitary/toxic-bert")
TOXIC_THRESHOLD = float(os.getenv("ABUSE_THRESHOLD", "0.4"))

# ─── Bad-words keyword list ────────────────────────────────────────────────────
BAD_WORDS_FILE = Path(__file__).parent / "bad_words.txt"

def load_bad_words() -> list[str]:
    try:
        with open(BAD_WORDS_FILE, "r", encoding="utf-8") as f:
            words = [line.strip().lower() for line in f if line.strip() and not line.startswith("#")]
        logger.info(f"Loaded {len(words)} bad words from {BAD_WORDS_FILE}")
        return words
    except FileNotFoundError:
        logger.warning(f"bad_words.txt not found at {BAD_WORDS_FILE}")
        return []

BAD_WORDS: list[str] = load_bad_words()
for required in ["stupid", "idiot", "dumb", "fool", "useless"]:
    if required not in BAD_WORDS:
        BAD_WORDS.append(required)

def keyword_detect(text: str) -> tuple[bool, str | None]:
    """
    Returns (is_toxic, matched_word | None) using keyword list.
    Uses whole-word matching to avoid false positives (e.g. 'class' → not 'ass').
    """
    normalized = text.lower()
    for word in BAD_WORDS:
        pattern = r'\b' + re.escape(word) + r'\b'
        if re.search(pattern, normalized):
            return True, word
    return False, None

# ─── Load Toxic-BERT ──────────────────────────────────────────────────────────
classifier = None
model_status = "loading"

def load_model():
    global classifier, model_status
    try:
        from transformers import pipeline
        logger.info(f"Loading model: {MODEL_NAME} ...")
        classifier = pipeline(
            "text-classification",
            model=MODEL_NAME,
            truncation=True,
            max_length=512,
        )
        model_status = "ready"
        logger.info("Toxic-BERT model loaded successfully.")
    except Exception as e:
        model_status = f"failed: {str(e)}"
        logger.error(f"Failed to load model: {e}")
        logger.warning("Will use keyword-based detection as fallback.")

# Load model in background thread so Flask starts immediately
import threading
threading.Thread(target=load_model, daemon=True).start()

# ─── Routes ───────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return jsonify({
        "status": "ok",
        "model": MODEL_NAME,
        "model_status": model_status,
        "keyword_count": len(BAD_WORDS),
    })


@app.post("/detect")
def detect():
    """
    Input:  { "text": "some message text" }
    Output: {
        "is_toxic": bool,
        "score": float (0.0 – 1.0),
        "bad_word": str | null,
        "method": "model" | "keyword"
    }
    """
    data = request.get_json(silent=True)
    if not data or "text" not in data:
        return jsonify({"error": "Request body must contain a 'text' field"}), 400

    text: str = str(data["text"]).strip()
    if not text:
        return jsonify({"toxic": False, "confidence": 0.0, "bad_word": None, "method": "keyword"})

    start = time.time()

    # ── 1. Try transformer model ──────────────────────────────────────────────
    if classifier is not None:
        try:
            results = classifier(text, top_k=None)
            elapsed_ms = (time.time() - start) * 1000

            preds = results[0] if isinstance(results[0], list) else results
            
            max_toxic_score = 0.0
            for pred in preds:
                if pred["label"].lower() in ["toxic", "severe_toxic", "obscene", "threat", "insult", "identity_hate"]:
                    if pred["score"] > max_toxic_score:
                        max_toxic_score = float(pred["score"])

            score: float = round(max_toxic_score, 4)
            kw_toxic, kw_match = keyword_detect(text)
            score_toxic = score > TOXIC_THRESHOLD
            is_toxic = score_toxic or kw_toxic
            bad_word = kw_match if kw_toxic else None

            logger.info(
                f"[MODEL] text={text[:60]!r} | max_toxic_score={score:.3f} "
                f"threshold={TOXIC_THRESHOLD} score_toxic={score_toxic} "
                f"keyword_toxic={kw_toxic} toxic={is_toxic} elapsed={elapsed_ms:.1f}ms"
            )

            return jsonify({
                "toxic": is_toxic,
                "confidence": score,
                "bad_word": bad_word,
                "method": "model",
            })

        except Exception as e:
            logger.error(f"Model inference error, falling back to keywords: {e}")

    # ── 2. Keyword fallback ───────────────────────────────────────────────────
    is_toxic, bad_word = keyword_detect(text)
    score = 1.0 if is_toxic else 0.0

    logger.info(
        f"[KEYWORD] text={text[:60]!r} | toxic={is_toxic} bad_word={bad_word!r}"
    )

    return jsonify({
        "toxic": is_toxic,
        "confidence": score,
        "bad_word": bad_word,
        "method": "keyword",
    })


# ─── Entry point ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    logger.info(f"Starting Abuse Detector Flask service on port {PORT}")
    app.run(host="0.0.0.0", port=PORT, debug=False)
