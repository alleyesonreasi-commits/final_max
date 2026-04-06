'use strict';
const express = require('express');
const router  = express.Router();

// Try loading engine files — report clearly if missing
let computeConstraintPacket, getMemberDailyTarget;
try {
  computeConstraintPacket = require('../engine/conflictEngine').computeConstraintPacket;
} catch(e) {
  console.error('[testEngine] conflictEngine load error:', e.message);
}
try {
  getMemberDailyTarget = require('../engine/calorieCalculator').getMemberDailyTarget;
} catch(e) {
  console.error('[testEngine] calorieCalculator load error:', e.message);
}

// ── STRESS-TEST FAMILY ────────────────────────────────────────────────────────
// Covers max edge cases: Jain grandma + Diabetic+Hypertensive dad +
// Anaemic mom on iron supplement + Healthy child with peanut allergy
const STRESS_FAMILY = {
  id:   'test-family-001',
  name: 'Sharma Stress-Test Family',
  household_dietary_baseline: 'mixed',
  state_region: 'Delhi',
};

const STRESS_MEMBERS = [
  {
    id: 'member-001', name: 'Dadi (Grandma)',
    age: 68, gender: 'female', activity_level: 'sedentary',
    primary_goal: 'senior_nutrition',
    dietary_type: 'jain_vegetarian',
    health_conditions: ['hypertension'],
    allergies: ['none'],
    medications: ['amlodipine'],
    daily_calorie_target: null,
  },
  {
    id: 'member-002', name: 'Papa (Father)',
    age: 48, gender: 'male', activity_level: 'lightly_active',
    primary_goal: 'manage_condition',
    dietary_type: 'strictly_vegetarian',
    health_conditions: ['diabetes', 'hypertension'],
    allergies: ['none'],
    medications: ['metformin', 'glycomet'],
    daily_calorie_target: null,
  },
  {
    id: 'member-003', name: 'Mama (Mother)',
    age: 44, gender: 'female', activity_level: 'moderately_active',
    primary_goal: 'manage_condition',
    dietary_type: 'strictly_vegetarian',
    health_conditions: ['anaemia'],
    allergies: ['none'],
    medications: ['iron_supplement'],
    daily_calorie_target: null,
  },
  {
    id: 'member-004', name: 'Chintu (Child)',
    age: 10, gender: 'male', activity_level: 'very_active',
    primary_goal: 'healthy_growth',
    dietary_type: 'eggetarian',
    health_conditions: ['none'],
    allergies: ['peanuts'],
    medications: [],
    daily_calorie_target: null,
  },
];

// ── GET /api/test-engine/ping ─────────────────────────────────────────────────
router.get('/ping', (req, res) => {
  res.json({
    status:             computeConstraintPacket && getMemberDailyTarget ? 'ENGINE_OK' : 'ENGINE_ERROR',
    conflictEngine:     typeof computeConstraintPacket === 'function',
    calorieCalculator:  typeof getMemberDailyTarget    === 'function',
  });
});

