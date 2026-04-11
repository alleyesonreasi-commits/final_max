import os
import requests as http_requests
from flask import Blueprint, request, jsonify
from middleware.auth import require_auth

voice_bp = Blueprint("voice", __name__)

SARVAM_KEY = os.environ.get("SARVAM_API_KEY", "")
SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text-translate"
SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech"

SUPPORTED_LANGS = [
    "hi-IN", "bn-IN", "ta-IN", "te-IN", "mr-IN",
    "gu-IN", "kn-IN", "ml-IN", "pa-IN", "or-IN", "en-IN"
]


@voice_bp.route("/api/voice/stt", methods=["POST"])
@require_auth
def speech_to_text():
    if not SARVAM_KEY:
        return jsonify({
            "transcript": "",
            "language_code": "en-IN",
            "error": "SARVAM_API_KEY not configured. Add it in Replit Secrets."
        }), 200

    if "audio" not in request.files:
        return jsonify({"error": "No audio file. Use multipart form key 'audio'."}), 400

    audio_file = request.files["audio"]
    language = request.form.get("language", "unknown")

    form_data = {
        "model": (None, "saarika:v2"),
        "language_code": (None, language if language in SUPPORTED_LANGS else "unknown"),
    }

    files = {
        "file": ("recording.webm", audio_file.read(), audio_file.content_type or "audio/webm"),
    }

    try:
        resp = http_requests.post(
            SARVAM_STT_URL,
            headers={"api-subscription-key": SARVAM_KEY},
            data=form_data,
            files=files,
            timeout=30,
        )
        data = resp.json()
        if not resp.ok:
            return jsonify({"error": data.get("message", "Sarvam STT failed"), "transcript": ""}), 200
        return jsonify({
            "transcript": data.get("transcript", ""),
            "language_code": data.get("language_code", "en-IN"),
        })
    except Exception as e:
        return jsonify({"transcript": "", "language_code": "en-IN", "error": str(e)}), 200


@voice_bp.route("/api/voice/tts", methods=["POST"])
@require_auth
def text_to_speech():
    if not SARVAM_KEY:
        return jsonify({
            "audio": None,
            "error": "SARVAM_API_KEY not configured. Add it in Replit Secrets."
        }), 200

    data = request.get_json() or {}
    text = (data.get("text") or "").strip()
    language_code = data.get("language_code", "en-IN")

    if not text:
        return jsonify({"error": "text is required"}), 400

    target_lang = language_code if language_code in SUPPORTED_LANGS else "en-IN"
    truncated = text[:500]

    payload = {
        "inputs": [truncated],
        "target_language_code": target_lang,
        "speaker": "anushka",
        "pitch": 0,
        "pace": 1.0,
        "loudness": 1.5,
        "speech_sample_rate": 22050,
        "enable_preprocessing": True,
        "model": "bulbul:v2",
    }

    try:
        resp = http_requests.post(
            SARVAM_TTS_URL,
            headers={"api-subscription-key": SARVAM_KEY, "Content-Type": "application/json"},
            json=payload,
            timeout=30,
        )
        result = resp.json()
        if not resp.ok:
            return jsonify({"audio": None, "error": result.get("message", "TTS failed")}), 200
        return jsonify({"audio": result.get("audios", [None])[0]})
    except Exception as e:
        return jsonify({"audio": None, "error": str(e)}), 200
