/**
 * ICMR-NIN Nutritional Constants — CORRECTIONS & ADDENDA
 * Companion to: icmr_nutrition_constants_part1.ts through part4.ts
 *
 * Sources:
 *   (1) Dietary Guidelines for Indians 2024, ICMR-NIN  [DGI_2024]
 *   (2) Dietary Guidelines for Indians — A Manual, NIN 2011  [NIN_2011]
 *
 * Verification date: 2026-04-06
 * Verification method: Full systematic cross-check of all 4 parts against
 *   both source PDFs using text extraction + visual page inspection.
 *
 * OVERALL RESULT: Parts 1–4 are accurate. All calorie, protein, GI/GL,
 *   macro %, mineral, vitamin, and food group values were verified and
 *   match the source PDFs exactly. Two issues found and corrected below.
 */


// ═══════════════════════════════════════════════════════════════════════
// CORRECTION 1 — TEA INHIBITION MINIMUM HOUR GAP
// Affects: Part 1 ICMR_IRON_RULES.ironInhibitors
//          Part 3 ICMR_FOOD_INTERACTIONS (tea entry)
// ═══════════════════════════════════════════════════════════════════════

/**
 * WHAT WAS WRONG IN THE ORIGINAL FILES:
 *   Both Part 1 (ICMR_IRON_RULES.ironInhibitors) and Part 3
 *   (ICMR_FOOD_INTERACTIONS) recorded minimumGapHours: null and stated
 *   "gap not quantified in hours" in EXTRACTION_NOTES_PART1.
 *
 * WHAT THE PDF ACTUALLY SAYS:
 *   DGI_2024 contains THREE separate statements on the tea-iron gap,
 *   and two of them specify ONE HOUR explicitly:
 *
 *   Statement A (Guideline 2 — pregnancy/anaemia section, Page 18):
 *     "Tea should be avoided before, during or soon after a meal or
 *      while taking IFA supplements."
 *     → No hour given here. This is what Parts 1 & 3 captured.
 *
 *   Statement B (Guideline 5 — children section, Page 42 area):
 *     "Beverages like tea bind dietary iron and make it unavailable.
 *      Hence, they should be avoided for at least an hour before,
 *      during or soon after a meal."
 *     → ONE HOUR specified explicitly.
 *
 *   Statement C (Guideline 6 / UPF narrative section):
 *     "tea and coffee should be avoided at least for one hour before
 *      and after meals."
 *     → ONE HOUR specified, and applies AFTER meals too.
 *
 * CORRECT INTERPRETATION:
 *   DGI_2024 has an internal inconsistency — one section omits the hour
 *   while two other sections specify "at least one hour." The most
 *   conservative (most protective) and most frequently stated rule is
 *   the 1-hour gap. The practicalRule should encode the 1-hour figure.
 *
 * HOW TO APPLY THIS CORRECTION:
 *   In ICMR_IRON_RULES (Part 1): Update the tea entry in ironInhibitors.
 *   In ICMR_FOOD_INTERACTIONS (Part 3): Update the tea entry.
 *   In EXTRACTION_NOTES_PART1: Add a correction note to valuesNotFound.
 */

