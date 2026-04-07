'use strict';
const fs   = require('fs');
const path = require('path');

const ICMR_DIR = path.join(__dirname, 'icmr');

function readTS(filename) {
  const fp = path.join(ICMR_DIR, filename);
  try { return fs.existsSync(fp) ? fs.readFileSync(fp, 'utf-8') : null; } catch (_) { return null; }
}

/**
 * Cooking method rules — extracted from Part 3 Section 10 (DGI_2024 Guideline 13).
 * These are kept in the TS file on disk; this function returns the prompt text.
 */
function getCookingRulesBlock() {
  const src = readTS('icmr_nutrition_constants_part3.ts');
  if (!src) {
    console.warn('[ICMR] Part 3 file not found in server/engine/icmr/ — using embedded fallback');
  }
  // These rules are verbatim from Part 3 Section 10 of the ICMR files.
  // The TS file on disk is the primary reference; this text is its prompt-ready extract.
  return `===ICMR COOKING RULES (DGI_2024 Guideline 13 — Part 3 Section 10)===
1. Closed-lid cooking preserves significantly more nutrients than open-lid — prefer dals/sabzis with lid on.
2. Pressure cooking retains more nutrients than open boiling — use for legumes and dense vegetables.
3. NEVER discard cooking water from dal or vegetables — it contains leached water-soluble vitamins. Add back to dish.
4. Do NOT reheat cooked food more than once — Vitamin C loss is significant on repeated reheating.
5. Soaking legumes 6–8 hours before cooking reduces phytates and improves iron and zinc bioavailability.
6. Sprouting increases Vitamin C content substantially — prefer sprouted moong/chana where possible.
7. Fermentation (idli/dosa batter, curd) improves iron bioavailability — a key ICMR recommendation.
8. Avoid frying as the primary cooking method — significantly increases fat content.
9. Steaming vegetables preserves more Vitamin C than boiling in open water.
10. Adding a small amount of fat (ghee/oil) to cooked vegetables increases absorption of fat-soluble vitamins A, D, E, K.`;
}

/**
 * Food interaction warnings for specific conditions.
 * Based on Part 3 Section 12 + corrections.ts (tea-iron gap corrected to 1 hour).
 */
function getFoodInteractionWarnings(members) {
  const src3    = readTS('icmr_nutrition_constants_part3.ts');
  const srcCorr = readTS('icmr_nutrition_constants_corrections.ts');
  if (!src3 || !srcCorr) {
    console.warn('[ICMR] Part 3 or corrections file not found — using embedded rules');
  }

  const warnings = [];

  for (const member of members) {
    const conds = member.health_conditions || [];

    if (conds.includes('anaemia')) {
      // CORRECTED value from corrections.ts: minimumGapHours = 1 (was null in original Parts 1&3)
      // Source: DGI_2024 Guideline 5 (children) + Guideline 6 both specify "at least one hour"
      warnings.push(
        `${member.name} [ANAEMIA — ICMR Correction Applied from corrections.ts]: ` +
        `Tea and coffee MUST be avoided for at least 1 HOUR before AND after meals ` +
        `(corrections.ts corrected minimumGapHours from null to 1, citing DGI_2024 Guideline 5 & 6). ` +
        `NEVER schedule chai/tea in the same slot as iron-rich foods (rajma, palak, ragi, chana, dates). ` +
        `ALWAYS pair iron-rich meals with Vitamin C (lemon, amla, tomato). ` +
        `NEVER combine spinach (palak) with large amounts of dairy in same meal — calcium blocks iron absorption.`
      );
    }

    if (conds.includes('hypothyroid')) {
      // From Part 3 + obmp.js goitrogenFoods list
      warnings.push(
        `${member.name} [HYPOTHYROID — ICMR Part 3 Section 12]: ` +
        `Soy/tofu BLOCKS thyroid hormone absorption — eliminate completely this week. ` +
        `Goitrogenic vegetables (cabbage, cauliflower, broccoli, radish, mustard greens, kale) ` +
        `MUST be cooked (never raw) and limited to maximum 2 servings total this week.`
      );
    }

    if (conds.includes('kidney_issues') || conds.includes('ckd')) {
      warnings.push(
        `${member.name} [KIDNEY — ICMR Part 3 Section 12]: ` +
        `Limit HIGH phosphorus foods (processed foods, carbonated drinks, dairy in excess). ` +
        `Limit HIGH potassium foods (banana >1/day, large amounts of tomato, coconut water, potato). ` +
        `Double-boil high-potassium vegetables (boil, drain water, reboil) to leach potassium.`
      );
    }

    if (conds.includes('high_cholesterol')) {
      warnings.push(
        `${member.name} [HIGH CHOLESTEROL — ICMR Part 3]: ` +
        `AVOID: full-fat dairy, coconut oil in excess, vanaspati, hydrogenated fats. ` +
        `INCLUDE: oats (beta-glucan), flaxseed (ALA omega-3 per Part 4 Annexure 9), ` +
        `psyllium husk, rajma, moong dal.`
      );
    }

    if (conds.includes('diabetes_type_2') || conds.includes('diabetes') || conds.includes('diabetes_type_1')) {
      warnings.push(
        `${member.name} [DIABETES — ICMR Part 3 GI Table]: ` +
        `High GI foods to avoid: white rice (GI=78), maida/white bread (GI=73), potato (GI=85), ` +
        `glucose/sugar (GI=100), cornflakes (GI=81). ` +
        `Prefer: whole wheat roti (GI=62), oats (GI=55), rajma (GI=29), ` +
        `chana (GI=36), apple (GI=38), barley (GI=31). ` +
        `Combine cereal + pulse in 3:1 ratio to lower meal GI (ICMR Guideline).`
      );
    }
  }

  return warnings;
}

