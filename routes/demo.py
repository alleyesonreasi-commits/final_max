import os
from flask import Blueprint, jsonify
from db.connection import get_supabase

demo_bp = Blueprint("demo", __name__)

DEMO_EMAIL = "demo@nutrinext.in"
DEMO_PASSWORD = "Demo@BIC2026"

SHARMA_FAMILY = {
    "state_region": "Maharashtra",
    "language_preference": "Hindi",
    "household_dietary_baseline": "mixed",
    "meals_per_day": "3_meals_snacks",
    "cooking_skill_level": "intermediate",
    "appliances": ["gas_stove", "pressure_cooker", "mixer_grinder", "microwave"],
    "pincode": "400001",
}

SHARMA_MEMBERS = [
    {
        "name": "Rajesh",
        "age": 48, "gender": "male",
        "height_cm": 172, "weight_kg": 88,
        "activity_level": "sedentary",
        "primary_goal": "manage_condition",
        "health_conditions": ["diabetes_type_2", "hypertension"],
        "dietary_type": "occasional_non_veg",
        "religious_cultural_rules": "no_beef",
        "spice_tolerance": "medium",
        "allergies": ["peanuts"],
        "ingredient_dislikes": ["karela", "lauki"],
        "medications": "Metformin 500mg with breakfast and dinner, Amlodipine 5mg at night",
        "tiffin_needed": "office",
        "daily_calorie_target": 1800,
    },
    {
        "name": "Sunita",
        "age": 44, "gender": "female",
        "height_cm": 158, "weight_kg": 65,
        "activity_level": "lightly_active",
        "primary_goal": "maintain",
        "health_conditions": ["anaemia", "hypothyroid"],
        "dietary_type": "strictly_veg",
        "religious_cultural_rules": "sattvic_no_onion_no_garlic",
        "spice_tolerance": "mild",
        "allergies": ["gluten"],
        "ingredient_dislikes": ["capsicum"],
        "medications": "Levothyroxine 50mcg 30 min before breakfast, Iron supplement after lunch",
        "tiffin_needed": "no",
        "daily_calorie_target": 1660,
    },
    {
        "name": "Arjun",
        "age": 16, "gender": "male",
        "height_cm": 170, "weight_kg": 45,
        "activity_level": "very_active",
        "primary_goal": "weight_gain",
        "health_conditions": [],
        "dietary_type": "non_veg",
        "religious_cultural_rules": "no_beef",
        "spice_tolerance": "spicy",
        "allergies": [],
        "ingredient_dislikes": ["bhindi", "tinda"],
        "medications": "",
        "tiffin_needed": "school",
        "daily_calorie_target": 3300,
    },
    {
        "name": "Ananya",
        "age": 8, "gender": "female",
        "height_cm": 126, "weight_kg": 24,
        "activity_level": "moderately_active",
        "primary_goal": "healthy_growth",
        "health_conditions": [],
        "dietary_type": "eggetarian",
        "religious_cultural_rules": "none",
        "spice_tolerance": "mild",
        "allergies": ["dairy"],
        "ingredient_dislikes": ["palak"],
        "medications": "",
        "tiffin_needed": "school",
        "daily_calorie_target": 1710,
    },
]


@demo_bp.route("/api/demo/quick-login", methods=["POST"])
def quick_login():
    supabase = get_supabase()

    user_id = None
    try:
        auth_resp = supabase.auth.sign_in_with_password({
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD,
        })
        user_id = auth_resp.user.id
    except Exception:
        try:
            supabase.auth.sign_up({
                "email": DEMO_EMAIL,
                "password": DEMO_PASSWORD,
                "options": {"data": {"name": "Demo User", "profile_complete": True}},
            })
            auth_resp = supabase.auth.sign_in_with_password({
                "email": DEMO_EMAIL,
                "password": DEMO_PASSWORD,
            })
            user_id = auth_resp.user.id
        except Exception as e:
            return jsonify({"error": f"Demo login failed: {str(e)}"}), 500

    if not user_id:
        return jsonify({"error": "Could not create demo session"}), 500

    try:
        supabase.auth.admin.update_user_by_id(user_id, {
            "user_metadata": {"profile_complete": True, "full_name": "Demo User"}
        })
    except Exception as e:
        print(f"[Demo] Metadata update warning: {e}")

    try:
        fam_res = supabase.table("families").select("id").eq("user_id", user_id).execute()
        if not fam_res.data:
            fam_data = {**SHARMA_FAMILY, "user_id": user_id}
            fam_insert = supabase.table("families").insert(fam_data).execute()
            if not fam_insert.data:
                return jsonify({"error": "Failed to seed demo family"}), 500
            family_id = fam_insert.data[0]["id"]

            for member in SHARMA_MEMBERS:
                supabase.table("family_members").insert({
                    **member, "family_id": family_id
                }).execute()
        else:
            family_id = fam_res.data[0]["id"]
    except Exception as e:
        import traceback
        print(f"[Demo] Family seed ERROR: {e}")
        traceback.print_exc()
        return jsonify({"error": f"Demo family setup failed: {str(e)}"}), 500

    try:
        auth_resp2 = supabase.auth.sign_in_with_password({
            "email": DEMO_EMAIL,
            "password": DEMO_PASSWORD,
        })
        session = auth_resp2.session
    except Exception as e:
        return jsonify({"error": f"Demo re-login failed: {str(e)}"}), 500

    if not session:
        return jsonify({"error": "Could not create demo session"}), 500

    return jsonify({
        "access_token": session.access_token,
        "refresh_token": session.refresh_token,
        "user": {"email": DEMO_EMAIL, "id": user_id},
        "message": "Demo mode active — Sharma family loaded",
    })
