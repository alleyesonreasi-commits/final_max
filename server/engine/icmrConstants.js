'use strict';

// ═══════════════════════════════════════════════════════════════════════
// ICMR-NIN CONSTANTS — CommonJS wrapper for Node.js backend
// Extracted from: icmr_nutrition_constants_part1.ts through part4.ts
//                 + icmr_nutrition_constants_corrections.ts
// Primary source:  Dietary Guidelines for Indians 2024 (DGI_2024), ICMR-NIN
// Secondary source: Dietary Guidelines for Indians — A Manual, NIN 2011
// Verification date: 2026-04-06
// ═══════════════════════════════════════════════════════════════════════

// ─── SECTION 1: CALORIE / PROTEIN RDA TABLE ──────────────────────────────────
// Source: Table 1.6, DGI_2024 Pages 10–11 (primary); NIN_2011 Annexure 3 Page 88
// Where DGI_2024 and NIN_2011 conflict, DGI_2024 is used.
// Infants: values are PER KG/DAY (not absolute) — multiply by body weight.

const ICMR_CALORIE_TABLE = [
  { label:'Infant 0–6m',        ageMin:0,  ageMax:0,  gender:'both',   activity:'any',      kcal:92,   proteinG:1.16,  perKg:true,  refWeightKg:5.4  },
  { label:'Infant 7–12m',       ageMin:0,  ageMax:1,  gender:'both',   activity:'any',      kcal:80,   proteinG:1.69,  perKg:true,  refWeightKg:8.5  },
  { label:'Children 1–3y',      ageMin:1,  ageMax:3,  gender:'both',   activity:'any',      kcal:1110, proteinG:38,    perKg:false, refWeightKg:12.9 },
  { label:'Children 4–6y',      ageMin:4,  ageMax:6,  gender:'both',   activity:'any',      kcal:1370, proteinG:46,    perKg:false, refWeightKg:18.3 },
  { label:'Children 7–9y',      ageMin:7,  ageMax:9,  gender:'both',   activity:'any',      kcal:1710, proteinG:59,    perKg:false, refWeightKg:25.3 },
  { label:'Boys 10–12y',        ageMin:10, ageMax:12, gender:'male',   activity:'any',      kcal:2230, proteinG:76,    perKg:false, refWeightKg:34.9 },
  { label:'Girls 10–12y',       ageMin:10, ageMax:12, gender:'female', activity:'any',      kcal:2060, proteinG:70,    perKg:false, refWeightKg:36.4 },
  { label:'Boys 13–15y',        ageMin:13, ageMax:15, gender:'male',   activity:'any',      kcal:2860, proteinG:95,    perKg:false, refWeightKg:50.5 },
  { label:'Girls 13–15y',       ageMin:13, ageMax:15, gender:'female', activity:'any',      kcal:2410, proteinG:81,    perKg:false, refWeightKg:49.8 },
  { label:'Boys 16–18y',        ageMin:16, ageMax:18, gender:'male',   activity:'any',      kcal:3300, proteinG:107,   perKg:false, refWeightKg:64.4 },
  { label:'Girls 16–18y',       ageMin:16, ageMax:18, gender:'female', activity:'any',      kcal:2490, proteinG:85,    perKg:false, refWeightKg:55.7 },
  { label:'Adult Man Sedentary', ageMin:18, ageMax:59, gender:'male',   activity:'sedentary',kcal:2080, proteinG:72,    perKg:false, refWeightKg:65   },
  { label:'Adult Man Moderate',  ageMin:18, ageMax:59, gender:'male',   activity:'moderate', kcal:2680, proteinG:90,    perKg:false, refWeightKg:65   },
  { label:'Adult Man Heavy',     ageMin:18, ageMax:59, gender:'male',   activity:'heavy',    kcal:3490, proteinG:60,    perKg:false, refWeightKg:60   },
  { label:'Adult Woman Sedentary',ageMin:18,ageMax:59, gender:'female', activity:'sedentary',kcal:1660, proteinG:57,    perKg:false, refWeightKg:55   },
  { label:'Adult Woman Moderate', ageMin:18,ageMax:59, gender:'female', activity:'moderate', kcal:2125, proteinG:72,    perKg:false, refWeightKg:55   },
  { label:'Adult Woman Heavy',    ageMin:18,ageMax:59, gender:'female', activity:'heavy',    kcal:2850, proteinG:55,    perKg:false, refWeightKg:55   },
  { label:'Pregnant Woman',      ageMin:18, ageMax:45, gender:'female', activity:'sedentary',kcal:2020, proteinG:72,    perKg:false, refWeightKg:65   },
  { label:'Lactating 0–6m',      ageMin:18, ageMax:45, gender:'female', activity:'any',      kcal:2245, proteinG:77,    perKg:false, refWeightKg:null },
  { label:'Lactating 6–12m',     ageMin:18, ageMax:45, gender:'female', activity:'any',      kcal:2070, proteinG:68,    perKg:false, refWeightKg:null },
  { label:'Elderly Man >60y',    ageMin:60, ageMax:120,gender:'male',   activity:'sedentary',kcal:1710, proteinG:62,    perKg:false, refWeightKg:null },
  { label:'Elderly Woman >60y',  ageMin:60, ageMax:120,gender:'female', activity:'sedentary',kcal:1500, proteinG:56,    perKg:false, refWeightKg:null },
];

