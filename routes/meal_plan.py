import json
import os
from datetime import date, timedelta
from flask import Blueprint, request, jsonify
from db.connection import get_supabase
from db.members import get_family_by_user_id, get_members_for_family
from engine.icmr_constants import get_icmr_calorie_target, parse_medications, generate_medication_directives
from engine.conflict_detector import detect_conflicts
from engine.plate_modifier import compute_member_modifiers
from engine.language_middleware import inject_language, SUPPORTED_LANGUAGES
from engine.vrat_engine import get_active_vrat, get_vrat_prompt_addition
from engine.ai_client import generate_text
from middleware.auth import require_auth, get_authenticated_user_id

meal_bp = Blueprint("meal_plan", __name__)


def compute_harmony_breakdown(conflicts, members, plan_score):
    score = int(plan_score or 80)

    if score >= 90:
        tier = "Excellent"
    elif score >= 75:
        tier = "Good"
    elif score >= 60:
        tier = "Moderate"
    else:
        tier = "Challenging"

    deductions = []
    additions = []

    conflict_list = conflicts.get("conflicts", [])
    for c in conflict_list:
        level = c.get("level", 6)
        ctype = c.get("type", "")
        member = c.get("member", "Family")
        detail = c.get("detail", "")

        if level == 1:
            deductions.append({
                "category": "Allergy Safety",
                "points": 0,
                "reason": f"{member}'s {detail} allergy — ABSOLUTE constraint, fully enforced"
            })
        elif level == 2 and ctype == "religious":
            deductions.append({
                "category": "Religious/Cultural",
                "points": 2,
                "reason": f"{member} ({detail}) — plate modification required"
            })
        elif level == 2 and ctype == "dietary_split":
            deductions.append({
                "category": "Mixed Diet Household",
                "points": 3,
                "reason": "Veg + non-veg members — base dish forced vegetarian"
            })
        elif level == 3:
            deductions.append({
                "category": "Medication Timing",
                "points": 2,
                "reason": f"{member} — medication window scheduling required"
            })
        elif level == 4:
            deductions.append({
                "category": "Clinical Constraint",
                "points": 2,
                "reason": f"{member} — {detail} management requires plate modification"
            })
        elif level == 5:
            deductions.append({
                "category": "Goal Conflict",
                "points": 1,
                "reason": f"{member} — {detail.replace('_', ' ')} goal diverges from family base"
            })

    has_diabetic = any(
        any(c in (m.get("health_conditions") or []) for c in ["diabetes_type_2", "diabetes_type_1", "diabetes"])
        for m in members
    )
    has_pregnant = any(
        any(c in (m.get("health_conditions") or []) for c in ["pregnancy_t1", "pregnancy_t2", "pregnancy_t3"])
        for m in members
    )
    has_ckd = any(
        any(c in (m.get("health_conditions") or []) for c in ["ckd", "kidney_issues", "ckd_dialysis"])
        for m in members
    )
    has_meds = any((m.get("medications") or "").strip() for m in members)

    if has_diabetic:
        additions.append({
            "category": "Diabetes Management",
            "points": 3,
            "reason": "Low-GI meal structure enforced for diabetic member(s)"
        })
    if has_pregnant:
        additions.append({
            "category": "Pregnancy Nutrition",
            "points": 3,
            "reason": "ICMR trimester-specific calorie additions applied"
        })
    if has_ckd:
        additions.append({
            "category": "Kidney Care",
            "points": 3,
            "reason": "Stage-specific protein and potassium limits enforced"
        })
    if has_meds:
        additions.append({
            "category": "Medication Safety",
            "points": 3,
            "reason": "Drug-food interaction windows scheduled deterministically"
        })

    total_deducted = sum(d["points"] for d in deductions)
    total_added = sum(a["points"] for a in additions)

    return {
        "score": score,
        "tier": tier,
        "deductions": deductions,
        "additions": additions,
        "total_deducted": total_deducted,
        "total_added": total_added,
        "summary": f"{score}/100 — {len(deductions)} constraints managed, {len(additions)} clinical wins"
    }


def _load_planner_prompt():
    try:
        with open("prompts/meal_planner_base.txt", "r") as f:
            return f.read()
    except Exception:
        return ""


