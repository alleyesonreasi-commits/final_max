'use strict';
function calculateHarmonyScore(members, conflicts, medicationDirectives, memberModifiers) {
  let score = 100;
  const deductions = [], additions = [];

  const dietTypes = new Set(members.map(m => m.dietary_type || ''));
  if ([...dietTypes].some(d => d.includes('non_veg')) && [...dietTypes].some(d => d.includes('vegetarian'))) {
    score -= 5;
    deductions.push({ points: 5, reason: 'Veg and non-veg members require parallel preparations' });
  }
  const hasJain    = members.some(m => m.religious_cultural_rules === 'jain_rules');
  const hasNonVeg  = members.some(m => (m.dietary_type || '').includes('non_veg'));
  if (hasJain && hasNonVeg) {
    score -= 5;
    deductions.push({ points: 5, reason: 'Jain member and non-veg member require separate base dishes' });
  }
  const CKD_KEYS = ['kidney_issues', 'ckd', 'ckd_early', 'ckd_moderate', 'ckd_dialysis'];
  const hasKidney  = members.some(m => (m.health_conditions || []).some(c => CKD_KEYS.includes(c)));
  const hasMuscle  = members.some(m => m.primary_goal === 'build_muscle');
  const allKidneyAreDialysis = !members.some(m => {
    const conds = m.health_conditions || [];
    const kidneyConds = conds.filter(c => CKD_KEYS.includes(c));
    return kidneyConds.length > 0 && kidneyConds.every(c => c !== 'ckd_dialysis');
  });
  if (hasKidney && hasMuscle && !allKidneyAreDialysis) {
    score -= 5;
    deductions.push({ points: 5, reason: 'Kidney patient (non-dialysis) and muscle-builder have opposing protein needs' });
  }
  const hasDiabetic    = members.some(m => (m.health_conditions || []).some(c => c.includes('diabetes')));
  const hasUnderweight = members.some(m => m.primary_goal === 'weight_gain');
  if (hasDiabetic && hasUnderweight) {
    score -= 2;
    deductions.push({ points: 2, reason: 'Diabetic (low-GI) and underweight (high-calorie) needs resolved via plate modifications' });
  }

  const totalMods = Object.values(memberModifiers).reduce((s, m) => s + (m.modifications || []).length, 0);
  if (totalMods > 0) {
    const d = Math.min(8, Math.floor(totalMods / 2));
    score -= d;
    deductions.push({ points: d, reason: `${totalMods} plate-level modifications computed across members` });
  }

  if (medicationDirectives.length > 0) {
    const d = Math.min(9, medicationDirectives.length * 3);
    score -= d;
    deductions.push({ points: d, reason: `${medicationDirectives.length} medication(s) add clinical meal-timing constraints` });
  }

  score = Math.max(0, Math.min(100, score));
  const tier = score >= 90 ? 'Excellent' : score >= 75 ? 'Good' : score >= 60 ? 'Moderate' : 'Challenging';
  const summary = `${score}/100 — ${deductions.map(d => `-${d.points} ${d.reason}`).join('; ')}${additions.length ? '; ' + additions.map(a => `+${a.points} ${a.reason}`).join('; ') : ''}`;
  return { score, tier, deductions, additions, summary };
}

module.exports = { calculateHarmonyScore };
