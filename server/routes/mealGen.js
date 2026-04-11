'use strict';
const express  = require('express');
const router   = express.Router();
const fetch    = require('node-fetch');
const { createClient } = require('@supabase/supabase-js');
const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);
const { parseMedications, generateMedicationDirectives } = require('../engine/medicationRules');
const { detectConflicts }        = require('../engine/conflict');
const { computeMemberModifiers } = require('../engine/obmp');
const { splitBudget }            = require('../engine/budgetEngine');
const { calculateHarmonyScore }  = require('../engine/harmonyScore');
const { getICMRCalorieTarget, ICMR_MACRO_TARGETS } = require('../engine/icmrConstants');
const { buildICMRSupplementaryContext, logICMRFileStatus } = require('../engine/icmrFileReader');

const jobs = new Map();
const JOB_TTL_MS = 10 * 60 * 1000;
function scheduleJobCleanup(jobId) {
  setTimeout(() => jobs.delete(jobId), JOB_TTL_MS);
}
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

async function callGemini(prompt, apiKey, maxTokens = 8192) {
  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: maxTokens },
    }),
  });
  const data = await res.json();
  if (!data.candidates?.[0]) throw new Error('Gemini returned no candidates: ' + JSON.stringify(data).slice(0, 200));
  const finishReason = data.candidates[0]?.finishReason;
  let text = data.candidates[0]?.content?.parts?.[0]?.text || '';
  if (!text) throw new Error('Gemini returned empty text: ' + JSON.stringify(data.candidates[0]).slice(0, 300));
  text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  if (finishReason === 'MAX_TOKENS') {
    console.warn('[Gemini] Response truncated (MAX_TOKENS) — attempting repair, text length:', text.length);
  }
  try { return JSON.parse(text); } catch (e) {
    const repaired = repairTruncatedJSON(text);
    if (repaired !== null) return repaired;
    throw new Error('Failed to parse Gemini JSON: ' + text.slice(0, 300));
  }
}

function countBracesOutsideStrings(str) {
  let open = 0, close = 0, openArr = 0, closeArr = 0;
  let inString = false, escaped = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (escaped) { escaped = false; continue; }
    if (ch === '\\' && inString) { escaped = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') open++;
    else if (ch === '}') close++;
    else if (ch === '[') openArr++;
    else if (ch === ']') closeArr++;
  }
  return { open, close, openArr, closeArr };
}

function repairTruncatedJSON(text) {
  const attempts = [];
  const last = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (last > 0) {
    try { return JSON.parse(text.slice(0, last + 1)); } catch (_) {}
    attempts.push('lastBrace');
  }
  let repaired = text;
  repaired = repaired.replace(/,\s*$/, '');
  repaired = repaired.replace(/,\s*"[^"]*":\s*$/, '');
  repaired = repaired.replace(/,\s*"[^"]*$/, '');
  if (repaired.match(/:\s*"[^"]*$/)) repaired += '"';
  if (repaired.match(/:\s*$/)) repaired += 'null';
  repaired = repaired.replace(/,\s*(\]|\})/g, '$1');
  let { open: openBraces, close: closeBraces, openArr: openBrackets, closeArr: closeBrackets } = countBracesOutsideStrings(repaired);
  while (closeBrackets < openBrackets) { repaired += ']'; closeBrackets++; }
  while (closeBraces < openBraces) { repaired += '}'; closeBraces++; }
  try { return JSON.parse(repaired); } catch (_) {}
  for (let i = repaired.length - 1; i > repaired.length - 200 && i > 0; i--) {
    const ch = repaired[i];
    if (ch === ',' || ch === ':' || ch === '"') {
      let attempt = repaired.slice(0, i);
      attempt = attempt.replace(/,\s*$/, '');
      let c = countBracesOutsideStrings(attempt);
      while (c.closeArr < c.openArr) { attempt += ']'; c.closeArr++; }
      while (c.close < c.open) { attempt += '}'; c.close++; }
      try { return JSON.parse(attempt); } catch (_) { continue; }
    }
  }
  return null;
}

async function fetchRecipePool(members, weeklyContext) {
  try {
    const dietTypes = members.map(m => (m.dietary_type || '').toLowerCase());
    const hasJain   = dietTypes.some(d => d.includes('jain'));
    const hasNonVeg = dietTypes.some(d => d.includes('non_veg') || d === 'non_vegetarian');

    const vegTypes  = ['vegetarian', 'strictly_vegetarian', 'vegan', 'jain', 'eggetarian'];
    const isVegDiet = d => vegTypes.some(v => d.includes(v)) || (d.includes('veg') && !d.includes('non_veg'));
    const isMixed   = dietTypes.some(d => !isVegDiet(d) && (d.includes('non_veg') || d === 'non_vegetarian')) &&
                      dietTypes.some(d => isVegDiet(d));

    let dietFilter = null;
    if (hasJain && !hasNonVeg) dietFilter = 'Vegetarian';
    else if (!hasNonVeg)       dietFilter = 'Vegetarian';

    const cookTime = weeklyContext.weekday_cooking_time || 'no_limit';
    const maxMins  = cookTime === 'under_20_mins' ? 20 : cookTime === '20_40_mins' ? 40 : 9999;

    let query = supabaseAdmin
      .from('recepies')
      .select('"RecipeName", "Diet", "Course", "TotalTimeInMins"')
      .limit(200);

    if (dietFilter) query = query.ilike('"Diet"', `%${dietFilter}%`);
    if (maxMins < 9999) query = query.lte('"TotalTimeInMins"', maxMins);

    const { data: rows, error } = await query;
    if (error || !Array.isArray(rows) || rows.length === 0) {
      console.warn('[RecipePool] Query returned empty or error:', error?.message || 'no rows');
      return [];
    }

    const seen = new Set();
    const unique = rows
      .filter(r => {
        const name = r.RecipeName || r['RecipeName'];
        if (!name || seen.has(name)) return false;
        seen.add(name);
        return true;
      })
      .map(r => ({
        recipe_name:     r.RecipeName || r['RecipeName'],
        diet:            r.Diet || r['Diet'] || '',
        total_time_mins: r.TotalTimeInMins || r['TotalTimeInMins'],
      }));

    const shuffled = unique.sort(() => Math.random() - 0.5);

    if (isMixed) {
      const vegRecipes   = shuffled.filter(r => (r.diet || '').toLowerCase().includes('vegetarian'));
      const nonVegRecipes = shuffled.filter(r => !(r.diet || '').toLowerCase().includes('vegetarian'));
      const vegPool  = vegRecipes.slice(0, 80).map(r => `[BASE-OK] ${r.recipe_name}`);
      const nvPool   = nonVegRecipes.slice(0, 20).map(r => `[SIDE-ONLY] ${r.recipe_name}`);
      console.log(`[RecipePool] Mixed family — ${vegPool.length} veg bases, ${nvPool.length} non-veg sides`);
      return [...vegPool, ...nvPool];
    }

    const pool = shuffled.slice(0, 100);
    console.log(`[RecipePool] Fetched ${pool.length} recipes (diet: ${dietFilter || 'all'}, maxMins: ${maxMins})`);
    return pool.map(r => r.recipe_name);
  } catch (err) {
    console.warn('[RecipePool] Fetch error:', err.message);
    return [];
  }
}

