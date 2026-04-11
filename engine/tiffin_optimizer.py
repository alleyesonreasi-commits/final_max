import json
from typing import Dict, Optional
from engine.language_middleware import inject_language, SUPPORTED_LANGUAGES

CHILD_CALORIE_TARGETS = {
    (1, 3): {"kcal": 1110, "protein_g": 38, "tiffin_kcal": 300},
    (4, 6): {"kcal": 1370, "protein_g": 46, "tiffin_kcal": 370},
    (7, 9): {"kcal": 1710, "protein_g": 59, "tiffin_kcal": 460},
    (10, 12): {"kcal": 2145, "protein_g": 73, "tiffin_kcal": 580},
    (13, 15): {"kcal": 2635, "protein_g": 88, "tiffin_kcal": 710},
    (16, 18): {"kcal": 2895, "protein_g": 96, "tiffin_kcal": 780},
}


def get_child_tiffin_target(age: int) -> Dict:
    for (min_age, max_age), targets in CHILD_CALORIE_TARGETS.items():
        if min_age <= age <= max_age:
            return targets
    return {"kcal": 2000, "protein_g": 70, "tiffin_kcal": 540}


TIFFIN_AVOID = [
    "dahi (curd - spoils quickly)", "raita", "sambhar (too liquidy)",
    "rasam", "dal fry (too liquidy)", "curry with excess gravy",
    "fried foods (go soggy)", "papad (breaks)",
    "ice cream", "fresh cream",
    "cut apple (browns quickly)", "raw sliced banana (browns)", "watermelon (too watery)",
]

TIFFIN_FAVORITES = [
    "chapati/roti (soft, wrapped in foil)", "paratha (any stuffed variety)",
    "rice (if cooled - avoid in summer)", "poha",
    "upma (slightly dry version)", "idli (with dry chutney powder)",
    "sandwich (whole wheat)", "dhokla (not too saucy)",
    "thepla (Gujarati - travels exceptionally well)",
    "mixed vegetable paratha", "aloo paratha",
    "boiled egg (in shell)", "paneer cubes",
    "sprouts salad", "roasted chana", "dry chivda",
    "seasonal fruit (whole - apple, banana, orange, guava)",
    "dry lemon rice", "curd rice (in insulated container only)",
]


def detect_season() -> str:
    from datetime import date
    month = date.today().month
    if month in (3, 4, 5):
        return "summer"
    elif month in (6, 7, 8, 9):
        return "monsoon"
    elif month in (10, 11):
        return "autumn"
    else:
        return "winter"


SEASON_GUIDANCE = {
    "summer": "CRITICAL: Avoid curd/raita unless insulated. No rice (ferments fast in heat). Prefer dry foods. Include nimbu pani/ORS sachet. Avoid mayo/cream. Pack extra water.",
    "monsoon": "Pack dry foods only. Avoid leafy greens (contamination risk). Prefer fried snacks (mathri, namkeen). Keep tiffin dry. Include tulsi/ginger candy for immunity.",
    "autumn": "Good season for variety. Include seasonal fruits (guava, pomegranate). Dry parathas, theplas work well. Moderate portions.",
    "winter": "Warm foods preferred if insulated tiffin available. Include dry fruits, gur/jaggery based sweets. Stuffed parathas, besan laddoo. Higher calorie allowance (+10%).",
}


