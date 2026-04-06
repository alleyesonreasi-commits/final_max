'use strict';
const { detectConflicts } = require('./conflict');
const { computeMemberModifiers } = require('./obmp');
const { calculateHarmonyScore } = require('./harmonyScore');
const { parseMedications, generateMedicationDirectives } = require('./medicationRules');

const DIET_HIERARCHY = [
  'jain_vegetarian',
  'strictly_vegetarian',
  'eggetarian',
  'occasional_non_veg',
  'non_vegetarian',
  'mixed',
];

const DIET_ALIAS = {
  'jain_veg':         'jain_vegetarian',
  'strictly_veg':     'strictly_vegetarian',
  'occasional_nonveg':'occasional_non_veg',
  'non_veg':          'non_vegetarian',
};

function normalizeDiet(d) {
  return DIET_ALIAS[d] || d || 'mixed';
}

function computeConstraintPacket(family, members) {
  members = members.map(m => ({ ...m, dietary_type: normalizeDiet(m.dietary_type) }));
  const { conflicts, hardConstraints, softConstraints } = detectConflicts(family, members);

  const nameModMap = computeMemberModifiers(members);

  const membersWithMeds = members
    .filter(m => m.medications && m.medications.length > 0)
    .map(m => ({
      memberName: m.name,
      medications: parseMedications(
        (Array.isArray(m.medications) ? m.medications : [m.medications]).join(' ')
      ),
    }))
    .filter(m => m.medications.length > 0);

  const medicationDirectives = generateMedicationDirectives(membersWithMeds);

  const harmony = calculateHarmonyScore(members, conflicts, medicationDirectives, nameModMap);

  const memberModifierMap = {};
  for (const member of members) {
    const mod = nameModMap[member.name] || {};
    const conditions = (member.health_conditions || []).filter(c => c && c !== 'none');
    const allergies = (member.allergies || []).filter(a => a && a !== 'none');
    const diet = member.dietary_type || '';

    const hardExclusions = [...allergies];
    if (diet === 'strictly_vegetarian' || diet === 'jain_vegetarian') {
      hardExclusions.push('meat', 'fish', 'chicken', 'mutton', 'pork', 'beef', 'seafood');
    }
    if (diet === 'jain_vegetarian') {
      hardExclusions.push('onion', 'garlic', 'potato', 'carrot', 'beet', 'beetroot', 'turnip', 'radish',
        'leek', 'spring onion', 'green onion', 'scallion', 'ginger');
    }
    if (diet === 'eggetarian') {
      hardExclusions.push('meat', 'fish', 'chicken', 'mutton', 'pork', 'beef', 'seafood');
    }
    hardExclusions.push(...(mod.withheld || []));

    const pullBeforeTriggers = [];
    if (mod.pullBefore) {
      const match = mod.pullBefore.match(/BEFORE adding (.+)/i);
      if (match) {
        pullBeforeTriggers.push(...match[1].split(/[,/]/).map(s => s.trim()).filter(Boolean));
      } else {
        pullBeforeTriggers.push(mod.pullBefore);
      }
    }

    let portionMultiplier = 1.0;
    let portionNote = 'Standard portion';
    const age = parseInt(member.age) || 25;
    const goal = member.primary_goal || '';

    if (goal === 'weight_loss' || conditions.includes('obesity')) {
      portionMultiplier = 0.8;
      portionNote = 'Reduced portion (-20%) for weight management';
    } else if (goal === 'weight_gain' || goal === 'build_muscle') {
      portionMultiplier = 1.15;
      portionNote = 'Increased portion (+15%) for weight/muscle gain';
    } else if (age < 5) {
      portionMultiplier = 0.4;
      portionNote = 'Toddler portion — soft/mashed texture';
    } else if (age >= 5 && age <= 12) {
      portionMultiplier = 0.65;
      portionNote = 'Child-sized portion';
    } else if (age >= 60) {
      portionMultiplier = 0.85;
      portionNote = 'Senior portion — soft, easy to chew';
    }
    if (diet === 'jain_vegetarian') {
      portionNote = 'Jain: No root/allium vegetables (onion/garlic/potato/carrot/beet/radish/turnip/ginger/leek/scallion). Pull portion before adding these.';
    }

    const warnings = [];
    const memberMeds = membersWithMeds.find(m => m.memberName === member.name);
    if (memberMeds) {
      for (const med of memberMeds.medications) {
        warnings.push(med.rule.prompt_directive);
      }
    }
    for (const c of conditions) {
      if (c === 'diabetes' || c === 'diabetes_type_2') warnings.push('Diabetic: Low GI foods preferred. Limit rice to 150g. No sugar/maida.');
      if (c === 'hypertension') warnings.push('Hypertensive: Max 5g salt/day. High potassium foods recommended.');
      if (c === 'anaemia') warnings.push('Anaemic: Pair iron-rich foods with Vitamin C. Avoid tea/coffee with meals.');
      if (c === 'pcos') warnings.push('PCOS: Low GI, high fibre. Include flaxseed, turmeric, walnuts. No refined carbs/sugar.');
      if (c === 'hypothyroid') warnings.push('Hypothyroid: No soy/tofu. Goitrogen vegetables (cabbage, cauliflower, broccoli) must be cooked, max 2x/week.');
      if (c === 'high_cholesterol') warnings.push('High cholesterol: Max 1 tsp ghee/butter. No deep-frying. Include flaxseed, oats, pulses.');
      if (c === 'obesity') warnings.push('Obesity: Portions -20%. No fried foods. High fibre, millets 20-30% of cereals.');
      if (c === 'ckd_early') warnings.push('CKD Early: Protein 0.8g/kg/day. Low sodium. Monitor potassium.');
      if (c === 'ckd_moderate') warnings.push('CKD Moderate: Protein 0.6g/kg/day. Limit potassium and phosphorus. Double-boil high-K vegetables.');
      if (c === 'ckd_dialysis') warnings.push('CKD Dialysis: HIGHER protein 1.0-1.2g/kg/day (reversal). Strict potassium/phosphorus. Fluid restriction.');
      if ((c === 'kidney_issues' || c === 'ckd') && !conditions.some(x => x.startsWith('ckd_'))) warnings.push('Kidney: Low protein. Limit potassium and phosphorus. Low sodium.');
    }

    const substitutes = {};
    if (conditions.includes('diabetes') || conditions.includes('diabetes_type_2')) {
      substitutes['white rice'] = 'brown rice or millet';
      substitutes['sugar'] = 'stevia or no sweetener';
    }
    if (conditions.includes('high_cholesterol')) {
      substitutes['ghee (excess)'] = 'minimal oil (1 tsp)';
    }

    memberModifierMap[member.id] = {
      memberName: member.name,
      portionMultiplier,
      portionNote,
      hardExclusions: [...new Set(hardExclusions)],
      pullBeforeTriggers,
      additives: mod.additives || [],
      substitutes,
      warnings,
      modifications: mod.modifications || [],
    };
  }

  const diets = members.map(m => m.dietary_type || 'mixed');
  const familyStrictDiet = diets.reduce((strictest, d) => {
    const si = DIET_HIERARCHY.indexOf(strictest);
    const di = DIET_HIERARCHY.indexOf(d);
    if (di === -1) return strictest;
    return di < si ? d : strictest;
  }, 'mixed');

  const globalIngredientExclusions = [];
  const allAllergies = members.flatMap(m => (m.allergies || []).filter(a => a && a !== 'none'));
  globalIngredientExclusions.push(...new Set(allAllergies));
  if (familyStrictDiet === 'jain_vegetarian') {
    globalIngredientExclusions.push('onion', 'garlic', 'potato', 'carrot', 'beet', 'beetroot', 'turnip', 'radish',
      'leek', 'spring onion', 'green onion', 'scallion', 'ginger');
  }

  return {
    harmonyScore: harmony.score,
    harmonyLabel: harmony.tier,
    harmonySummary: harmony.summary,
    familyStrictDiet,
    globalIngredientExclusions: [...new Set(globalIngredientExclusions)],
    conflictCount: conflicts.length,
    conflicts,
    hardConstraints,
    softConstraints,
    medicationDirectives,
    memberModifierMap,
  };
}

module.exports = {
  computeConstraintPacket,
  detectConflicts,
  computeMemberModifiers,
  calculateHarmonyScore,
};