// POST /api/meal-gen/generate
router.post('/generate', async (req, res) => {
  try {
    const { family, members, weeklyContext, memberContexts, budget, weekStart, familyId, userId, weeklyContextId } = req.body || {};
    console.log('[MealGen] /generate hit — family:', !!family, 'members:', members?.length, 'ctx:', !!weeklyContext, 'budget:', !!budget);
    if (!family || !members?.length || !weeklyContext || !budget) {
      return res.status(400).json({ error: 'Missing required fields: family, members, weeklyContext, budget' });
    }
    const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
    jobs.set(jobId, { status: 'running', progress: 5, message: 'Starting generation...', result: null, error: null });
    runGeneration(jobId, { family, members, weeklyContext, memberContexts: memberContexts || [], budget, weekStart, familyId, userId, weeklyContextId }).catch(err => {
      console.error('[MealGen] Fatal error:', err);
      jobs.set(jobId, { status: 'error', progress: 0, message: err.message, result: null, error: err.message });
      scheduleJobCleanup(jobId);
    });
    res.json({ jobId });
  } catch (err) {
    console.error('[MealGen] /generate route error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/meal-gen/status/:jobId
router.get('/status/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json(job);
});

const DIET_ALIAS = {
  'jain_veg':         'jain_vegetarian',
  'strictly_veg':     'strictly_vegetarian',
  'occasional_nonveg':'occasional_non_veg',
  'non_veg':          'non_vegetarian',
};
function normalizeDiet(d) { return DIET_ALIAS[d] || d || 'mixed'; }

async function runGeneration(jobId, { family, members, weeklyContext, memberContexts, budget, weekStart, familyId, userId, weeklyContextId }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set in .env');

  members = members.map(m => ({ ...m, dietary_type: normalizeDiet(m.dietary_type) }));

  const update = (progress, message) =>
    jobs.set(jobId, { ...jobs.get(jobId), progress, message });

  // ── PHASE 1: DETERMINISTIC ENGINE ────────────────────────────────────────────
  update(15, 'Running conflict detection engine...');
  const membersForEngine = members.map(m => {
    const ctx = memberContexts.find(c => c.member_id === m.id) || {};
    return { ...m, medications: ctx.active_medications || m.medications || '' };
  });
  const { conflicts, hardConstraints, softConstraints } = detectConflicts(family, membersForEngine);

  update(25, 'Calculating medication absorption windows...');
  const membersWithMeds = members.map(m => {
    const ctx = memberContexts.find(c => c.member_id === m.id) || {};
    const rawMeds = ctx.active_medications || m.medications || '';
    return { memberName: m.name, medications: parseMedications(rawMeds) };
  }).filter(m => m.medications.length > 0);
  const medicationDirectives = generateMedicationDirectives(membersWithMeds);

  update(30, 'Computing One Base, Many Plates plate modifiers...');
  const memberModifiers = computeMemberModifiers(members);

  update(35, 'Computing ICMR calorie targets per member...');
  // KEY ICMR INTEGRATION: compute each member's ICMR-NIN RDA calorie target
  const memberCalorieTargets = {};
  for (const m of members) {
    const icmrTarget = getICMRCalorieTarget(m);
    memberCalorieTargets[m.name] = {
      kcal:      icmrTarget.kcal,
      proteinG:  icmrTarget.proteinG,
      source:    'icmr_rda_lookup',
    };
  }

  update(36, 'Loading ICMR supplementary context from files...');
  const icmrSupplementaryContext = buildICMRSupplementaryContext(members);

  update(37, 'Fetching recipe pool from database...');
  const recipePool = await fetchRecipePool(members, weeklyContext);

  update(37, 'Loading pantry inventory...');
  let pantryItems = [];
  try {
    const { data: pData } = await supabaseAdmin
      .from('pantry_items').select('item_name, quantity, category')
      .eq('family_id', familyId || family?.id).eq('is_available', true);
    if (pData) pantryItems = pData;
    console.log(`[Pantry] Loaded ${pantryItems.length} available pantry items`);
  } catch(pe) { console.warn('[Pantry] Could not load pantry:', pe.message); }

  const pantryBlock = pantryItems.length > 0
    ? `===PANTRY ITEMS — ZERO-WASTE PRIORITY===\n` +
      `The family already has these at home. PREFER recipes using these ingredients to avoid waste:\n` +
      pantryItems.map(p => `• ${p.item_name}${p.quantity ? ' (' + p.quantity + ')' : ''}`).join('\n') + '\n'
    : '';

  update(38, 'Calculating Harmony Score...');
  const harmonyScore = calculateHarmonyScore(members, conflicts, medicationDirectives, memberModifiers);

  // Tiffin & non-veg days context
  const tiffinLines = [];
  const nonVegDayLines = [];
  for (const ctx of memberContexts) {
    if (ctx.tiffin_this_week && ctx.tiffin_this_week !== 'none') {
      tiffinLines.push(`${ctx.member_name} carries tiffin to work/school: ${ctx.tiffin_this_week}`);
    }
    const nvDays = ctx.non_veg_days_this_week || [];
    if (nvDays.length) {
      nonVegDayLines.push(`${ctx.member_name} wants non-veg on: ${nvDays.join(', ')}`);
    }
  }

  // Fasting context
  const fastingLines = [];
  for (const ctx of memberContexts) {
    const days = ctx.fasting_days_this_week || [];
    if (days.length) fastingLines.push(`${ctx.member_name} fasting on: ${days.join(', ')}`);
    if (ctx.ekadashi_this_week) fastingLines.push(`${ctx.member_name} observes Ekadashi this week`);
    if (ctx.festival_fast_this_week) fastingLines.push(`${ctx.member_name} has a festival fast this week`);
  }

  // Fasting pre-loading rule (ICMR nutrition pre-loading)
  const fastingPreloadLines = [];
  for (const ctx of memberContexts) {
    const fastDays = ctx.fasting_days_this_week || [];
    if (fastDays.length > 0) {
      // Pre-load iron/B12 on days before fasting days
      fastingPreloadLines.push(
        `FASTING PRE-LOAD (ICMR): ${ctx.member_name} fasts on ${fastDays.join('/')}. ` +
        `On the day(s) BEFORE each fasting day, increase ${ctx.member_name}'s iron-rich foods ` +
        `(GLVs 8.07mg/100g, pulses 6.25mg/100g per ICMR Table 1.5) and B12 sources (eggs/dairy) ` +
        `to compensate for the coming fast-day nutrition gap.`
      );
    }
  }

  // Member summaries — now including ICMR calorie targets
  const memberSummaries = members.map(m => {
    const ctx   = memberContexts.find(c => c.member_id === m.id) || {};
    const mods  = memberModifiers[m.id] || {};
    const cals  = memberCalorieTargets[m.name];
    const conditions = (m.health_conditions || []).filter(c => c && c !== 'none');
    const meds = ctx.active_medications || m.medications || 'none';
    return (
      `• ${m.name}: ${m.age}yr ${m.gender} | DIET: ${m.dietary_type || 'mixed'} | ` +
      `CONDITIONS: ${conditions.join(', ') || 'None'} | ` +
      `MEDICATIONS: ${typeof meds === 'string' ? meds : (meds.join(', ') || 'None')} | ` +
      `Target: ${cals.kcal} kcal, ${cals.proteinG}g protein | ` +
      `goal=${ctx.current_goal_override || m.primary_goal || 'maintain'}, ` +
      `spice=${m.spice_tolerance || 'medium'}, ` +
      `feeling="${ctx.feeling_this_week || 'normal'}", ` +
      `pull-before="${mods.pullBefore || 'not required'}", ` +
      `add="${(mods.additives || []).join('; ') || 'none'}", ` +
      `withhold="${(mods.withheld || []).join(', ') || 'nothing'}"`
    );
  }).join('\n');

  // Week dates
  const startDate = weekStart ? new Date(weekStart) : getNextMonday();
  const weekDays  = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const weekDates = weekDays.map((day, i) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    return { day, date: d.toISOString().split('T')[0] };
  });

  // Budget split
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const split = splitBudget(
    budget.total_monthly_budget || budget.totalMonthlyBudget,
    daysInMonth,
    weeklyContext.eating_out || 'none'
  );
  const weeklyBudget = weeklyContext.weekly_budget_override || split.weeklyPerishable;

  const constraintBlock = hardConstraints.length
    ? hardConstraints.map((c, i) => `${i + 1}. ${c}`).join('\n')
    : 'No special constraints.';

  const softBlock = softConstraints.length
    ? softConstraints.map((c, i) => `${i + 1}. ${c}`).join('\n')
    : 'No additional goals or preferences.';

  const medBlock = medicationDirectives.length
    ? medicationDirectives.join('\n')
    : 'No medications this week.';

  let calendarFastingBlock = '';
  try {
    const { getFastingDaysForWeek, getFastingGeminiInstruction } = require('../engine/fastingCalendar');
    const weekStart = weekDates[0]?.date || new Date().toISOString().split('T')[0];
    const calendarFasts = getFastingDaysForWeek(weekStart, family.state_region || 'all');
    calendarFastingBlock = getFastingGeminiInstruction(calendarFasts);
  } catch (_) {}

  const memberFastingBlock = fastingLines.length ? fastingLines.join('\n') : '';
  const fastingBlock = [memberFastingBlock, calendarFastingBlock].filter(Boolean).join('\n') || 'No fasting this week.';

  const tiffinBlock = tiffinLines.length
    ? tiffinLines.join('\n')
    : 'No tiffin requirements this week.';

  const nonVegDayBlock = nonVegDayLines.length
    ? nonVegDayLines.join('\n')
    : 'No specific non-veg day preferences.';

  const fastingPreloadBlock = fastingPreloadLines.length
    ? fastingPreloadLines.join('\n')
    : 'No fasting pre-loading required.';

  // ICMR macro context for Gemini
  const icmrMacroContext =
    `ICMR-NIN MACRO TARGETS (apply to all meals): ` +
    `Carbs ${ICMR_MACRO_TARGETS.carbsPercentMin}–${ICMR_MACRO_TARGETS.carbsPercentMax}% of energy | ` +
    `Protein ${ICMR_MACRO_TARGETS.proteinPercentMin}–${ICMR_MACRO_TARGETS.proteinPercentMax}% | ` +
    `Fat ${ICMR_MACRO_TARGETS.fatPercentMin}–${ICMR_MACRO_TARGETS.fatPercentMax}% | ` +
    `Fibre ${ICMR_MACRO_TARGETS.fibreGPer1000Kcal}g/1000 kcal | ` +
    `Added sugar <${ICMR_MACRO_TARGETS.maxAddedSugarPercentEnergy}% of energy | ` +
    `Millets ${ICMR_MACRO_TARGETS.milletPercentOfCerealsAdult_min}–${ICMR_MACRO_TARGETS.milletPercentOfCerealsAdult_max}% of cereal weight | ` +
    `Cereal:Pulse ratio ${ICMR_MACRO_TARGETS.cerealPulseRatioRecommended}`;

  const hasTaggedPool = recipePool.some(r => r.startsWith('[BASE-OK]') || r.startsWith('[SIDE-ONLY]'));
  const recipePoolBlock = recipePool.length > 0
    ? `===RECIPE POOL — USE ONLY THESE RECIPE NAMES (from 12,771 Indian recipe database)===\n` +
      `You MUST choose recipe names ONLY from this list. Do not invent names not in this list.\n` +
      `If a recipe is unsuitable for a member's constraints, pick the next closest one from the list.\n` +
      (hasTaggedPool
        ? `IMPORTANT: Recipes tagged [BASE-OK] can be used as the family base dish. ` +
          `Recipes tagged [SIDE-ONLY] must ONLY be used as a member-specific side/addition, never as the base dish. ` +
          `When writing recipeName in your JSON output, use ONLY the recipe name WITHOUT the [BASE-OK] or [SIDE-ONLY] tag prefix.\n`
        : '') +
      recipePool.join('\n')
    : '===RECIPE POOL===\nNo pool available — generate appropriate Indian recipe names freely.';

  // ── PHASE 2: GEMINI CALL 1 — STAPLES ────────────────────────────────────────
  update(45, `Generating monthly staples list within ₹${split.staples}...`);

  const staplesPrompt =
    `You are a precise Indian grocery planner. Generate a monthly staples list.\n\n` +
    `FAMILY SIZE: ${members.length} members\n` +
    `STAPLES BUDGET: ₹${split.staples} (bulk dry goods bought once a month)\n` +
    `DIETARY BASELINE: ${[...new Set(members.map(m => m.dietary_type || 'mixed'))].join(', ')}\n` +
    `HEALTH CONDITIONS: ${[...new Set(members.flatMap(m => m.health_conditions || []).filter(Boolean))].join(', ') || 'none'}\n\n` +
    `ICMR GUIDELINES: Include millets (jowar/bajra/ragi) as 20–30% of cereal weight per ICMR. ` +
    `Cereal:pulse ratio 3:1 per ICMR Guideline 8. ` +
    `If any diabetic member: ensure low-GI cereals (oats, barley, millets) in staples.\n\n` +
    `Include: atta, rice, dal varieties, millets, cooking oil, spices, salt, sugar, dry masalas. ` +
    `DO NOT include fresh vegetables or fruits.\n\n` +
    `Return ONLY valid JSON, no markdown, no explanation:\n` +
    `{"items":[{"name":"Whole Wheat Atta","quantity":"10 kg","estimatedCost":450,"category":"grains"},` +
    `{"name":"Toor Dal","quantity":"2 kg","estimatedCost":180,"category":"pulses"},` +
    `{"name":"Jowar","quantity":"2 kg","estimatedCost":120,"category":"millets"}],"totalCost":750}`;

  let staplesResult;
  try {
    staplesResult = await callGemini(staplesPrompt, apiKey, 2048);
  } catch (e) {
    console.warn('[MealGen] Staples fallback:', e.message);
    staplesResult = {
      items: [
        { name:'Whole Wheat Atta', quantity:'10 kg', estimatedCost:450, category:'grains' },
        { name:'Basmati Rice',     quantity:'5 kg',  estimatedCost:350, category:'grains' },
        { name:'Jowar',            quantity:'2 kg',  estimatedCost:120, category:'millets' },
        { name:'Toor Dal',         quantity:'2 kg',  estimatedCost:180, category:'pulses' },
      ],
      totalCost: split.staples,
    };
  }

  // ── PHASE 2: GEMINI CALL 2 — WEEKLY MEAL PLAN ───────────────────────────────
  update(60, 'Building 21 personalised meals with ICMR-calibrated plate-level instructions...');

  const mealPlanPrompt =
    `You are an elite Indian family nutritionist trained on ICMR-NIN Dietary Guidelines 2024. ` +
    `Generate a precise 7-day meal plan using evidence-based nutrition science.\n\n` +
    `WEEK: ${weekDates.map(d => `${d.day} ${d.date}`).join(' | ')}\n` +
    `FAMILY: ${members.length} members from ${family.state_region || 'India'}\n` +
    `WEEKLY PERISHABLE BUDGET: ₹${weeklyBudget}\n` +
    `WEEKDAY COOKING TIME: ${weeklyContext.weekday_cooking_time || 'no_limit'}\n` +
    `WEEKEND COOKING: ${weeklyContext.weekend_cooking_time || 'no_preference'}\n` +
    `EATING OUT: ${weeklyContext.eating_out || 'none'}\n` +
    `MEALS PER DAY: ${family.meals_per_day || '3_meals'}\n\n` +
    `SPECIAL REQUEST (HIGHEST PRIORITY — override recipe defaults):\n` +
    `${weeklyContext.special_request || 'None'}\n\n` +
    `FAMILY MEMBERS (includes ICMR-NIN daily calorie + protein targets per member):\n` +
    `${memberSummaries}\n\n` +
    `===ICMR-NIN MACRO NUTRITION TARGETS===\n` +
    `${icmrMacroContext}\n\n` +
    `===ABSOLUTE CLINICAL SAFETY CONSTRAINTS — NEVER VIOLATE ANY===\n` +
    `${constraintBlock}\n\n` +
    `===MEDICATION ABSORPTION WINDOWS — DETERMINISTIC, NEVER VIOLATE===\n` +
    `${medBlock}\n\n` +
    `===GOALS & PREFERENCES (SOFT — apply where possible, overridable by clinical needs)===\n` +
    `${softBlock}\n\n` +
    `===FASTING SCHEDULE THIS WEEK===\n` +
    `${fastingBlock}\n\n` +
    `===FASTING PRE-LOADING (ICMR nutrition pre-load before fast days)===\n` +
    `${fastingPreloadBlock}\n\n` +
    `===TIFFIN / PACKED LUNCH REQUIREMENTS===\n` +
    `${tiffinBlock}\n` +
    `If a member carries tiffin, their lunch must be packable (no soupy/liquid dishes, easy to reheat or eat cold).\n\n` +
    `===NON-VEG DAY PREFERENCES===\n` +
    `${nonVegDayBlock}\n` +
    `Include non-veg in base/side dishes on these days for the specified members. On other days, keep their meals vegetarian.\n\n` +
    `===ONE BASE, MANY PLATES RULE===\n` +
    `For each meal: generate ONE base dish for the whole family. ` +
    `Then specify per-member modifications in memberPlates using the pre-computed plate modifiers above ` +
    `(pull-before, additives, withheld). You only choose the recipe — clinical logic is pre-computed.\n\n` +
    `${pantryBlock}${recipePoolBlock}\n\n` +
    `===ICMR GI GUIDANCE===\n` +
    `Actual measured GI values (ICMR Annexure III DGI_2024): Rice=78 (HIGH), Plain dosa=79 (HIGH), ` +
    `Wheat chapati=62 (MEDIUM), Idli+sambar=69 (MEDIUM), Toor dal=43 (LOW), Moong dal=42 (LOW), ` +
    `Chana=38 (LOW), Vada+sambar=37 (LOW). For diabetic members: prefer LOW GI bases.\n\n` +
    `${icmrSupplementaryContext}\n` +
    `===STRICT RULES (follow without exception)===\n` +
    `9. DIETARY TYPE IS ABSOLUTE: If a member's dietary_type is 'strictly_vegetarian', ` +
    `their plate MUST NEVER contain eggs, chicken, mutton, fish, or any meat. ` +
    `If the base recipe has both a veg and non-veg option (e.g. "Paneer / Egg"), ` +
    `strictly_vegetarian members ALWAYS get the vegetarian option only.\n` +
    `10. DO NOT HALLUCINATE CONDITIONS: Each member's clinical notes apply ONLY to ` +
    `that specific member. Never apply one member's condition label (e.g. "Diabetes") ` +
    `to another member who does not have that condition. Check the member name ` +
    `before writing any condition-based note.\n` +
    `11. JAIN RULES APPLY ONLY TO ROOT/ALLIUM VEGETABLES: Jain diet excludes ` +
    `onion, garlic, potato, carrot, beet, turnip, radish, ginger, leek, ` +
    `spring onion, scallion ONLY. Tomato, capsicum, cucumber, peas, corn, ` +
    `spinach, and all other above-ground vegetables are permitted for Jain ` +
    `members. Do NOT exclude non-root vegetables for Jain members.\n` +
    `12. LABEL ACCURACY: When writing a plate note for a Jain member, use the label ` +
    `"Jain" — never "Sattvic". These are different dietary systems. ` +
    `Sattvic applies only to members whose dietary_type or religious_rules ` +
    `explicitly says sattvic.\n\n` +
    `===OUTPUT FORMAT — RETURN ONLY THIS VALID JSON, NO MARKDOWN===\n` +
    `{\n` +
    `  "days": [\n` +
    `    {\n` +
    `      "dayName": "Monday",\n` +
    `      "date": "2026-04-07",\n` +
    `      "meals": {\n` +
    `        "breakfast": {\n` +
    `          "recipeName": "Oats Upma",\n` +
    `          "estimatedCost": 40,\n` +
    `          "prepTimeMin": 20,\n` +
    `          "icmrGI": "low",\n` +
    `          "memberPlates": {\n` +
    `            "MemberName": {\n` +
    `              "portionNote": "1 bowl",\n` +
    `              "modifications": ["no sugar","add flaxseed"],\n` +
    `              "additives": ["lemon wedge"],\n` +
    `              "pullBefore": "",\n` +
    `              "clinicalWarning": ""\n` +
    `            }\n` +
    `          }\n` +
    `        },\n` +
    `        "lunch":  { "recipeName": "...", "estimatedCost": 0, "prepTimeMin": 0, "icmrGI": "medium", "memberPlates": {} },\n` +
    `        "dinner": { "recipeName": "...", "estimatedCost": 0, "prepTimeMin": 0, "icmrGI": "low", "memberPlates": {} }\n` +
    `      },\n` +
    `      "fastingMembers": [],\n` +
    `      "fastingMealSuggestion": ""\n` +
    `    }\n` +
    `  ],\n` +
    `  "conflictsResolved": ["Diabetic member gets low-GI oats upma instead of plain dosa (GI reduced from 79 to 40)"],\n` +
    `  "nutritionalSummary": {\n` +
    `    "weeklyHighlights": ["Good iron coverage Mon-Wed via rajma+lemon pairing"],\n` +
    `    "warnings": []\n` +
    `  }\n` +
    `}`;

  let mealPlanResult;
  try {
    mealPlanResult = await callGemini(mealPlanPrompt, apiKey, 65536);
  } catch (e) {
    console.warn('[MealGen] Full 7-day generation failed, trying day-by-day:', e.message);
    update(65, 'Retrying with day-by-day generation for better results...');
    const dayResults = [];
    for (let di = 0; di < weekDates.length; di++) {
      const wd = weekDates[di];
      update(65 + Math.round((di / weekDates.length) * 15), `Generating ${wd.day}...`);
      const dayPrompt = mealPlanPrompt
        .replace(/Generate a precise 7-day meal plan/, `Generate a 1-day meal plan for ${wd.day} ${wd.date} ONLY`)
        .replace(/===OUTPUT FORMAT[\s\S]*$/, 
          `===OUTPUT FORMAT — RETURN ONLY THIS VALID JSON FOR ${wd.day.toUpperCase()} ONLY===\n` +
          `{"dayName":"${wd.day}","date":"${wd.date}","meals":{"breakfast":{"recipeName":"...","estimatedCost":0,"prepTimeMin":0,"icmrGI":"low","memberPlates":{}},"lunch":{"recipeName":"...","estimatedCost":0,"prepTimeMin":0,"icmrGI":"medium","memberPlates":{}},"dinner":{"recipeName":"...","estimatedCost":0,"prepTimeMin":0,"icmrGI":"low","memberPlates":{}}},"fastingMembers":[],"fastingMealSuggestion":""}`
        );
      try {
        const dayResult = await callGemini(dayPrompt, apiKey, 8192);
        dayResults.push(dayResult);
      } catch (dayErr) {
        console.error(`[MealGen] Day ${wd.day} failed:`, dayErr.message);
        dayResults.push({
          dayName: wd.day, date: wd.date,
          meals: { breakfast: { recipeName: 'Poha', estimatedCost: 30, prepTimeMin: 15, icmrGI: 'medium', memberPlates: {} }, lunch: { recipeName: 'Dal Rice', estimatedCost: 50, prepTimeMin: 30, icmrGI: 'medium', memberPlates: {} }, dinner: { recipeName: 'Roti Sabzi', estimatedCost: 50, prepTimeMin: 30, icmrGI: 'medium', memberPlates: {} } },
          fastingMembers: [], fastingMealSuggestion: ''
        });
      }
    }
    mealPlanResult = {
      days: dayResults,
      conflictsResolved: ['Plan generated day-by-day due to response size'],
      nutritionalSummary: { weeklyHighlights: [], warnings: [] }
    };
  }

  // ── PHASE 2: GEMINI CALL 3 — BUFFER ─────────────────────────────────────────
  update(82, 'Optimising ICMR nutritional buffer for dry fruits and seasonal produce...');

  const bufferPrompt =
    `Generate a monthly Indian dry fruits and seasonal fruits recommendation.\n` +
    `BUFFER BUDGET: ₹${split.buffer}\n` +
    `MEMBERS: ${members.map(m => `${m.name}(${m.age}y,${(m.health_conditions||[]).join(',') || 'healthy'})`).join('; ')}\n` +
    `ICMR GUIDANCE: Include almonds (vitamin E), walnuts (ALA n-3 PUFA per ICMR Guideline 7), ` +
    `dates (iron 6.58mg/100g per ICMR Table 1.5 nuts category). ` +
    `For diabetic members prefer low-GI fruits (apple, guava). ` +
    `Seasonal Indian fruits for maximum cost-benefit.\n` +
    `Return ONLY valid JSON no markdown:\n` +
    `{"dryFruits":[{"name":"Almonds","quantity":"200g","estimatedCost":140,"benefit":"Vitamin E, good fats (ICMR Guideline 7)"}],` +
    `"seasonalFruits":[{"name":"Papaya","weeklyBudget":60,"benefit":"Digestive aid, vitamin C for iron absorption"}],` +
    `"totalDryFruitCost":140,"weeklyFruitBudget":80}`;

  let bufferResult;
  try {
    bufferResult = await callGemini(bufferPrompt, apiKey, 2048);
  } catch (e) {
    bufferResult = {
      dryFruits: [
        { name:'Almonds', quantity:'200g', estimatedCost: Math.round(split.buffer * 0.4), benefit:'Vitamin E, ALA (ICMR)' },
        { name:'Dates',   quantity:'200g', estimatedCost: Math.round(split.buffer * 0.3), benefit:'Iron 6.58mg/100g (ICMR)' },
      ],
      seasonalFruits: [],
      totalDryFruitCost: Math.round(split.buffer * 0.7),
      weeklyFruitBudget: Math.round(split.buffer * 0.3),
    };
  }

  update(95, 'Finalising plan and saving...');

  const result = {
    mealPlan: {
      days:              mealPlanResult.days || [],
      conflictsResolved: mealPlanResult.conflictsResolved || [],
      nutritionalSummary: mealPlanResult.nutritionalSummary || {},
    },
    harmonyScore,
    conflicts,
    memberCalorieTargets,
    staplesItems: staplesResult.items || [],
    bufferItems: [
      ...(bufferResult.dryFruits || []),
      ...(bufferResult.seasonalFruits || []).map(f => ({ ...f, estimatedCost: f.weeklyBudget || 0, category: 'fruits' })),
    ],
  };

  // ── SAVE TO SUPABASE FROM BACKEND (service role — bypasses RLS) ──────────
  update(97, 'Saving plan to your account...');
  let savedPlanId = null;
  try {
    if (!process.env.VITE_SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
      throw new Error('VITE_SUPABASE_URL or SUPABASE_SERVICE_KEY is missing from .env — cannot save plan');
    }

    const fid = familyId || family?.id;
    const uid = userId || family?.user_id;
    const ws  = weekStart || getNextMonday().toISOString().split('T')[0];

    if (!uid) throw new Error('No user_id available — cannot save plan');

    // 1 — Insert meal plan
    const { data: planRow, error: planErr } = await supabaseAdmin
      .from('meal_plans')
      .insert({
        family_id:               fid,
        user_id:                 uid,
        week_start:              ws,
        generation_status:       'done',
        days:                    result.mealPlan?.days || [],
        harmony_score:           result.harmonyScore?.score ?? 80,
        harmony_score_breakdown: result.harmonyScore  || {},
        conflicts_resolved:      result.mealPlan?.conflictsResolved || [],
        nutritional_summary:     result.mealPlan?.nutritionalSummary || {},
        weekly_context:          weeklyContext || {},
        budget_input:            budget || {},
        member_calorie_targets:  result.memberCalorieTargets || {},
      })
      .select('id')
      .single();

    if (planErr) throw new Error('meal_plans insert failed: ' + planErr.message);
    savedPlanId = planRow.id;
    console.log('[MealGen] Saved meal_plan id:', savedPlanId);

    // 2 — Insert grocery lists
    const groceryRows = [];
    if (result.staplesItems?.length) {
      groceryRows.push({
        family_id:    fid,
        user_id:      uid,
        meal_plan_id: savedPlanId,
        list_type:    'staples',
        total_cost:   result.staplesItems.reduce((s, i) => s + (Number(i.estimatedCost) || 0), 0),
        items:        result.staplesItems,
      });
    }
    if (result.bufferItems?.length) {
      groceryRows.push({
        family_id:    fid,
        user_id:      uid,
        meal_plan_id: savedPlanId,
        list_type:    'buffer',
        total_cost:   result.bufferItems.reduce((s, i) => s + (Number(i.estimatedCost) || 0), 0),
        items:        result.bufferItems,
      });
    }
    if (groceryRows.length > 0) {
      const { error: grErr } = await supabaseAdmin.from('grocery_lists').insert(groceryRows);
      if (grErr) console.warn('[MealGen] grocery_lists insert warning:', grErr.message);
      else console.log('[MealGen] Saved', groceryRows.length, 'grocery list(s)');
    }

    result.savedPlanId = savedPlanId;
    result.weekStart   = ws;
    console.log('[MealGen] All data saved to Supabase successfully');

  } catch (saveErr) {
    console.error('[MealGen] Supabase save error:', saveErr.message);
    result.saveError = saveErr.message;
  }

  jobs.set(jobId, { status: 'done', progress: 100, message: 'Plan ready!', result, error: null });
  scheduleJobCleanup(jobId);
}

function getNextMonday() {
  const d = new Date();
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? 1 : 8 - day));
  d.setHours(0, 0, 0, 0);
  return d;
}

