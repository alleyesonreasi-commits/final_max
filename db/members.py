from db.connection import get_supabase


def get_family_by_user_id(user_id: str) -> dict:
    supabase = get_supabase()
    res = (
        supabase.table("families")
        .select("*")
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else {}


def get_member_by_id(member_id: str) -> dict:
    supabase = get_supabase()
    res = (
        supabase.table("family_members")
        .select("*")
        .eq("id", member_id)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else {}


def get_members_for_family(family_id: str) -> list:
    supabase = get_supabase()
    res = (
        supabase.table("family_members")
        .select("*")
        .eq("family_id", family_id)
        .execute()
    )
    return res.data or []


def get_members_for_user(user_id: str) -> list:
    family = get_family_by_user_id(user_id)
    if not family:
        return []
    return get_members_for_family(family["id"])