export const CORRECTION_1_TEA_IRON_GAP = {

  // ── Corrected ironInhibitors tea entry (replaces Part 1 entry) ────────
  correctedTeaEntry_ICMR_IRON_RULES: {
    food: "Tea (all types — black, green; contains tannins)",
    mechanism: "Tannins in tea bind dietary iron and form insoluble iron-tannin complex, making iron unavailable for absorption",

    // CORRECTED — was null in Parts 1 & 3
    minimumGapHours: 1,
    // Source: DGI_2024 Guideline 5 (children section): "avoided for at
    // least an hour before, during or soon after a meal."
    // Source: DGI_2024 Guideline 6 / UPF narrative: "at least for one
    // hour before and after meals."
    // NOTE: DGI_2024 Guideline 2 (Page 18) omits the hour and says
    // only "before, during or soon after" — this is an internal
    // inconsistency within DGI_2024. The 1-hour figure appears in two
    // separate sections and is the more protective rule.

    practicalRule: "Avoid tea for at least 1 hour BEFORE meals and at least 1 hour AFTER meals. Do not take tea while taking IFA (iron-folic acid) supplements. Rule applies to all tea types (black, green) as all contain tannins. Coffee also applies (DGI_2024 Guideline 6 narrative).",

    internalConflictNote: "DGI_2024 Guideline 2 (Page 18) states 'before, during or soon after a meal' without specifying hours. DGI_2024 Guideline 5 and Guideline 6 narrative both specify 'at least one hour before and after meals.' The 1-hour figure from the more specific statements is used here. The Guideline 2 statement may have omitted the hour for brevity — all three statements agree that tea must be avoided around mealtimes.",

    sourceStatements: [
      "Guideline 2, DGI_2024 Page 18: 'Tea should be avoided before, during or soon after a meal or while taking IFA supplements.' (no hour given)",
      "Guideline 5, DGI_2024 (children section): 'Beverages like tea bind dietary iron and make it unavailable. Hence, they should be avoided for at least an hour before, during or soon after a meal.' (1 HOUR specified)",
      "Guideline 6 / UPF narrative, DGI_2024: 'tea and coffee should be avoided at least for one hour before and after meals.' (1 HOUR specified)",
    ],

  },

  // ── Corrected ICMR_FOOD_INTERACTIONS tea entry (replaces Part 3 entry) ─
  correctedTeaEntry_ICMR_FOOD_INTERACTIONS: {
    food1: "Tea (all types — tannins; also coffee per DGI_2024 Guideline 6)",
    food2OrNutrient: "Dietary iron (non-haem / plant iron)",
    effect: "blocks" as const,
    mechanism: "Tannins in tea bind dietary iron and form insoluble iron-tannin complex, making iron unavailable for absorption",

    // CORRECTED — was null in Part 3
    minimumSeparationHours: 1,
    // Same sources as above.

    practicalRule: "Avoid tea for at least 1 hour before meals and at least 1 hour after meals. Do not take tea with IFA supplements. Coffee applies equally per DGI_2024 Guideline 6 narrative.",

    internalConflictNote: "Same as CORRECTION_1_TEA_IRON_GAP above. Three statements in DGI_2024; two specify 1 hour; one (Guideline 2) omits the hour. Corrected to 1 hour.",

    source: "DGI_2024 Guideline 2 Page 18; Guideline 5 (children section); Guideline 6 / UPF narrative; NIN_2011 Page 1125",
  },

} as const;


// ═══════════════════════════════════════════════════════════════════════
// CORRECTION 2 — INTERNAL DGI_2024 INCONSISTENCY: ELDERLY CALORIES
// Affects: Part 1 ICMR_CALORIE_TABLE (elderly rows)
//          Part 2 CLINICAL_DIETARY_RULES.elderly_60_plus.quantitativeLimits
//          Part 4 ICMR_ADDITIONAL_REQUIREMENTS.elderly
// ═══════════════════════════════════════════════════════════════════════

/**
 * WHAT WAS PRESENT IN THE ORIGINAL FILES (all correct as extracted):
 *   Part 1 (ICMR_CALORIE_TABLE) correctly captured from Table 1.6:
 *     Elderly Man:   ~1740 kcal/day, 62g protein  (Table 1.6, Page 10)
 *     Elderly Woman: ~1530 kcal/day, 56g protein  (Table 1.6, Page 10)
 *
 *   Part 2 (CLINICAL_DIETARY_RULES.elderly_60_plus) correctly captured
 *   from Tables 16.1/16.2:
 *     Elderly Man:   ~1710 kcal/day, 62g protein  (Table 16.1, Page 101)
 *     Elderly Woman: ~1500 kcal/day, 56g protein  (Table 16.2, Page 102)
 *
 * WHAT WAS MISSING:
 *   Neither set of values was wrong — they came from DIFFERENT tables in
 *   the same document. But the CONFLICT between Table 1.6 and Tables
 *   16.1/16.2 (within DGI_2024 itself) was NEVER NOTED in any
 *   EXTRACTION_NOTES section. This omission means a user comparing Part 1
 *   and Part 2 values would see inconsistency with no explanation.
 *
 * ROOT CAUSE OF THE DGI_2024 INCONSISTENCY:
 *   Table 1.6 is a general reference table for all age groups based on
 *   a specific body weight. Tables 16.1/16.2 are detailed meal plan
 *   tables that compute nutrient totals from specific food quantities —
 *   the small rounding differences (1740 vs 1710 for men; 1530 vs 1500
 *   for women) result from different food quantity combinations used
 *   in each table to reach a similar target. This is NOT an error in
 *   the document — it is the natural result of two different
 *   approximation approaches.
 *
 * HOW TO RESOLVE IN CODE:
 *   For the clinical engine:
 *     Use Table 16.1/16.2 values (1710/1500) for meal generation because
 *     those tables reflect actual realistic food-based meal plans for
 *     elderly, which is what the meal planner generates.
 *   For the reference/display layer:
 *     Use Table 1.6 values (1740/1530) as the general reference standard.
 */

