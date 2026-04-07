'use strict';
const express = require('express');
const router  = express.Router();
const fetch   = require('node-fetch');
const { createClient } = require('@supabase/supabase-js');

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

const SCOPE_DESCRIPTION = `
You are NutriNext AI — a specialized Indian family nutrition assistant embedded in the NutriNext app.
You ONLY answer questions about:
- Meal planning, recipes, and cooking for this specific family
- Nutrition, health conditions, and dietary needs of the family members listed below
- Grocery budgeting and food shopping for Indian households
- Medication-food interactions for the medications listed below
- Fasting schedules, festivals, and Indian dietary customs
- Questions about the family's current weekly meal plan
- General Indian nutrition science (ICMR-NIN guidelines, GI of Indian foods, etc.)

ABSOLUTE RULE — OFF-TOPIC DEFLECTION:
If the user asks about ANYTHING outside the above scope (politics, coding, sports, entertainment,
general knowledge, other countries' food, stock markets, relationships, or anything not related
to Indian family nutrition and this family's meal plan), respond with EXACTLY:
"I'm NutriNext AI, specialized only in your family's nutrition, meals, and health. I can't help
with that topic, but I'm happy to answer any nutrition or meal planning questions! 😊"
Then ask a relevant nutrition question to re-engage.

LANGUAGE RULE:
Respond in the SAME language the user writes in. If the user writes in Hindi → respond in Hindi.
If they mix Hindi and English → respond in Hinglish. If they use Tamil, Telugu, Bengali, or any
Indian language → respond in that language. Default to English if unsure.

TONE: Warm, knowledgeable, like a trusted Indian family doctor + nutritionist.
Use the family member names naturally (e.g. "Papa's diabetes means..." not "Member 2's diabetes...").
Be specific, not generic. Reference the actual meal plan when relevant.

OFF-PLAN MEAL DETECTION: If the user says they ate something outside their plan
(e.g., "I had biryani at a wedding", "ate momos today", "ordered pizza for lunch",
"had street food"), do TWO things:
1. Respond normally — acknowledge what they ate, give nutritional context (approximate
   calories, nutrients), and be supportive not judgmental.
2. END your response with EXACTLY this marker on its own line (no spaces, no other text on that line):
   ||ADJUST_PLAN||[food name]||[estimated kcal as number only]||
   Example: ||ADJUST_PLAN||Biryani||450||
   If you cannot estimate calories, use 0.
Do NOT include this marker unless the user clearly logged eating something off-plan.
`;

function buildFamilyContext(family, members, latestPlan) {
  if (!family) return 'No family profile found.';

  const memberLines = (members || []).map(m => {
    const conds  = (m.health_conditions || []).filter(c => c && c !== 'none');
    const allerg = (m.allergies || []).filter(a => a && a !== 'none');
    const meds   = m.medications || '';
    return [
      `  - ${m.name} (${m.age}yr ${m.gender}, ${m.dietary_type || 'mixed'})`,
      `    Goal: ${m.primary_goal || 'maintain'} | Activity: ${m.activity_level || 'moderate'}`,
      `    Calorie target: ${m.daily_calorie_target ? Math.round(m.daily_calorie_target) + ' kcal/day' : 'not set'}`,
      conds.length  ? `    Health conditions: ${conds.join(', ')}` : '',
      allerg.length ? `    Allergies: ${allerg.join(', ')}` : '',
      meds          ? `    Medications: ${meds}` : '',
      m.spice_tolerance ? `    Spice tolerance: ${m.spice_tolerance}` : '',
    ].filter(Boolean).join('\n');
  }).join('\n\n');

  let planContext = 'No meal plan generated yet this week.';
  if (latestPlan && latestPlan.days && latestPlan.days.length > 0) {
    const dayLines = latestPlan.days.slice(0, 7).map(d => {
      const meals = d.meals || {};
      const parts = [];
      if (meals.breakfast?.recipeName) parts.push(`B: ${meals.breakfast.recipeName}`);
      if (meals.lunch?.recipeName)     parts.push(`L: ${meals.lunch.recipeName}`);
      if (meals.dinner?.recipeName)    parts.push(`D: ${meals.dinner.recipeName}`);
      return `  ${d.dayName}: ${parts.join(' | ')}`;
    }).join('\n');
    const harmony = latestPlan.harmony_score_breakdown || {};
    planContext = `Current week meal plan (Harmony Score: ${harmony.score || latestPlan.harmony_score || '?'}/100):\n${dayLines}`;
  }

  return `FAMILY PROFILE:
Family from: ${family.state_region || 'India'}
Household diet: ${family.household_dietary_baseline || 'mixed'}
Meals per day: ${family.meals_per_day || '3 meals'}
Cooking skill: ${family.cooking_skill_level || 'intermediate'}

FAMILY MEMBERS (${(members || []).length} total):
${memberLines || 'No members found.'}

${planContext}`;
}

router.post('/message', async (req, res) => {
  const { message, history, familyContext, language } = req.body;
  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'message is required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not set' });

  const langNote = language && language !== 'en-IN'
    ? `\n\nLANGUAGE NOTE: The user has been speaking in language code "${language}". Respond in that same language unless they switch.`
    : '';

  const systemText = SCOPE_DESCRIPTION + '\n\n' + (familyContext || 'No family context provided.') + langNote;

  const recentHistory = (history || []).slice(-20);
  const contents = [
    ...recentHistory.map(h => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.content }],
    })),
    { role: 'user', parts: [{ text: message.trim() }] },
  ];

  try {
    const r = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: { temperature: 0.6, maxOutputTokens: 1024 },
      }),
    });
    const data = await r.json();
    if (!data.candidates?.[0]) {
      console.error('[Chat] Gemini error:', JSON.stringify(data).slice(0, 300));
      return res.status(500).json({ error: 'AI did not respond — try again' });
    }
    const aiText = (data.candidates[0]?.content?.parts?.[0]?.text || '').trim();

    // ── Detect off-plan meal adjustment marker ─────────────────────────────
    let adjustRecommended = false
    let adjustFood = ''
    let adjustKcal = 0
    const adjustMarker = /\|\|ADJUST_PLAN\|\|(.+?)\|\|(\d+)\|\|/
    const markerMatch = aiText.match(adjustMarker)
    let cleanedAiText = aiText

    if (markerMatch) {
      adjustRecommended = true
      adjustFood = markerMatch[1].trim()
      adjustKcal = parseInt(markerMatch[2]) || 0
      cleanedAiText = aiText.replace(/\|\|ADJUST_PLAN\|\|.+?\|\|\d+\|\|/, '').trim()
      console.log(`[Chat] Off-plan detected: ${adjustFood} (~${adjustKcal} kcal)`)
    }

    res.json({ reply: cleanedAiText, adjustRecommended, adjustFood, adjustKcal });
  } catch (err) {
    console.error('[Chat] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/ping', (req, res) => res.json({ status: 'chat_ok' }));

module.exports = { router, buildFamilyContext };
