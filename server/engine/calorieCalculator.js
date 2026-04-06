'use strict';
const { getICMRCalorieTarget } = require('./icmrConstants');

const PREGNANCY_ADDITIONS = {
  pregnant_t1:    { kcalAdd: 0,   proteinAdd: 0,  label: 'Pregnant T1 (no extra kcal per ICMR)' },
  pregnant_t2:    { kcalAdd: 350, proteinAdd: 23, label: 'Pregnant T2 (+350 kcal, +23g protein per ICMR)' },
  pregnant_t3:    { kcalAdd: 600, proteinAdd: 23, label: 'Pregnant T3 (+600 kcal, +23g protein per ICMR)' },
  lactating_0_6m: { kcalAdd: 585, proteinAdd: 20, label: 'Lactating 0–6m (+585 kcal, +20g protein per ICMR)' },
  lactating_6_12m:{ kcalAdd: 410, proteinAdd: 13, label: 'Lactating 6–12m (+410 kcal, +13g protein per ICMR)' },
};

function getPregnancyStage(member) {
  const conds = member.health_conditions || [];
  for (const key of Object.keys(PREGNANCY_ADDITIONS)) {
    if (conds.includes(key)) return key;
  }
  if (conds.includes('pregnant')) return 'pregnant_t2';
  if (conds.includes('lactating')) return 'lactating_0_6m';
  return null;
}

function getMemberDailyTarget(member) {
  const target = getICMRCalorieTarget(member);
  let kcal     = target.kcal;
  let proteinG = target.proteinG || 50;

  const pregStage = getPregnancyStage(member);
  if (pregStage) {
    const add = PREGNANCY_ADDITIONS[pregStage];
    kcal     += add.kcalAdd;
    proteinG += add.proteinAdd;
  }

  const goal = member.primary_goal || '';
  if (goal === 'weight_loss' && !pregStage)                kcal = Math.max(1000, kcal - 400);
  if (goal === 'weight_gain' || goal === 'build_muscle')   kcal = kcal + 400;

  return {
    memberId:      member.id,
    memberName:    member.name,
    dailyKcal:     Math.round(kcal),
    dailyProteinG: Math.round(proteinG * 10) / 10,
    pregnancyStage: pregStage || null,
    breakfastKcal: Math.round(kcal * 0.25),
    lunchKcal:     Math.round(kcal * 0.35),
    dinnerKcal:    Math.round(kcal * 0.40),
  };
}

module.exports = { getMemberDailyTarget, PREGNANCY_ADDITIONS };
