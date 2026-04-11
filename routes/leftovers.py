from flask import Blueprint, request, jsonify
from db.connection import get_supabase
from db.members import get_family_by_user_id
from middleware.auth import require_auth, get_authenticated_user_id
from datetime import datetime, timedelta, timezone

leftovers_bp = Blueprint("leftovers", __name__)


@leftovers_bp.route("/api/leftovers", methods=["GET"])
@require_auth
def list_leftovers():
    user_id = get_authenticated_user_id()
    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"leftovers": []})

    sb = get_supabase()
    resp = (
        sb.table("leftover_log")
        .select("*")
        .eq("family_id", family["id"])
        .eq("used", False)
        .order("expires_at", desc=False)
        .execute()
    )
    return jsonify({"leftovers": resp.data or []})


@leftovers_bp.route("/api/leftovers", methods=["POST"])
@require_auth
def add_leftover():
    user_id = get_authenticated_user_id()
    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"error": "Family not found"}), 404

    data = request.get_json() or {}
    ingredient_name = (data.get("ingredient_name") or "").strip()
    if not ingredient_name:
        return jsonify({"error": "ingredient_name is required"}), 400

    quantity_estimate = (data.get("quantity_estimate") or "").strip()
    try:
        expires_hours = int(data.get("expires_hours") or 48)
    except (ValueError, TypeError):
        expires_hours = 48
    expires_hours = max(1, min(expires_hours, 168))

    expires_at = (datetime.now(timezone.utc) + timedelta(hours=expires_hours)).isoformat()

    sb = get_supabase()
    sb.table("leftover_log").insert({
        "family_id": family["id"],
        "ingredient_name": ingredient_name,
        "quantity_estimate": quantity_estimate,
        "expires_at": expires_at,
        "used": False,
    }).execute()

    return jsonify({"success": True}), 201


@leftovers_bp.route("/api/leftovers/<leftover_id>", methods=["PATCH"])
@require_auth
def mark_used(leftover_id):
    user_id = get_authenticated_user_id()
    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"error": "Family not found"}), 404

    sb = get_supabase()
    row = sb.table("leftover_log").select("family_id").eq("id", leftover_id).maybe_single().execute()
    if not row.data or row.data["family_id"] != family["id"]:
        return jsonify({"error": "Not found"}), 404

    sb.table("leftover_log").update({"used": True}).eq("id", leftover_id).execute()
    return jsonify({"success": True})
