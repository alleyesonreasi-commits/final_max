import json
import os
from datetime import date
from flask import Blueprint, request, jsonify
import anthropic
from db.connection import get_supabase
from db.members import get_member_by_id
from db.consumption import get_todays_summary
from engine.language_middleware import inject_language, SUPPORTED_LANGUAGES
from engine.vrat_engine import get_active_vrat
from middleware.auth import require_auth, get_authenticated_user_id, verify_member_ownership

feed_bp = Blueprint("daily_feed", __name__)

client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY", ""))


@feed_bp.route("/api/daily-feed", methods=["GET"])
@require_auth
def get_daily_feed():
    user_id = get_authenticated_user_id()
    member_id = request.args.get("member_id")
    language = request.args.get("language", "en")
    today = date.today().isoformat()

    if not all([user_id, member_id]):
        return jsonify({"error": "Authentication and member_id are required"}), 400

    if not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403

    supabase = get_supabase()
    member = get_member_by_id(member_id) or {}

    plan_res = (
        supabase.table("meal_plans")
        .select("id, days, harmony_score")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )

    if not plan_res.data:
        return jsonify({"error": "No active meal plan. Please generate your weekly plan first."}), 404

    plan = plan_res.data[0]
    plan_id = plan["id"]
    today_day = _find_today(plan["days"])

    if not today_day:
        return jsonify({"error": f"No meals planned for today ({today}). Check your meal plan."}), 404

    today_meals = today_day.get("meals", {})
    daily_target = member.get("daily_calorie_target", 2000)

    try:
        active_vrat = get_active_vrat(user_id, member_id, today)
    except Exception as e:
        print(f"[Feed] Warning: Vrat lookup failed: {e}")
        active_vrat = None

    is_school_day = date.today().weekday() < 5
    tiffin_needed = member.get("tiffin_needed", "no")
    needs_tiffin = tiffin_needed not in ("no", "No", "", None) and is_school_day
    tiffin_lunch = today_meals.get("tiffin") if needs_tiffin else None

    consumption_summary = get_todays_summary("", member_id, today)
    consumed_so_far = 0
    for slot_data in consumption_summary.values():
        if slot_data.get("status") in ("eaten", "altered", "off_plan"):
            consumed_so_far += (slot_data.get("actual_kcal") or slot_data.get("planned_kcal") or 0)
    remaining_kcal = max(0, daily_target - consumed_so_far)

    slots_to_generate = []
    for slot_name in ["breakfast", "lunch", "dinner"]:
        meal = today_meals.get(slot_name)
        if meal and meal.get("recipeName") and meal["recipeName"] != "Eating Out":
            slot_status = consumption_summary.get(slot_name, {}).get("status", "planned")
            slots_to_generate.append({"slot": slot_name, "meal": meal, "status": slot_status})

    conditions = member.get("health_conditions") or []
    dietary_type = member.get("dietary_type", "mixed")
    member_name = member.get("name", "User")
    allergies = member.get("allergies") or []
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")

    prompt = f"""You are a helpful Indian cooking guide. Generate detailed cooking cards for today's meals.

MEMBER: {member_name} | Diet: {dietary_type} | Conditions: {', '.join(conditions) or 'None'}
Allergies: {', '.join(allergies) or 'None'}
TODAY'S DATE: {today} ({date.today().strftime('%A')})
DAILY CALORIE TARGET: {daily_target}
CONSUMED SO FAR: {consumed_so_far} kcal
REMAINING: {remaining_kcal} kcal
ACTIVE VRAT: {active_vrat.get('vrat_type', 'None') if active_vrat else 'None'}
RESPONSE LANGUAGE: {lang_name} (text values only; JSON keys stay English)

TODAY'S ASSIGNED MEALS:
{json.dumps([{
    'slot': s['slot'],
    'recipe': s['meal'].get('recipeName'),
    'planned_kcal': s['meal'].get('estimated_kcal', '?'),
    'icmr_gi': s['meal'].get('icmr_gi', '?'),
    'status': s['status'],
    'member_note': (s['meal'].get('member_plates') or {{}}).get(member_name, {{}}).get('modifications', [])
} for s in slots_to_generate], indent=2)}

Return this exact JSON:
{{
  "date": "{today}",
  "day_name": "{date.today().strftime('%A')}",
  "member": "{member_name}",
  "daily_target_kcal": {daily_target},
  "consumed_so_far": {consumed_so_far},
  "remaining_kcal": {remaining_kcal},
  "vrat_active": {"'" + active_vrat.get('vrat_type', '') + "'" if active_vrat else "null"},
  "meals": {{
    "breakfast": {{
      "recipe_name": "...",
      "status": "planned",
      "planned_kcal": 0,
      "macros": {{"protein_g": 0, "carbs_g": 0, "fat_g": 0}},
      "prep_time_mins": 0,
      "icmr_gi_category": "low",
      "member_specific_note": "...",
      "health_benefit": "...",
      "best_eaten_by": "9:00 AM",
      "ingredients": [],
      "steps": [
        {{"step_number": 1, "instruction": "...", "duration_mins": 2, "technique_tip": "..."}}
      ],
      "clinical_note": "",
      "medication_timing_reminder": ""
    }},
    "lunch": {{...same structure...}},
    "dinner": {{...same structure...}}
  }},
  "tiffin_box": null,
  "day_nutrition_summary": {{
    "total_planned_kcal": 0,
    "total_protein_g": 0,
    "icmr_notes": ["..."],
    "motivation_message": "..."
  }}
}}

Return ONLY valid JSON. No markdown."""

    prompt = inject_language(prompt, language)

    try:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=3000,
            messages=[{"role": "user", "content": prompt}],
        )
        raw_text = response.content[0].text.strip()
        clean_text = raw_text.replace("```json", "").replace("```", "").strip()

        try:
            feed_data = json.loads(clean_text)
        except json.JSONDecodeError as e:
            return jsonify({"error": f"Could not parse feed data: {str(e)}", "raw": clean_text[:500]}), 500

    except Exception as e:
        return jsonify({"error": f"Feed generation failed: {str(e)}"}), 500

    if needs_tiffin and tiffin_lunch:
        try:
            from engine.tiffin_optimizer import generate_tiffin_card
            tiffin_card = generate_tiffin_card(tiffin_lunch, member, language, client)
            feed_data["tiffin_box"] = tiffin_card
        except Exception as e:
            print(f"[Feed] Warning: Tiffin card generation failed: {e}")

    return jsonify(feed_data)


def _find_today(days: list) -> dict:
    today_name = date.today().strftime("%A")
    today_iso = date.today().isoformat()
    for day in days:
        if day.get("dayName") == today_name or day.get("date") == today_iso:
            return day
    return {}
