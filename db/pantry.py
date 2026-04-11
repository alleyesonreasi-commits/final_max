from db.connection import get_supabase


def upsert_pantry_items(family_id: str, items: list) -> list:
    supabase = get_supabase()
    records = []
    for item in items:
        records.append({
            "family_id": family_id,
            "item_name": item.get("item_name", item.get("name", "")),
            "quantity": item.get("quantity", ""),
            "category": item.get("category", "other"),
            "freshness": item.get("freshness", "unknown"),
            "detected_via": "camera_scan",
        })
    if not records:
        return []
    res = supabase.table("pantry_items").upsert(records, on_conflict="family_id,item_name").execute()
    return res.data or []


def get_pantry_items(family_id: str) -> list:
    supabase = get_supabase()
    res = (
        supabase.table("pantry_items")
        .select("*")
        .eq("family_id", family_id)
        .execute()
    )
    return res.data or []
