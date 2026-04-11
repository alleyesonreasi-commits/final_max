from collections import defaultdict
from typing import List, Dict, Optional, Tuple
import re
import math

CATEGORY_MAP = {
    "palak": "vegetables", "spinach": "vegetables", "tamatar": "vegetables",
    "tomato": "vegetables", "pyaaz": "vegetables", "onion": "vegetables",
    "aloo": "vegetables", "potato": "vegetables", "gobhi": "vegetables",
    "cauliflower": "vegetables", "gajar": "vegetables", "carrot": "vegetables",
    "matar": "vegetables", "peas": "vegetables", "bhindi": "vegetables",
    "okra": "vegetables", "lauki": "vegetables", "bottle gourd": "vegetables",
    "baingan": "vegetables", "brinjal": "vegetables", "eggplant": "vegetables",
    "shimla mirch": "vegetables", "capsicum": "vegetables", "karela": "vegetables",
    "bitter gourd": "vegetables", "methi": "vegetables", "fenugreek": "vegetables",
    "tinda": "vegetables", "kheera": "vegetables", "cucumber": "vegetables",
    "mooli": "vegetables", "radish": "vegetables",
    "nimbu": "fruits", "lemon": "fruits", "kela": "fruits",
    "banana": "fruits", "seb": "fruits", "apple": "fruits",
    "aam": "fruits", "mango": "fruits", "papaya": "fruits",
    "guava": "fruits", "amrud": "fruits",
    "paneer": "dairy", "dahi": "dairy", "curd": "dairy",
    "doodh": "dairy", "milk": "dairy", "cream": "dairy",
    "malai": "dairy", "makhan": "dairy", "butter": "dairy",
    "cheese": "dairy",
    "anda": "protein", "egg": "protein", "chicken": "protein",
    "murgh": "protein", "mutton": "protein", "fish": "protein",
    "machli": "protein", "prawns": "protein", "tofu": "protein",
    "adrak": "herbs", "ginger": "herbs", "lahsun": "herbs",
    "garlic": "herbs", "dhania": "herbs", "coriander leaves": "herbs",
    "pudina": "herbs", "mint": "herbs", "hari mirch": "herbs",
    "green chilli": "herbs", "curry patta": "herbs", "curry leaves": "herbs",
}

STAPLES = {
    "atta", "maida", "suji", "semolina", "rice", "basmati rice", "poha",
    "dal", "toor dal", "moong dal", "chana dal", "urad dal", "rajma", "chana",
    "oil", "tel", "ghee", "butter", "vanaspati",
    "namak", "salt", "sendha namak", "rock salt",
    "cheeni", "sugar", "shakkar", "gur", "jaggery",
    "haldi", "turmeric", "lal mirch", "red chilli powder", "dhania powder",
    "coriander powder", "jeera", "cumin seeds", "sarson", "mustard seeds",
    "kali mirch", "black pepper", "garam masala", "chai masala",
    "hing", "asafoetida", "tej patta", "bay leaf", "laung", "cloves",
    "dalchini", "cinnamon", "elaichi", "cardamom", "saunf", "fennel seeds",
    "baking soda", "baking powder", "vinegar",
}


def parse_quantity_to_base_unit(quantity_str: str, ingredient_name: str) -> Tuple[float, str]:
    if not quantity_str:
        return 50.0, "g"

    q = quantity_str.lower().strip()

    CONVERSIONS = {
        "kg": ("g", 1000), "kilogram": ("g", 1000),
        "g": ("g", 1), "gram": ("g", 1),
        "l": ("ml", 1000), "litre": ("ml", 1000), "liter": ("ml", 1000),
        "ml": ("ml", 1),
        "cup": ("ml", 240), "cups": ("ml", 240),
        "tbsp": ("ml", 15), "tablespoon": ("ml", 15),
        "tsp": ("ml", 5), "teaspoon": ("ml", 5),
        "bunch": ("g", 150), "bunches": ("g", 150),
        "piece": ("count", 1), "pieces": ("count", 1),
        "nos": ("count", 1), "no": ("count", 1),
        "medium": ("count", 1), "large": ("count", 1), "small": ("count", 1),
    }

    match = re.match(r"(\d+\.?\d*)\s*([a-zA-Z]+)?", q)
    if not match:
        return 50.0, "g"

    num = float(match.group(1))
    unit = (match.group(2) or "").strip().lower()

    if unit in CONVERSIONS:
        base_unit, factor = CONVERSIONS[unit]
        return num * factor, base_unit

    return num, "g"


def base_to_display(amount: float, base_unit: str, category: str) -> str:
    if base_unit == "count":
        return f"{int(amount)} pieces"
    if base_unit == "ml":
        if category == "dairy" and amount >= 500:
            return f"{amount / 1000:.1f} L"
        return f"{int(amount)} ml"
    if base_unit == "g":
        if amount >= 1000:
            return f"{amount / 1000:.1f} kg"
        return f"{int(amount)} g"
    return f"{int(amount)} {base_unit}"