logICMRFileStatus();

// POST /api/meal-gen/adjust-remaining
router.post('/adjust-remaining', async (req, res) => {
  const { mealPlanId, loggedMeal, loggedKcal } = req.body
  if (!mealPlanId || !loggedMeal) {
    return res.status(400).json({ error: 'mealPlanId and loggedMeal are required' })
  }

  const token = (req.headers.authorization || '').replace('Bearer ', '')
  if (!token) return res.status(401).json({ error: 'No auth token' })

  const { createClient: createSB } = require('@supabase/supabase-js')
  const userClient = createSB(
    process.env.VITE_SUPABASE_URL,
    process.env.VITE_SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  )
  const { data: { user } } = await userClient.auth.getUser()
  if (!user) return res.status(401).json({ error: 'Invalid token' })

  const { data: familyRow } = await userClient.from('families').select('id').eq('user_id', user.id).single()
  if (!familyRow) return res.status(403).json({ error: 'No family found' })

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not set' })

  try {
    const { data: plan, error: planErr } = await supabaseAdmin
      .from('meal_plans').select('days').eq('id', mealPlanId).eq('family_id', familyRow.id).single()
    if (planErr || !plan) throw new Error('Plan not found or access denied')

    const days = plan.days || []
    if (days.length === 0) return res.json({ adjusted: false, message: 'No days in plan' })

    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' })
    const WEEK_DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
    let todayIdx = WEEK_DAYS.indexOf(todayName)
    if (todayIdx < 0) todayIdx = 0

    const remainingCount = Math.min(2, days.length - todayIdx - 1)
    if (remainingCount <= 0) return res.json({ adjusted: false, message: 'No remaining days this week' })

    const remainingDays = days.slice(todayIdx + 1, todayIdx + 1 + remainingCount)

    const prompt =
      `You are an Indian family nutrition assistant adjusting a meal plan.\n\n` +
      `The user ate off-plan today: "${loggedMeal}"${loggedKcal ? ` (~${loggedKcal} kcal)` : ''}.\n\n` +
      `Here are the next ${remainingCount} days of their plan:\n` +
      `${JSON.stringify(remainingDays, null, 2)}\n\n` +
      `TASK: Modify these ${remainingCount} days to be slightly lighter to compensate.\n` +
      `Rules:\n` +
      `1. Keep the SAME structure: dayName, date, meals (breakfast/lunch/dinner), fastingMembers, fastingMealSuggestion\n` +
      `2. Keep the SAME memberPlates structure with all per-member modifications\n` +
      `3. Swap heavy recipes for lighter alternatives (prefer khichdi, dal soup, sabzi+roti over biryani/paratha)\n` +
      `4. Reduce estimatedCost proportionally if portions reduced\n` +
      `5. Do NOT remove any meals — all slots must remain\n\n` +
      `Return ONLY valid JSON:\n` +
      `{"adjustedDays":[/* same structure */],"reason":"one sentence explanation"}`

    let adjustResult
    try {
      adjustResult = await callGemini(prompt, apiKey, 4096)
    } catch(e) {
      throw new Error('Gemini adjustment failed: ' + e.message)
    }

    if (!adjustResult?.adjustedDays?.length) {
      throw new Error('Gemini returned no adjustedDays')
    }

    const updatedDays = [...days]
    adjustResult.adjustedDays.forEach((adj, i) => {
      const targetIdx = todayIdx + 1 + i
      if (targetIdx < updatedDays.length) updatedDays[targetIdx] = adj
    })

    const { error: updateErr } = await supabaseAdmin
      .from('meal_plans').update({ days: updatedDays }).eq('id', mealPlanId)
    if (updateErr) throw new Error('Supabase update failed: ' + updateErr.message)

    console.log(`[AdjustRemaining] Adjusted ${adjustResult.adjustedDays.length} day(s) for plan ${mealPlanId}`)

    res.json({
      adjusted:     true,
      daysAdjusted: adjustResult.adjustedDays.length,
      reason:       adjustResult.reason || 'Meals lightened to compensate for off-plan eating.',
    })
  } catch(e) {
    console.error('[AdjustRemaining]', e.message)
    res.status(500).json({ error: e.message })
  }
})

