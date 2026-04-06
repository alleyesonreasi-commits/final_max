'use strict';
const { getICMRCalorieTarget } = require('./icmrConstants');

function getMemberDailyTarget(member) {
  const target = getICMRCalorieTarget(member);
  let kcal = target.kcal;

  const goal = member.primary_goal || '';
  if (goal === 'weight_loss')                              kcal = Math.max(1000, kcal - 400);
  if (goal === 'weight_gain' || goal === 'build_muscle')   kcal = kcal + 400;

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