def generate_tiffin_card(lunch_meal: Dict, member: Dict, language: str, client) -> Dict:
    age = int(member.get("age", 10))
    member_name = member.get("name", "the child")
    dietary_type = member.get("dietary_type", "vegetarian")
    allergies = member.get("allergies") or []
    lunch_time = member.get("school_lunch_time", "1:00 PM")
    conditions = member.get("health_conditions") or []

    targets = get_child_tiffin_target(age)
    tiffin_kcal = targets["tiffin_kcal"]
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")

    season = detect_season()
    season_note = SEASON_GUIDANCE.get(season, "")
    if season == "winter":
        tiffin_kcal = int(tiffin_kcal * 1.1)

    school_departure = "7:30 AM"

    avoid_str = "\n".join(f"  - {a}" for a in TIFFIN_AVOID[:8])
    fav_str = "\n".join(f"  - {f}" for f in TIFFIN_FAVORITES[:10])
    allergies_str = ", ".join(allergies) if allergies else "None"

    from engine.language_middleware import inject_language as _inject_lang

    prompt = f"""Generate a school tiffin box plan for a child.

CHILD PROFILE:
  Name:          {member_name}
  Age:           {age} years
  Dietary Type:  {dietary_type}
  Allergies:     {allergies_str}
  Health Notes:  {', '.join(conditions) or 'None'}
  School Lunch Time: {lunch_time}
  Departure from home: {school_departure}
  Travel time: ~30 minutes (food must stay good for {_hours_until_lunch(school_departure, lunch_time)} hours)

SEASON: {season.upper()}
  {season_note}

TIFFIN TARGETS (ICMR for age {age}):
  Tiffin kcal:   ~{tiffin_kcal} kcal
  Protein:       ~{int(targets['protein_g'] * 0.3)}g in tiffin

TODAY'S PLANNED LUNCH: {lunch_meal.get('recipeName', 'Not assigned')}
  ({lunch_meal.get('estimated_kcal', '?')} kcal planned)

FOODS TO AVOID IN TIFFIN:
{avoid_str}

FOODS THAT TRAVEL WELL:
{fav_str}

RESPONSE LANGUAGE: All text values in {lang_name}

Return this JSON (no markdown):
{{
  "tiffin_for": "{member_name}",
  "tiffin_target_kcal": {tiffin_kcal},
  "lunch_time": "{lunch_time}",
  "total_prep_time_mins": 12,
  "containers_needed": ["1 medium container", "1 small container", "1 bottle"],
  "main_box": {{
    "item": "Mixed Veg Paratha",
    "quantity": "2 pieces",
    "estimated_kcal": 280,
    "why_good_for_tiffin": "Stays soft for 4 hours, no gravy needed",
    "preparation_note": "Roll slightly thicker than usual to prevent drying"
  }},
  "side_1": {{
    "item": "Green Chutney",
    "quantity": "2 tbsp",
    "estimated_kcal": 40,
    "note": "Pack in small sealed container"
  }},
  "fruit": {{
    "item": "Guava",
    "quantity": "1 whole",
    "estimated_kcal": 45,
    "note": "Send whole - child washes and eats at school"
  }},
  "drink": {{
    "item": "Water",
    "quantity": "500ml",
    "note": "Avoid dairy drinks unless insulated flask available"
  }},
  "total_kcal": {tiffin_kcal},
  "parent_morning_timeline": [
    {{"time": "6:45 AM", "action": "Make paratha dough (5 min)"}},
    {{"time": "6:50 AM", "action": "Roll and cook parathas (7 min)"}}
  ],
  "picky_eater_backup": "Peanut butter whole wheat sandwich if child refuses paratha",
  "nutrition_achieved": "Good iron, protein, and complex carbs for sustained focus"
}}"""

    prompt = _inject_lang(prompt, language)

    try:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=800,
            messages=[{"role": "user", "content": prompt}],
        )
        raw = response.content[0].text.strip().replace("```json", "").replace("```", "").strip()
        return json.loads(raw)
    except Exception as e:
        return {"error": f"Could not generate tiffin card: {str(e)}"}


def _hours_until_lunch(departure: str, lunch_time: str) -> int:
    try:
        dep_h = int(departure.split(":")[0])
        lunch_h = int(lunch_time.split(":")[0])
        if "PM" in lunch_time and lunch_h != 12:
            lunch_h += 12
        return max(2, lunch_h - dep_h)
    except Exception:
        return 4
