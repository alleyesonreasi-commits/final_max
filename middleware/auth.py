import os
import logging
from functools import wraps
from flask import request, jsonify, g
from db.connection import get_supabase

logger = logging.getLogger(__name__)


def require_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Missing or invalid Authorization header"}), 401

        token = auth_header.split("Bearer ", 1)[1].strip()
        if not token:
            return jsonify({"error": "Missing token"}), 401

        supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get("VITE_SUPABASE_URL", "")
        supabase_anon_key = os.environ.get("SUPABASE_ANON_KEY") or os.environ.get("VITE_SUPABASE_ANON_KEY", "")

        if not supabase_url or not supabase_anon_key:
            logger.error("Supabase URL/anon key not configured for auth verification")
            return jsonify({"error": "Server auth misconfigured"}), 500

        try:
            from supabase import create_client
            anon_client = create_client(supabase_url, supabase_anon_key)
            user_response = anon_client.auth.get_user(token)
            if not user_response or not user_response.user:
                return jsonify({"error": "Invalid or expired token"}), 401
            g.authenticated_user_id = user_response.user.id
        except Exception as e:
            logger.warning(f"Auth verification failed: {e}")
            return jsonify({"error": "Authentication failed"}), 401

        return f(*args, **kwargs)
    return decorated


def get_authenticated_user_id():
    return getattr(g, "authenticated_user_id", None)


def verify_member_ownership(member_id: str) -> bool:
    user_id = get_authenticated_user_id()
    if not user_id or not member_id:
        return False
    supabase = get_supabase()
    try:
        res = (
            supabase.table("family_members")
            .select("id, family_id")
            .eq("id", member_id)
            .limit(1)
            .execute()
        )
        if not res.data:
            return False
        family_id = res.data[0]["family_id"]
        fam_res = (
            supabase.table("families")
            .select("id")
            .eq("id", family_id)
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        return bool(fam_res.data)
    except Exception as e:
        logger.warning(f"Ownership check failed: {e}")
        return False


def verify_family_ownership(family_id: str) -> bool:
    user_id = get_authenticated_user_id()
    if not user_id or not family_id:
        return False
    supabase = get_supabase()
    try:
        res = (
            supabase.table("families")
            .select("id")
            .eq("id", family_id)
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        return bool(res.data)
    except Exception as e:
        logger.warning(f"Family ownership check failed: {e}")
        return False
