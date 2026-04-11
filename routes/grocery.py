from flask import Blueprint, request, jsonify
from db.connection import get_supabase
from engine.grocery_extractor import extract_grocery_list
from middleware.auth import require_auth, get_authenticated_user_id

grocery_bp = Blueprint("grocery", __name__)


@grocery_bp.route("/api/grocery/perishables", methods=["GET"])
@require_auth
def get_perishables():
    user_id = get_authenticated_user_id()
    meal_plan_id = request.args.get("meal_plan_id")
    member_name = request.args.get("member_name")
    force_refresh = request.args.get("force_refresh", "false").lower() == "true"

    if not all([user_id, meal_plan_id]):
        return jsonify({"error": "user_id and meal_plan_id required"}), 400

    supabase = get_supabase()

    if not force_refresh:
        try:
            cached = (
                supabase.table("grocery_lists")
                .select("*")
                .eq("meal_plan_id", meal_plan_id)
                .eq("list_type", "perishables")
                .limit(1)
                .execute()
            )
            if cached.data:
                return jsonify({**cached.data[0], "from_cache": True})
        except Exception:
            pass

    plan_res = (
        supabase.table("meal_plans")
        .select("days, user_id, family_id")
        .eq("id", meal_plan_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not plan_res.data:
        return jsonify({"error": "Meal plan not found or access denied"}), 404

    plan = plan_res.data[0]

    result = extract_grocery_list(
        meal_plan_days=plan["days"],
        member_name=member_name,
        for_family=member_name is None,
    )

    try:
        supabase.table("grocery_lists").upsert(
            {
                "user_id": user_id,
                "family_id": plan["family_id"],
                "meal_plan_id": meal_plan_id,
                "list_type": "perishables",
                "items": result["items"],
                "total_cost": result["total_cost_rs"],
            },
            on_conflict="meal_plan_id,list_type",
        ).execute()
    except Exception as e:
        result["save_error"] = str(e)

    result["from_cache"] = False
    return jsonify(result)


@grocery_bp.route("/api/grocery/item-provenance/<item_name>", methods=["GET"])
@require_auth
def item_provenance(item_name: str):
    user_id = get_authenticated_user_id()
    meal_plan_id = request.args.get("meal_plan_id")
    supabase = get_supabase()

    plan_res = (
        supabase.table("meal_plans")
        .select("days")
        .eq("id", meal_plan_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not plan_res.data:
        return jsonify({"error": "Plan not found"}), 404

    item_lower = item_name.lower()
    found_in = []
    for day in plan_res.data[0]["days"]:
        for slot_name, meal in (day.get("meals") or {}).items():
            if not meal:
                continue
            for ing in meal.get("ingredients") or []:
                if item_lower in (ing.get("item") or "").lower():
                    found_in.append({
                        "day": day.get("dayName"),
                        "meal_slot": slot_name,
                        "recipe_name": meal.get("recipeName"),
                        "quantity_used": ing.get("quantity"),
                    })

    return jsonify({
        "ingredient": item_name,
        "found_in_recipes": found_in,
        "recipe_count": len(found_in),
        "message": f"{item_name} is used in {len(found_in)} meal(s) this week",
    })
