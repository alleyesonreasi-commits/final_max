from typing import Dict, Optional, List
from datetime import date as date_type

VRAT_RULES = {
    "navratri": {
        "display_name": "Navratri",
        "duration_days": 9,
        "allowed": [
            "kuttu ka atta (buckwheat flour)", "singhare ka atta (water chestnut flour)",
            "sabudana (tapioca)", "sama rice (barnyard millet)", "rajgira (amaranth)",
            "sendha namak (rock salt)", "potatoes", "sweet potatoes",
            "raw banana", "pumpkin (kaddu)", "lauki (bottle gourd)",
            "milk", "curd", "paneer", "ghee", "all fruits",
            "dry fruits", "makhana (fox nuts)", "coconut",
        ],
        "forbidden": [
            "all regular grains (wheat, rice, maida, rava)", "all pulses and legumes",
            "regular table salt", "onion", "garlic",
            "non-vegetarian (chicken, fish, egg, mutton)",
            "alcohol", "packaged food with additives",
        ],
        "calorie_strategy": "maintain_80_percent",
        "meal_pattern": "2-3 meals of vrat-approved foods",
        "common_recipes": [
            "Sabudana Khichdi", "Kuttu Ki Puri", "Aloo Jeera (sendha namak)",
            "Singhare Ka Halwa", "Rajgira Paratha", "Makhana Kheer",
            "Sama Rice Pulao", "Fruit Chaat", "Paneer Tikka (no onion/garlic)",
        ],
        "pre_fast_day_instructions": [
            "Eat a complete balanced meal the day before",
            "Load complex carbs and protein at dinner",
            "Extra iron-rich foods (dates, dry fruits) for women",
        ],
        "post_fast_day_instructions": [
            "Break fast gradually on Dussehra/Dashami",
            "Start with light khichdi or dal rice",
            "Avoid heavy fried foods immediately after 9-day fast",
        ],
    },
    "ekadashi": {
        "display_name": "Ekadashi",
        "duration_days": 1,
        "allowed": [
            "fruits", "milk", "dahi (curd)", "dry fruits",
            "sendha namak", "sabudana", "kuttu atta", "sama rice",
            "potatoes", "sweet potatoes", "makhana",
            "water", "coconut water", "herbal tea",
        ],
        "forbidden": [
            "all grains (rice, wheat, oats, maida)", "all pulses (dal, rajma, chana)",
            "regular salt", "non-vegetarian of any kind",
            "onion (some traditions)", "garlic (some traditions)",
        ],
        "calorie_strategy": "light_800_kcal",
        "meal_pattern": "2 light meals or one meal + fruits",
        "common_recipes": [
            "Fruit Salad with Honey", "Milk and Dry Fruits",
            "Sabudana Vada (some traditions)", "Dahi with Fruits",
            "Coconut Water", "Banana Milk Shake", "Makhana Namkeen",
        ],
        "pre_fast_day_instructions": [
            "Eat a complete, protein-rich dinner the night before",
            "Load complex carbs at lunch for slow-release energy",
        ],
        "post_fast_day_instructions": [
            "Break fast (Dwadashi) with light khichdi or plain rice",
            "Avoid non-veg for at least one meal after breaking fast",
        ],
    },
    "monday_fast": {
        "display_name": "Somvar Vrat (Monday Fast)",
        "duration_days": 1,
        "allowed": [
            "fruits", "milk", "dahi", "sendha namak",
            "one full meal (usually in the evening)",
            "sabudana preparations", "sama rice",
        ],
        "forbidden": [
            "non-vegetarian", "alcohol", "onion (some traditions)", "garlic (some traditions)"
        ],
        "calorie_strategy": "one_full_meal",
        "meal_pattern": "Fruits/milk in morning, one full vegetarian meal in evening",
        "common_recipes": [
            "Sabudana Khichdi (evening)", "Dahi Aloo (evening)",
            "Fruit Salad (morning)", "Milk (morning/afternoon)",
        ],
        "pre_fast_day_instructions": ["Eat a normal balanced Sunday dinner"],
        "post_fast_day_instructions": ["Tuesday meals are normal - no restriction"],
    },
    "mahashivratri": {
        "display_name": "Mahashivratri",
        "duration_days": 1,
        "allowed": [
            "fruits", "milk", "thandai (without bhang)", "bael fruit",
            "sabudana", "kuttu", "sendha namak", "dry fruits",
            "water",
        ],
        "forbidden": [
            "all grains", "all pulses", "regular salt", "non-vegetarian",
            "onion", "garlic", "spicy foods (strict observers)",
        ],
        "calorie_strategy": "light_600_kcal",
        "meal_pattern": "Fruits and milk through the day, one vrat meal at sunset",
        "common_recipes": [
            "Bael Sharbat", "Thandai", "Sabudana Vada", "Fruit Chaat", "Makhana Namkeen",
        ],
        "pre_fast_day_instructions": ["Normal balanced meal the evening before"],
        "post_fast_day_instructions": ["Break fast with fruits and dahi, then normal foods"],
    },
    "karva_chauth": {
        "display_name": "Karva Chauth",
        "duration_days": 1,
        "allowed": [
            "sargi (pre-dawn meal - all foods)", "water (some traditions)",
            "fruits (some traditions allow, others do not)",
        ],
        "forbidden": [
            "all food and water from sunrise to moonrise (strict fast)",
        ],
        "calorie_strategy": "full_fast_break_at_moonrise",
        "meal_pattern": "Sargi before sunrise, complete fast, break at moonrise",
        "common_recipes": [
            "Sargi: Fenia (vermicelli), Mathri, Dry Fruits, Milk",
            "Moon-break meal: Kadha Prasad, Puja Sweets, then normal dinner",
        ],
        "pre_fast_day_instructions": [
            "Sargi meal: eat high-protein, high-fat, slow-digesting foods",
        ],
        "post_fast_day_instructions": [
            "Break fast with water first, then puja sweets",
            "Eat a moderate dinner",
        ],
    },
}


