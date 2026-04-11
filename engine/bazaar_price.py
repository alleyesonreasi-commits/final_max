import os
import json
import re
from typing import Dict, List, Optional
from datetime import date


def fetch_current_mandi_prices(
    city: str,
    vegetables: List[str],
    state: Optional[str] = None,
) -> Dict:
    import anthropic

    client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY", ""))

    veg_list = ", ".join(vegetables[:12])
    location = f"{city}, {state}" if state else city
    today_str = date.today().strftime("%B %d, %Y")

    prompt = f"""Search for current vegetable and fruit prices in {location} markets today ({today_str}).

I need current retail/mandi prices for these items: {veg_list}

After searching, return this JSON (prices in INR per kg or per unit as appropriate):
{{
  "city": "{city}",
  "date": "{today_str}",
  "source": "web_search",
  "prices": {{
    "tomato": 35,
    "onion": 20,
    "potato": 15
  }},
  "data_freshness": "today",
  "price_alerts": [
    {{
      "item": "tomato",
      "current_price_rs": 80,
      "typical_price_rs": 30,
      "spike_percentage": 167,
      "is_spike": true,
      "reason": "Supply disruption"
    }}
  ],
  "market_note": "Brief note about current market conditions"
}}

If you cannot find prices for a specific item, use 0 for that item.
Return ONLY valid JSON. No markdown. No extra text."""

    try:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1000,
            tools=[{"type": "web_search_20250305", "name": "web_search"}],
            messages=[{"role": "user", "content": prompt}],
        )

        full_text = ""
        for block in response.content:
            if hasattr(block, "text"):
                full_text += block.text

        clean = full_text.replace("```json", "").replace("```", "").strip()

        json_match = re.search(r"\{.*\}", clean, re.DOTALL)
        if json_match:
            price_data = json.loads(json_match.group())
        else:
            price_data = {"prices": {}, "city": city, "source": "web_search_failed"}

    except Exception as e:
        price_data = {"prices": {}, "city": city, "source": "error", "error": str(e)}

    alerts = price_data.get("price_alerts", [])
    substitutions = []
    SUBSTITUTION_MAP = {
        "tomato": "tinned tomatoes, kokum (for sourness), or dried tomato powder",
        "onion": "spring onion, or reduce quantity and add asafoetida (hing)",
        "potato": "sweet potato (healthier), or raw banana",
        "capsicum": "increase onion or add grated carrot for color",
        "green chilli": "black pepper or dried red chilli",
        "paneer": "tofu, or make paneer at home from milk",
        "coriander": "mint (pudina) as substitute garnish",
        "ginger": "dry ginger powder (sonth) - use half the quantity",
        "garlic": "asafoetida (hing)",
        "lemon": "amla powder or raw mango powder (amchur)",
    }
    for alert in alerts:
        if alert.get("is_spike") and alert.get("item") in SUBSTITUTION_MAP:
            substitutions.append({
                "avoid": alert["item"],
                "reason": f"Price spike {alert.get('spike_percentage', '?')}% above normal",
                "use_instead": SUBSTITUTION_MAP[alert["item"]],
            })

    price_data["substitutions"] = substitutions
    price_data["has_price_data"] = bool(price_data.get("prices"))

    return price_data


def apply_mandi_prices_to_grocery(
    grocery_items: List[Dict],
    mandi_prices: Dict[str, float],
) -> List[Dict]:
    updated_items = []
    for item in grocery_items:
        name_lower = item["name"].lower()
        matched = False

        for price_key, price_per_kg in (mandi_prices.get("prices") or {}).items():
            if price_per_kg and price_per_kg > 0 and price_key.lower() in name_lower:
                qty_str = item.get("quantity", "100g")
                qty_match = re.match(r"(\d+\.?\d*)\s*(kg|g|l|ml|pieces?|no)", qty_str.lower())
                if qty_match:
                    num = float(qty_match.group(1))
                    unit = qty_match.group(2)
                    if unit == "g":
                        kg_equiv = num / 1000
                    elif unit == "kg":
                        kg_equiv = num
                    else:
                        kg_equiv = num * 0.05

                    new_cost = max(1, int(kg_equiv * price_per_kg))
                    old_cost = item.get("estimated_cost_rs", 0)
                    item = {
                        **item,
                        "estimated_cost_rs": new_cost,
                        "cost_source": "mandi_live",
                        "old_estimated_cost": old_cost,
                        "price_per_kg_live": price_per_kg,
                        "cost_changed": new_cost != old_cost,
                    }
                    matched = True
                    break

        if not matched:
            item = {**item, "cost_source": "estimated"}
        updated_items.append(item)

    return updated_items