export const CORRECTION_2_ELDERLY_CALORIE_INTERNAL_CONFLICT = {

  // ── The two sets of values from DGI_2024 ─────────────────────────────
  elderlyMan: {
    kcal_Table1_6:   1740,   // Table 1.6, DGI_2024 Page 10    ← Part 1 used this ✅
    kcal_Table16_1:  1710,   // Table 16.1, DGI_2024 Page 101  ← Part 2 used this ✅
    proteinG:          62,   // Same in both tables ✅
    recommendedForMealGeneration: 1710,
    recommendedForReferenceDisplay: 1740,
    notes: "Both values are from DGI_2024. The 30 kcal difference (~1.7%) is within normal rounding tolerance between a generalized table (1.6) and a specific food-based meal plan table (16.1). Use 1710 for meal planning; 1740 as the general stated reference.",
  },

  elderlyWoman: {
    kcal_Table1_6:   1530,   // Table 1.6, DGI_2024 Page 10    ← Part 1 used this ✅
    kcal_Table16_2:  1500,   // Table 16.2, DGI_2024 Page 102  ← Part 2 used this ✅
    proteinG:          56,   // Same in both tables ✅
    recommendedForMealGeneration: 1500,
    recommendedForReferenceDisplay: 1530,
    notes: "Same explanation as elderly man. 30 kcal difference (~2%) is within rounding tolerance. Use 1500 for meal planning; 1530 as the general stated reference.",
  },

  conflictNote: "This conflict is INTERNAL TO DGI_2024 — it is not a conflict between DGI_2024 and NIN_2011. Both values are correct as sourced. The conflict should be added to EXTRACTION_NOTES to prevent confusion.",

  extractionNoteAddendum: {
    section: "SECTION 1 / SECTION 6 — Elderly calorie conflict WITHIN DGI_2024",
    description: "DGI_2024 gives two slightly different calorie figures for elderly adults in two separate tables. Table 1.6 (Page 10): Elderly man ~1740 kcal, elderly woman ~1530 kcal. Tables 16.1/16.2 (Pages 101–102): Elderly man ~1710 kcal, elderly woman ~1500 kcal. The 30 kcal (~2%) difference is a rounding artefact from different food-quantity combination methods used in each table. Both sets of values were correctly sourced in the original files but the conflict was not noted. For clinical meal generation, use 1710/1500 (from the specific meal plan tables). For display, use 1740/1530 (from the general reference table).",
    addToSection: "EXTRACTION_NOTES_PART1.conflictsBetweenDocuments",
  },

  source: "DGI_2024 Table 1.6 Page 10; Table 16.1 Page 101; Table 16.2 Page 102",

} as const;


// ═══════════════════════════════════════════════════════════════════════
// VERIFICATION SUMMARY — ALL OTHER VALUES CONFIRMED ACCURATE
// ═══════════════════════════════════════════════════════════════════════