def get_vrat_rules(vrat_type: str) -> Optional[Dict]:
    return VRAT_RULES.get(vrat_type.lower().replace(" ", "_"))


def get_active_vrat(user_id: str, member_id: str, date_str: str) -> Optional[Dict]:
    from db.connection import get_supabase
    supabase = get_supabase()
    try:
        res = (
            supabase.table("vrat_calendar")
            .select("vrat_type, start_date, end_date")
            .eq("member_id", member_id)
            .lte("start_date", date_str)
            .gte("end_date", date_str)
            .limit(1)
            .execute()
        )
        if res.data:
            row = res.data[0]
            vrat_type = row["vrat_type"]
            rules = get_vrat_rules(vrat_type)
            if rules:
                return {**rules, "vrat_type": vrat_type, "db_row": row}
    except Exception:
        pass
    return None


def get_vrat_prompt_addition(vrat_type: str, day_number: int = 1) -> str:
    rules = get_vrat_rules(vrat_type)
    if not rules:
        return f"\n# Note: {vrat_type} is a fasting day. Use common sense vrat ingredients.\n"

    allowed_str = "\n    ".join(f"- {a}" for a in rules["allowed"])
    forbidden_str = "\n    ".join(f"- {f}" for f in rules["forbidden"])

    return f"""
VRAT CONSTRAINT - {rules['display_name'].upper()} (Day {day_number})
THIS IS AN ABSOLUTE CONSTRAINT

Calorie Strategy: {rules['calorie_strategy']}
Meal Pattern:     {rules['meal_pattern']}

ALLOWED INGREDIENTS (use ONLY these for this member's meals today):
    {allowed_str}

ABSOLUTELY FORBIDDEN (even a trace will cause distress):
    {forbidden_str}

Suggested recipes: {', '.join(rules['common_recipes'][:5])}

CRITICAL SALT NOTE: If sendha namak (rock salt) is listed as allowed,
ALL recipes must use SENDHA NAMAK. Regular table salt is forbidden.
"""
