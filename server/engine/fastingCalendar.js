'use strict';

const FASTING_CALENDAR_2026 = [
  { date: '2026-03-22', name: 'Navratri Day 1 (Chaitra)', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-03-23', name: 'Navratri Day 2', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-03-24', name: 'Navratri Day 3', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-03-25', name: 'Navratri Day 4', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-03-26', name: 'Navratri Day 5', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-03-27', name: 'Navratri Day 6', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-03-28', name: 'Navratri Day 7', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-03-29', name: 'Navratri Day 8 (Ashtami)', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-03-30', name: 'Navratri Day 9 (Navami)', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },

  { date: '2026-10-15', name: 'Navratri Day 1 (Sharad)', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-10-16', name: 'Navratri Day 2', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-10-17', name: 'Navratri Day 3', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-10-18', name: 'Navratri Day 4', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-10-19', name: 'Navratri Day 5', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-10-20', name: 'Navratri Day 6', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-10-21', name: 'Navratri Day 7', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-10-22', name: 'Navratri Day 8 (Ashtami)', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-10-23', name: 'Navratri Day 9 (Navami)', type: 'navratri', permittedFoods: 'saatvik', regions: ['all'] },

  { date: '2026-01-12', name: 'Pausha Putrada Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-01-27', name: 'Shattila Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-02-11', name: 'Jaya Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-02-25', name: 'Vijaya Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-03-12', name: 'Amalaki Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-03-27', name: 'Papmochani Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-04-11', name: 'Kamada Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-04-25', name: 'Varuthini Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-05-10', name: 'Mohini Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-05-25', name: 'Apara Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-06-09', name: 'Nirjala Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-06-23', name: 'Yogini Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-07-08', name: 'Devshayani Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-07-23', name: 'Kamika Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-08-07', name: 'Shravana Putrada Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-08-22', name: 'Aja Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-09-05', name: 'Parsva Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-09-20', name: 'Indira Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-10-06', name: 'Papankusha Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-10-20', name: 'Rama Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-11-04', name: 'Devutthana Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-11-20', name: 'Utpanna Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-12-04', name: 'Mokshada Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-12-19', name: 'Saphala Ekadashi', type: 'ekadashi', permittedFoods: 'fruits_dairy', regions: ['all'] },

  { date: '2026-07-20', name: 'Shravan Monday 1', type: 'shravan_monday', permittedFoods: 'saatvik', regions: ['north', 'west'] },
  { date: '2026-07-27', name: 'Shravan Monday 2', type: 'shravan_monday', permittedFoods: 'saatvik', regions: ['north', 'west'] },
  { date: '2026-08-03', name: 'Shravan Monday 3', type: 'shravan_monday', permittedFoods: 'saatvik', regions: ['north', 'west'] },
  { date: '2026-08-10', name: 'Shravan Monday 4', type: 'shravan_monday', permittedFoods: 'saatvik', regions: ['north', 'west'] },

  { date: '2026-02-18', name: 'Maha Shivaratri', type: 'shivaratri', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-08-15', name: 'Janmashtami', type: 'janmashtami', permittedFoods: 'fruits_dairy', regions: ['all'] },
  { date: '2026-03-14', name: 'Holi', type: 'festival', permittedFoods: 'saatvik', regions: ['north', 'west'] },
  { date: '2026-10-24', name: 'Dussehra', type: 'festival', permittedFoods: 'saatvik', regions: ['all'] },
  { date: '2026-11-12', name: 'Diwali', type: 'festival', permittedFoods: 'saatvik', regions: ['all'] },

  { date: '2026-01-28', name: 'Pongal / Makar Sankranti', type: 'festival', permittedFoods: 'saatvik', regions: ['south', 'west'] },
  { date: '2026-04-14', name: 'Vishu / Tamil New Year', type: 'festival', permittedFoods: 'saatvik', regions: ['south'] },
  { date: '2026-08-21', name: 'Onam', type: 'festival', permittedFoods: 'saatvik', regions: ['south'] },
];

const FASTING_MEAL_RULES = {
  saatvik: 'No onion, garlic, non-veg. Use rock salt (sendha namak). Allowed: milk, fruits, nuts, rajgira, singhara atta, sabudana, sweet potato.',
  fruits_dairy: 'Fruits and dairy ONLY. No grains, no legumes. Water and herbal tea allowed.',
  grain_free: 'No wheat, rice, or maida. Rajgira (amaranth), singhara (water chestnut), sabudana allowed.',
  iftar_sehri: 'Sehri (pre-dawn): high-protein, complex carb meal. Iftar (sunset): break fast with dates + water first, then light meal.',
};

function getFastingDaysForWeek(weekStartDate, userRegion = 'all') {
  const start = new Date(weekStartDate);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  const regionMap = {
    'Andhra Pradesh': 'south', 'Karnataka': 'south', 'Kerala': 'south',
    'Tamil Nadu': 'south', 'Telangana': 'south', 'Goa': 'west',
    'Gujarat': 'west', 'Maharashtra': 'west', 'Rajasthan': 'west',
    'Punjab': 'north', 'Haryana': 'north', 'Delhi': 'north',
    'Uttar Pradesh': 'north', 'Madhya Pradesh': 'north', 'Bihar': 'north',
    'Uttarakhand': 'north', 'Himachal Pradesh': 'north', 'Jammu & Kashmir': 'north',
    'West Bengal': 'east', 'Odisha': 'east', 'Jharkhand': 'east',
    'Assam': 'east', 'Chhattisgarh': 'east',
  };
  const mappedRegion = regionMap[userRegion] || 'all';

  return FASTING_CALENDAR_2026.filter(day => {
    const d = new Date(day.date);
    const inRange = d >= start && d <= end;
    const inRegion = day.regions.includes('all') || day.regions.includes(mappedRegion);
    return inRange && inRegion;
  });
}

function getTodayFasting(userRegion = 'all') {
  const today = new Date().toISOString().split('T')[0];
  const regionMap = {
    'Andhra Pradesh': 'south', 'Karnataka': 'south', 'Kerala': 'south',
    'Tamil Nadu': 'south', 'Telangana': 'south', 'Goa': 'west',
    'Gujarat': 'west', 'Maharashtra': 'west', 'Rajasthan': 'west',
    'Punjab': 'north', 'Haryana': 'north', 'Delhi': 'north',
    'Uttar Pradesh': 'north', 'Madhya Pradesh': 'north', 'Bihar': 'north',
    'Uttarakhand': 'north', 'Himachal Pradesh': 'north', 'Jammu & Kashmir': 'north',
    'West Bengal': 'east', 'Odisha': 'east', 'Jharkhand': 'east',
    'Assam': 'east', 'Chhattisgarh': 'east',
  };
  const mappedRegion = regionMap[userRegion] || 'all';

  return FASTING_CALENDAR_2026.find(day => {
    if (day.date !== today) return false;
    return day.regions.includes('all') || day.regions.includes(mappedRegion);
  }) || null;
}

function getFastingGeminiInstruction(fastingDays) {
  if (!fastingDays.length) return '';
  return fastingDays.map(f =>
    `FASTING DAY: ${f.date} is ${f.name} (${f.type}). ` +
    `MEAL RULE: ${FASTING_MEAL_RULES[f.permittedFoods] || 'Follow traditional fasting guidelines.'} ` +
    `Generate ${f.permittedFoods === 'iftar_sehri' ? 'sehri and iftar' : 'vrat-appropriate'} meals for this day.`
  ).join('\n');
}

module.exports = { getFastingDaysForWeek, getFastingGeminiInstruction, getTodayFasting, FASTING_CALENDAR_2026, FASTING_MEAL_RULES };