@meal_bp.route("/api/meal-plan/generate", methods=["POST"])
@require_auth
def generate_meal_plan():
    data = request.get_json() or {}
    user_id = get_authenticated_user_id()
    language = data.get("language", "en")
    special_request = data.get("special_request", "")

    if not user_id:
        return jsonify({"error": "Authentication required"}), 401

    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"error": "Family profile not found. Complete onboarding first."}), 404

    family_id = family["id"]
    members = get_members_for_family(family_id)
    if not members:
        return jsonify({"error": "No family members found. Add at least one member."}), 404

    calorie_targets = {}
    for m in members:
        target = get_icmr_calorie_target(m)
        calorie_targets[m["name"]] = target
        if not m.get("daily_calorie_target"):
            m["daily_calorie_target"] = target["kcal"]

    conflicts = detect_conflicts(family, members)
    modifiers = compute_member_modifiers(members)

    members_with_meds = []
    for m in members:
        meds = parse_medications(m.get("medications", ""))
        if meds:
            members_with_meds.append({"member_name": m["name"], "medications": meds})
    med_directives = generate_medication_directives(members_with_meds) if members_with_meds else []

    week_start = date.today()
    if week_start.weekday() != 0:
        week_start = week_start - timedelta(days=week_start.weekday())

    day_names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

    vrat_notes = []
    for m in members:
        for i, day_name in enumerate(day_names):
            day_date = (week_start + timedelta(days=i)).isoformat()
            try:
                vrat = get_active_vrat(user_id, m["id"], day_date)
                if vrat:
                    vrat_notes.append(
                        f"{m['name']} on {day_name}: {get_vrat_prompt_addition(vrat['vrat_type'])}"
                    )
            except Exception:
                pass

    member_profiles = []
    for m in members:
        mp = {
            "name": m["name"],
            "age": m["age"],
            "gender": m["gender"],
            "dietary_type": m["dietary_type"],
            "daily_calorie_target": calorie_targets[m["name"]]["kcal"],
            "daily_protein_target": calorie_targets[m["name"]]["protein_g"],
            "health_conditions": m.get("health_conditions") or [],
            "allergies": m.get("allergies") or [],
            "spice_tolerance": m.get("spice_tolerance", "medium"),
            "primary_goal": m.get("primary_goal", "maintain"),
        }
        member_profiles.append(mp)

    hard_constraints_str = "\n".join(f"  - {c}" for c in conflicts["hard_constraints"])
    soft_constraints_str = "\n".join(f"  - {c}" for c in conflicts["soft_constraints"])
    med_str = "\n".join(f"  - {d}" for d in med_directives)
    vrat_str = "\n".join(vrat_notes) if vrat_notes else "  None"
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")

    preference_block = ""
    try:
        sb = get_supabase()
        try:
            pref_res = sb.table("meal_feedback").select("*").eq("family_id", family_id).execute()
        except Exception:
            pref_res = sb.table("meal_feedback").select("id,family_id,meal_plan_id,day_index,meal_type,rating,liked").eq("family_id", family_id).execute()
        pref_rows = pref_res.data or []
        if pref_rows:
            loved = [r["recipe_name"] for r in pref_rows if r.get("rating", 0) >= 4 and r.get("recipe_name")]
            avoided = [r["recipe_name"] for r in pref_rows if r.get("rating", 0) <= 2 and r.get("recipe_name")]
            all_tags = {}
            for r in pref_rows:
                for t in (r.get("feedback_tags") or []):
                    all_tags[t] = all_tags.get(t, 0) + 1
            spice_mild = sum(1 for r in pref_rows if "too_spicy" in (r.get("feedback_tags") or []))
            spice_hot = sum(1 for r in pref_rows if "too_bland" in (r.get("feedback_tags") or []))
            spice_pref = "mild" if spice_mild > spice_hot else ("spicy" if spice_hot > spice_mild else "medium")

            parts = []
            if loved:
                parts.append(f"Family LOVED these recipes (include similar): {', '.join(loved[:8])}")
            if avoided:
                parts.append(f"Family DISLIKED these recipes (NEVER repeat): {', '.join(avoided[:8])}")
            if all_tags.get("too_heavy", 0) >= 2:
                parts.append("Family finds heavy dishes unpleasant — prefer lighter meals")
            if all_tags.get("too_oily", 0) >= 2:
                parts.append("Family dislikes oily food — use minimal oil")
            if all_tags.get("took_too_long", 0) >= 2:
                parts.append("Family prefers quick-cook recipes (under 30 min)")
            if all_tags.get("kid_refused", 0) >= 2:
                parts.append("Children are picky — include kid-friendly options")
            parts.append(f"Family spice preference: {spice_pref}")
            preference_block = "\n\nFAMILY PREFERENCE PROFILE (from past meal ratings):\n" + "\n".join(f"  - {p}" for p in parts)
    except Exception:
        pass

    planner_base = _load_planner_prompt()

    prompt = f"""{planner_base}

You are an ICMR-certified Indian meal planner. Generate a complete 7-day family meal plan.

FAMILY CONTEXT:
  Region: {family.get('state_region', 'India')}
  Dietary Baseline: {family.get('household_dietary_baseline', 'mixed')}
  Meals Per Day: {family.get('meals_per_day', '3')}
  Cooking Skill: {family.get('cooking_skill_level', 'intermediate')}

FAMILY MEMBERS:
{json.dumps(member_profiles, indent=2)}

HARD CONSTRAINTS (NEVER violate):
{hard_constraints_str or '  None'}

SOFT CONSTRAINTS (minimize violations):
{soft_constraints_str or '  None'}

MEDICATION RULES:
{med_str or '  None'}

VRAT CONSTRAINTS:
{vrat_str}

SPECIAL REQUEST: {special_request or 'None'}
{preference_block}

RESPONSE LANGUAGE: {lang_name} (text values only; JSON keys remain English)

Generate a 7-day meal plan following this EXACT JSON structure. Every meal MUST include ingredients array:
{{
  "days": [
    {{
      "dayName": "Monday",
      "date": "{week_start.isoformat()}",
      "meals": {{
        "breakfast": {{
          "recipeName": "...",
          "estimated_kcal": 300,
          "prep_time_mins": 15,
          "icmr_gi": "low",
          "ingredients": [
            {{"item": "Moong Dal", "quantity": "100g", "home_measure": "1/2 cup", "is_staple": false}},
            {{"item": "Oil", "quantity": "1 tsp", "is_staple": true}}
          ],
          "member_plates": {{
            "MemberName": {{
              "portion_note": "2 pieces",
              "modifications": [],
              "additives": [],
              "clinical_warning": ""
            }}
          }}
        }},
        "lunch": {{...same structure...}},
        "dinner": {{...same structure...}}
      }}
    }}
  ],
  "harmony_score": 85,
  "harmony_score_breakdown": {{
    "allergy_safety": 100,
    "clinical_compliance": 90,
    "variety": 80,
    "regional_fit": 85,
    "budget_friendly": 80
  }},
  "nutritional_summary": {{
    "avg_daily_kcal_per_member": {{}},
    "protein_adequacy": "Good",
    "millet_meals_count": 3,
    "iron_rich_meals_count": 5
  }}
}}

Return ONLY valid JSON. No markdown fences. No explanation."""

    prompt = inject_language(prompt, language)

    try:
        raw_text = generate_text(prompt=prompt, max_tokens=30000)
        clean = raw_text.replace("```json", "").replace("```", "").strip()

        plan_data = None
        try:
            plan_data = json.loads(clean)
        except json.JSONDecodeError:
            for attempt in range(5):
                last_brace = clean.rfind("}", 0, len(clean) - attempt)
                if last_brace > 0:
                    try:
                        plan_data = json.loads(clean[: last_brace + 1])
                        break
                    except json.JSONDecodeError:
                        continue
        if plan_data is None:
            return jsonify({"error": "Could not parse meal plan", "raw": clean[:500]}), 500

    except Exception as e:
        return jsonify({"error": f"Meal plan generation failed: {str(e)}"}), 500

    supabase = get_supabase()
    member_calorie_map = {m["name"]: calorie_targets[m["name"]] for m in members}

    try:
        save_data = {
            "family_id": family_id,
            "user_id": user_id,
            "week_start": week_start.isoformat(),
            "days": plan_data.get("days", []),
            "conflicts_resolved": conflicts["conflicts"],
            "nutritional_summary": plan_data.get("nutritional_summary", {}),
            "harmony_score": plan_data.get("harmony_score"),
            "harmony_score_breakdown": compute_harmony_breakdown(
                conflicts, members, plan_data.get("harmony_score", 80)
            ),
            "member_calorie_targets": member_calorie_map,
            "special_request": special_request,
            "generation_status": "done",
        }
        res = supabase.table("meal_plans").insert(save_data).execute()
        plan_id = res.data[0]["id"] if res.data else None
    except Exception as e:
        plan_id = None
        plan_data["save_error"] = str(e)

    plan_data["plan_id"] = plan_id
    plan_data["member_calorie_targets"] = member_calorie_map
    plan_data["conflicts_resolved"] = conflicts["conflicts"]
    plan_data["harmony_score_breakdown"] = compute_harmony_breakdown(
        conflicts, members, plan_data.get("harmony_score", 80)
    )

    return jsonify(plan_data)


@meal_bp.route("/api/meal-plan/latest", methods=["GET"])
@require_auth
def get_latest():
    user_id = get_authenticated_user_id()
    if not user_id:
        return jsonify({"error": "Authentication required"}), 401

    family = get_family_by_user_id(user_id)
    if not family:
        return jsonify({"error": "No family profile found"}), 404

    supabase = get_supabase()
    res = (
        supabase.table("meal_plans")
        .select("*")
        .eq("family_id", family["id"])
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not res.data:
        return jsonify({"error": "No meal plan found. Generate one first."}), 404

    return jsonify(res.data[0])