/**
 * The following sections were fully verified against the source PDFs and
 * confirmed ACCURATE with no corrections needed:
 *
 * PART 1:
 *   ✅ ICMR_CALORIE_TABLE — All 22 rows (Table 1.6 DGI_2024 + NIN_2011
 *      Annexure 3). Every calorie and protein figure verified exact.
 *   ✅ ICMR_MACRO_TARGETS — All % ranges, gram limits, and food group
 *      energy contributions (Tables 1.2a/1.2b DGI_2024).
 *   ✅ ICMR_SODIUM_RULES — All limits (5g salt, 2300mg Na, 3800mg K,
 *      population stats). Verified against Guideline 11 DGI_2024.
 *   ✅ ICMR_IRON_RULES.rdaByGroup — All mg/day figures from NIN_2011
 *      Annexure 3 verified correct.
 *   ✅ ICMR_IRON_RULES.ironInFoodGroupsPer100gRaw — All 16 values from
 *      Table 1.5 DGI_2024 verified exact.
 *
 * PART 2:
 *   ✅ ICMR_GLYCEMIC_INDEX_TABLE — All 30 GI/GL values (mean and SD)
 *      verified exact against Annexure III Table B, DGI_2024.
 *      Includes rice (78.23/49.38), wheat chapatti (65.66/32.83),
 *      all pulses, all Indian recipes.
 *   ✅ ICMR_GLYCEMIC_CARB_CONTENT — All 33 glycemic carb values from
 *      Annexure III Table A, DGI_2024, verified exact.
 *   ✅ CLINICAL_DIETARY_RULES — All 13 conditions (6a–6m). Values for
 *      conditions with quantitative limits (diabetes, hypertension,
 *      obesity, anaemia, pregnant women, lactating women, elderly,
 *      adolescents) verified against respective guideline sections.
 *   ✅ ICMR_ACTIVITY_MULTIPLIERS — Absolute kcal figures from NIN_2011
 *      Annexure 3 and DGI_2024 Table 1.6 verified.
 *   ✅ ICMR_DAILY_FOOD_GROUPS_2000KCAL — All gram quantities and
 *      % energy figures from Tables 1.2a/1.2b DGI_2024 verified.
 *   ✅ ICMR_PROTEIN_RULES — EAR (0.66 g/kg/day), RDA (0.83 g/kg/day),
 *      absolute values (43g EAR, 54g RDA at 65kg), resistance training
 *      ceiling (1.6g/kg/day), all verified against Guideline 8 DGI_2024.
 *
 * PART 3:
 *   ✅ ICMR_COOKING_RULES — All qualitative statements verified against
 *      Guideline 13 DGI_2024 Pages 81–88 and NIN_2011 Pages 67–69.
 *   ✅ ICMR_FOOD_INTERACTIONS — All 14 interaction entries verified.
 *      TEA ENTRY CORRECTED (see CORRECTION_1 above).
 *   ✅ ICMR_ANTHROPOMETRIC_STANDARDS — BMI cut-offs (18.5/23/27.5),
 *      waist circumference (90cm men, 80cm women), waist-hip ratios
 *      (0.9 men, 0.8 women). All verified against DGI_2024 Page 63 and
 *      NIN_2011 Page 53.
 *
 * PART 4:
 *   ✅ ICMR_FOOD_GROUP_MACROS_PER_100G — All 17 food groups, all 5
 *      macronutrient values verified exact against Table 1.3 DGI_2024.
 *   ✅ ICMR_FOOD_GROUP_VITAMINS_PER_100G — All 17 food groups, all
 *      9 vitamin columns verified exact against Table 1.4 DGI_2024.
 *   ✅ ICMR_FOOD_GROUP_MINERALS_PER_100G — All 17 food groups, all
 *      4 mineral columns verified exact against Table 1.5 DGI_2024.
 *   ✅ ICMR_LOW_CALORIE_VEGETABLES_FRUITS — All 22 entries from
 *      NIN_2011 Annexure 6 verified.
 *   ✅ ICMR_HIGH_CALORIE_VEGETABLES_FRUITS — All 29 entries from
 *      NIN_2011 Annexure 7 verified.
 *   ✅ ICMR_COOKED_PREPARATION_CALORIES — All entries from NIN_2011
 *      Annexure 8 Pages 106–108 verified.
 *   ✅ ICMR_NUTS_SALADS_FRUITS_PER_PORTION — All entries from NIN_2011
 *      Annexure 1 verified.
 *   ✅ ICMR_ALA_CONTENT_PER_100G — All entries from NIN_2011 Annexure 9
 *      and DGI_2024 Table 7.1 verified.
 *   ✅ ICMR_NIN2011_GI_REFERENCE — All 32 entries from NIN_2011
 *      Annexure 10 verified.
 *   ✅ ICMR_COMPLEMENTARY_FEEDING_RECIPES — All entries from DGI_2024
 *      Figures 4.5 and 4.6 verified. The spinach puree '1080 kcal'
 *      typo note (should be 108 kcal) was already flagged correctly.
 *   ✅ ICMR_STANDARD_PORTION_NUTRITION — All entries from NIN_2011
 *      Annexure 14 verified.
 *   ✅ ICMR_ADDITIONAL_REQUIREMENTS — Pregnancy additions (+350 kcal
 *      T2/T3, +8g protein T2, +18g protein T3), lactation additions
 *      (+600/+520 kcal, +13.6/+10.6g protein) — all verified against
 *      Guideline 2 DGI_2024 Page 14. ELDERLY CALORIE NOTE ADDED
 *      (see CORRECTION_2 above).
 */