// Activity level map from profile values to ICMR activity labels
const ACTIVITY_MAP = {
  sedentary:        'sedentary',
  lightly_active:   'sedentary', // closest available in ICMR table
  moderately_active:'moderate',
  very_active:      'heavy',
};

/**
 * Look up ICMR daily calorie target for a family member.
 * Returns { kcal, proteinG } — the ICMR-NIN recommended daily values.
 */
const PREGNANCY_LACTATION_ROWS = {
  pregnant_t1:    { kcal: 2020, proteinG: 72  },
  pregnant_t2:    { kcal: 2370, proteinG: 95  },
  pregnant_t3:    { kcal: 2620, proteinG: 95  },
  pregnant:       { kcal: 2370, proteinG: 95  },
  lactating_0_6m: { kcal: 2245, proteinG: 77  },
  lactating:      { kcal: 2245, proteinG: 77  },
  lactating_6_12m:{ kcal: 2070, proteinG: 68  },
};

function getICMRCalorieTarget(member) {
  const age      = parseInt(member.age) || 25;
  const gender   = (member.gender || 'male').toLowerCase();
  const activity = ACTIVITY_MAP[member.activity_level] || 'moderate';
  const weight   = parseFloat(member.weight_kg) || null;
  const conds    = member.health_conditions || [];

  for (const key of Object.keys(PREGNANCY_LACTATION_ROWS)) {
    if (conds.includes(key)) {
      return { ...PREGNANCY_LACTATION_ROWS[key] };
    }
  }

  let row = ICMR_CALORIE_TABLE.find(r => {
    const ageMatch    = age >= r.ageMin && age <= r.ageMax;
    const genderMatch = r.gender === 'both' || r.gender === gender;
    const actMatch    = r.activity === 'any' || r.activity === activity;
    return ageMatch && genderMatch && actMatch;
  });

  if (!row) {
    row = ICMR_CALORIE_TABLE.find(r =>
      age >= r.ageMin && age <= r.ageMax &&
      (r.gender === 'both' || r.gender === gender)
    );
  }

  if (!row) return { kcal: 2000, proteinG: 60 };

  if (row.perKg) {
    const bw = weight || row.refWeightKg || 7;
    return { kcal: Math.round(row.kcal * bw), proteinG: Math.round(row.proteinG * bw) };
  }
  return { kcal: row.kcal, proteinG: row.proteinG };
}

// ─── SECTION 2: GLYCEMIC INDEX TABLE ─────────────────────────────────────────
// Source: Annexure III Table B, DGI_2024 Page 126.
// These are the ACTUAL measured GI values for Indian foods — not estimated.
// Threshold: GI > 70 = HIGH (avoid for diabetics), 55–70 = MEDIUM (limit),
//            < 55 = LOW (preferred).
// NOTE: The old temp.txt used GI < 55 as "safe". Corrected here per actual
//       ICMR data: rice GI = 78.23 (high), wheat chapati = 65.66 (medium).

