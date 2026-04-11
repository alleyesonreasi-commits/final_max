ICMR_CALORIE_TABLE = [
    {"label": "Infant 0-6m", "age_min": 0, "age_max": 0, "gender": "both", "activity": "any", "kcal": 92, "protein_g": 1.16, "per_kg": True, "ref_weight_kg": 5.4},
    {"label": "Infant 7-12m", "age_min": 0, "age_max": 1, "gender": "both", "activity": "any", "kcal": 80, "protein_g": 1.69, "per_kg": True, "ref_weight_kg": 8.5},
    {"label": "Children 1-3y", "age_min": 1, "age_max": 3, "gender": "both", "activity": "any", "kcal": 1110, "protein_g": 38, "per_kg": False, "ref_weight_kg": 12.9},
    {"label": "Children 4-6y", "age_min": 4, "age_max": 6, "gender": "both", "activity": "any", "kcal": 1370, "protein_g": 46, "per_kg": False, "ref_weight_kg": 18.3},
    {"label": "Children 7-9y", "age_min": 7, "age_max": 9, "gender": "both", "activity": "any", "kcal": 1710, "protein_g": 59, "per_kg": False, "ref_weight_kg": 25.3},
    {"label": "Boys 10-12y", "age_min": 10, "age_max": 12, "gender": "male", "activity": "any", "kcal": 2230, "protein_g": 76, "per_kg": False, "ref_weight_kg": 34.9},
    {"label": "Girls 10-12y", "age_min": 10, "age_max": 12, "gender": "female", "activity": "any", "kcal": 2060, "protein_g": 70, "per_kg": False, "ref_weight_kg": 36.4},
    {"label": "Boys 13-15y", "age_min": 13, "age_max": 15, "gender": "male", "activity": "any", "kcal": 2860, "protein_g": 95, "per_kg": False, "ref_weight_kg": 50.5},
    {"label": "Girls 13-15y", "age_min": 13, "age_max": 15, "gender": "female", "activity": "any", "kcal": 2410, "protein_g": 81, "per_kg": False, "ref_weight_kg": 49.8},
    {"label": "Boys 16-18y", "age_min": 16, "age_max": 18, "gender": "male", "activity": "any", "kcal": 3300, "protein_g": 107, "per_kg": False, "ref_weight_kg": 64.4},
    {"label": "Girls 16-18y", "age_min": 16, "age_max": 18, "gender": "female", "activity": "any", "kcal": 2490, "protein_g": 85, "per_kg": False, "ref_weight_kg": 55.7},
    {"label": "Adult Man Sedentary", "age_min": 18, "age_max": 59, "gender": "male", "activity": "sedentary", "kcal": 2080, "protein_g": 72, "per_kg": False, "ref_weight_kg": 65},
    {"label": "Adult Man Moderate", "age_min": 18, "age_max": 59, "gender": "male", "activity": "moderate", "kcal": 2680, "protein_g": 90, "per_kg": False, "ref_weight_kg": 65},
    {"label": "Adult Man Heavy", "age_min": 18, "age_max": 59, "gender": "male", "activity": "heavy", "kcal": 3490, "protein_g": 60, "per_kg": False, "ref_weight_kg": 60},
    {"label": "Adult Woman Sedentary", "age_min": 18, "age_max": 59, "gender": "female", "activity": "sedentary", "kcal": 1660, "protein_g": 57, "per_kg": False, "ref_weight_kg": 55},
    {"label": "Adult Woman Moderate", "age_min": 18, "age_max": 59, "gender": "female", "activity": "moderate", "kcal": 2125, "protein_g": 72, "per_kg": False, "ref_weight_kg": 55},
    {"label": "Adult Woman Heavy", "age_min": 18, "age_max": 59, "gender": "female", "activity": "heavy", "kcal": 2850, "protein_g": 55, "per_kg": False, "ref_weight_kg": 55},
    {"label": "Pregnant Woman", "age_min": 18, "age_max": 45, "gender": "female", "activity": "sedentary", "kcal": 2020, "protein_g": 72, "per_kg": False, "ref_weight_kg": 65},
    {"label": "Lactating 0-6m", "age_min": 18, "age_max": 45, "gender": "female", "activity": "any", "kcal": 2245, "protein_g": 77, "per_kg": False, "ref_weight_kg": None},
    {"label": "Lactating 6-12m", "age_min": 18, "age_max": 45, "gender": "female", "activity": "any", "kcal": 2070, "protein_g": 68, "per_kg": False, "ref_weight_kg": None},
    {"label": "Elderly Man >60y", "age_min": 60, "age_max": 120, "gender": "male", "activity": "sedentary", "kcal": 1710, "protein_g": 62, "per_kg": False, "ref_weight_kg": None},
    {"label": "Elderly Woman >60y", "age_min": 60, "age_max": 120, "gender": "female", "activity": "sedentary", "kcal": 1500, "protein_g": 56, "per_kg": False, "ref_weight_kg": None},
]

