from dataclasses import dataclass, field
from typing import List, Dict, Optional, Tuple
from enum import Enum
import math


class SlotStatus(Enum):
    PLANNED = "planned"
    EATEN = "eaten"
    SKIPPED = "skipped"
    ALTERED = "altered"
    OFF_PLAN = "off_plan"


@dataclass
class MealSlot:
    slot_id: str
    recipe_name: str
    planned_kcal: int
    planned_protein_g: float = 0.0
    planned_carbs_g: float = 0.0
    planned_fat_g: float = 0.0
    status: SlotStatus = SlotStatus.PLANNED
    actual_kcal: Optional[int] = None
    actual_food: Optional[str] = None


@dataclass
class ClinicalConstraints:
    max_single_meal_kcal: int = 9999
    min_single_meal_kcal: int = 150
    max_carbs_g_per_meal: float = 9999.0
    max_sodium_mg_per_day: int = 2300
    prefer_low_gi: bool = False
    prefer_high_protein: bool = False
    avoid_high_potassium: bool = False
    conditions_active: List[str] = field(default_factory=list)


CONDITION_CAPS = {
    "diabetes": {"max_single_meal_kcal": 450, "max_carbs_g_per_meal": 60, "prefer_low_gi": True},
    "diabetes_type_1": {"max_single_meal_kcal": 450, "max_carbs_g_per_meal": 55, "prefer_low_gi": True},
    "diabetes_type_2": {"max_single_meal_kcal": 450, "max_carbs_g_per_meal": 60, "prefer_low_gi": True},
    "hypertension": {"max_sodium_mg_per_day": 1500},
    "pcod": {"max_single_meal_kcal": 500, "prefer_low_gi": True},
    "obesity": {"max_single_meal_kcal": 500},
    "ckd": {"max_single_meal_kcal": 400, "avoid_high_potassium": True},
    "ckd_moderate": {"max_single_meal_kcal": 380, "avoid_high_potassium": True},
    "ckd_dialysis": {"max_single_meal_kcal": 350, "avoid_high_potassium": True, "max_carbs_g_per_meal": 50},
}


def build_clinical_constraints(health_conditions: List[str]) -> ClinicalConstraints:
    cc = ClinicalConstraints(conditions_active=health_conditions)
    for condition in health_conditions:
        caps = CONDITION_CAPS.get(condition.lower(), {})
        for attr, val in caps.items():
            current = getattr(cc, attr, None)
            if isinstance(current, (int, float)) and isinstance(val, (int, float)):
                setattr(cc, attr, min(current, val))
            elif isinstance(current, bool):
                setattr(cc, attr, current or val)
    return cc


SLOT_WEIGHTS = {
    "breakfast": 0.30,
    "morning_snack": 0.10,
    "lunch": 0.35,
    "evening_snack": 0.10,
    "dinner": 0.30,
    "snack": 0.10,
}