router.post('/recalibrate', async (req, res) => {
  const { mealPlanId, dayIndex, changedSlot, changedKcal = 0, familyId } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!mealPlanId || dayIndex === undefined || !changedSlot || !familyId) {
    return res.status(400).json({ error: 'mealPlanId, dayIndex, changedSlot, familyId required' });
  }

  try {
    const [{ data: plan }, { data: members }] = await Promise.all([
      supabaseAdmin.from('meal_plans').select('days').eq('id', mealPlanId).single(),
      supabaseAdmin.from('family_members').select('*').eq('family_id', familyId),
    ]);

    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const targetDay = plan.days[dayIndex];
    if (!targetDay) return res.status(400).json({ error: `No day at index ${dayIndex}` });

    const SLOT_ORDER = ['breakfast', 'snacks', 'lunch', 'dinner'];
    const changedIdx = SLOT_ORDER.indexOf(changedSlot);
    if (changedIdx === -1) return res.status(400).json({ error: 'Invalid changedSlot' });

    const remainingSlots = SLOT_ORDER
      .slice(changedIdx + 1)
      .filter(s => targetDay.meals?.[s]?.recipeName);

    if (remainingSlots.length === 0) {
      return res.json({ message: 'Last meal of day — no recalibration needed', targetDay });
    }

    const originalSlotKcal = targetDay.meals[changedSlot]?.totalKcal || 400;

    const kcalDebt = originalSlotKcal - Number(changedKcal);
    const debtPerSlot = Math.round(kcalDebt / remainingSlots.length);

    const diabeticMembers = (members || [])
      .filter(m => (m.health_conditions || []).includes('diabetes'))
      .map(m => m.name);

    const allergies = [...new Set(
      (members || []).flatMap(m => m.allergies || []).filter(Boolean)
    )];

    const familyTotalTarget = (members || [])
      .reduce((sum, m) => sum + (m.daily_calorie_target || 2000), 0);

    const prompt = `You are an Indian clinical nutritionist AI.
A family changed/skipped their ${changedSlot} on ${targetDay.dayName}.
Original ${changedSlot} kcal: ${originalSlotKcal}. Actual consumed: ${changedKcal}.
Caloric shortfall to recover: ${kcalDebt > 0 ? '+' + kcalDebt : kcalDebt} kcal
Spread across ${remainingSlots.length} remaining meal(s): ${remainingSlots.join(', ')}.
Each meal absorbs ~${debtPerSlot} kcal extra.

CLINICAL RULES:
- Diabetic members (${diabeticMembers.join(', ') || 'none'}): Keep GI low. 
  Distribute shortfall GRADUALLY — NO single meal more than +200 kcal above baseline.
  For diabetics prefer ragi, oats, chana dal, moong over maida or white rice.
- Allergies to AVOID: ${allergies.join(', ') || 'none'}
- Total family daily calorie target: ${familyTotalTarget} kcal
- All meals must be authentic Indian home-cooked recipes.
- Do NOT use recipes already in today's plan.

CURRENT DAY CONTEXT:
${JSON.stringify(targetDay.meals, null, 2)}

TASK: Regenerate ONLY these slots: ${remainingSlots.join(', ')}
Each slot needs: recipeName, totalKcal, protein (g), carbs (g), fat (g), ingredients (array of strings).
Total kcal across these slots must compensate for the shortfall.

Return ONLY valid JSON, no markdown:
{
  "slots": {
    "${remainingSlots[0]}": {
      "recipeName": "Dal Khichdi",
      "totalKcal": 480,
      "protein": 18,
      "carbs": 65,
      "fat": 12,
      "ingredients": ["moong dal 100g", "rice 80g", "ghee 1 tsp", "cumin seeds"]
    }
  },
  "recalibrationNote": "Brief explanation of what was adjusted and why"
}`;

    const newSlots = await callGemini(prompt, apiKey, 4096);

    const updatedDays = [...plan.days];
    const updatedDay = {
      ...targetDay,
      meals: { ...targetDay.meals },
    };

    updatedDay.meals[changedSlot] = {
      ...updatedDay.meals[changedSlot],
      _skipped: Number(changedKcal) === 0,
      _actualKcal: Number(changedKcal),
    };

    for (const [slot, data] of Object.entries(newSlots.slots || {})) {
      updatedDay.meals[slot] = {
        ...updatedDay.meals[slot],
        ...data,
        _recalibrated: true,
      };
    }

    updatedDays[dayIndex] = updatedDay;

    await supabaseAdmin
      .from('meal_plans')
      .update({ days: updatedDays })
      .eq('id', mealPlanId);

    console.log(`[Recalibrate] Plan ${mealPlanId} day ${dayIndex} (${targetDay.dayName}) recalibrated. Debt: ${kcalDebt} kcal across ${remainingSlots.length} slot(s).`);

    res.json({
      updatedDay,
      kcalDebt,
      note: newSlots.recalibrationNote || 'Remaining meals adjusted to meet daily calorie goal.',
    });

  } catch (err) {
    console.error('[Recalibrate]', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