ACTIVITY_MAP = {
    "sedentary": "sedentary",
    "lightly_active": "sedentary",
    "moderately_active": "moderate",
    "moderate": "moderate",
    "very_active": "heavy",
    "heavy": "heavy",
}

PREGNANCY_LACTATION_ROWS = {
    "pregnant_t1": {"kcal": 2020, "protein_g": 72},
    "pregnant_t2": {"kcal": 2370, "protein_g": 95},
    "pregnant_t3": {"kcal": 2620, "protein_g": 95},
    "pregnant": {"kcal": 2370, "protein_g": 95},
    "lactating_0_6m": {"kcal": 2245, "protein_g": 77},
    "lactating": {"kcal": 2245, "protein_g": 77},
    "lactating_6_12m": {"kcal": 2070, "protein_g": 68},
}


def get_icmr_calorie_target(member):
    age = int(member.get("age", 25) or 25)
    gender = (member.get("gender") or "male").lower()
    activity = ACTIVITY_MAP.get(member.get("activity_level", "moderate"), "moderate")
    weight = float(member.get("weight_kg") or 0) or None
    conds = member.get("health_conditions") or []
    if isinstance(conds, str):
        conds = [conds]

    for key, vals in PREGNANCY_LACTATION_ROWS.items():
        if key in conds:
            return dict(vals)

    row = None
    for r in ICMR_CALORIE_TABLE:
        age_match = age >= r["age_min"] and age <= r["age_max"]
        gender_match = r["gender"] == "both" or r["gender"] == gender
        act_match = r["activity"] == "any" or r["activity"] == activity
        if age_match and gender_match and act_match:
            row = r
            break

    if not row:
        for r in ICMR_CALORIE_TABLE:
            if age >= r["age_min"] and age <= r["age_max"] and (r["gender"] == "both" or r["gender"] == gender):
                row = r
                break

    if not row:
        return {"kcal": 2000, "protein_g": 60}

    if row["per_kg"]:
        bw = weight or row.get("ref_weight_kg") or 7
        return {"kcal": round(row["kcal"] * bw), "protein_g": round(row["protein_g"] * bw)}

    return {"kcal": row["kcal"], "protein_g": row["protein_g"]}


ICMR_GI_TABLE = {
    "rice": {"gi": 78.23, "category": "high"},
    "wheat_chapati": {"gi": 65.66, "category": "medium"},
    "mixed_dhal": {"gi": 43.64, "category": "low"},
    "red_gram_toor_dal": {"gi": 43.01, "category": "low"},
    "green_gram_moong_dal": {"gi": 42.45, "category": "low"},
    "masoor_dhal": {"gi": 42.15, "category": "low"},
    "bengal_gram_chana": {"gi": 37.95, "category": "low"},
    "onion_dosa": {"gi": 79.69, "category": "high"},
    "plain_dosa": {"gi": 79.39, "category": "high"},
    "lemon_rice": {"gi": 79.30, "category": "high"},
    "vegetable_biryani": {"gi": 74.53, "category": "high"},
    "idli_sambar": {"gi": 68.69, "category": "medium"},
    "chapati": {"gi": 62.43, "category": "medium"},
    "pesarattu": {"gi": 60.69, "category": "medium"},
    "vada_sambar": {"gi": 36.89, "category": "low"},
}

DIABETIC_PREFERRED_FOODS = [
    "whole wheat roti", "jowar roti", "bajra roti", "ragi roti",
    "moong dal", "toor dal", "masoor dal", "chana dal", "rajma", "chana",
    "oats", "barley", "brown rice", "millets",
    "vada sambar", "pesarattu", "idli sambar",
]

DIABETIC_AVOID_FOODS = [
    "plain white rice in large portions", "plain dosa", "onion dosa",
    "lemon rice", "vegetable biryani", "maida", "white bread",
    "biscuits", "cakes", "sugar-sweetened beverages", "fruit juice",
    "sweets", "mithai", "deep-fried snacks",
]

