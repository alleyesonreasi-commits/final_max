from db.connection import get_supabase
from datetime import date


def log_consumption(data: dict) -> dict:
    supabase = get_supabase()
    record = {
        "member_id": data["member_id"],
        "family_id": data["family_id"],
        "meal_plan_id": data.get("meal_plan_id"),
        "date": data.get("date", date.today().isoformat()),
        "slot": data["slot"],
        "status": data["status"],
        "planned_recipe": data.get("planned_recipe", ""),
        "actual_food": data.get("actual_food"),
        "planned_kcal": data.get("planned_kcal", 0),
        "actual_kcal": data.get("actual_kcal"),
    }
    try:
        res = supabase.table("daily_consumption").upsert(record, on_conflict="member_id,date,slot").execute()
        return res.data[0] if res.data else {}
    except Exception:
        return {}


def get_today_consumption(member_id: str, today: str = None) -> list:
    supabase = get_supabase()
    if not today:
        today = date.today().isoformat()
    try:
        res = (
            supabase.table("daily_consumption")
            .select("*")
            .eq("member_id", member_id)
            .eq("date", today)
            .execute()
        )
        return res.data or []
    except Exception:
        return []


def get_todays_summary(user_id: str, member_id: str, today: str = None) -> dict:
    if not today:
        today = date.today().isoformat()
    rows = get_today_consumption(member_id, today)
    summary = {}
    for row in rows:
        slot = row.get("slot", "unknown")
        summary[slot] = {
            "status": row.get("status", "planned"),
            "planned_recipe": row.get("planned_recipe", ""),
            "actual_food": row.get("actual_food"),
            "planned_kcal": row.get("planned_kcal", 0),
            "actual_kcal": row.get("actual_kcal"),
        }
    return summary


def build_live_context_block(member_id: str, member_name: str, daily_target: int, today: str = None) -> str:
    summary = get_todays_summary("", member_id, today)
    if not summary:
        return f"\n{member_name} has not logged any meals today. Daily target: {daily_target} kcal.\n"

    consumed = 0
    lines = []
    for slot_name in ["breakfast", "morning_snack", "lunch", "evening_snack", "dinner"]:
        entry = summary.get(slot_name)
        if not entry:
            continue
        status = entry["status"]
        kcal = entry.get("actual_kcal") or entry.get("planned_kcal") or 0
        food = entry.get("actual_food") or entry.get("planned_recipe") or "unknown"
        if status in ("eaten", "altered", "off_plan"):
            consumed += kcal
            lines.append(f"  {slot_name}: {food} ({kcal} kcal) - {status}")
        elif status == "skipped":
            lines.append(f"  {slot_name}: SKIPPED")
        else:
            lines.append(f"  {slot_name}: {food} ({kcal} kcal) - planned")

    remaining = max(0, daily_target - consumed)
    block = f"""
LIVE CONSUMPTION STATUS for {member_name}:
  Daily target: {daily_target} kcal
  Consumed so far: {consumed} kcal
  Remaining budget: {remaining} kcal
  Meals today:
{chr(10).join(lines) if lines else '  No meals logged yet'}
"""
    return block
