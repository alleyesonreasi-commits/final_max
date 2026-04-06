'use strict';
const MEDICATION_RULES = {
  metformin: {
    brands: ['glycomet','glucophage','metformin','gluconorm','glyciphage','metformin hcl'],
    timing: 'with_or_after_food',
    prompt_directive: 'METFORMIN: The meal in same slot MUST contain solid food (not just tea/coffee). Avoid high-GI foods (rice GI=78, plain dosa GI=79 per ICMR Annexure III) in that slot. Avoid high-sugar foods (sweets, mithai, fruit juice, maida) in that slot.',
  },
  iron_supplement: {
    brands: ['ferrous sulphate','feso4','autrin','livogen','feronia','haem up','iron pill','iron tablet','ifa tablet','iron supplement','iron capsule'],
    timing: 'no_calcium_2h',
    prompt_directive: 'IRON SUPPLEMENT: NO dairy (milk/curd/paneer/cheese), NO tea, NO coffee within 2 hours of this supplement — calcium and tannins block iron absorption (ICMR DGI_2024). NO spinach in same meal (oxalates block iron). MUST pair with Vitamin C source (lemon wedge, amla chutney, guava, orange) in same meal per ICMR Page 18. Schedule meal 45 mins before supplement.',
  },
  levothyroxine: {
    brands: ['eltroxin','thyronorm','thyrox','levothyroxine','thyroid tablet','thyroid pill','thyroxine'],
    timing: '30_60_min_before_first_meal',
    prompt_directive: 'LEVOTHYROXINE (THYROID): Drug taken 30–60 min BEFORE breakfast. Breakfast MUST NOT contain soy/soya/tofu, dairy, coffee, or tea. No soy in any meal today. Per ICMR hypothyroid rules: limit goitrogen vegetables (cabbage, cauliflower, broccoli, radish, mustard greens) to max 2 times this week — always cooked.',
  },
  warfarin: {
    brands: ['warf','acitrom','warfarin','coumadin','blood thinner'],
    timing: 'consistent_vit_k',
    prompt_directive: 'WARFARIN (BLOOD THINNER): DO NOT eliminate leafy greens. Keep them CONSISTENT at exactly 2–3 servings per week. Sudden increase OR decrease in Vitamin K foods (palak, methi, sarson saag, leafy greens) is dangerous. ZERO grapefruit or cranberry this week.',
  },
  amlodipine: {
    brands: ['amlong','stamlo','amlodipine','amlokind','norvasc','amlip','bp tablet','blood pressure tablet'],
    timing: 'with_meals',
    prompt_directive: 'AMLODIPINE (BP): Zero grapefruit or grapefruit juice in any meal this week. Reinforce ICMR hypertension rules: low-sodium (max 5g salt/day), 400g vegetables/day, potassium-rich foods for this member.',
  },
  atorvastatin: {
    brands: ['atorva','lipitor','atorvastatin','rosuvastatin','statin','cholesterol tablet','rosuvas','crestor'],
    timing: 'evening_preferred',
    prompt_directive: 'ATORVASTATIN/STATIN (CHOLESTEROL): Zero grapefruit this week. Dinner must be a complete meal. Apply ICMR high_cholesterol rules: max 1 tsp ghee/butter/day, no vanaspati, no deep-frying, include flaxseed/walnuts for ALA.',
  },
  calcium_supplement: {
    brands: ['shelcal','calcium','calcikind','calcirol','calcium tablet','calcium carbonate','ccm tablet'],
    timing: '2h_away_from_iron',
    prompt_directive: 'CALCIUM SUPPLEMENT: Schedule minimum 2 hours away from any iron supplement per ICMR rules. Take with food.',
  },
  aspirin: {
    brands: ['ecosprin','disprin','aspirin','low dose aspirin','cardisprin'],
    timing: 'with_food',
    prompt_directive: 'ASPIRIN: Must be taken WITH food. Never on empty stomach — ensure solid food in timed meal slot.',
  },
  omeprazole: {
    brands: ['omez','pantop','pan','omeprazole','pantoprazole','rabeprazole','nexium','pan d','omez d','acidity tablet','ppi'],
    timing: '30_min_before_meal',
    prompt_directive: 'OMEPRAZOLE/PPI (ACIDITY): Drug taken 30 min BEFORE first meal. Schedule first meal slot accordingly.',
  },
  metoprolol: {
    brands: ['metoprolol','betaloc','lopressor','met xl','metolar','beta blocker','heart tablet'],
    timing: 'with_food',
    prompt_directive: 'METOPROLOL (HEART/BP): Take with food. Avoid very large fatty meals in same slot.',
  },
  sulfonylurea: {
    brands: ['glipizide','glibenclamide','daonil','euglucon','glynase','sulfonylurea','diabetic tablet','sugar tablet','gliclazide','diamicron'],
    timing: '30_min_before_meal',
    prompt_directive: 'SULFONYLUREA (DIABETES TABLET): Meal in same slot CANNOT be skipped — hypoglycemia risk. Ensure adequate carbohydrates (roti/rice/oats) in that meal per ICMR. Do not make this slot a very light meal.',
  },
  insulin: {
    brands: ['insulin','novorapid','humalog','apidra','actrapid','lantus','tresiba','levemir','mixtard','basalin','humulin','insugen'],
    timing: 'per_type',
    prompt_directive: 'INSULIN: Every meal MUST have minimum 30g carbohydrates. No meal can be skipped. Include a bedtime snack with 15–20g slow carbs (whole wheat roti, oats). Glucose tablets/Glucon-D/Parle-G must be listed in grocery list as medical essentials.',
  },
};

function parseMedications(medicationText) {
  if (!medicationText || !medicationText.trim()) return [];
  const text = medicationText.toLowerCase();
  const found = [];
  for (const [key, rule] of Object.entries(MEDICATION_RULES)) {
    for (const brand of rule.brands) {
      const brandIdx = text.indexOf(brand);
      if (brandIdx !== -1) {
        let mealSlot = 'general';
        const start = Math.max(0, brandIdx - 50);
        const end = Math.min(text.length, brandIdx + brand.length + 50);
        const surrounding = text.slice(start, end);
        if (surrounding.includes('breakfast') || surrounding.includes('morning') || surrounding.includes('subah')) mealSlot = 'breakfast';
        else if (surrounding.includes('lunch') || surrounding.includes('dopahar') || surrounding.includes('afternoon')) mealSlot = 'lunch';
        else if (surrounding.includes('dinner') || surrounding.includes('night') || surrounding.includes('raat') || surrounding.includes('evening') || surrounding.includes('shaam')) mealSlot = 'dinner';
        found.push({ drug: key, rule, mealSlot });
        break;
      }
    }
  }
  return found;
}

function generateMedicationDirectives(membersWithMeds) {
  return membersWithMeds.flatMap(({ memberName, medications }) =>
    medications.map(med =>
      `[${memberName} — Slot: ${med.mealSlot.toUpperCase()}] ${med.rule.prompt_directive}`
    )
  );
}

module.exports = { parseMedications, generateMedicationDirectives, MEDICATION_RULES };