class NutritionalRebalancer:
    def __init__(self, member_profile: Dict, daily_target_kcal: int):
        self.profile = member_profile
        self.daily_target = daily_target_kcal
        self.member_name = member_profile.get("name", "Member")
        self.conditions = [c.lower() for c in (member_profile.get("health_conditions") or [])]
        self.constraints = build_clinical_constraints(self.conditions)

    def rebalance(self, slots: List[MealSlot]) -> Dict:
        consumed_kcal, skipped_kcal, remaining_slots = self._categorize_slots(slots)

        remaining_budget = self.daily_target - consumed_kcal
        overage = max(0, consumed_kcal - self.daily_target)
        warnings = []
        clinical_flags = []

        if remaining_budget <= 0 and remaining_slots:
            warnings.append(
                f"{self.member_name} has already consumed {consumed_kcal} kcal "
                f"(target: {self.daily_target} kcal). Remaining meals should be very light."
            )
            adjustments = {}
            for slot in remaining_slots:
                adjustments[slot.slot_id] = {
                    "adjusted_kcal": self.constraints.min_single_meal_kcal,
                    "delta": self.constraints.min_single_meal_kcal - slot.planned_kcal,
                    "directive": "LIGHT_ONLY",
                    "suggest_type": "fruits_or_salad",
                    "prefer_low_gi": self.constraints.prefer_low_gi,
                }
            return self._build_result(adjustments, consumed_kcal, 0, overage, warnings, clinical_flags, slots)

        adjustments = self._distribute_budget(remaining_slots, remaining_budget)
        adjustments, clinical_flags = self._apply_clinical_caps(adjustments, remaining_slots)

        week_adjustment = {}
        if overage > 200:
            week_adjustment = {
                "suggested": True,
                "tomorrow_reduction_kcal": min(overage // 2, 300),
                "reason": f"Today's overage ({overage} kcal) is significant. Tomorrow's first meal should be reduced.",
            }

        return self._build_result(
            adjustments, consumed_kcal, remaining_budget, overage,
            warnings, clinical_flags, slots, week_adjustment
        )

    def _categorize_slots(self, slots: List[MealSlot]) -> Tuple[int, int, List[MealSlot]]:
        consumed_kcal = 0
        skipped_kcal = 0
        remaining_slots = []

        for slot in slots:
            if slot.status == SlotStatus.EATEN:
                consumed_kcal += slot.actual_kcal or slot.planned_kcal
            elif slot.status == SlotStatus.ALTERED:
                consumed_kcal += slot.actual_kcal or slot.planned_kcal
            elif slot.status == SlotStatus.OFF_PLAN:
                consumed_kcal += slot.actual_kcal or 0
            elif slot.status == SlotStatus.SKIPPED:
                skipped_kcal += slot.planned_kcal
            elif slot.status == SlotStatus.PLANNED:
                remaining_slots.append(slot)

        return consumed_kcal, skipped_kcal, remaining_slots

    def _distribute_budget(self, remaining_slots: List[MealSlot], remaining_budget: int) -> Dict:
        if not remaining_slots:
            return {}

        total_weight = sum(SLOT_WEIGHTS.get(slot.slot_id, 0.25) for slot in remaining_slots)
        if total_weight == 0:
            total_weight = len(remaining_slots)

        adjustments = {}
        allocated = 0
        for i, slot in enumerate(remaining_slots):
            weight = SLOT_WEIGHTS.get(slot.slot_id, 0.25)
            if i == len(remaining_slots) - 1:
                raw_kcal = remaining_budget - allocated
            else:
                raw_kcal = math.floor((weight / total_weight) * remaining_budget)

            allocated += raw_kcal
            delta = raw_kcal - slot.planned_kcal

            if raw_kcal < slot.planned_kcal * 0.75:
                directive = "REDUCE_SIGNIFICANTLY"
            elif raw_kcal < slot.planned_kcal * 0.90:
                directive = "REDUCE_SLIGHTLY"
            elif raw_kcal > slot.planned_kcal * 1.25:
                directive = "INCREASE_SIGNIFICANTLY"
            elif raw_kcal > slot.planned_kcal * 1.10:
                directive = "INCREASE_SLIGHTLY"
            else:
                directive = "NORMAL"

            adjustments[slot.slot_id] = {
                "adjusted_kcal": max(raw_kcal, self.constraints.min_single_meal_kcal),
                "planned_kcal": slot.planned_kcal,
                "delta": delta,
                "directive": directive,
                "prefer_low_gi": self.constraints.prefer_low_gi,
                "avoid_high_potassium": self.constraints.avoid_high_potassium,
            }

        return adjustments

    def _apply_clinical_caps(self, adjustments: Dict, remaining_slots: List[MealSlot]) -> Tuple[Dict, List[str]]:
        flags = []
        for slot in remaining_slots:
            adj = adjustments.get(slot.slot_id, {})
            raw = adj.get("adjusted_kcal", slot.planned_kcal)

            if raw > self.constraints.max_single_meal_kcal:
                capped = self.constraints.max_single_meal_kcal
                adj["adjusted_kcal"] = capped
                adj["was_capped"] = True
                adj["cap_source"] = ", ".join(self.constraints.conditions_active)
                flags.append(
                    f"{slot.slot_id.capitalize()} capped to {capped} kcal "
                    f"(clinical limit for {adj['cap_source']}). "
                    f"Excess {raw - capped} kcal cannot be redistributed today."
                )
                adjustments[slot.slot_id] = adj

        return adjustments, flags

    def _build_result(self, adjustments, consumed, remaining, overage,
                      warnings, clinical_flags, all_slots, week_adj=None) -> Dict:
        skipped_count = sum(1 for s in all_slots if s.status == SlotStatus.SKIPPED)

        reasoning_parts = [
            f"{self.member_name} has consumed {consumed} kcal of {self.daily_target} kcal daily target."
        ]
        if skipped_count > 0:
            reasoning_parts.append(f"{skipped_count} meal(s) skipped.")
        if overage > 0:
            reasoning_parts.append(f"Over target by {overage} kcal.")
        elif remaining > 0:
            reasoning_parts.append(f"{remaining} kcal budget redistributed across {len(adjustments)} remaining meal(s).")

        return {
            "adjustments": adjustments,
            "consumed_kcal": consumed,
            "remaining_budget": remaining,
            "overage_kcal": overage,
            "daily_target": self.daily_target,
            "warnings": warnings,
            "clinical_flags": clinical_flags,
            "reasoning": " ".join(reasoning_parts),
            "week_adjustment": week_adj or {},
        }


def build_rebalance_ai_prompt(
    rebalance_result: Dict,
    remaining_slots: List[MealSlot],
    member_profile: Dict,
    language: str = "en",
) -> str:
    from engine.language_middleware import SUPPORTED_LANGUAGES

    adjustments = rebalance_result["adjustments"]
    conditions = member_profile.get("health_conditions", [])
    dietary_type = member_profile.get("dietary_type", "mixed")
    member_name = member_profile.get("name", "the user")
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")

    slot_lines = []
    for slot in remaining_slots:
        adj = adjustments.get(slot.slot_id, {})
        kcal = adj.get("adjusted_kcal", slot.planned_kcal)
        delta = adj.get("delta", 0)
        direct = adj.get("directive", "NORMAL")
        low_gi = adj.get("prefer_low_gi", False)
        no_k = adj.get("avoid_high_potassium", False)

        delta_str = (f"+{delta}" if delta >= 0 else str(delta)) + " kcal from original plan"
        gi_note = " | Use LOW-GI ingredients only (GI < 55)" if low_gi else ""
        k_note = " | Avoid high-potassium foods" if no_k else ""
        cap_note = f" [CAPPED by clinical rule: {adj.get('cap_source', '')}]" if adj.get("was_capped") else ""

        slot_lines.append(
            f"  - {slot.slot_id.upper()}: Suggest ONE Indian recipe for ~{kcal} kcal "
            f"(was {slot.planned_kcal} kcal planned, {delta_str}). "
            f"Directive: {direct}.{gi_note}{k_note}{cap_note}"
        )

    conditions_str = ", ".join(conditions) if conditions else "None"
    warnings_text = "\n".join(f"  {w}" for w in rebalance_result.get("warnings", []))
    flags_text = "\n".join(f"  {f}" for f in rebalance_result.get("clinical_flags", []))

    prompt = f"""You are a certified Indian clinical nutritionist helping rebalance a meal plan in real-time.

MEMBER: {member_name}
DAILY CALORIE TARGET: {rebalance_result['daily_target']} kcal
CONSUMED SO FAR TODAY: {rebalance_result['consumed_kcal']} kcal
REMAINING BUDGET: {rebalance_result['remaining_budget']} kcal
DIETARY TYPE: {dietary_type}
HEALTH CONDITIONS: {conditions_str}

CLINICAL WARNINGS ACTIVE:
{warnings_text if warnings_text else "  None"}

CLINICAL FLAGS:
{flags_text if flags_text else "  None"}

REBALANCING REASON: {rebalance_result['reasoning']}

FOR EACH REMAINING MEAL SLOT, suggest ONE specific Indian recipe:
{chr(10).join(slot_lines)}

RULES FOR YOUR SUGGESTIONS:
1. Suggest REAL, named Indian recipes
2. Each suggestion must be achievable in under 30 minutes
3. Prefer recipes using common pantry staples
4. The recipe must respect the dietary type: {dietary_type}
5. For REDUCE directives: suggest porridge, khichdi, dal soup, salad, fruit
6. For INCREASE directives: add a protein side - do NOT upsize carbs
7. All recipe names and descriptions must be in: {lang_name}

RESPONSE FORMAT - Return ONLY this JSON, no markdown, no explanation:
{{
  "suggestions": [
    {{
      "slot_id": "lunch",
      "recipe": "Moong Dal Khichdi",
      "estimated_kcal": 320,
      "estimated_protein_g": 12,
      "prep_time_mins": 20,
      "why_suitable": "Light, low-GI, easy on digestion",
      "key_ingredients": ["moong dal", "rice", "ghee 1 tsp", "cumin", "turmeric"],
      "cooking_tip": "Use 2:1 water ratio and cook until mushy"
    }}
  ],
  "overall_note": "One sentence summary in {lang_name} for the user"
}}"""

    return prompt
