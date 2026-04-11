from flask import Blueprint, request, jsonify
from db.connection import get_supabase
from engine.vrat_engine import VRAT_RULES, get_vrat_rules, get_active_vrat
from middleware.auth import require_auth, get_authenticated_user_id, verify_member_ownership

vrat_bp = Blueprint("vrat", __name__)


@vrat_bp.route("/api/vrat/types", methods=["GET"])
def list_vrat_types():
    types = []
    for key, rules in VRAT_RULES.items():
        types.append({
            "type": key,
            "display_name": rules["display_name"],
            "duration_days": rules["duration_days"],
            "calorie_strategy": rules["calorie_strategy"],
            "meal_pattern": rules["meal_pattern"],
        })
    return jsonify({"vrat_types": types})


@vrat_bp.route("/api/vrat/rules/<vrat_type>", methods=["GET"])
def get_rules(vrat_type: str):
    rules = get_vrat_rules(vrat_type)
    if not rules:
        return jsonify({"error": f"Unknown vrat type: {vrat_type}"}), 404
    return jsonify(rules)


@vrat_bp.route("/api/vrat/calendar", methods=["GET"])
@require_auth
def get_calendar():
    member_id = request.args.get("member_id")
    if not member_id:
        return jsonify({"error": "member_id is required"}), 400

    if not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403

    supabase = get_supabase()
    try:
        res = (
            supabase.table("vrat_calendar")
            .select("*")
            .eq("member_id", member_id)
            .order("start_date", desc=False)
            .execute()
        )
        return jsonify({"entries": res.data or []})
    except Exception as e:
        return jsonify({"entries": [], "note": str(e)})


@vrat_bp.route("/api/vrat/calendar", methods=["POST"])
@require_auth
def add_vrat():
    data = request.get_json() or {}
    member_id = data.get("member_id")
    vrat_type = data.get("vrat_type")
    start_date = data.get("start_date")
    end_date = data.get("end_date")

    if not all([member_id, vrat_type, start_date]):
        return jsonify({"error": "member_id, vrat_type, and start_date are required"}), 400

    if not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403

    rules = get_vrat_rules(vrat_type)
    if not rules:
        return jsonify({"error": f"Unknown vrat type: {vrat_type}"}), 404

    if not end_date:
        from datetime import datetime, timedelta
        start = datetime.strptime(start_date, "%Y-%m-%d")
        end = start + timedelta(days=max(0, rules["duration_days"] - 1))
        end_date = end.strftime("%Y-%m-%d")

    supabase = get_supabase()
    try:
        record = {
            "member_id": member_id,
            "vrat_type": vrat_type,
            "start_date": start_date,
            "end_date": end_date,
        }
        res = supabase.table("vrat_calendar").insert(record).execute()
        return jsonify({"success": True, "entry": res.data[0] if res.data else record})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@vrat_bp.route("/api/vrat/calendar/<entry_id>", methods=["PUT"])
@require_auth
def update_vrat(entry_id: str):
    data = request.get_json() or {}
    supabase = get_supabase()

    try:
        existing = supabase.table("vrat_calendar").select("member_id").eq("id", entry_id).limit(1).execute()
        if not existing.data:
            return jsonify({"error": "Vrat entry not found"}), 404

        if not verify_member_ownership(existing.data[0]["member_id"]):
            return jsonify({"error": "Access denied"}), 403

        update_fields = {}
        for key in ["vrat_type", "start_date", "end_date", "notes"]:
            if key in data:
                update_fields[key] = data[key]

        if not update_fields:
            return jsonify({"error": "No fields to update"}), 400

        res = supabase.table("vrat_calendar").update(update_fields).eq("id", entry_id).execute()
        return jsonify({"success": True, "entry": res.data[0] if res.data else {}})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@vrat_bp.route("/api/vrat/calendar/<entry_id>", methods=["DELETE"])
@require_auth
def delete_vrat(entry_id: str):
    supabase = get_supabase()

    try:
        existing = supabase.table("vrat_calendar").select("member_id").eq("id", entry_id).limit(1).execute()
        if not existing.data:
            return jsonify({"error": "Vrat entry not found"}), 404

        if not verify_member_ownership(existing.data[0]["member_id"]):
            return jsonify({"error": "Access denied"}), 403

        supabase.table("vrat_calendar").delete().eq("id", entry_id).execute()
        return jsonify({"success": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@vrat_bp.route("/api/vrat/upcoming", methods=["GET"])
@require_auth
def get_upcoming():
    member_id = request.args.get("member_id")
    if not member_id:
        return jsonify({"error": "member_id is required"}), 400

    if not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403

    from datetime import date as dt_date
    today = dt_date.today().isoformat()
    supabase = get_supabase()

    try:
        res = (
            supabase.table("vrat_calendar")
            .select("*")
            .eq("member_id", member_id)
            .gte("end_date", today)
            .order("start_date", desc=False)
            .limit(10)
            .execute()
        )
        return jsonify({"upcoming": res.data or []})
    except Exception as e:
        return jsonify({"upcoming": [], "note": str(e)})


@vrat_bp.route("/api/vrat/active", methods=["GET"])
@require_auth
def check_active():
    member_id = request.args.get("member_id")
    user_id = get_authenticated_user_id()
    date_str = request.args.get("date")

    if not member_id:
        return jsonify({"error": "member_id is required"}), 400

    if not verify_member_ownership(member_id):
        return jsonify({"error": "Access denied"}), 403

    if not date_str:
        from datetime import date
        date_str = date.today().isoformat()

    try:
        active = get_active_vrat(user_id, member_id, date_str)
        if active:
            safe = {k: v for k, v in active.items() if k != "db_row"}
            return jsonify({"active": True, "vrat": safe})
        return jsonify({"active": False, "vrat": None})
    except Exception:
        return jsonify({"active": False, "vrat": None})