const ICMR_GI_TABLE = {
  'rice':                   { gi: 78.23, category: 'high'   },
  'wheat_chapati':          { gi: 65.66, category: 'medium' },
  'mixed_dhal':             { gi: 43.64, category: 'low'    },
  'red_gram_toor_dal':      { gi: 43.01, category: 'low'    },
  'green_gram_moong_dal':   { gi: 42.45, category: 'low'    },
  'masoor_dhal':            { gi: 42.15, category: 'low'    },
  'bengal_gram_chana':      { gi: 37.95, category: 'low'    },
  'onion_dosa':             { gi: 79.69, category: 'high'   },
  'plain_dosa':             { gi: 79.39, category: 'high'   },
  'lemon_rice':             { gi: 79.30, category: 'high'   },
  'vegetable_biryani':      { gi: 74.53, category: 'high'   },
  'idli_sambar':            { gi: 68.69, category: 'medium' },
  'chapati':                { gi: 62.43, category: 'medium' },
  'pesarattu':              { gi: 60.69, category: 'medium' },
  'vada_sambar':            { gi: 36.89, category: 'low'    },
};

// Foods to PREFER for diabetics (low/medium GI, per ICMR data)
const DIABETIC_PREFERRED_FOODS = [
  'whole wheat roti', 'jowar roti', 'bajra roti', 'ragi roti',
  'moong dal', 'toor dal', 'masoor dal', 'chana dal', 'rajma', 'chana',
  'oats', 'barley', 'brown rice', 'millets',
  'vada sambar', 'pesarattu', 'idli sambar',
];

// Foods to AVOID for diabetics (high GI per ICMR + clinical rules)
const DIABETIC_AVOID_FOODS = [
  'plain white rice in large portions', 'plain dosa', 'onion dosa',
  'lemon rice', 'vegetable biryani', 'maida', 'white bread',
  'biscuits', 'cakes', 'sugar-sweetened beverages', 'fruit juice',
  'sweets', 'mithai', 'deep-fried snacks',
];

// ─── SECTION 3: CLINICAL DIETARY RULES ───────────────────────────────────────
// Source: CLINICAL_DIETARY_RULES, icmr_nutrition_constants_part2.ts
// Extracted from DGI_2024 Guideline 9 (Pages 62–68), Guideline 11 (Pages 73–76),
// Guideline 7 (Pages 51–56), Guideline 2 (Pages 14–20).

