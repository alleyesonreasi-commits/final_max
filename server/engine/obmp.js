'use strict';
const { ICMR_CLINICAL_RULES } = require('./icmrConstants');

function computeMemberModifiers(members) {
  const map = {};
  for (const member of members) {
    const mods = [], additives = [], withheld = [];
    let pullBefore = null;

    const conditions = member.health_conditions || [];
    const rel = member.religious_cultural_rules || 'none';
    const age = parseInt(member.age) || 25;

    // Religious pull-before rules
    if (rel === 'jain_rules' || rel === 'sattvic_no_onion_no_garlic') {
      pullBefore = `Pull ${member.name}'s portion BEFORE adding onion/garlic to tadka`;
      withheld.push('onion', 'garlic');
    }
    if (rel === 'jain_rules') withheld.push('potato', 'carrot', 'radish', 'beetroot', 'turnip', 'ginger', 'leek', 'spring onion', 'scallion');

    // Clinical modifications (ICMR-based)
    if (conditions.includes('diabetes_type_2') || conditions.includes('diabetes') || conditions.includes('diabetes_type_1')) {
      mods.push('Reduce rice portion to max 150g; prefer whole wheat/millet roti (ICMR GI: rice=78 high, chapati=62 medium)');
      mods.push('No sugar in preparation; no maida or refined ingredients');
      additives.push('1 tsp flaxseed meal mixed in dough');
      additives.push('Cereal:pulse ratio 3:1 per ICMR to lower meal GI');
    }
    if (conditions.includes('hypertension')) {
      mods.push(`Prepare without added salt (ICMR limit: ${ICMR_CLINICAL_RULES.hypertension.limits[0]}); add lemon/amla for flavour`);
      withheld.push('salt (use minimal or none for this member)');
      additives.push('Potassium-rich garnish: banana slice or coconut water on side');
    }
    if (conditions.includes('anaemia')) {
      additives.push('Lemon wedge on plate (Vitamin C — ICMR-mandated for iron absorption)');
      additives.push('1 tbsp roasted sesame/til (iron boost — 6.58mg/100g per ICMR Table 1.5)');
      additives.push('Sprouted moong as side if possible');
    }
    if (conditions.includes('high_cholesterol')) {
      mods.push(`Use max 1 tsp oil (ICMR: ${ICMR_CLINICAL_RULES.high_cholesterol.limits[0]}); prefer steamed/grilled`);
      withheld.push('extra ghee or butter');
      additives.push('Flaxseed (1 tsp) — ALA source per ICMR Guideline 7');
    }
    if (conditions.includes('kidney_issues') || conditions.includes('ckd')) {
      mods.push('Reduced protein portion; avoid high-potassium garnish in excess');
      withheld.push('raw tomato in large amounts', 'banana', 'coconut water');
    }
    if (conditions.includes('hypothyroid')) {
      withheld.push(...ICMR_CLINICAL_RULES.hypothyroid.goitrogenFoods);
      mods.push('No goitrogen vegetables raw (cabbage, cauliflower, broccoli, radish, mustard) — max 2x this week, cooked only');
    }
    if (conditions.includes('obesity')) {
      mods.push('Portion size -20%. No second serving. No fried preparation for this member.');
      additives.push('High-fibre side: salad or sprouts');
    }

    // Goal-based
    if (member.primary_goal === 'weight_loss') {
      mods.push('Portion size -20%. No second serving. High-fibre, high-protein.');
    }
    if (member.primary_goal === 'weight_gain' || member.primary_goal === 'build_muscle') {
      additives.push('Extra protein side (sprouts/boiled egg/paneer)');
      additives.push('1 tsp ghee added to roti/dal');
    }

    // Spice
    if (member.spice_tolerance === 'mild') {
      mods.push('Prepare with half the chilli; no green chilli for this member');
    }

    // Age-based
    if (age < 5) {
      mods.push('Mash to soft texture; remove whole spices; no chilli; extra ghee for calorie density');
    } else if (age >= 5 && age <= 12) {
      mods.push('Child-appropriate portion; mild spice; easy to eat finger food if possible');
    } else if (age >= 60) {
      mods.push('Soft texture; avoid very fibrous items; easy to chew; no very hot spice');
    }

    map[member.id] = { modifications: mods, pullBefore, additives, withheld, memberName: member.name, memberId: member.id };
  }
  return map;
}

module.exports = { computeMemberModifiers };