ICMR_CLINICAL_RULES = {
    "diabetes_type_2": {
        "avoid": DIABETIC_AVOID_FOODS,
        "prefer": DIABETIC_PREFERRED_FOODS,
        "limits": [
            "Max 150g white rice per meal (prefer whole grain roti)",
            "Added sugar <5% of daily energy (~25g max at 2000 kcal)",
            "GI > 70 foods: avoid (rice GI=78, plain dosa GI=79 per ICMR Annexure III)",
        ],
        "directive": "DIABETES (ICMR): Avoid high-GI foods (rice GI=78, plain dosa GI=79 per ICMR data). Prefer moong/toor dal (GI=42-43), rajma/chana (GI=38), whole wheat roti (GI=62), oats. Max 150g white rice per meal; use millet or jowar roti instead. Zero added sugar, sweets, biscuits, maida, fruit juice. Include cereal:pulse ratio 3:1 or 5:1 per ICMR to lower meal GI.",
    },
    "hypertension": {
        "limits": ["Max salt: 5g (1 teaspoon) per day (ICMR/WHO)", "Sodium max: 2300mg/day"],
        "avoid_foods": ["papad", "pickle", "salted chips", "namkeen", "ketchup", "processed foods", "MSG"],
        "directive": "HYPERTENSION (ICMR): Maximum 5g salt/day (WHO/ICMR). No papad, pickle, salted namkeen, processed food. No added salt in this member's portion. Include potassium-rich foods (banana, coconut water, beans, dry fruits, 400g vegetables/day).",
    },
    "anaemia": {
        "iron_rich_foods": ["rajma", "chana", "palak", "ragi", "dates", "green leafy vegetables", "pulses", "dry fruits", "eggs", "meat", "fish"],
        "vitamin_c_pairs": ["lemon", "amla", "guava", "orange", "tomato", "pineapple"],
        "tea_iron_gap_hours": 1,
        "directive": "ANAEMIA (ICMR): Include iron-rich foods in at least 2 meals/day. MANDATORY: pair each iron-rich meal with vitamin C source (lemon wedge, amla chutney, guava). NEVER schedule tea within 1 hour of iron-rich meals.",
    },
    "obesity": {
        "limits": ["Energy deficit: 500-750 kcal/day below TDEE", "Minimum diet: 1000 kcal/day", "Safe loss rate: 0.5 kg/week"],
        "directive": "OBESITY (ICMR Guideline 9): Portion size -20%. No fried foods. No maida, biscuits, cakes, UPFs, sugar-sweetened drinks. High-fibre meals. Include millets for at least 20-30% of cereal portion per ICMR.",
    },
    "high_cholesterol": {
        "limits": ["Ghee/butter: max 1-2 teaspoons/day", "Total fat: <=30% of energy"],
        "directive": "HIGH CHOLESTEROL (ICMR Guideline 7): Max 1 tsp ghee/butter per day. No vanaspati. No deep-fried foods. Include ALA-rich foods: flaxseed, walnuts, soyabean.",
    },
    "pcos": {
        "directive": "PCOS: Same rules as diabetes (low-GI, high-fibre). Include anti-inflammatory foods: turmeric, flaxseed, walnuts. Protein with every meal. Millets preferred over refined grains.",
    },
    "hypothyroid": {
        "goitrogen_foods": ["cabbage", "cauliflower", "broccoli", "radish", "mustard greens"],
        "directive": "HYPOTHYROID: Limit goitrogen vegetables (cabbage, cauliflower, broccoli, radish, mustard greens) to max 2 times this week - ALWAYS cooked. No soy or tofu for this member.",
    },
    "kidney_issues": {
        "directive": "KIDNEY DISEASE (CKD): Moderate protein restriction. Avoid high-potassium foods in excess. Avoid high-phosphorus foods. Strict low-sodium.",
    },
    "ckd_early": {
        "directive": "CKD EARLY STAGE (ICMR): Moderate protein restriction - 0.8g/kg/day. Strict low-sodium (max 5g salt/day).",
    },
    "ckd_moderate": {
        "directive": "CKD MODERATE STAGE (ICMR): Restricted protein - 0.6g/kg/day. Strict low-sodium. LIMIT potassium. LIMIT phosphorus.",
    },
    "ckd_dialysis": {
        "directive": "CKD DIALYSIS STAGE (ICMR): HIGHER protein needed - 1.0-1.2g/kg/day. STRICT potassium and phosphorus limits. Strict low-sodium.",
    },
}

ICMR_SODIUM_RULES = {
    "max_salt_g_per_day": 5,
    "equivalent_sodium_mg_per_day": 2300,
    "potassium_target_mg_per_day": 3800,
    "high_sodium_foods_to_avoid": [
        "papad", "pickle", "chips", "namkeen", "packaged soups", "ketchup",
        "salted butter", "processed cheese", "canned foods", "MSG",
    ],
}