COST_PER_100G = {
    "palak": 6, "spinach": 6, "tomato": 6, "tamatar": 6,
    "onion": 4, "pyaaz": 4, "potato": 3, "aloo": 3,
    "cauliflower": 5, "gobhi": 5, "carrot": 5, "gajar": 5,
    "peas": 8, "matar": 8, "bhindi": 8, "okra": 8,
    "capsicum": 10, "shimla mirch": 10, "lemon": 15, "nimbu": 15,
    "cucumber": 4, "kheera": 4, "methi": 5, "fenugreek": 5,
    "green chilli": 12, "hari mirch": 12, "ginger": 15, "adrak": 15,
    "garlic": 20, "lahsun": 20, "coriander": 10, "dhania leaves": 10,
    "mint": 8, "pudina": 8,
    "banana": 5, "kela": 5, "apple": 15, "seb": 15,
    "papaya": 4, "guava": 6, "amrud": 6,
    "paneer": 40, "curd": 6, "dahi": 6, "milk": 5,
    "doodh": 5, "cream": 30, "butter": 50, "makhan": 50,
    "egg": 10, "anda": 10, "chicken": 25, "mutton": 50,
    "fish": 20, "tofu": 20,
}
DEFAULT_COST_PER_100G = 6.0


def estimate_cost_rs(name: str, amount: float, base_unit: str) -> int:
    name_lower = name.lower()
    rate = next((v for k, v in COST_PER_100G.items() if k in name_lower), DEFAULT_COST_PER_100G)

    if base_unit == "g":
        return max(1, int((amount / 100) * rate))
    elif base_unit == "ml":
        return max(1, int((amount / 100) * rate * 0.9))
    elif base_unit == "count":
        per_piece = {"egg": 8, "anda": 8, "lemon": 5, "nimbu": 5, "banana": 5}
        piece_rate = next((v for k, v in per_piece.items() if k in name_lower), 5)
        return max(1, int(amount * piece_rate))
    return 1


def extract_grocery_list(
    meal_plan_days: List[Dict],
    member_name: Optional[str] = None,
    for_family: bool = True,
) -> Dict:
    aggregated = defaultdict(lambda: {
        "amount": 0.0,
        "base_unit": "g",
        "category": "other",
        "recipes": set(),
        "raw_names": set(),
    })

    for day in meal_plan_days:
        day_name = day.get("dayName", "Unknown day")
        meals = day.get("meals", {})

        for slot_name, meal in meals.items():
            if not meal or not isinstance(meal, dict):
                continue

            recipe_name = meal.get("recipeName", "Unknown Recipe")
            if recipe_name in ("Eating Out", "Skipped", ""):
                continue

            ingredients = meal.get("ingredients", [])
            if member_name and "memberIngredients" in meal:
                member_ings = (meal.get("memberIngredients") or {}).get(member_name)
                if member_ings:
                    ingredients = member_ings

            for ing in ingredients:
                if not isinstance(ing, dict):
                    continue

                raw_name = ing.get("item", "").strip()
                quantity = ing.get("quantity", "")

                if not raw_name or not quantity:
                    continue

                raw_lower = raw_name.lower()
                if any(staple in raw_lower for staple in STAPLES):
                    continue
                if ing.get("is_staple", False):
                    continue

                amount, base_unit = parse_quantity_to_base_unit(quantity, raw_name)

                normalized = raw_lower.replace("(", "").replace(")", "").strip()
                normalized = re.sub(r"\s+", " ", normalized)
                normalized = normalized.split("(")[0].strip()

                category = next(
                    (v for k, v in CATEGORY_MAP.items() if k in normalized),
                    "vegetables",
                )

                existing = aggregated[normalized]
                existing["amount"] += amount
                existing["base_unit"] = base_unit
                existing["category"] = category
                existing["recipes"].add(f"{day_name} {slot_name}: {recipe_name}")
                existing["raw_names"].add(raw_name)

    items = []
    by_category = defaultdict(list)
    CATEGORY_ORDER = ["vegetables", "fruits", "dairy", "protein", "herbs", "other"]

    for norm_name, data in aggregated.items():
        if data["amount"] <= 0:
            continue

        display_name = norm_name.title()
        display_qty = base_to_display(data["amount"], data["base_unit"], data["category"])
        estimated_cost = estimate_cost_rs(norm_name, data["amount"], data["base_unit"])
        recipes_sorted = sorted(data["recipes"])

        item = {
            "name": display_name,
            "quantity": display_qty,
            "category": data["category"],
            "estimated_cost_rs": estimated_cost,
            "used_in": recipes_sorted,
            "recipe_count": len(data["recipes"]),
            "raw_name_variants": list(data["raw_names"]),
            "extraction_method": "deterministic_1to1",
        }
        items.append(item)
        by_category[data["category"]].append(item)

    category_rank = {cat: i for i, cat in enumerate(CATEGORY_ORDER)}
    items.sort(key=lambda x: (category_rank.get(x["category"], 99), x["name"]))

    total_cost = sum(i["estimated_cost_rs"] for i in items)

    return {
        "items": items,
        "total_cost_rs": total_cost,
        "total_items": len(items),
        "by_category": dict(by_category),
        "extraction_method": "deterministic_1to1",
        "audit_note": "Every item traces to a specific recipe in the meal plan. No AI generation.",
        "coverage_days": len(meal_plan_days),
        "staples_excluded": True,
    }
