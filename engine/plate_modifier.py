from engine.icmr_constants import ICMR_CLINICAL_RULES


def compute_member_modifiers(members):
    modifier_map = {}
    for member in members:
        mods = []
        additives = []
        withheld = []
        pull_before = None

        conditions = member.get("health_conditions") or []
        if isinstance(conditions, str):
            conditions = [conditions]
        rel = member.get("religious_cultural_rules") or "none"
        age = int(member.get("age") or 25)

        if rel in ("jain_rules", "sattvic_no_onion_no_garlic"):
            pull_before = f"Pull {member.get('name')}'s portion BEFORE adding onion/garlic to tadka"
            withheld.extend(["onion", "garlic"])
        if rel == "jain_rules":
            withheld.extend(["potato", "carrot", "radish", "beetroot", "turnip", "ginger"])

        if any(c in conditions for c in ["diabetes_type_2", "diabetes"]) and "diabetes_type_1" not in conditions:
            mods.append("Reduce rice portion to max 150g; prefer whole wheat/millet roti (ICMR GI: rice=78 high, chapati=62 medium)")
            mods.append("No sugar in preparation; no maida or refined ingredients")
            additives.append("1 tsp flaxseed meal mixed in dough (ALA omega-3)")
            additives.append("Cereal:pulse ratio 3:1 to lower meal GI")

        if "diabetes_type_1" in conditions:
            mods.append("MINIMUM 30g carbs per meal (insulin-dependent — low-carb causes hypoglycemia)")
            mods.append("No meal skipping allowed. Bedtime snack mandatory: 15–20g slow carbs.")
            mods.append("Prefer complex carbs (jowar roti, oats) over simple. NEVER eliminate carbs.")
            additives.append("Glucose tablets on standby (Glucon-D) — add to grocery list")
            additives.append("1 small banana or 4 dates available for hypo rescue")

        if "hypertension" in conditions:
            mods.append("Prepare without added salt; add lemon/amla for flavour")
            withheld.append("salt (use minimal or none)")
            additives.append("Potassium-rich garnish: banana slice or coconut water on side")

        if "anaemia" in conditions:
            additives.append("Lemon wedge on plate (Vitamin C for iron absorption)")
            additives.append("1 tbsp roasted sesame/til (iron boost)")

        if "high_cholesterol" in conditions:
            mods.append("Use max 1 tsp oil; prefer steamed/grilled")
            withheld.append("extra ghee or butter")
            additives.append("Flaxseed (1 tsp) - ALA source")

        if any(c in conditions for c in ["kidney_issues", "ckd"]):
            mods.append("Reduced protein portion; avoid high-potassium garnish in excess")
            withheld.extend(["raw tomato in large amounts", "banana", "coconut water"])

        if "hypothyroid" in conditions:
            goitrogen = ICMR_CLINICAL_RULES.get("hypothyroid", {}).get("goitrogen_foods", [])
            withheld.extend(goitrogen)
            mods.append("No goitrogen vegetables raw - max 2x this week, cooked only")

        if "obesity" in conditions:
            mods.append("Portion size -20%. No second serving. No fried preparation.")
            additives.append("High-fibre side: salad or sprouts")

        if member.get("primary_goal") == "weight_loss":
            mods.append("Portion size -20%. No second serving. High-fibre, high-protein.")
        if member.get("primary_goal") in ("weight_gain", "build_muscle"):
            additives.append("Extra protein side (sprouts/boiled egg/paneer)")
            additives.append("1 tsp ghee added to roti/dal")

        if member.get("spice_tolerance") == "mild":
            mods.append("Prepare with half the chilli; no green chilli for this member")

        if age < 5:
            mods.append("Mash to soft texture; remove whole spices; no chilli; extra ghee for calorie density")
        elif 5 <= age <= 12:
            mods.append("Child-appropriate portion; mild spice; easy to eat finger food if possible")
        elif age >= 60:
            mods.append("Soft texture; avoid very fibrous items; easy to chew")

        member_id = member.get("id", member.get("name", "unknown"))
        modifier_map[member_id] = {
            "modifications": mods,
            "pull_before": pull_before,
            "additives": additives,
            "withheld": withheld,
            "member_name": member.get("name"),
            "member_id": member_id,
        }

    return modifier_map