ICMR_IRON_RDA = {
    "adult_man": 17,
    "adult_woman": 21,
    "pregnant": 35,
    "lactating": 21,
    "boys_10_12": 21,
    "girls_10_12": 27,
    "boys_13_15": 32,
    "girls_13_15": 27,
}

ICMR_IRON_IN_FOODS_PER_100G = {
    "cereals": 2.73,
    "millets": 3.20,
    "pulses": 6.25,
    "GLVs": 8.07,
    "nuts": 6.58,
    "dry_spices": 11.73,
    "dry_fish": 12.08,
    "egg": 1.43,
    "meat_poultry": 1.49,
    "fish": 2.16,
    "fruits": 0.59,
    "vegetables": 0.95,
    "milk": 0.18,
}

ICMR_MACRO_TARGETS = {
    "carbs_percent_min": 50,
    "carbs_percent_max": 55,
    "protein_percent_min": 10,
    "protein_percent_max": 15,
    "fat_percent_min": 20,
    "fat_percent_max": 30,
    "fibre_g_per_1000_kcal": 25,
    "max_added_sugar_percent_energy": 5,
    "millet_percent_of_cereals_adult_min": 20,
    "millet_percent_of_cereals_adult_max": 30,
    "cereal_pulse_ratio_recommended": "3:1",
}

MEDICATION_RULES = {
    "metformin": {
        "brands": ["glycomet", "glucophage", "metformin", "gluconorm", "glyciphage"],
        "timing": "with_or_after_food",
        "directive": "METFORMIN: The meal MUST contain solid food. Avoid high-GI foods in that slot.",
    },
    "iron_supplement": {
        "brands": ["ferrous sulphate", "feso4", "autrin", "livogen", "iron pill", "iron tablet", "ifa tablet"],
        "timing": "no_calcium_2h",
        "directive": "IRON SUPPLEMENT: NO dairy, NO tea, NO coffee within 2 hours. MUST pair with Vitamin C source.",
    },
    "levothyroxine": {
        "brands": ["eltroxin", "thyronorm", "thyrox", "levothyroxine", "thyroid tablet"],
        "timing": "30_60_min_before_first_meal",
        "directive": "LEVOTHYROXINE: Drug taken 30-60 min BEFORE breakfast. Breakfast MUST NOT contain soy, dairy, coffee, or tea.",
    },
    "warfarin": {
        "brands": ["warf", "acitrom", "warfarin", "coumadin", "blood thinner"],
        "timing": "consistent_vit_k",
        "directive": "WARFARIN: Keep Vitamin K foods CONSISTENT at exactly 2-3 servings per week. ZERO grapefruit.",
    },
    "amlodipine": {
        "brands": ["amlong", "stamlo", "amlodipine", "norvasc", "bp tablet"],
        "timing": "with_meals",
        "directive": "AMLODIPINE: Zero grapefruit. Reinforce low-sodium, potassium-rich foods.",
    },
    "atorvastatin": {
        "brands": ["atorva", "lipitor", "atorvastatin", "rosuvastatin", "statin", "cholesterol tablet"],
        "timing": "evening_preferred",
        "directive": "ATORVASTATIN: Zero grapefruit. Apply high_cholesterol rules.",
    },
    "insulin": {
        "brands": ["insulin", "novorapid", "humalog", "lantus", "tresiba", "mixtard"],
        "timing": "per_type",
        "directive": "INSULIN: Every meal MUST have minimum 30g carbohydrates. No meal can be skipped.",
    },
}


def parse_medications(medication_text):
    if not medication_text or not medication_text.strip():
        return []
    text = medication_text.lower()
    found = []
    for key, rule in MEDICATION_RULES.items():
        for brand in rule["brands"]:
            if brand in text:
                meal_slot = "general"
                idx = text.find(brand)
                start = max(0, idx - 50)
                end = min(len(text), idx + len(brand) + 50)
                surrounding = text[start:end]
                if any(w in surrounding for w in ["breakfast", "morning", "subah"]):
                    meal_slot = "breakfast"
                elif any(w in surrounding for w in ["lunch", "dopahar", "afternoon"]):
                    meal_slot = "lunch"
                elif any(w in surrounding for w in ["dinner", "night", "raat", "evening"]):
                    meal_slot = "dinner"
                found.append({"drug": key, "rule": rule, "meal_slot": meal_slot})
                break
    return found


def generate_medication_directives(members_with_meds):
    directives = []
    for entry in members_with_meds:
        member_name = entry["member_name"]
        for med in entry["medications"]:
            directives.append(f"[{member_name} - Slot: {med['meal_slot'].upper()}] {med['rule']['directive']}")
    return directives
