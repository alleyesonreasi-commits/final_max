from engine.icmr_constants import ICMR_CLINICAL_RULES


def detect_conflicts(family, members):
    conflicts = []
    hard_constraints = []
    soft_constraints = []

    for member in members:
        allergies = [a for a in (member.get("allergies") or []) if a and a != "none"]
        for allergy in allergies:
            conflicts.append({"level": 1, "type": "allergy", "member": member.get("name"), "detail": allergy})
            hard_constraints.append(
                f"LEVEL-1 ABSOLUTE (ALLERGY): {member.get('name')} has {allergy} allergy. "
                f"NEVER include {allergy} or any {allergy}-containing ingredient in ANY meal this week."
            )

        rel = member.get("religious_cultural_rules") or "none"
        if rel == "jain_rules":
            conflicts.append({"level": 2, "type": "religious", "member": member.get("name"), "detail": "Jain - no root vegetables"})
            hard_constraints.append(
                f"LEVEL-2 ABSOLUTE (JAIN): {member.get('name')} follows Jain diet. "
                f"NEVER use root vegetables in {member.get('name')}'s portion."
            )
        if rel == "sattvic_no_onion_no_garlic":
            hard_constraints.append(f"LEVEL-2 ABSOLUTE (SATTVIC): {member.get('name')} follows sattvic diet. No onion or garlic.")
        if rel == "no_beef":
            hard_constraints.append(f"LEVEL-2 ABSOLUTE: No beef for {member.get('name')}.")
        if rel == "no_pork":
            hard_constraints.append(f"LEVEL-2 ABSOLUTE: No pork for {member.get('name')}.")

        raw_diet = member.get("dietary_type") or ""
        diet_alias = {
            "jain_veg": "jain_vegetarian",
            "strictly_veg": "strictly_vegetarian",
            "occasional_nonveg": "occasional_non_veg",
            "non_veg": "non_vegetarian",
        }
        diet = diet_alias.get(raw_diet, raw_diet)
        if diet in ("strictly_vegetarian", "jain_vegetarian"):
            hard_constraints.append(f"LEVEL-2 ABSOLUTE: {member.get('name')} is strictly vegetarian. Zero meat/fish/eggs.")
        if diet == "eggetarian":
            hard_constraints.append(f"{member.get('name')} is eggetarian - no meat or fish, eggs are fine.")

        meds = member.get("medications") or ""
        if isinstance(meds, list):
            meds = " ".join(meds)
        if meds.strip():
            conflicts.append({"level": 3, "type": "medication", "member": member.get("name"), "detail": meds.strip()})

        conditions = member.get("health_conditions") or []
        if isinstance(conditions, str):
            conditions = [conditions]

        if any(c in conditions for c in ["diabetes_type_2", "diabetes", "diabetes_type_1"]):
            conflicts.append({"level": 4, "type": "clinical", "member": member.get("name"), "detail": "diabetes"})
            hard_constraints.append(f"LEVEL-4 CLINICAL - {member.get('name')}: {ICMR_CLINICAL_RULES['diabetes_type_2']['directive']}")

        if "hypertension" in conditions:
            hard_constraints.append(f"LEVEL-4 CLINICAL - {member.get('name')}: {ICMR_CLINICAL_RULES['hypertension']['directive']}")

        if "anaemia" in conditions:
            hard_constraints.append(f"LEVEL-4 CLINICAL - {member.get('name')}: {ICMR_CLINICAL_RULES['anaemia']['directive']}")

        ckd_keys = ["ckd_dialysis", "ckd_moderate", "ckd_early", "kidney_issues", "ckd"]
        for ckd_key in ckd_keys:
            if ckd_key in conditions:
                rule_key = ckd_key if ckd_key in ICMR_CLINICAL_RULES else "kidney_issues"
                conflicts.append({"level": 4, "type": "clinical", "member": member.get("name"), "detail": ckd_key})
                hard_constraints.append(f"LEVEL-4 CLINICAL - {member.get('name')}: {ICMR_CLINICAL_RULES[rule_key]['directive']}")
                break

        if "high_cholesterol" in conditions:
            hard_constraints.append(f"LEVEL-4 CLINICAL - {member.get('name')}: {ICMR_CLINICAL_RULES['high_cholesterol']['directive']}")

        if "pcos" in conditions:
            hard_constraints.append(f"LEVEL-4 CLINICAL - {member.get('name')}: {ICMR_CLINICAL_RULES['pcos']['directive']}")

        if "hypothyroid" in conditions:
            hard_constraints.append(f"LEVEL-4 CLINICAL - {member.get('name')}: {ICMR_CLINICAL_RULES['hypothyroid']['directive']}")

        if "obesity" in conditions:
            hard_constraints.append(f"LEVEL-4 CLINICAL - {member.get('name')}: {ICMR_CLINICAL_RULES['obesity']['directive']}")

        preg_stages = ["pregnancy_t1", "pregnancy_t2", "pregnancy_t3"]
        for stage in preg_stages:
            if stage in conditions:
                conflicts.append({"level": 4, "type": "clinical", "member": member.get("name"), "detail": stage})
                hard_constraints.append(
                    f"LEVEL-4 CLINICAL - {member.get('name')}: Pregnant ({stage.replace('pregnancy_', 'trimester ')}). "
                    f"Extra calories per ICMR. Include iron/folate-rich foods."
                )
                break

        if any(c in conditions for c in ["lactating_0_6m", "lactating_7_12m"]):
            stage = "0-6 months" if "lactating_0_6m" in conditions else "7-12 months"
            conflicts.append({"level": 4, "type": "clinical", "member": member.get("name"), "detail": "lactating"})
            hard_constraints.append(
                f"LEVEL-4 CLINICAL - {member.get('name')}: Lactating ({stage}). Extra 550-675 kcal/day per ICMR."
            )

        age = int(member.get("age") or 25)
        if age < 5:
            hard_constraints.append(f"LEVEL-4 (AGE <5): {member.get('name')} is under 5. All food must be soft/mashed.")
        elif 5 <= age <= 12:
            hard_constraints.append(f"CHILD (5-12): {member.get('name')} is school-age. Child-appropriate portions.")
        elif age >= 60:
            hard_constraints.append(f"SENIOR (60+): {member.get('name')} is 60+. Soft textures. Easy to chew.")

        goal = member.get("primary_goal") or "maintain"
        if goal == "weight_loss":
            conflicts.append({"level": 5, "type": "goal", "member": member.get("name"), "detail": "weight_loss"})
            soft_constraints.append(
                f"LEVEL-5 GOAL: {member.get('name')} is on weight loss. Energy deficit target: 500-750 kcal/day."
            )
        if goal in ("weight_gain", "build_muscle"):
            conflicts.append({"level": 5, "type": "goal", "member": member.get("name"), "detail": goal})
            soft_constraints.append(f"LEVEL-5 GOAL: {member.get('name')} wants to {goal.replace('_', ' ')}.")

        dislikes = [d for d in (member.get("ingredient_dislikes") or []) if d and d.strip()]
        if dislikes:
            conflicts.append({"level": 6, "type": "preference", "member": member.get("name"), "detail": ", ".join(dislikes)})
            soft_constraints.append(f"LEVEL-6 PREFERENCE: {member.get('name')} dislikes {', '.join(dislikes)}.")

    diet_types = list(set(m.get("dietary_type") or "" for m in members))
    has_nonveg = any("non_veg" in d or d == "non_vegetarian" for d in diet_types)
    has_veg = any("vegetarian" in d for d in diet_types)
    if has_nonveg and has_veg:
        conflicts.append({"level": 2, "type": "dietary_split", "detail": "veg and non-veg members"})
        hard_constraints.append(
            "NOTE: Family has both vegetarian and non-veg members. "
            "Base dish MUST be vegetarian. Non-veg additions as optional side only."
        )

    return {"conflicts": conflicts, "hard_constraints": hard_constraints, "soft_constraints": soft_constraints}