// ── POST /api/test-engine/obmp ────────────────────────────────────────────────
// Runs full deterministic engine. No Gemini. No Supabase. Instant.
router.post('/obmp', (req, res) => {
  try {
    if (!computeConstraintPacket || !getMemberDailyTarget) {
      return res.status(500).json({
        error: 'Engine files not loaded. Check server logs for the missing file.',
      });
    }

    const body    = req.body || {};
    const family  = body.family  || STRESS_FAMILY;
    const members = body.members || STRESS_MEMBERS;

    const packet  = computeConstraintPacket(family, members);
    const targets = members.map(m => getMemberDailyTarget(m));

    // Per-member OBMP summary
    const obmpPerMember = members.map(m => {
      const mod = packet.memberModifierMap[m.id] || {};
      const tgt = targets.find(t => t.memberId === m.id) || {};
      return {
        name:              m.name,
        age:               m.age,
        diet:              m.dietary_type,
        conditions:        (m.health_conditions || []).filter(c => c && c !== 'none'),
        medications:       typeof m.medications === 'string' ? m.medications : (m.medications || []).filter(Boolean),
        dailyKcal:         tgt.dailyKcal,
        dailyProteinG:     tgt.dailyProteinG,
        breakfastKcal:     tgt.breakfastKcal,
        lunchKcal:         tgt.lunchKcal,
        dinnerKcal:        tgt.dinnerKcal,
        portionMultiplier: mod.portionMultiplier || 1.0,
        portionNote:       mod.portionNote       || 'Standard',
        hardExclusions:    mod.hardExclusions    || [],
        pullBeforeEvents:  mod.pullBeforeTriggers|| [],
        additions:         mod.additives         || [],
        substitutes:       mod.substitutes       || {},
        clinicalWarnings:  mod.warnings          || [],
      };
    });

    // Sample OBMP meal card — proves one base, different plates
    const sampleMeal = {
      slot:           'lunch',
      baseDish:       'Dal Palak + Roti (ONE dish for whole family)',
      cookingNote:    'ONE pot cooked. Plates differ per member as below.',
      memberPlates:   members.map(m => {
        const mod   = packet.memberModifierMap[m.id] || {};
        const pulls = (mod.pullBeforeTriggers || []).slice(0, 3);
        return {
          member:            m.name,
          pullBefore:        pulls.length
            ? `⚠️ Pull ${m.name}'s portion BEFORE adding: ${pulls.join(', ')}`
            : null,
          portionNote:       mod.portionNote || 'Standard portion',
          portionMultiplier: mod.portionMultiplier || 1.0,
          extraAdd:          (mod.additives || []).slice(0, 3),
          swap:              mod.substitutes || {},
          warnings:          (mod.warnings  || []).slice(0, 2),
        };
      }),
    };

    // OBMP claim checker — auto-validates that members actually differ
    const allPlates      = sampleMeal.memberPlates;
    const hasVariation   = allPlates.some(p =>
      p.pullBefore || p.portionMultiplier !== 1.0 ||
      p.extraAdd.length > 0 || Object.keys(p.swap).length > 0
    );
    const pullBeforeCount= allPlates.filter(p => p.pullBefore).length;
    const claimVerdict   = {
      obmpClaimHolds:      hasVariation,
      membersWithPulls:    pullBeforeCount,
      membersWithSwaps:    allPlates.filter(p => Object.keys(p.swap).length > 0).length,
      membersWithPortionAdj: allPlates.filter(p => p.portionMultiplier !== 1.0).length,
      verdict: hasVariation
        ? '✅ VERIFIED — Members receive different plates from the same base dish'
        : '❌ FAILED — All members got identical plates (engine not differentiating)',
    };

    res.json({
      testFamily:           family.name,
      memberCount:          members.length,
      harmonyScore:         packet.harmonyScore,
      harmonyLabel:         packet.harmonyLabel,
      familyStrictDiet:     packet.familyStrictDiet,
      globalExclusions:     packet.globalIngredientExclusions,
      conflictCount:        packet.conflictCount,
      engineStatus:         'DETERMINISTIC_OK — No AI involved',
      obmpPerMember,
      sampleMealCard:       sampleMeal,
      obmpClaimVerification: claimVerdict,
    });

  } catch (err) {
    console.error('[testEngine/obmp]', err);
    res.status(500).json({ error: err.message, stack: err.stack });
  }
});

// ── GET /api/test-engine/recipes ──────────────────────────────────────────────
// Verifies Supabase recipe table is readable with correct column names
router.get('/recipes', async (req, res) => {
  try {
    const SUPA_URL = process.env.VITE_SUPABASE_URL;
    const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

    if (!SUPA_URL || !SUPA_KEY) {
      return res.status(500).json({ error: 'Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_KEY in env' });
    }

    // Count total
    const countRes = await fetch(
      `${SUPA_URL}/rest/v1/recipes?select=recipe_name&limit=1`,
      {
        headers: {
          'apikey':        SUPA_KEY,
          'Authorization': `Bearer ${SUPA_KEY}`,
          'Prefer':        'count=exact',
        },
      }
    );
    const totalCount = countRes.headers.get('content-range');

    // Sample 3 vegetarian recipes
    const sampleRes = await fetch(
      `${SUPA_URL}/rest/v1/recipes?select=recipe_name,course,diet,total_time_mins&diet=ilike.*egetarian*&limit=3`,
      {
        headers: {
          'apikey':        SUPA_KEY,
          'Authorization': `Bearer ${SUPA_KEY}`,
        },
      }
    );
    const samples = await sampleRes.json();

    // Sample 3 non-veg
    const nvRes = await fetch(
      `${SUPA_URL}/rest/v1/recipes?select=recipe_name,course,diet&diet=ilike.*Non*&limit=3`,
      {
        headers: {
          'apikey':        SUPA_KEY,
          'Authorization': `Bearer ${SUPA_KEY}`,
        },
      }
    );
    const nvSamples = await nvRes.json();

    res.json({
      supabaseConnected:    sampleRes.ok,
      totalCountHeader:     totalCount || 'check Supabase table directly',
      columnNamesCorrect:   Array.isArray(samples) && samples[0]?.recipe_name !== undefined,
      sampleVegetarian:     samples,
      sampleNonVeg:         nvSamples,
      verdict: Array.isArray(samples) && samples.length > 0
        ? '✅ recipes table readable with correct snake_case columns'
        : '❌ No data returned — check column names or RLS policy',
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
