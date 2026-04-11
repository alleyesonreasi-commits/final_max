import json
import os
from datetime import date
from flask import Blueprint, request, jsonify
from db.connection import get_supabase
from db.members import get_member_by_id, get_family_by_user_id
from db.consumption import build_live_context_block
from engine.language_middleware import inject_language, SUPPORTED_LANGUAGES, detect_language_from_text
from engine.ai_client import generate_text
from middleware.auth import require_auth, get_authenticated_user_id, verify_member_ownership


chat_bp = Blueprint("chat", __name__)


def _load_system_prompt():
    try:
        with open("prompts/nutritionist_system.txt", "r") as f:
            return f.read()
    except Exception:
        return "You are Poshan Mitra, an Indian clinical nutritionist AI assistant."


@chat_bp.route("/api/chat/message", methods=["POST"])
@require_auth
def send_message():
    data = request.get_json() or {}
    user_id = get_authenticated_user_id()
    member_id = data.get("member_id")
    message = data.get("message", "").strip()
    language = data.get("language", "en")
    conversation_id = data.get("conversation_id")

    if not all([user_id, message]):
        return jsonify({"error": "Authentication and message are required"}), 400

    if member_id and not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403

    member = get_member_by_id(member_id) if member_id else {}
    family = get_family_by_user_id(user_id) or {}

    if not language or language == "auto":
        language = detect_language_from_text(message)

    lang_name = SUPPORTED_LANGUAGES.get(language, "English")

    member_context = ""
    if member:
        conditions = member.get("health_conditions") or []
        allergies = member.get("allergies") or []
        medications = member.get("medications", "")
        member_context = f"""
CURRENT MEMBER CONTEXT:
  Name: {member.get('name', 'User')}
  Age: {member.get('age', '?')}
  Gender: {member.get('gender', '?')}
  Dietary Type: {member.get('dietary_type', 'mixed')}
  Health Conditions: {', '.join(conditions) if conditions else 'None'}
  Allergies: {', '.join(allergies) if allergies else 'None'}
  Medications: {medications or 'None'}
  Primary Goal: {member.get('primary_goal', 'maintain')}
  Daily Calorie Target: {member.get('daily_calorie_target', 2000)} kcal
"""

    family_context = ""
    if family:
        family_context = f"""
FAMILY CONTEXT:
  Region: {family.get('state_region', '?')}
  Language Preference: {family.get('language_preference', 'English')}
  Dietary Baseline: {family.get('household_dietary_baseline', 'mixed')}
"""

    live_context = ""
    if member_id and member:
        daily_target = int(member.get("daily_calorie_target") or 2000)
        live_context = build_live_context_block(member_id, member.get("name", "User"), daily_target)

    system_prompt = _load_system_prompt()
    if "{LIVE_CONTEXT_BLOCK}" in system_prompt:
        system_prompt = system_prompt.replace("{LIVE_CONTEXT_BLOCK}", live_context)
    else:
        system_prompt += "\n" + live_context
    system_prompt += member_context + family_context
    system_prompt = inject_language(system_prompt, language)

    supabase = get_supabase()
    family = get_family_by_user_id(user_id)
    family_id = family["id"] if family else None

    chat_history = []
    if family_id:
        try:
            hist_res = (
                supabase.table("chat_messages")
                .select("role, content")
                .eq("family_id", family_id)
                .order("created_at", desc=False)
                .limit(20)
                .execute()
            )
            chat_history = hist_res.data or []
        except Exception as e:
            print(f"[Chat] Warning: Could not load chat history: {e}")

    messages = []
    for msg in chat_history[-10:]:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": message})

    try:
        reply = generate_text(
            prompt=None,
            max_tokens=600,
            system_prompt=system_prompt,
            messages=messages,
        )
    except Exception as e:
        return jsonify({"error": f"Chat failed: {str(e)}"}), 500

    needs_rebalance = "||REBALANCE||" in reply
    if needs_rebalance:
        reply = reply.replace("||REBALANCE||", "")

    lang_code = f"{language}-IN" if len(language) == 2 else language

    if family_id:
        try:
            supabase.table("chat_messages").insert([
                {
                    "family_id": family_id,
                    "user_id": user_id,
                    "role": "user",
                    "content": message,
                    "language_code": lang_code,
                },
                {
                    "family_id": family_id,
                    "user_id": user_id,
                    "role": "assistant",
                    "content": reply,
                    "language_code": lang_code,
                },
            ]).execute()
        except Exception as e:
            print(f"[Chat] Warning: Could not save chat messages: {e}")

    result = {
        "reply": reply,
        "language_detected": language,
        "trigger_rebalance": needs_rebalance,
    }

    return jsonify(result)