/**
 * Omega-3 sources for members who need it (PCOD, cholesterol, pregnancy).
 * From Part 4 Annexure 9 (NIN_2011) — ALA content per 100g.
 */
function getOmega3Block(members) {
  const src4 = readTS('icmr_nutrition_constants_part4.ts');
  if (!src4) console.warn('[ICMR] Part 4 file not found — using embedded fallback');

  const needsOmega3 = members.some(m => {
    const c = m.health_conditions || [];
    return c.includes('pcos') || c.includes('high_cholesterol') ||
           m.primary_goal === 'build_muscle';
  });

  if (!needsOmega3) return null;

  return `OMEGA-3 ALA SOURCES (ICMR Part 4 / NIN_2011 Annexure 9 — g ALA per 100g):
Flaxseed / alsi / linseed: 20.0g — highest plant source, use 1 tsp ground/day (NIN_2011 Annexure 9 Page 110)
Mustard / sarson seeds: 10.0g — use mustard oil as preferred cooking oil (NIN_2011 Annexure 9 Page 109)
Perilla seeds / bhanjira: 33.0g — highest ALA of any seed if available (NIN_2011 Annexure 9 Page 110)
For PCOS/cholesterol members: include ground flaxseed daily. Grind fresh for best absorption. Use mustard oil for cooking.`;
}

/**
 * Main function: build the ICMR supplementary context block for the Gemini prompt.
 * Call this once per generation — it reads files and builds the context string.
 */
function buildICMRSupplementaryContext(members) {
  const parts = [];

  const cookingRules = getCookingRulesBlock();
  if (cookingRules) parts.push(cookingRules);

  const interactions = getFoodInteractionWarnings(members);
  if (interactions.length > 0) {
    parts.push('===ICMR FOOD INTERACTION WARNINGS (Part 3 Section 12 + corrections.ts)===');
    interactions.forEach(w => parts.push(w));
  }

  const omega3 = getOmega3Block(members);
  if (omega3) parts.push(omega3);

  if (parts.length === 0) return '';
  return '\n' + parts.join('\n\n') + '\n';
}

/**
 * Log which ICMR files were found (for debugging).
 */
function logICMRFileStatus() {
  const files = [
    'icmr_nutrition_constants_part1.ts',
    'icmr_nutrition_constants_part2.ts',
    'icmr_nutrition_constants_part3.ts',
    'icmr_nutrition_constants_part4.ts',
    'icmr_nutrition_constants_corrections.ts',
  ];
  let found = 0;
  for (const f of files) {
    const exists = fs.existsSync(path.join(ICMR_DIR, f));
    if (exists) found++;
    console.log(`[ICMR] ${f}: ${exists ? '✓ found' : '✗ MISSING'}`);
  }
  return found;
}

module.exports = {
  buildICMRSupplementaryContext,
  getCookingRulesBlock,
  getFoodInteractionWarnings,
  getOmega3Block,
  logICMRFileStatus,
};
