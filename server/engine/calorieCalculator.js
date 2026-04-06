'use strict';
const { getICMRCalorieTarget } = require('./icmrConstants');

function getMemberDailyTarget(member) {
  const target = getICMRCalorieTarget(member);
  let kcal = target.kcal;

  const goal = member.primary_goal || '';
  if (goal === 'weight_loss')                              kcal = Math.round(kcal * 0.85);
  if (goal === 'weight_gain' || goal === 'build_muscle')   kcal = Math.round(kcal * 1.15);

  return {
    memberId:      member.id,
    memberName:    member.name,
    dailyKcal:     Math.round(kcal),
    dailyProteinG: Math.round((target.proteinG || 50) * 10) / 10,
    breakfastKcal: Math.round(kcal * 0.25),
    lunchKcal:     Math.round(kcal * 0.35),
    dinnerKcal:    Math.round(kcal * 0.40),
  };
}

module.exports = { getMemberDailyTarget };