export const VERIFICATION_SUMMARY = {
  verificationDate: "2026-04-06",
  verifiedBy: "Cross-check against DGI_2024 (148 pages) and NIN_2011 PDFs",
  overallResult: "ACCURATE — 2 issues found and corrected",
  correctionsCount: 2,
  corrections: [
    {
      id: "CORRECTION_1",
      severity: "MEDIUM — medically meaningful but conservative direction",
      field: "Tea inhibition minimum gap (Part 1: ICMR_IRON_RULES; Part 3: ICMR_FOOD_INTERACTIONS)",
      was: "minimumGapHours: null — gap stated as not quantified in hours",
      correctedTo: "minimumGapHours: 1 — DGI_2024 Guideline 5 and Guideline 6 explicitly state 'at least one hour before and after meals'",
      practicalImpact: "In the clinical engine: meals should be planned such that no tea is served within 1 hour of any iron-rich meal or IFA supplement timing. This is stricter than the previous null rule but is directly supported by two sections of DGI_2024.",
    },
    {
      id: "CORRECTION_2",
      severity: "LOW — values were correct, only the conflict note was missing",
      field: "Elderly calorie internal DGI_2024 inconsistency (Tables 1.6 vs 16.1/16.2)",
      was: "Conflict between 1740/1530 (Table 1.6) and 1710/1500 (Tables 16.1/16.2) was not noted in EXTRACTION_NOTES",
      correctedTo: "Conflict documented. Use 1710/1500 for meal generation; 1740/1530 for display. Both are correct from their respective DGI_2024 source tables.",
      practicalImpact: "Minor — 30 kcal (~2%) difference. Use Table 16.1/16.2 values for meal plan generation as they represent actual realistic food-based plans.",
    },
  ],
  confirmedAccurate: [
    "All 22 rows of ICMR_CALORIE_TABLE",
    "All GI/GL values in ICMR_GLYCEMIC_INDEX_TABLE (30 entries)",
    "All glycemic carb content values in ICMR_GLYCEMIC_CARB_CONTENT (33 entries)",
    "All food group macro, vitamin, and mineral tables (Tables 1.3, 1.4, 1.5 — 17 food groups × 18 nutrient columns)",
    "All ICMR_MACRO_TARGETS figures",
    "All ICMR_SODIUM_RULES limits",
    "All ICMR_IRON_RULES values (except tea gap — see CORRECTION_1)",
    "All ICMR_PROTEIN_RULES figures",
    "All ICMR_ANTHROPOMETRIC_STANDARDS (BMI, waist, waist-hip ratio)",
    "All ICMR_ACTIVITY_MULTIPLIERS",
    "All ICMR_DAILY_FOOD_GROUPS_2000KCAL quantities",
    "All cooked preparation calorie entries (Annexure 8)",
    "All NIN_2011 GI reference values (Annexure 10)",
    "All ALA/omega-3 content figures (Annexure 9 and Table 7.1)",
    "All complementary feeding recipe values (Figures 4.5, 4.6)",
    "All pregnancy and lactation additional requirements",
    "All clinical dietary rules for all 13 conditions",
  ],
} as const;
