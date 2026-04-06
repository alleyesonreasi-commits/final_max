'use strict';
const { getICMRCalorieTarget } = require('./icmrConstants');

const PREGNANCY_STAGES = [
  'pregnant_t1', 'pregnant_t2', 'pregnant_t3', 'pregnant',
  'lactating_0_6m', 'lactating', 'lactating_6_12m',
];

function getPregnancyStage(member) {
  const conds = member.health_conditions || [];
  for (const key of PREGNANCY_STAGES) {
    if (conds.includes(key)) return key;
  }
  return null;
}

function getMemberDailyTarget(member) {
  const target = getICMRCalorieTarget(member);
  let kcal     = target.kcal;
  let proteinG = target.proteinG || 50;

  const pregStage = getPregnancyStage(member);

  const goal = member.primary_goal || '';
  if (!pregStage) {
    if (goal === 'weight_loss')                              kcal = Math.max(1000, kcal - 400);
    if (goal === 'weight_gain' || goal === 'build_muscle')   kcal = kcal + 400;
  }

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

module.exports = { getMemberDailyTarget };