const ICMR_CLINICAL_RULES = {

  diabetes_type_2: {
    avoid:   DIABETIC_AVOID_FOODS,
    prefer:  DIABETIC_PREFERRED_FOODS,
    limits: [
      'Max 150g white rice per meal (prefer whole grain roti)',
      'Added sugar <5% of daily energy (~25g max at 2000 kcal)',
      'GI > 70 foods: avoid (rice GI=78, plain dosa GI=79 per ICMR Annexure III)',
      'Energy deficit if weight loss goal: 500–750 kcal/day below TDEE',
      'Minimum weight-reduction diet: 1000 kcal/day',
      'Safe weight loss rate: 0.5 kg/week',
    ],
    geminiDirective: 'DIABETES (ICMR): Avoid high-GI foods (rice GI=78, plain dosa GI=79 per ICMR data). Prefer moong/toor dal (GI=42-43), rajma/chana (GI=38), whole wheat roti (GI=62), oats. Max 150g white rice per meal; use millet or jowar roti instead. Zero added sugar, sweets, biscuits, maida, fruit juice. Include cereal:pulse ratio 3:1 or 5:1 per ICMR to lower meal GI.',
  },

  hypertension: {
    limits: [
      'Max salt: 5g (1 teaspoon) per day (ICMR/WHO)',
      'Sodium max: 2300mg/day',
      'Potassium target: 3800mg/day (fresh vegetables 400g/day + fruits 100g/day)',
    ],
    avoidFoods: ['papad', 'pickle', 'salted chips', 'namkeen', 'ketchup', 'processed foods', 'MSG'],
    geminiDirective: 'HYPERTENSION (ICMR): Maximum 5g salt/day (WHO/ICMR). No papad, pickle, salted namkeen, processed food. No added salt in this member\'s portion — use lemon/amla/herbs for flavour instead. Include potassium-rich foods (banana, coconut water, beans, dry fruits, 400g vegetables/day) to counterbalance sodium per ICMR Guideline 11.',
  },

  anaemia: {
    ironRichFoods: ['rajma', 'chana', 'palak', 'ragi', 'dates', 'green leafy vegetables', 'pulses', 'dry fruits', 'eggs', 'meat', 'fish'],
    vitaminCPairs: ['lemon', 'amla', 'guava', 'orange', 'tomato', 'pineapple'],
    // CORRECTION 1 from corrections.ts: minimumGapHours corrected from null to 1
    teaIronGapHours: 1,
    // Source: DGI_2024 Guideline 5 (children section) — "at least one hour"
    // This corrects the Part 1 extraction which recorded null.
    geminiDirective: 'ANAEMIA (ICMR): Include iron-rich foods in at least 2 meals/day — rajma, chana, palak, ragi, GLVs, dates, dry fruits (iron content: pulses 6.25mg/100g, GLVs 8.07mg/100g per ICMR Table 1.5). MANDATORY: pair each iron-rich meal with vitamin C source (lemon wedge, amla chutney, guava) to improve absorption per ICMR. NEVER schedule tea within 1 hour of iron-rich meals (ICMR DGI_2024 correction: 1-hour gap confirmed). Use fermented foods (idli, dhokla) and sprouted grains — fermentation/sprouting improve iron bioavailability per ICMR Page 14.',
  },

  obesity: {
    limits: [
      'Energy deficit: 500–750 kcal/day below TDEE',
      'Minimum diet: 1000 kcal/day',
      'Safe loss rate: 0.5 kg/week',
      'Visible fat (sedentary): 20g/day (women), 30g/day (men)',
      'Protein 15% of energy during weight loss to preserve muscle',
    ],
    geminiDirective: 'OBESITY (ICMR Guideline 9): Portion size -20%. No fried foods — use grilling/steaming/sautéing. No maida, biscuits, cakes, UPFs, sugar-sweetened drinks. High-fibre meals — whole grains, legumes, vegetables. Include millets (jowar/bajra/ragi) for at least 20–30% of cereal portion per ICMR. Protein at 15% of energy to preserve muscle during weight loss.',
  },

  high_cholesterol: {
    limits: [
      'Ghee/butter: max 1–2 teaspoons/day',
      'Total fat: ≤30% of energy',
      'No trans fats (vanaspati, partially hydrogenated oils)',
      'No repeated frying oil reuse',
    ],
    geminiDirective: 'HIGH CHOLESTEROL (ICMR Guideline 7): Max 1 tsp ghee/butter per day. No vanaspati or partially hydrogenated oils. No deep-fried foods. Use steaming, grilling, boiling. Include ALA-rich foods: flaxseed, walnuts, soyabean (per ICMR Table 7.1). Include dietary fibre from pulses and whole grains to reduce cholesterol absorption. No repeated frying oil.',
  },

  pcos: {
    geminiDirective: 'PCOS: Same rules as diabetes (low-GI, high-fibre). Include anti-inflammatory foods: turmeric, flaxseed, walnuts. Protein with every meal. Millets preferred over refined grains. No refined carbs or sugar.',
  },

  hypothyroid: {
    goitrogenFoods: ['cabbage', 'cauliflower', 'broccoli', 'radish', 'mustard greens'],
    geminiDirective: 'HYPOTHYROID: Limit goitrogen vegetables (cabbage, cauliflower, broccoli, radish, mustard greens) to max 2 times this week — ALWAYS cooked (not raw). No soy or tofu for this member. If Levothyroxine is listed in medications, breakfast MUST NOT contain soy, dairy, coffee, or tea.',
  },

  kidney_issues: {
    geminiDirective: 'KIDNEY DISEASE (CKD — general): Moderate protein restriction. Avoid high-potassium foods in excess (banana, potato, coconut water). Avoid high-phosphorus foods (limit dairy). Strict low-sodium (max 5g salt/day per ICMR). No high-protein supplements.',
  },

  ckd_early: {
    geminiDirective: 'CKD EARLY STAGE (ICMR): Moderate protein restriction — 0.8g/kg/day. Strict low-sodium (max 5g salt/day). Limit processed foods. Include whole grains, vegetables, moderate dal. Avoid high-protein supplements. Monitor potassium but no strict restriction yet.',
  },

  ckd_moderate: {
    geminiDirective: 'CKD MODERATE STAGE (ICMR): Restricted protein — 0.6g/kg/day. Strict low-sodium (<5g salt). LIMIT potassium (avoid banana, coconut water, potato, tomato, spinach in excess — double-boil high-K vegetables). LIMIT phosphorus (avoid dairy in excess, processed cheese, carbonated drinks). Small frequent meals preferred.',
  },

  ckd_dialysis: {
    geminiDirective: 'CKD DIALYSIS STAGE (ICMR — PROTEIN REVERSAL): HIGHER protein needed — 1.0–1.2g/kg/day (dialysis removes protein). Include high-quality protein at every meal (dal, paneer, egg, fish). STRICT potassium and phosphorus limits remain. Strict low-sodium. Fluid restriction applies — account for dal/sambar liquid volume. Small frequent meals.',
  },
};

