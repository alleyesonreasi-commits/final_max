from db.connection import get_supabase
from datetime import date, timedelta


def get_latest_meal_plan(family_id: str) -> dict:
    supabase = get_supabase()
    res = (
        supabase.table("meal_plans")
        .select("*")
        .eq("family_id", family_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else {}


def get_meal_plan_by_id(plan_id: str) -> dict:
    supabase = get_supabase()
    res = (
        supabase.table("meal_plans")
        .select("*")
        .eq("id", plan_id)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else {}


def upsert_meal_plan(data: dict) -> dict:
    supabase = get_supabase()
    res = supabase.table("meal_plans").upsert(data).execute()
    return res.data[0] if res.data else {}


def save_grocery_list(data: dict) -> dict:
    supabase = get_supabase()
    res = supabase.table("grocery_lists").upsert(data, on_conflict="meal_plan_id,list_type").execute()
    return res.data[0] if res.data else {}


def get_grocery_list(meal_plan_id: str, list_type: str = "perishables") -> dict:
    supabase = get_supabase()
    res = (
        supabase.table("grocery_lists")
        .select("*")
        .eq("meal_plan_id", meal_plan_id)
        .eq("list_type", list_type)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else {}


def get_today_meals(family_id: str) -> dict:
    plan = get_latest_meal_plan(family_id)
    if not plan or not plan.get("days"):
        return {}

    today = date.today()
    day_names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    today_name = day_names[today.weekday()]

    for day in plan["days"]:
        if day.get("dayName", "").lower() == today_name.lower():
            return {"day": day, "plan_id": plan["id"], "plan": plan}

    if plan["days"]:
        return {"day": plan["days"][0], "plan_id": plan["id"], "plan": plan}

    return {}
