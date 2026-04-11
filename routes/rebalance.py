import json
import os
from datetime import date
from flask import Blueprint, request, jsonify
import anthropic
from db.connection import get_supabase
from db.members import get_member_by_id
from db.meal_plans import get_today_meals
from engine.rebalancer import (
    NutritionalRebalancer, MealSlot, SlotStatus,
    build_rebalance_ai_prompt,
)
from engine.language_middleware import inject_language
from middleware.auth import require_auth, get_authenticated_user_id, verify_member_ownership

rebalance_bp = Blueprint("rebalance", __name__)

client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY", ""))

STATUS_MAP = {
    "eaten": SlotStatus.EATEN,
    "skipped": SlotStatus.SKIPPED,
    "altered": SlotStatus.ALTERED,
    "off_plan": SlotStatus.OFF_PLAN,
    "planned": SlotStatus.PLANNED,
}


@rebalance_bp.route("/api/rebalance/log-and-adjust", methods=["POST"])
@require_auth
def log_and_adjust():
    data = request.get_json() or {}
    user_id = get_authenticated_user_id()
    member_id = data.get("member_id")
    slot = data.get("slot")
    new_status = data.get("new_status", "eaten")
    actual_food = data.get("actual_food")
    actual_kcal = data.get("actual_kcal")
    language = data.get("language", "en")

    if not all([user_id, member_id, slot]):
        return jsonify({"error": "member_id and slot are required"}), 400

    if not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403

    member = get_member_by_id(member_id) or {}
    if not member:
        return jsonify({"error": "Member not found"}), 404

    family_id = member.get("family_id")

    today_data = get_today_meals(family_id)
    if not today_data or not today_data.get("day"):
        return jsonify({"error": "No meal plan for today"}), 404

    today_meals = today_data["day"].get("meals", {})
    daily_target = int(member.get("daily_calorie_target") or 2000)

    supabase = get_supabase()
    today_str = date.today().isoformat()
    try:
        consumption_res = (
            supabase.table("daily_consumption")
            .select("*")
            .eq("member_id", member_id)
            .eq("date", today_str)
            .execute()
        )
        existing_logs = {row["slot"]: row for row in (consumption_res.data or [])}
    except Exception as e:
        print(f"[Rebalance] Warning: Could not fetch consumption logs: {e}")
        existing_logs = {}

    log_record = {
        "member_id": member_id,
        "family_id": family_id,
        "meal_plan_id": today_data.get("plan_id"),
        "date": today_str,
        "slot": slot,
        "status": new_status,
        "planned_recipe": (today_meals.get(slot) or {}).get("recipeName", ""),
        "actual_food": actual_food,
        "planned_kcal": (today_meals.get(slot) or {}).get("estimated_kcal", 0),
        "actual_kcal": actual_kcal,
    }
    try:
        supabase.table("daily_consumption").upsert(log_record).execute()
    except Exception as e:
        print(f"[Rebalance] Warning: Could not save consumption log: {e}")

    existing_logs[slot] = log_record

    slots = []
    for slot_name in ["breakfast", "morning_snack", "lunch", "evening_snack", "dinner"]:
        meal = today_meals.get(slot_name, {})
        if not meal:
            continue

        planned_kcal = int(meal.get("estimated_kcal") or 0)
        if not planned_kcal:
            continue

        log = existing_logs.get(slot_name, {})
        status_str = log.get("status", "planned")
        status = STATUS_MAP.get(status_str, SlotStatus.PLANNED)

        ms = MealSlot(
            slot_id=slot_name,
            recipe_name=meal.get("recipeName", "Unknown"),
            planned_kcal=planned_kcal,
            status=status,
            actual_kcal=log.get("actual_kcal"),
            actual_food=log.get("actual_food"),
        )
        slots.append(ms)

    rebalancer = NutritionalRebalancer(member, daily_target)
    result = rebalancer.rebalance(slots)

    remaining_slots = [s for s in slots if s.status == SlotStatus.PLANNED]

    if remaining_slots and result.get("remaining_budget", 0) != daily_target:
        try:
            ai_prompt = build_rebalance_ai_prompt(result, remaining_slots, member, language)
            ai_prompt = inject_language(ai_prompt, language)

            response = client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=1000,
                messages=[{"role": "user", "content": ai_prompt}],
            )
            raw = response.content[0].text.strip().replace("```json", "").replace("```", "").strip()
            try:
                suggestions = json.loads(raw)
                result["ai_suggestions"] = suggestions
            except json.JSONDecodeError:
                result["ai_suggestions"] = {"raw": raw[:300]}
        except Exception as e:
            result["ai_suggestions"] = {"error": str(e)}

    return jsonify(result)
