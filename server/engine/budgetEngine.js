'use strict';
const REGIONAL_BASELINES = {
  'delhi':14850,'new delhi':14850,'ncr':14850,'gurgaon':14850,'noida':14850,
  'mumbai':16200,'pune':13000,'maharashtra':13000,
  'bangalore':13800,'bengaluru':13800,'karnataka':11000,
  'chennai':12500,'tamil nadu':11000,
  'kolkata':11300,'west bengal':10200,
  'hyderabad':12000,'telangana':11000,
  'ahmedabad':11500,'gujarat':10500,'surat':11000,
  'jaipur':10800,'rajasthan':9500,
  'lucknow':10500,'uttar pradesh':9800,'kanpur':10000,'agra':9800,
  'patna':9200,'bihar':8800,'bokaro':9800,'jharkhand':9000,
  'bhopal':10200,'indore':10200,'madhya pradesh':9500,
  'chandigarh':12000,'punjab':11000,'haryana':11500,
  'bhubaneswar':10000,'odisha':9200,
  'guwahati':10500,'assam':9500,
  'kochi':12000,'kerala':11500,
  'default':11000,
};

function getRegionalBaseline(stateRegion, familySize) {
  const key = (stateRegion || '').toLowerCase();
  let baseline = REGIONAL_BASELINES.default;
  for (const [region, amount] of Object.entries(REGIONAL_BASELINES)) {
    if (region !== 'default' && key.includes(region)) { baseline = amount; break; }
  }
  return Math.round(baseline * ((familySize || 4) / 4));
}

function splitBudget(totalBudget, daysInMonth, eatingOut) {
  let mult = 1.0;
  if (eatingOut === '1_to_2_times') mult = 0.88;
  else if (eatingOut === 'frequently') mult = 0.72;
  const adj = Math.round(totalBudget * mult);
  const staples = Math.round(adj * 0.40);
  const perishables = Math.round(adj * 0.50);
  const buffer = Math.round(adj * 0.10);
  const dailyLimit = Math.round(perishables / (daysInMonth || 30));
  const weeklyPerishable = Math.round(dailyLimit * 7);
  return { staples, perishables, buffer, dailyLimit, weeklyPerishable };
}

module.exports = { getRegionalBaseline, splitBudget };
