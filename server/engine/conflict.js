'use strict';
const { ICMR_CLINICAL_RULES, ICMR_SODIUM_RULES } = require('./icmrConstants');

function detectConflicts(family, members) {
  const conflicts = [];
  const hardConstraints = [];
  const softConstraints = [];

  for (const member of members) {
    // LEVEL 1 — Allergies (absolute, life-threatening)
    const allergies = (member.allergies || []).filter(a => a && a !== 'none');
    for (const allergy of allergies) {
      conflicts.push({ level: 1, type: 'allergy', member: member.name, detail: allergy });
      hardConstraints.push(`LEVEL-1 ABSOLUTE (ALLERGY): ${member.name} has ${allergy} allergy. NEVER include ${allergy} or any ${allergy}-containing ingredient in ANY meal this week. This overrides all other rules.`);
    }

    // LEVEL 2 — Religious / cultural rules (absolute)
    const rel = member.religious_cultural_rules || 'none';
    if (rel === 'jain_rules') {
      conflicts.push({ level: 2, type: 'religious', member: member.name, detail: 'Jain — no root vegetables' });
      hardConstraints.push(`LEVEL-2 ABSOLUTE (JAIN): ${member.name} follows Jain diet. NEVER use root vegetables — onion, garlic, potato, carrot, radish, beetroot, turnip, ginger, leek, spring onion, scallion — in ${member.name}'s portion. Pull ${member.name}'s portion BEFORE adding tadka/tempering.`);
    }
    if (rel === 'sattvic_no_onion_no_garlic') {
      hardConstraints.push(`LEVEL-2 ABSOLUTE (SATTVIC): ${member.name} follows sattvic diet. No onion or garlic in ${member.name}'s portion.`);
    }
    if (rel === 'no_beef') hardConstraints.push(`LEVEL-2 ABSOLUTE: No beef for ${member.name}.`);
    if (rel === 'no_pork')  hardConstraints.push(`LEVEL-2 ABSOLUTE: No pork for ${member.name}.`);

    // Diet type constraints
    const rawDiet = member.dietary_type || '';
    const diet = ({ 'jain_veg':'jain_vegetarian', 'strictly_veg':'strictly_vegetarian', 'occasional_nonveg':'occasional_non_veg', 'non_veg':'non_vegetarian' })[rawDiet] || rawDiet;
    if (diet === 'strictly_vegetarian' || diet === 'jain_vegetarian') {
      hardConstraints.push(`LEVEL-2 ABSOLUTE: ${member.name} is strictly vegetarian. Zero meat/fish/eggs in any form for ${member.name}.`);
    }
    if (diet === 'eggetarian') {
      hardConstraints.push(`${member.name} is eggetarian — no meat or fish, eggs are fine.`);
    }

    // LEVEL 3 — Medication-food interactions
    const meds = (Array.isArray(member.medications) ? member.medications.join(' ') : member.medications) || '';
    if (meds.trim()) {
      conflicts.push({ level: 3, type: 'medication', member: member.name, detail: meds.trim() });
    }

    // LEVEL 4 — Clinical conditions (using ICMR-verified directives)
    const conditions = member.health_conditions || [];

    if (conditions.includes('diabetes_type_2') || conditions.includes('diabetes') || conditions.includes('diabetes_type_1')) {
      conflicts.push({ level: 4, type: 'clinical', member: member.name, detail: conditions.includes('diabetes_type_1') ? 'diabetes_type_1' : 'diabetes' });
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.diabetes_type_2.geminiDirective}`);
    }

    if (conditions.includes('hypertension')) {
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.hypertension.geminiDirective}`);
    }

    if (conditions.includes('anaemia')) {
      // Apply ICMR-corrected tea gap (1 hour, from corrections.ts)
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.anaemia.geminiDirective}`);
    }

    if (conditions.includes('ckd_dialysis')) {
      conflicts.push({ level: 4, type: 'clinical', member: member.name, detail: 'ckd_dialysis' });
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.ckd_dialysis.geminiDirective}`);
    } else if (conditions.includes('ckd_moderate')) {
      conflicts.push({ level: 4, type: 'clinical', member: member.name, detail: 'ckd_moderate' });
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.ckd_moderate.geminiDirective}`);
    } else if (conditions.includes('ckd_early')) {
      conflicts.push({ level: 4, type: 'clinical', member: member.name, detail: 'ckd_early' });
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.ckd_early.geminiDirective}`);
    } else if (conditions.includes('kidney_issues') || conditions.includes('ckd')) {
      conflicts.push({ level: 4, type: 'clinical', member: member.name, detail: 'kidney_issues' });
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.kidney_issues.geminiDirective}`);
    }

    if (conditions.includes('high_cholesterol')) {
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.high_cholesterol.geminiDirective}`);
    }

    if (conditions.includes('pcos')) {
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.pcos.geminiDirective}`);
    }

    if (conditions.includes('hypothyroid')) {
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.hypothyroid.geminiDirective}`);
    }

    if (conditions.includes('obesity')) {
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: ${ICMR_CLINICAL_RULES.obesity.geminiDirective}`);
    }

    const pregStages = ['pregnancy_t1', 'pregnancy_t2', 'pregnancy_t3'];
    const activePregStage = pregStages.find(s => conditions.includes(s));
    if (activePregStage) {
      conflicts.push({ level: 4, type: 'clinical', member: member.name, detail: activePregStage });
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: Pregnant (${activePregStage.replace('pregnancy_', 'trimester ')}). Extra calories per ICMR. Include iron/folate-rich foods. Avoid raw papaya, excess caffeine, ajinomoto. No salt restriction even for pregnancy-induced hypertension (NIN_2011).`);
    }
    if (conditions.includes('lactating_0_6m') || conditions.includes('lactating_7_12m')) {
      const stage = conditions.includes('lactating_0_6m') ? '0–6 months' : '7–12 months';
      conflicts.push({ level: 4, type: 'clinical', member: member.name, detail: 'lactating' });
      hardConstraints.push(`LEVEL-4 CLINICAL — ${member.name}: Lactating (${stage}). Extra 550–675 kcal/day per ICMR. High protein, calcium, iron. Continue IFA supplement. Include galactagogues (fenugreek, garlic, cumin).`);
    }

    // Age-based rules
    const age = parseInt(member.age) || 25;
    if (age < 5) {
      hardConstraints.push(`LEVEL-4 (AGE <5): ${member.name} is under 5. All food must be soft/mashed. No whole spices. No chilli. High calorie density. Add extra ghee for calorie density per ICMR (${Math.round(92 * (member.weight_kg || 5.4))} kcal/day).`);
    } else if (age >= 5 && age <= 12) {
      hardConstraints.push(`CHILD (5–12): ${member.name} is school-age. Child-appropriate portions. Mild spice. Nutritious tiffin if needed.`);
    } else if (age >= 60) {
      hardConstraints.push(`SENIOR (60+): ${member.name} is 60+. Soft textures. Easy to chew. Higher calcium and protein needs per ICMR (protein RDA: ${member.gender === 'female' ? '56g' : '62g'}/day).`);
    }

    // LEVEL 5 — Dietary type / lifestyle goals (soft — overridable by clinical needs)
    const goal = member.primary_goal || 'maintain';
    if (goal === 'weight_loss') {
      conflicts.push({ level: 5, type: 'goal', member: member.name, detail: 'weight_loss' });
      softConstraints.push(`LEVEL-5 GOAL: ${member.name} is on weight loss. Energy deficit target: 500–750 kcal/day below TDEE (ICMR Guideline 9). Smaller portions (-20%). No fried foods. High-fibre, high-protein (15% of energy per ICMR) meals. Safe loss rate: 0.5 kg/week. Minimum diet: 1000 kcal/day.`);
    }
    if (goal === 'weight_gain' || goal === 'build_muscle') {
      conflicts.push({ level: 5, type: 'goal', member: member.name, detail: goal });
      softConstraints.push(`LEVEL-5 GOAL: ${member.name} wants to gain weight/build muscle. Extra protein side (sprouts/boiled egg/paneer). Calorie-dense additions (ghee, nuts, extra dal). Do not reduce portions.`);
    }

    // LEVEL 6 — Preferences / ingredient dislikes (lowest priority, fully overridable)
    const dislikes = (member.ingredient_dislikes || []).filter(d => d && d.trim());
    if (dislikes.length > 0) {
      conflicts.push({ level: 6, type: 'preference', member: member.name, detail: dislikes.join(', ') });
      softConstraints.push(`LEVEL-6 PREFERENCE: ${member.name} dislikes ${dislikes.join(', ')}. Avoid these ingredients where possible — this is lowest priority and can be overridden by nutritional needs.`);
    }
  }

  // Family-level dietary splits
  const dietTypes = [...new Set(members.map(m => m.dietary_type || ''))];
  if (dietTypes.some(d => d.includes('non_veg') || d === 'non-vegetarian') &&
      dietTypes.some(d => d.includes('vegetarian'))) {
    conflicts.push({ level: 2, type: 'dietary_split', detail: 'veg and non-veg members' });
    hardConstraints.push('NOTE: Family has both vegetarian and non-veg members. Base dish MUST be vegetarian. Non-veg additions provided as optional side/accompaniment for non-veg members only, clearly labelled in memberPlates.');
  }

  return { conflicts, hardConstraints, softConstraints };
}

module.exports = { detectConflicts };
