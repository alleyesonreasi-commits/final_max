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
  const hasKidney  = members.some(m => (m.health_conditions || []).some(c => c.includes('kidney') || c === 'ckd'));
  const hasMuscle  = members.some(m => m.primary_goal === 'build_muscle');
  if (hasKidney && hasMuscle) {
    score -= 5;
    deductions.push({ points: 5, reason: 'Kidney patient and muscle-builder have opposing protein needs' });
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
    const a = Math.min(9, medicationDirectives.length * 3);
    score += a;
    additions.push({ points: a, reason: `${medicationDirectives.length} medication absorption windows correctly scheduled (ICMR-verified)` });
  }

  score = Math.max(0, Math.min(100, score));
  const tier = score >= 90 ? 'Excellent' : score >= 75 ? 'Good' : score >= 60 ? 'Moderate' : 'Challenging';
  const summary = `${score}/100 — ${deductions.map(d => `-${d.points} ${d.reason}`).join('; ')}${additions.length ? '; ' + additions.map(a => `+${a.points} ${a.reason}`).join('; ') : ''}`;
  return { score, tier, deductions, additions, summary };
}

module.exports = { calculateHarmonyScore };
