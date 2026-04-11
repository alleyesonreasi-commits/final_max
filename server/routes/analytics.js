'use strict';
const express = require('express');
const router = express.Router();
const { createClient } = require('@supabase/supabase-js');
const fetch = require('node-fetch');

const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

router.post('/weekly-report', async (req, res) => {
  const { familyId } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!familyId) return res.status(400).json({ error: 'familyId required' });

  try {
    const [{ data: members }, { data: plans }, { data: family }] = await Promise.all([
      supabaseAdmin.from('family_members').select('*').eq('family_id', familyId),
      supabaseAdmin.from('meal_plans').select('id, days, harmony_score, harmony_score_breakdown, created_at')
        .eq('family_id', familyId).eq('generation_status', 'done')
        .order('created_at', { ascending: false }).limit(1),
      supabaseAdmin.from('families').select('name, state_region').eq('id', familyId).single(),
    ]);

    const plan = plans?.[0];
    if (!plan?.days?.length) {
      return res.status(404).json({ error: 'No active meal plan found' });
    }

    const totalDays = plan.days.length;
    let totalCalories = 0, totalProtein = 0, totalCarbs = 0, totalFat = 0;
    let mealCount = 0;
    const skippedMeals = [];
    const recalibratedMeals = [];

    for (const day of plan.days) {
      for (const [slot, meal] of Object.entries(day.meals || {})) {
        if (!meal?.recipeName) continue;
        mealCount++;
        totalCalories += meal.totalKcal || 0;
        totalProtein += meal.protein || 0;
        totalCarbs += meal.carbs || 0;
        totalFat += meal.fat || 0;

        if (meal._skipped) skippedMeals.push(`${day.dayName} ${slot}`);
        if (meal._recalibrated) recalibratedMeals.push(`${day.dayName} ${slot}`);
      }
    }

    const familyTarget = (members || []).reduce((sum, m) =>
      sum + (m.daily_calorie_target || 2000), 0) * totalDays;

    const adherencePercent = familyTarget > 0
      ? Math.round((totalCalories / familyTarget) * 100)
      : 0;

    const conditions = [...new Set(
      (members || []).flatMap(m => m.health_conditions || []).filter(Boolean)
    )];

    const prompt = `You are NutriNext Vaid, a clinical nutritionist generating a concise weekly family health report card.

FAMILY: ${family?.name || 'Family'} (${(members||[]).length} members, ${family?.state_region || 'India'})
HEALTH CONDITIONS: ${conditions.join(', ') || 'none'}

WEEK STATS:
- Total Meals Planned: ${mealCount}
- Total Calories: ${totalCalories} kcal (Target: ${familyTarget} kcal)
- Adherence: ${adherencePercent}%
- Avg Daily Protein: ${Math.round(totalProtein / totalDays)}g | Carbs: ${Math.round(totalCarbs / totalDays)}g | Fat: ${Math.round(totalFat / totalDays)}g
- Skipped Meals: ${skippedMeals.length > 0 ? skippedMeals.join(', ') : 'none'}
- AI Recalibrations: ${recalibratedMeals.length > 0 ? recalibratedMeals.join(', ') : 'none'}
- Harmony Score: ${plan.harmony_score || 'N/A'}/100

Generate a brief, warm, actionable weekly report. Include:
1. Overall grade (A/B/C/D) with one-line explanation
2. Top nutritional wins (2 points)
3. Areas for improvement (2 points, with specific suggestions)
4. Condition-specific note if any health condition is present
5. One motivational closing line

Keep it under 200 words. Use simple language families understand.

Return ONLY valid JSON:
{
  "grade": "B+",
  "gradeNote": "Good week with room for improvement in protein intake",
  "wins": ["Consistent breakfast adherence all 7 days", "Low-GI meals for diabetic member"],
  "improvements": ["Increase evening protein by 15g — add paneer/dal", "Reduce skipped snacks — affects energy levels"],
  "conditionNote": "Papa's diabetes: GI compliance was 85% this week — well done!",
  "motivationalNote": "Your family ate healthier than 70% of Indian households this week!",
  "stats": {
    "totalCalories": ${totalCalories},
    "targetCalories": ${familyTarget},
    "adherencePercent": ${adherencePercent},
    "avgDailyProtein": ${Math.round(totalProtein / totalDays)},
    "avgDailyCarbs": ${Math.round(totalCarbs / totalDays)},
    "avgDailyFat": ${Math.round(totalFat / totalDays)},
    "mealCount": ${mealCount},
    "skippedCount": ${skippedMeals.length},
    "recalibratedCount": ${recalibratedMeals.length},
    "harmonyScore": ${plan.harmony_score || 0}
  }
}`;

    const geminiRes = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 1500 },
      }),
    });

    const raw = await geminiRes.json();
    let text = '';
    const parts = raw.candidates?.[0]?.content?.parts || [];
    for (const p of parts) { if (p.text && !p.thought) text += p.text; }
    if (!text) { for (const p of parts) { if (p.text) text += p.text; } }

    text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    let report;
    try { report = JSON.parse(text); } catch (_) {
      const m = text.match(/\{[\s\S]*\}/);
      if (m) { try { report = JSON.parse(m[0]); } catch (_2) {} }
    }

    if (!report) {
      return res.status(502).json({ error: 'Could not parse weekly report' });
    }

    res.json(report);

  } catch (err) {
    console.error('[WeeklyReport]', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/fasting-today', async (req, res) => {
  const { region } = req.query;
  try {
    const { getTodayFasting } = require('../engine/fastingCalendar');
    const fasting = getTodayFasting(region || 'all');
    res.json({ fasting });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