// ─── SECTION 4: SODIUM / SALT RULES ──────────────────────────────────────────
// Source: Guideline 11, DGI_2024 Pages 73–76

const ICMR_SODIUM_RULES = {
  maxSaltGPerDay: 5,
  equivalentSodiumMgPerDay: 2300,
  potassiumTargetMgPerDay: 3800,
  highSodiumFoodsToAvoid: [
    'papad', 'pickle', 'chips', 'namkeen', 'packaged soups', 'ketchup',
    'salted butter', 'processed cheese', 'canned foods', 'salted dry fish',
    'salted nuts', 'preserved meats', 'ready-to-eat foods', 'MSG',
  ],
};

// ─── SECTION 5: IRON RDA BY GROUP ────────────────────────────────────────────
// Source: NIN_2011 Annexure 3 Page 88

const ICMR_IRON_RDA = {
  adult_man:      17,   // mg/day
  adult_woman:    21,   // mg/day
  pregnant:       35,   // mg/day
  lactating:      21,   // mg/day
  boys_10_12:     21,   // mg/day
  girls_10_12:    27,   // mg/day
  boys_13_15:     32,   // mg/day
  girls_13_15:    27,   // mg/day
};

// Iron content in food groups per 100g raw (Table 1.5, DGI_2024 Page 9)
const ICMR_IRON_IN_FOODS_PER_100G = {
  cereals:     2.73,
  millets:     3.20,
  pulses:      6.25,
  GLVs:        8.07,   // Green Leafy Vegetables
  nuts:        6.58,
  drySpices:  11.73,
  dryFish:    12.08,
  egg:         1.43,
  meatPoultry: 1.49,
  fish:        2.16,
  fruits:      0.59,
  vegetables:  0.95,
  milk:        0.18,
};

// ─── SECTION 6: MACRONUTRIENT DISTRIBUTION TARGETS ───────────────────────────
// Source: DGI_2024 Pages 7, 11, 57–58

const ICMR_MACRO_TARGETS = {
  carbsPercentMin: 50,
  carbsPercentMax: 55,
  proteinPercentMin: 10,
  proteinPercentMax: 15,
  fatPercentMin: 20,
  fatPercentMax: 30,
  fibreGPer1000Kcal: 25,
  maxAddedSugarPercentEnergy: 5,
  cerealMilletsPercentOfEnergy: 45,
  milletPercentOfCerealsAdult_min: 20,
  milletPercentOfCerealsAdult_max: 30,
  cerealPulseRatioRecommended: '3:1',
};

// ─── CORRECTION NOTE ─────────────────────────────────────────────────────────
// From icmr_nutrition_constants_corrections.ts:
// CORRECTION 1 (medically meaningful): Tea+iron minimum gap is 1 HOUR.
// The Part 1 file recorded minimumGapHours: null (gap "not quantified").
// DGI_2024 Guideline 5 (children section) states "at least one hour" explicitly
// in two separate sections. This correction is applied in ICMR_CLINICAL_RULES.anaemia.teaIronGapHours.
//
// CORRECTION 2 APPLIED: Elderly calorie values updated to Table 16.1/16.2 (1710/1500).
// DGI_2024 Table 1.6: Man 1740 kcal / Woman 1530 kcal (general reference).
// DGI_2024 Tables 16.1/16.2: Man 1710 kcal / Woman 1500 kcal (meal planning).
// This file now uses 1710/1500 per corrections.ts recommendation for meal generation.

module.exports = {
  ICMR_CALORIE_TABLE,
  ICMR_GI_TABLE,
  ICMR_CLINICAL_RULES,
  ICMR_SODIUM_RULES,
  ICMR_IRON_RDA,
  ICMR_IRON_IN_FOODS_PER_100G,
  ICMR_MACRO_TARGETS,
  getICMRCalorieTarget,
  DIABETIC_PREFERRED_FOODS,
  DIABETIC_AVOID_FOODS,
};
