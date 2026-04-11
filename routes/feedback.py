import json
from flask import Blueprint, request, jsonify
from db.connection import get_supabase
from db.members import get_family_by_user_id
from middleware.auth import require_auth, get_authenticated_user_id

feedback_bp = Blueprint("feedback", __name__)

VALID_TAGS = [
    "too_spicy", "too_bland", "too_heavy", "too_light",
    "loved_it", "kid_refused", "took_too_long", "not_filling",
    "great_taste", "too_oily", "perfect_portion"
]


@feedback_bp.route("/api/meals/feedback", methods=["POST"])
@require_auth
def submit_feedback():
    data = request.get_json() or {}
    user_id = get_authenticated_user_id()

    family_id = data.get("family_id")
    meal_plan_id = data.get("meal_plan_id")

    if family_id:
        family = get_family_by_user_id(user_id)
        if not family or family["id"] != family_id:
            return jsonify({"error": "Access denied"}), 403
    day_index = data.get("day_index")
    day_name = data.get("day_name", "")
    meal_type = data.get("meal_type")
    recipe_name = data.get("recipe_name", "")
    rating = data.get("rating")
    feedback_tags = data.get("feedback_tags", [])

    if not all([family_id, meal_plan_id, meal_type, rating is not None]):
        return jsonify({"error": "family_id, meal_plan_id, meal_type, and rating are required"}), 400

    if not isinstance(rating, (int, float)) or rating < 1 or rating > 5:
        return jsonify({"error": "rating must be between 1 and 5"}), 400

    valid_tags = [t for t in feedback_tags if t in VALID_TAGS]

    supabase = get_supabase()

    payload = {
        "family_id": family_id,
        "meal_plan_id": meal_plan_id,
        "day_index": day_index if day_index is not None else 0,
        "meal_type": meal_type,
        "liked": rating >= 4,
        "rating": int(rating),
    }

    extended_fields = {
        "day_name": day_name,
        "recipe_name": recipe_name,
        "feedback_tags": valid_tags,
    }

    full_payload = {**payload, **extended_fields}

    try:
        res = supabase.table("meal_feedback").upsert(
            full_payload,
            on_conflict="family_id,meal_plan_id,day_index,meal_type"
        ).execute()
        saved = res.data[0] if res.data else full_payload
        return jsonify({"ok": True, "feedback": saved})
    except Exception as e:
        if "does not exist" in str(e):
            try:
                res = supabase.table("meal_feedback").upsert(
                    payload,
                    on_conflict="family_id,meal_plan_id,day_index,meal_type"
                ).execute()
                saved = res.data[0] if res.data else payload
                saved["_note"] = "Extended columns not available. Run migration_g9_feedback_columns.sql in Supabase."
                return jsonify({"ok": True, "feedback": saved})
            except Exception as e2:
                return jsonify({"error": f"Could not save feedback: {str(e2)}"}), 500
        return jsonify({"error": f"Could not save feedback: {str(e)}"}), 500


@feedback_bp.route("/api/meals/preference-profile", methods=["GET"])
@require_auth
def get_preference_profile():
    user_id = get_authenticated_user_id()
    family_id = request.args.get("familyId")

    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"error": "Family not found"}), 404

    if family_id and family["id"] != family_id:
        return jsonify({"error": "Access denied"}), 403
    family_id = family["id"]

    supabase = get_supabase()

    try:
        res = supabase.table("meal_feedback").select("*").eq("family_id", family_id).execute()
        rows = res.data or []
    except Exception as e:
        if "does not exist" in str(e):
            try:
                res = supabase.table("meal_feedback").select("id,family_id,meal_plan_id,day_index,meal_type,rating,liked,skip_reason,created_at").eq("family_id", family_id).execute()
                rows = res.data or []
            except Exception:
                rows = []
        else:
            rows = []

    if not rows:
        return jsonify({"hasData": False, "profile": None, "totalRatings": 0})

    total_ratings = len(rows)
    avg_rating = sum(r.get("rating", 3) for r in rows) / total_ratings if total_ratings else 3.0

    loved = []
    avoided = []
    all_tags = {}
    spice_votes = {"mild": 0, "medium": 0, "spicy": 0}

    slot_data = {}
    for slot in ["breakfast", "snack", "lunch", "dinner"]:
        slot_data[slot] = {"total": 0, "good": 0}

    for r in rows:
        recipe = r.get("recipe_name", "Unknown")
        rating_val = r.get("rating", 3)
        tags = r.get("feedback_tags") or []
        meal_type = r.get("meal_type", "")

        if rating_val >= 4:
            loved.append({"recipe": recipe, "rating": rating_val})
        elif rating_val <= 2:
            avoided.append({"recipe": recipe, "rating": rating_val})

        for tag in tags:
            all_tags[tag] = all_tags.get(tag, 0) + 1

        if "too_spicy" in tags:
            spice_votes["mild"] += 1
        elif "too_bland" in tags:
            spice_votes["spicy"] += 1
        else:
            spice_votes["medium"] += 1

        if meal_type in slot_data:
            slot_data[meal_type]["total"] += 1
            if rating_val >= 3:
                slot_data[meal_type]["good"] += 1

    loved.sort(key=lambda x: x["rating"], reverse=True)
    avoided.sort(key=lambda x: x["rating"])

    prefer_ingredients = []
    avoid_ingredients = []
    if all_tags.get("too_oily", 0) >= 2:
        avoid_ingredients.append("excess oil")
    if all_tags.get("too_heavy", 0) >= 2:
        avoid_ingredients.append("heavy dishes")
    if all_tags.get("great_taste", 0) >= 2:
        prefer_ingredients.append("flavorful spices")
    if all_tags.get("loved_it", 0) >= 2:
        prefer_ingredients.append("family favorites")

    spice_pref = max(spice_votes, key=spice_votes.get)

    slot_compliance = {}
    for slot, d in slot_data.items():
        if d["total"] > 0:
            slot_compliance[slot] = round(d["good"] / d["total"] * 100)
        else:
            slot_compliance[slot] = None

    strength = min(100, round(total_ratings / 15 * 100))

    total_possible = total_ratings
    total_good = sum(1 for r in rows if r.get("rating", 0) >= 3)
    adherence = round(total_good / total_possible * 100) if total_possible > 0 else 0

    profile = {
        "avgRating": round(avg_rating, 1),
        "totalRatings": total_ratings,
        "learningStrength": strength,
        "lovedRecipes": loved[:5],
        "avoidedRecipes": avoided[:5],
        "preferIngredients": prefer_ingredients,
        "avoidIngredients": avoid_ingredients,
        "spicePreference": spice_pref,
        "slotCompliance": slot_compliance,
        "adherencePercent": adherence,
        "topTags": dict(sorted(all_tags.items(), key=lambda x: x[1], reverse=True)[:6]),
    }

    return jsonify({"hasData": True, "profile": profile, "totalRatings": total_ratings})
