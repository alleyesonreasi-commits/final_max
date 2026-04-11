from flask import Blueprint, request, jsonify
from db.connection import get_supabase
from db.members import get_family_by_user_id, get_members_for_family
from engine.icmr_constants import get_icmr_calorie_target
from middleware.auth import require_auth, get_authenticated_user_id, verify_member_ownership

profile_bp = Blueprint("profile", __name__)


@profile_bp.route("/api/profile/family", methods=["GET"])
@require_auth
def get_family():
    user_id = get_authenticated_user_id()
    if not user_id:
        return jsonify({"error": "Authentication required"}), 401

    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"error": "No family profile found"}), 404

    members = get_members_for_family(family["id"])

    for m in members:
        target = get_icmr_calorie_target(m)
        m["icmr_calorie_target"] = target["kcal"]
        m["icmr_protein_target"] = target["protein_g"]

    return jsonify({"family": family, "members": members})


@profile_bp.route("/api/profile/family", methods=["POST"])
@require_auth
def create_family():
    data = request.get_json() or {}
    user_id = get_authenticated_user_id()
    if not user_id:
        return jsonify({"error": "Authentication required"}), 401

    supabase = get_supabase()

    existing = get_family_by_user_id(user_id)
    if existing:
        return jsonify({"error": "Family already exists", "family_id": existing["id"]}), 409

    family_data = {
        "user_id": user_id,
        "state_region": data.get("state_region", ""),
        "language_preference": data.get("language_preference", "English"),
        "household_dietary_baseline": data.get("household_dietary_baseline", "mixed"),
        "meals_per_day": data.get("meals_per_day", "3"),
        "cooking_skill_level": data.get("cooking_skill_level", "intermediate"),
        "appliances": data.get("appliances", []),
        "pincode": data.get("pincode"),
    }

    try:
        res = supabase.table("families").insert(family_data).execute()
        return jsonify({"family": res.data[0] if res.data else family_data}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@profile_bp.route("/api/profile/family", methods=["PUT"])
@require_auth
def update_family():
    data = request.get_json() or {}
    user_id = get_authenticated_user_id()
    if not user_id:
        return jsonify({"error": "Authentication required"}), 401

    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"error": "No family profile found"}), 404

    supabase = get_supabase()
    update_fields = {}
    for key in ["state_region", "language_preference", "household_dietary_baseline",
                 "meals_per_day", "cooking_skill_level", "appliances", "pincode"]:
        if key in data:
            update_fields[key] = data[key]

    if not update_fields:
        return jsonify({"error": "No fields to update"}), 400

    try:
        res = supabase.table("families").update(update_fields).eq("id", family["id"]).execute()
        return jsonify({"family": res.data[0] if res.data else {**family, **update_fields}})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@profile_bp.route("/api/profile/member", methods=["POST"])
@require_auth
def add_member():
    data = request.get_json() or {}
    user_id = get_authenticated_user_id()
    if not user_id:
        return jsonify({"error": "Authentication required"}), 401

    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"error": "Create family profile first"}), 404

    member_data = {
        "family_id": family["id"],
        "name": data.get("name", ""),
        "age": data.get("age", 25),
        "gender": data.get("gender", "male"),
        "height_cm": data.get("height_cm"),
        "weight_kg": data.get("weight_kg"),
        "activity_level": data.get("activity_level", "moderate"),
        "primary_goal": data.get("primary_goal", "maintain"),
        "goal_pace": data.get("goal_pace"),
        "health_conditions": data.get("health_conditions", []),
        "dietary_type": data.get("dietary_type", "vegetarian"),
        "occasional_nonveg_days": data.get("occasional_nonveg_days", []),
        "occasional_nonveg_types": data.get("occasional_nonveg_types", []),
        "religious_cultural_rules": data.get("religious_cultural_rules", "none"),
        "spice_tolerance": data.get("spice_tolerance", "medium"),
        "allergies": data.get("allergies", []),
        "ingredient_dislikes": data.get("ingredient_dislikes", []),
        "fasting_baseline": data.get("fasting_baseline", "no_fasting"),
        "fasting_days": data.get("fasting_days", []),
        "ekadashi": data.get("ekadashi", False),
        "festival_fasting_alerts": data.get("festival_fasting_alerts", True),
        "tiffin_needed": data.get("tiffin_needed", "no"),
        "medications": data.get("medications", ""),
    }

    target = get_icmr_calorie_target(member_data)
    member_data["daily_calorie_target"] = data.get("daily_calorie_target") or target["kcal"]

    if not member_data["name"]:
        return jsonify({"error": "Member name is required"}), 400

    supabase = get_supabase()
    try:
        res = supabase.table("family_members").insert(member_data).execute()
        member = res.data[0] if res.data else member_data
        member["icmr_calorie_target"] = target["kcal"]
        member["icmr_protein_target"] = target["protein_g"]
        return jsonify({"member": member}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@profile_bp.route("/api/profile/member/<member_id>", methods=["PUT"])
@require_auth
def update_member(member_id: str):
    if not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403
    data = request.get_json() or {}
    supabase = get_supabase()

    update_fields = {}
    allowed = [
        "name", "age", "gender", "height_cm", "weight_kg", "activity_level",
        "primary_goal", "goal_pace", "health_conditions", "dietary_type",
        "occasional_nonveg_days", "occasional_nonveg_types", "religious_cultural_rules",
        "spice_tolerance", "allergies", "ingredient_dislikes", "fasting_baseline",
        "fasting_days", "ekadashi", "festival_fasting_alerts", "tiffin_needed",
        "daily_calorie_target", "medications",
    ]
    for key in allowed:
        if key in data:
            update_fields[key] = data[key]

    if not update_fields:
        return jsonify({"error": "No fields to update"}), 400

    try:
        res = supabase.table("family_members").update(update_fields).eq("id", member_id).execute()
        updated = res.data[0] if res.data else {}
        if updated:
            target = get_icmr_calorie_target(updated)
            updated["icmr_calorie_target"] = target["kcal"]
            updated["icmr_protein_target"] = target["protein_g"]
            if "daily_calorie_target" not in update_fields:
                supabase.table("family_members").update(
                    {"daily_calorie_target": target["kcal"]}
                ).eq("id", member_id).execute()
        return jsonify({"member": updated})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@profile_bp.route("/api/profile/member/<member_id>", methods=["DELETE"])
@require_auth
def delete_member(member_id: str):
    if not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403
    supabase = get_supabase()
    try:
        supabase.table("family_members").delete().eq("id", member_id).execute()
        return jsonify({"success": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500
