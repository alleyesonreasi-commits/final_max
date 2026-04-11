'use strict';
const express = require('express');
const router  = express.Router();
const fetch   = require('node-fetch');
const { createClient } = require('@supabase/supabase-js');

function getAdmin() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error('VITE_SUPABASE_URL or SUPABASE_SERVICE_KEY missing');
  return createClient(url, key);
}

const GEMINI_MODELS = [
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
];

function repairTruncatedGroceryJSON(text) {
  let s = text.trim();
  if (!s.startsWith('{')) return null;
  const itemsMatch = s.match(/"items"\s*:\s*\[/);
  if (!itemsMatch) return null;
  const arrStart = s.indexOf('[', itemsMatch.index);
  let depth = 0, lastCompleteObj = -1;
  for (let i = arrStart; i < s.length; i++) {
    if (s[i] === '{') depth++;
    if (s[i] === '}') { depth--; if (depth === 0) lastCompleteObj = i; }
  }
  if (lastCompleteObj <= arrStart) return null;
  const repaired = s.slice(0, lastCompleteObj + 1) + '], "totalCost": 0 }';
  try {
    const parsed = JSON.parse(repaired);
    if (parsed.items && parsed.items.length > 0) {
      parsed.totalCost = parsed.items.reduce((s, i) => s + (Number(i.estimatedCost) || 0), 0);
      return parsed;
    }
  } catch (_) {}
  return null;
}

async function callGeminiOnce(url, prompt, apiKey) {
  const res = await fetch(`${url}?key=${apiKey}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 8192 },
    }),
  });
  const data = await res.json();
  if (!data.candidates?.[0]) {
    const status = data?.error?.status || res.status;
    throw new Error(`No candidates (status: ${status}, msg: ${data?.error?.message || 'unknown'})`);
  }
  let text = data.candidates[0]?.content?.parts?.[0]?.text || '';
  if (!text) {
    throw new Error('Gemini returned empty text in response');
  }
  text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  try { return JSON.parse(text); }
  catch (_) {
    const last = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    if (last > 0) { try { return JSON.parse(text.slice(0, last + 1)); } catch (__) {} }
    const repaired = repairTruncatedGroceryJSON(text);
    if (repaired) {
      console.log(`[Grocery] Repaired truncated JSON — recovered ${repaired.items.length} items`);
      return repaired;
    }
    throw new Error('Failed to parse Gemini JSON: ' + text.slice(0, 200));
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function callGemini(prompt, apiKey) {
  const MAX_RETRIES = 3;
  let lastErr;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    for (const modelUrl of GEMINI_MODELS) {
      try {
        return await callGeminiOnce(modelUrl, prompt, apiKey);
      } catch (err) {
        const model = modelUrl.split('/models/')[1].split(':')[0];
        console.warn(`[Grocery] ${model} attempt ${attempt + 1} failed:`, err.message);
        lastErr = err;
        const isOverloaded = err.message.includes('UNAVAILABLE') || err.message.includes('RESOURCE_EXHAUSTED') || err.message.includes('high demand') || err.message.includes('429');
        if (isOverloaded) {
          const delay = (attempt + 1) * 3000;
          console.log(`[Grocery] Waiting ${delay/1000}s before retry...`);
          await sleep(delay);
        }
      }
    }
  }
  throw lastErr || new Error('All Gemini models failed after retries');
}

// ── GET /api/grocery/perishables?mealPlanId=xxx&familyId=xxx ──────────────────
// 1. Check if perishables already saved in grocery_lists — return cached if yes
// 2. If not: read meal plan days, call Gemini once, save result, return it
router.get('/perishables', async (req, res) => {
  const { mealPlanId, familyId } = req.query;
  if (!mealPlanId || !familyId) {
    return res.status(400).json({ error: 'mealPlanId and familyId are required' });
  }

  let admin;
  try { admin = getAdmin(); }
  catch (e) { return res.status(500).json({ error: e.message }); }

  try {
    // ── STEP 1: Check cache ─────────────────────────────────────────────────
    const { data: cached } = await admin
      .from('grocery_lists')
      .select('*')
      .eq('meal_plan_id', mealPlanId)
      .eq('list_type', 'perishables')
      .limit(1)
      .maybeSingle();

    if (cached) {
      console.log('[Grocery] Returning cached perishables for plan:', mealPlanId);
      return res.json({ items: cached.items || [], totalCost: cached.total_cost || 0, fromCache: true });
    }

    // ── STEP 2: Load meal plan + family data ────────────────────────────────
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not set' });

    const { data: plan, error: planErr } = await admin
      .from('meal_plans')
      .select('days, weekly_context, budget_input, harmony_score')
      .eq('id', mealPlanId)
      .single();
    if (planErr || !plan) return res.status(404).json({ error: 'Meal plan not found' });

    const { data: members } = await admin
      .from('family_members')
      .select('name, dietary_type, health_conditions, allergies')
      .eq('family_id', familyId);

    const { data: budget } = await admin
      .from('monthly_budgets')
      .select('*')
      .eq('family_id', familyId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    // ── STEP 3: Extract ACTUAL ingredients from plan JSON ───────────────────
    const days  = Array.isArray(plan.days) ? plan.days : [];

    const recipeIngredientIndex = {};
    const recipeFrequency = {};

    for (const day of days) {
      const slots = day.meals || {};
      for (const slot of ['breakfast', 'lunch', 'dinner', 'snacks']) {
        const meal = slots[slot];
        if (!meal?.recipeName || meal.recipeName === 'Eating Out') continue;

        const name = meal.recipeName;
        recipeFrequency[name] = (recipeFrequency[name] || 0) + 1;

        const storedIngredients = meal.ingredients || meal.ingredientList || [];
        if (storedIngredients.length > 0 && !recipeIngredientIndex[name]) {
          recipeIngredientIndex[name] = storedIngredients;
        }
      }
    }

    const knownRecipes = Object.entries(recipeIngredientIndex);
    const unknownRecipeNames = [...new Set(
      days.flatMap(d => Object.values(d.meals || {}))
        .filter(m => m?.recipeName && m.recipeName !== 'Eating Out' && !recipeIngredientIndex[m.recipeName])
        .map(m => m.recipeName)
    )];

    console.log(`[Grocery] Known: ${knownRecipes.length} recipes with stored ingredients | AI fallback: ${unknownRecipeNames.length}`);

    // ── STEP 4: Budget context ───────────────────────────────────────────────
    const totalMonthly  = budget?.total_monthly_budget || 10000;
    const eating_out    = plan.weekly_context?.eating_out || 'none';
    let mult = 1.0;
    if (eating_out === '1_to_2_times') mult = 0.88;
    if (eating_out === 'frequently')   mult = 0.72;
    const adj            = Math.round(totalMonthly * mult);
    const weeklyBudget   = plan.weekly_context?.weekly_budget_override
                           || Math.round((adj * 0.50) / 30 * 7);

    // ── STEP 5: Precision prompt with actual ingredients ─────────────────────
    const dietSummary = (members || [])
      .map(m => `${m.name}: ${(m.dietary_type||'mixed').replace(/_/g,' ')}`)
      .join(', ');

    const allergyList = [...new Set(
      (members || []).flatMap(m => m.allergies || []).filter(Boolean)
    )].join(', ') || 'none';

    const conditionList = [...new Set(
      (members || []).flatMap(m => m.health_conditions || []).filter(Boolean)
    )].join(', ') || 'none';

    const knownSection = knownRecipes.length > 0
      ? `CONFIRMED RECIPE INGREDIENTS (extracted directly from recipe data — treat as EXACT, do NOT substitute or add):\n` +
        knownRecipes.map(([name, ings]) =>
          `Recipe: "${name}" (appears ${recipeFrequency[name] || 1}x this week)\n  Ingredients: ${Array.isArray(ings) ? ings.join(', ') : ings}`
        ).join('\n') + '\n'
      : '';

    const fallbackSection = unknownRecipeNames.length > 0
      ? `\nADDITIONAL RECIPES (ingredients not yet stored — infer from authentic Indian recipes):\n` +
        unknownRecipeNames.map((r, i) => `${i + 1}. ${r} (appears ${recipeFrequency[r] || 1}x)`).join('\n') + '\n'
      : '';

    const prompt =
      `You are an expert Indian grocery planner for NutriNext.\n\n` +
      `TASK: Generate a weekly FRESH PRODUCE & PERISHABLES shopping list.\n\n` +
      `FAMILY: ${(members||[]).length} members\n` +
      `DIETARY TYPES: ${dietSummary}\n` +
      `HEALTH CONDITIONS: ${conditionList}\n` +
      `ALLERGIES (STRICTLY AVOID): ${allergyList}\n` +
      `WEEKLY PERISHABLES BUDGET: ₹${weeklyBudget}\n\n` +
      knownSection +
      fallbackSection +
      `\nINSTRUCTIONS:\n` +
      `1. For CONFIRMED recipes: list ONLY the exact ingredients provided — do NOT invent, substitute, or add extras.\n` +
      `2. AGGREGATE quantities: if "palak 200g" appears in 3 recipes, output "palak" once as "600g".\n` +
      `   If recipe appears more than 1 time (shown above), multiply ingredients accordingly.\n` +
      `3. Convert to Indian market units: 600g palak → "600g or 2 medium bunches".\n` +
      `4. Estimate realistic Indian market prices (₹). Total MUST NOT exceed ₹${weeklyBudget}.\n` +
      `5. Do NOT include dry goods, spices (salt/oil/masala), or cooking oil — those are in staples.\n` +
      `6. Categorise each item: vegetables | fruits | dairy | protein | herbs\n` +
      `7. Add health notes where clinically relevant (e.g., "low-sodium option — rinse before use").\n\n` +
      `RETURN ONLY valid JSON:\n` +
      `{\n` +
      `  "items": [{\n` +
      `    "name": "Palak",\n` +
      `    "quantity": "600g or 2 medium bunches",\n` +
      `    "estimatedCost": 45,\n` +
      `    "category": "vegetables",\n` +
      `    "usedIn": ["Palak Paneer", "Dal Palak"],\n` +
      `    "note": "High in iron — pair with lemon for absorption"\n` +
      `  }],\n` +
      `  "totalCost": 820,\n` +
      `  "budgetUsed": 820,\n` +
      `  "budgetTotal": ${weeklyBudget},\n` +
      `  "withinBudget": true\n` +
      `}`;

    console.log('[Grocery] Calling Gemini for perishables — plan:', mealPlanId, '| recipes:', uniqueRecipes.length);
    const geminiResult = await callGemini(prompt, apiKey);
    const items = geminiResult.items || [];
    const totalCost = geminiResult.totalCost || items.reduce((s, i) => s + (Number(i.estimatedCost)||0), 0);

    // ── STEP 6: Save to grocery_lists ────────────────────────────────────────
    try {
      const { data: planRow } = await admin
        .from('meal_plans')
        .select('user_id')
        .eq('id', mealPlanId)
        .single();

      if (planRow?.user_id) {
        const { error: saveErr } = await admin.from('grocery_lists').insert({
          family_id:    familyId,
          meal_plan_id: mealPlanId,
          user_id:      planRow.user_id,
          list_type:    'perishables',
          items,
          total_cost:   totalCost,
        });
        if (saveErr) console.warn('[Grocery] Could not cache perishables:', saveErr.message);
        else console.log('[Grocery] Perishables saved to DB. Items:', items.length);
      } else {
        console.warn('[Grocery] Skipping save — no user_id found for plan:', mealPlanId);
      }
    } catch (saveEx) {
      console.warn('[Grocery] Save exception:', saveEx.message);
    }

    res.json({ items, totalCost, fromCache: false });

  } catch (err) {
    console.error('[Grocery] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
