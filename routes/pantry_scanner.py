import json
import os
import base64
from flask import Blueprint, request, jsonify
import anthropic
from db.connection import get_supabase
from db.pantry import upsert_pantry_items
from engine.language_middleware import inject_language, SUPPORTED_LANGUAGES
from middleware.auth import require_auth, get_authenticated_user_id, verify_family_ownership

scanner_bp = Blueprint("pantry_scanner", __name__)

client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY", ""))

MAX_FILE_SIZE = 5 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}


def _load_scanner_prompt():
    try:
        with open("prompts/pantry_scanner_system.txt", "r") as f:
            return f.read()
    except Exception:
        return "You are an Indian kitchen ingredient scanner. Identify food items in the image."


@scanner_bp.route("/api/scan-pantry", methods=["POST"])
@require_auth
def scan_pantry():
    language = request.form.get("language", "en")
    user_id = get_authenticated_user_id()
    family_id = request.form.get("family_id")

    if family_id and not verify_family_ownership(family_id):
        return jsonify({"error": "Access denied"}), 403

    if "image" not in request.files:
        return jsonify({"error": "No image file provided. Use key 'image' in multipart form."}), 400

    file = request.files["image"]

    if file.content_type not in ALLOWED_TYPES:
        return jsonify({"error": f"Unsupported image type: {file.content_type}. Use JPEG, PNG, or WebP."}), 400

    image_data = file.read()
    if len(image_data) > MAX_FILE_SIZE:
        return jsonify({"error": "Image too large. Maximum 5MB."}), 400

    b64_image = base64.b64encode(image_data).decode("utf-8")
    media_type = file.content_type
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")

    system_prompt = _load_scanner_prompt()
    system_prompt = inject_language(system_prompt, language)

    try:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=2000,
            system=system_prompt,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": media_type,
                                "data": b64_image,
                            },
                        },
                        {
                            "type": "text",
                            "text": f"Identify all food items in this image. Respond in {lang_name}. Return ONLY JSON.",
                        },
                    ],
                }
            ],
        )

        raw = response.content[0].text.strip().replace("```json", "").replace("```", "").strip()

        try:
            scan_result = json.loads(raw)
        except json.JSONDecodeError:
            scan_result = {"items_detected": [], "error": "Could not parse scan results", "raw": raw[:300]}

    except anthropic.BadRequestError as e:
        return jsonify({"error": f"Image could not be processed: {str(e)}"}), 400
    except Exception as e:
        return jsonify({"error": f"Scan failed: {str(e)}"}), 500

    if family_id and scan_result.get("items_detected"):
        try:
            upsert_pantry_items(family_id, scan_result["items_detected"])
        except Exception as e:
            print(f"[Scanner] Warning: Could not save pantry items: {e}")

    return jsonify(scan_result)


@scanner_bp.route("/api/nutrition/food-scan", methods=["POST"])
def food_nutrition_scan():
    data = request.get_json() or {}
    image_b64 = data.get("imageBase64", "")
    mime_type = data.get("mimeType", "image/jpeg")

    if not image_b64:
        return jsonify({"error": "imageBase64 is required"}), 400

    if len(image_b64) > 8 * 1024 * 1024:
        return jsonify({"error": "Image too large. Maximum 6MB."}), 400

    prompt = """You are an expert Indian nutrition analyst examining a food photo.

Identify ALL visible food items. For each item, estimate:
- Food name (use common Indian names: "Dal Tadka", "Phulka", "Sabzi", etc.)
- Approximate serving as visible in photo
- Calories (kcal), Protein (g), Carbs (g), Fat (g)

Return ONLY this JSON structure — no markdown, no extra text:
{
  "items": [
    {
      "name": "Dal Tadka",
      "serving": "1 katori (150ml)",
      "calories": 180,
      "protein_g": 9,
      "carbs_g": 25,
      "fat_g": 5,
      "icmr_gi": "low"
    }
  ],
  "total": {
    "calories": 330,
    "protein_g": 14,
    "carbs_g": 55,
    "fat_g": 7
  },
  "meal_type_guess": "lunch",
  "confidence": "high"
}

If you cannot identify the food clearly, return:
{"items": [], "total": {"calories": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0}, "confidence": "low", "note": "Could not identify food items clearly"}
"""

    try:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1500,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": mime_type,
                                "data": image_b64,
                            },
                        },
                        {"type": "text", "text": prompt},
                    ],
                }
            ],
        )
        raw = response.content[0].text.strip()
        raw = raw.replace("```json", "").replace("```", "").strip()
        try:
            result = json.loads(raw)
        except json.JSONDecodeError:
            last = raw.rfind("}")
            if last > 0:
                try:
                    result = json.loads(raw[: last + 1])
                except Exception:
                    result = {"items": [], "total": {}, "confidence": "low", "raw": raw[:200]}
            else:
                result = {"items": [], "total": {}, "confidence": "low", "raw": raw[:200]}

    except anthropic.BadRequestError as e:
        return jsonify({"error": f"Image could not be processed: {str(e)}"}), 400
    except Exception as e:
        return jsonify({"error": f"Food scan failed: {str(e)}"}), 500

    return jsonify(result)
