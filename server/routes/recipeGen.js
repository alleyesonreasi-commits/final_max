'use strict';
const express = require('express');
const router = express.Router();
const fetch = require('node-fetch');
const { createClient } = require('@supabase/supabase-js');
const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_ANON_KEY
);

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

async function callGemini(prompt, apiKey) {
  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.6, maxOutputTokens: 8192 },
    }),
  });
  const data = await res.json();
  if (!data.candidates?.[0]) {
    const status = data?.error?.status;
    if (status === 'UNAVAILABLE' || status === 'RESOURCE_EXHAUSTED' || res.status === 503 || res.status === 429) {
      throw new Error('AI is temporarily busy due to high demand. Please try again in a moment.');
    }
    throw new Error('Recipe generation failed. Please try again.');
  }
  let text = data.candidates[0].content.parts[0].text || '';
  text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  try { return JSON.parse(text); } catch (_) {
    const lastBrace = text.lastIndexOf('}');
    const lastBracket = text.lastIndexOf(']');
    const last = Math.max(lastBrace, lastBracket);
    if (last > 0) { try { return JSON.parse(text.slice(0, last + 1)); } catch (__) {} }
    let repaired = text;
    const openBraces = (repaired.match(/\{/g) || []).length;
    const closeBraces = (repaired.match(/\}/g) || []).length;
    const openBrackets = (repaired.match(/\[/g) || []).length;
    const closeBrackets = (repaired.match(/\]/g) || []).length;
    repaired += ']'.repeat(Math.max(0, openBrackets - closeBrackets));
    repaired += '}'.repeat(Math.max(0, openBraces - closeBraces));
    try { return JSON.parse(repaired); } catch (___) {}
    throw new Error('JSON parse failed: ' + text.slice(0, 200));
  }
}

function parseIngredients(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  return raw
    .split(/\n|,(?=[A-Z])|•|·/)
    .map(s => s.replace(/^\d+[\.\)]\s*/, '').trim())
    .filter(s => s.length > 2);
}

function parseInstructions(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  const byNumber = raw.match(/\d+[\.\)]\s+[^\d]{10,}/g);
  if (byNumber && byNumber.length >= 2) {
    return byNumber.map(s => s.replace(/^\d+[\.\)]\s*/, '').trim()).filter(Boolean);
  }
  return raw
    .split(/\n{1,}/)
    .map(s => s.replace(/^\d+[\.\)]\s*/, '').trim())
    .filter(s => s.length > 10);
}

const STEP_KEYWORDS = {
  salt: ['salt', 'namak', 'sendha namak', 'rock salt'],
  sugar: ['sugar', 'cheeni', 'jaggery', 'gur', 'honey', 'shakar', 'mishri'],
  ghee: ['ghee', 'butter', 'makhan'],
  oil: ['oil', 'tel'],
  onion: ['onion', 'pyaz', 'pyaaz'],
  garlic: ['garlic', 'lehsun', 'lasun'],
  potato: ['potato', 'aloo'],
  dairy: ['milk', 'doodh', 'curd', 'dahi', 'paneer', 'cream', 'malai', 'cheese', 'khoya'],
  spinach: ['spinach', 'palak'],
  tea: ['tea', 'chai'],
  rice: ['rice', 'chawal'],
  chilli: ['chilli', 'chili', 'mirch', 'pepper'],
  egg: ['egg', 'anda'],
  carrot: ['carrot', 'gajar'],
  beet: ['beet', 'beetroot', 'chukandar'],
  turnip: ['turnip', 'shalgam'],
  radish: ['radish', 'mooli'],
  ginger: ['ginger', 'adrak'],
  leek: ['leek', 'spring onion', 'green onion', 'scallion', 'hara pyaz'],
};

const PULL_KEYWORDS = ['onion', 'pyaz', 'garlic', 'lehsun', 'tempering', 'tadka', 'baghar', 'season', 'saute', 'fry'];

function injectMemberWarnings(steps, memberPlates) {
  if (!memberPlates || Object.keys(memberPlates).length === 0) {
    return steps.map(text => ({ text, warnings: [] }));
  }

  return steps.map((text, idx) => {
    const lower = text.toLowerCase();
    const warnings = [];

    for (const [memberName, plate] of Object.entries(memberPlates)) {
      if (!plate) continue;

      if (plate.pullBefore) {
        const hasPullTrigger = PULL_KEYWORDS.some(kw => lower.includes(kw));
        if (hasPullTrigger) {
          warnings.push({ member: memberName, type: 'pullBefore', text: plate.pullBefore });
        }
      }

      for (const withheldItem of (plate.withheld || [])) {
        const itemLower = withheldItem.toLowerCase().replace(/\(.*?\)/g, '').trim();
        const keyGroup = Object.entries(STEP_KEYWORDS).find(([, synonyms]) =>
          synonyms.some(syn => itemLower.includes(syn) || syn.includes(itemLower))
        );
        const matches = keyGroup
          ? keyGroup[1].some(syn => lower.includes(syn))
          : lower.includes(itemLower);
        if (matches) {
          const isHypertension = itemLower.includes('salt');
          const isDiabetes = itemLower.includes('sugar');
          const isJain = ['onion','garlic','potato','carrot','beet','turnip','radish','ginger','leek'].some(i => itemLower.includes(i));
          let warningText = `For ${memberName}: Skip or omit ${withheldItem}`;
          if (isHypertension) warningText = `For ${memberName}: Use no added salt — use lemon/amla for flavour instead`;
          if (isDiabetes) warningText = `For ${memberName}: Skip added sugar/jaggery — use cinnamon or skip sweetener`;
          if (isJain) warningText = `For ${memberName}: Pull portion BEFORE this step — ${withheldItem} not permitted`;
          warnings.push({ member: memberName, type: 'clinicalWarning', text: warningText });
        }
      }

      for (const mod of (plate.modifications || [])) {
        const modLower = mod.toLowerCase();
        const isRiceMod = modLower.includes('rice') && lower.includes('rice');
        const isOilMod = modLower.includes('oil') && lower.includes('oil');
        const isSpiceMod = (modLower.includes('chilli') || modLower.includes('spice')) && (lower.includes('chilli') || lower.includes('spice') || lower.includes('mirch'));
        const isPortionMod = modLower.includes('portion') && idx === steps.length - 1;
        const isSaltMod = modLower.includes('salt') && lower.includes('salt');
        if (isRiceMod || isOilMod || isSpiceMod || isPortionMod || isSaltMod) {
          warnings.push({ member: memberName, type: 'modification', text: `For ${memberName}: ${mod}` });
        }
      }

      if (idx === steps.length - 1 && (plate.additives || []).length > 0) {
        warnings.push({
          member: memberName,
          type: 'additive',
          text: `For ${memberName}: Add to plate before serving — ${plate.additives.join(' · ')}`,
        });
      }
    }

    const seen = new Set();
    const unique = warnings.filter(w => { if (seen.has(w.text)) return false; seen.add(w.text); return true; });
    return { text, warnings: unique };
  });
}

function extractSearchTerms(recipeName) {
  const name = recipeName.trim();
  const terms = [name];
  const separators = /\s*(?:with|and|&|\+|,|\|)\s*/i;
  if (separators.test(name)) {
    const parts = name.split(separators).map(p => p.trim()).filter(p => p.length > 2);
    for (const part of parts) {
      if (!terms.includes(part)) terms.push(part);
    }
  }
  return terms;
}

async function queryRecipeByName(searchTerm) {
  try {
    const terms = extractSearchTerms(searchTerm);
    for (const term of terms) {
      const { data, error } = await supabaseAdmin
        .from('recepies')
        .select('"RecipeName", "Cuisine", "Course", "Diet", "TotalTimeInMins", "Servings", "Ingredients", "Instructions", "URL"')
        .ilike('"RecipeName"', `%${term}%`)
        .limit(1);

      if (!error && data && data.length > 0) {
        const r = data[0];
        return {
          RecipeName:     r.RecipeName    || r['RecipeName'],
          Cuisine:        r.Cuisine       || r['Cuisine']       || 'Indian',
          Course:         r.Course        || r['Course']        || '',
          Diet:           r.Diet          || r['Diet']          || '',
          TotalTimeInMins: r.TotalTimeInMins || r['TotalTimeInMins'] || 30,
          Servings:       r.Servings      || r['Servings']      || '4',
          Ingredients:    r.Ingredients   || r['Ingredients']   || '',
          Instructions:   r.Instructions  || r['Instructions']  || '',
          URL:            r.URL           || r['URL']           || '',
        };
      }
    }
    return null;
  } catch (err) {
    console.warn('[RecipeGen] DB query error:', err.message);
    return null;
  }
}

async function fetchFromDB(recipeName) {
  try {
    const result = await queryRecipeByName(recipeName);
    if (result && result.Ingredients && result.Instructions) {
      return result;
    }
    return null;
  } catch (_) {
    return null;
  }
}

router.post('/', async (req, res) => {
  const { recipeName, memberPlates, mealType, familySize } = req.body;
  if (!recipeName) return res.status(400).json({ error: 'recipeName is required' });

  try {
    let rawIngredients = '';
    let rawInstructions = '';
    let cuisine = 'Indian';
    let servings = familySize || 4;
    let prepTimeMin = 30;
    let course = '';
    let dbFound = false;

    const dbRecipe = await fetchFromDB(recipeName);

    if (dbRecipe && dbRecipe.Ingredients && dbRecipe.Instructions) {
      rawIngredients = dbRecipe.Ingredients;
      rawInstructions = dbRecipe.Instructions;
      cuisine = dbRecipe.Cuisine || 'Indian';
      servings = parseInt(dbRecipe.Servings) || familySize || 4;
      prepTimeMin = parseInt(dbRecipe.TotalTimeInMins) || 30;
      course = dbRecipe.Course || '';
      dbFound = true;
      console.log(`[RecipeGen] DB hit for "${recipeName}" — ${cuisine}, ${prepTimeMin}min`);
    } else {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not configured and recipe not found in database' });

      console.log(`[RecipeGen] No DB match for "${recipeName}" — generating via Gemini`);
      let memberContext = '';
      if (memberPlates && Object.keys(memberPlates).length > 0) {
        memberContext = '\n\nFAMILY MEMBER MODIFICATIONS (inject these as memberWarnings at the correct step):\n';
        for (const [name, plate] of Object.entries(memberPlates)) {
          if (plate.modifications && plate.modifications.length > 0) {
            memberContext += `${name} [modification]: ${plate.modifications.map(m => m.text || m).join('; ')}\n`;
          }
          if (plate.pullBefore && plate.pullBefore.length > 0) {
            memberContext += `${name} [pullBefore]: ${plate.pullBefore.map(p => p.text || p).join('; ')}\n`;
          }
          if (plate.withheld && plate.withheld.length > 0) {
            memberContext += `${name} [clinicalWarning]: ${plate.withheld.map(w => w.text || w).join('; ')}\n`;
          }
          const addItems = plate.additives || plate.additions || [];
          if (addItems.length > 0) {
            memberContext += `${name} [additive at serving]: ${addItems.map(a => a.text || a).join('; ')}\n`;
          }
        }
      }
      const prompt = `You are an expert Indian cook. Generate a detailed recipe for "${recipeName}".
Family size: ${familySize || 4} people
Meal type: ${mealType || 'main course'}
${memberContext}
` +
  `===OUTPUT FORMAT — RETURN ONLY THIS VALID JSON, NO MARKDOWN===\n` +
  `{\n` +
  `  "ingredients": ["500g toor dal", "2 tomatoes", "salt to taste"],\n` +
  `  "steps": [\n` +
  `    {\n` +
  `      "stepNum": 1,\n` +
  `      "title": "Soak the dal",\n` +
  `      "text": "Wash and soak the toor dal in cold water for 20 minutes.",\n` +
  `      "memberWarnings": []\n` +
  `    },\n` +
  `    {\n` +
  `      "stepNum": 2,\n` +
  `      "title": "Season with salt",\n` +
  `      "text": "Add salt, turmeric and pressure cook for 3 whistles.",\n` +
  `      "memberWarnings": [\n` +
  `        { "member": "Papa", "type": "modification", "text": "Use half quantity of salt — add lemon juice instead for flavour (hypertension)" },\n` +
  `        { "member": "Dadi", "type": "pullBefore", "text": "Pull Dadi's portion BEFORE adding salt to the pot (kidney CKD)" }\n` +
  `      ]\n` +
  `    }\n` +
  `  ],\n` +
  `  "prepTimeMin": 30,\n` +
  `  "servings": 4,\n` +
  `  "nutritionPerServing": { "calories": 180, "proteinG": 9, "carbsG": 28, "fatG": 3 }\n` +
  `}\n\n` +
  `CRITICAL RULES FOR memberWarnings:\n` +
  `1. ONLY inject warnings at steps where the relevant ingredient is actually used.\n` +
  `2. ONLY use warnings from the pre-computed per-member plates — do not invent new clinical rules.\n` +
  `3. Types must be exactly: "modification" | "pullBefore" | "additive" | "clinicalWarning"\n` +
  `4. If a member has no modification for a step, do not include them in that step's memberWarnings.\n` +
  `5. The "additive" warning should appear at the LAST step (plating/serving).`;
      const generated = await callGemini(prompt, apiKey);
      rawIngredients = generated.ingredients || [];
      cuisine = generated.cuisine || 'Indian';
      prepTimeMin = generated.prepTimeMin || 30;
      servings = generated.servings || familySize || 4;
      course = generated.course || '';

      if (generated.steps && Array.isArray(generated.steps)) {
        const ingredients = parseIngredients(rawIngredients);
        return res.json({ recipeName, ingredients, steps: generated.steps, cuisine, prepTimeMin, servings, course, dbFound });
      }
      rawInstructions = generated.instructions || [];
    }

    const ingredients = parseIngredients(rawIngredients);
    const instructionSteps = parseInstructions(rawInstructions);
    const steps = injectMemberWarnings(instructionSteps, memberPlates || {});

    const detail = { recipeName, ingredients, steps, cuisine, prepTimeMin, servings, course, dbFound };

    if (req.body.mealPlanId && req.body.dayIndex !== undefined && req.body.slot) {
      try {
        const { data: planRow } = await supabaseAdmin
          .from('meal_plans').select('days').eq('id', req.body.mealPlanId).single();

        if (planRow?.days) {
          const updatedDays = [...planRow.days];
          const day = updatedDays[req.body.dayIndex];
          if (day?.meals?.[req.body.slot]) {
            day.meals[req.body.slot].ingredients = detail.ingredients || [];
            day.meals[req.body.slot].instructions = (detail.steps || []).map(s => s.text || s);
            updatedDays[req.body.dayIndex] = day;

            await supabaseAdmin
              .from('meal_plans')
              .update({ days: updatedDays })
              .eq('id', req.body.mealPlanId);

            console.log(`[RecipeGen] Wrote ${(detail.ingredients||[]).length} ingredients back to plan ${req.body.mealPlanId}`);
          }
        }
      } catch (writeErr) {
        console.warn('[RecipeGen] Write-back failed (non-fatal):', writeErr.message);
      }
    }

    res.json(detail);
  } catch (err) {
    console.error('[RecipeGen] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post('/from-fridge-scan', async (req, res) => {
  const { imageBase64, mimeType = 'image/jpeg', familyId } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!imageBase64 || !familyId) {
    return res.status(400).json({ error: 'imageBase64 and familyId are required' });
  }

  try {
    const { data: members } = await supabaseAdmin
      .from('family_members').select('*').eq('family_id', familyId);

    const allergies = [...new Set(
      (members || []).flatMap(m => m.allergies || []).filter(Boolean)
    )];
    const conditions = [...new Set(
      (members || []).flatMap(m => m.health_conditions || []).filter(Boolean)
    )];
    const dietTypes = [...new Set(
      (members || []).map(m => (m.dietary_type || 'mixed').replace(/_/g, ' '))
    )];

    const hasDiabetes = conditions.some(c => c.toLowerCase().includes('diabetes'));
    const diabeticNote = hasDiabetes
      ? 'A family member has diabetes — prefer low-GI recipes (GI < 55). Avoid maida, white rice as base.'
      : '';

    const visionPayload = {
      contents: [{
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          {
            text: `You are an expert Indian culinary AI and clinical nutritionist.
Analyze this fridge/pantry/kitchen photo carefully.

STEP 1: List every visible food ingredient you can identify with confidence.
Only list items you can clearly see — do not guess or hallucinate.

STEP 2: Using ONLY those detected ingredients (allow up to 3 common pantry staples
like salt, oil, basic spices as assumed), suggest exactly 3 Indian home-cooked recipes.

FAMILY CONSTRAINTS — these are NON-NEGOTIABLE:
- Dietary types: ${dietTypes.join(', ')}
- Allergies (STRICTLY AVOID): ${allergies.join(', ') || 'none'}
- Health conditions: ${conditions.join(', ') || 'none'}
${diabeticNote}
- Recipes MUST be Indian. No fusion, no continental, no international dishes.
- Each recipe must be genuinely cookable with primarily the detected ingredients.

Return ONLY valid JSON, no markdown, no explanation:
{
  "detectedIngredients": ["palak", "paneer", "tomato", "onion", "ginger", "garlic"],
  "confidence": "high",
  "suggestedRecipes": [
    {
      "name": "Palak Paneer",
      "usesIngredients": ["palak", "paneer", "tomato", "onion", "ginger"],
      "assumedStaples": ["oil", "salt", "garam masala"],
      "missingIngredients": ["cream", "kasuri methi"],
      "cookTimeMinutes": 25,
      "kcalEstimate": 320,
      "servings": 4,
      "suitableFor": ["vegetarian", "diabetic-friendly"],
      "steps": [
        "Blanch palak in boiling water for 2 min, drain and blend to paste.",
        "Heat oil, fry onion-ginger-tomato masala until oil separates.",
        "Add palak paste, salt, garam masala, simmer 5 min.",
        "Add paneer cubes, cook 3 min. Garnish with cream if available."
      ]
    }
  ]
}`,
          },
        ],
      }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 3000 },
    };

    const geminiRes = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(visionPayload),
    });

    const raw = await geminiRes.json();
    if (!raw.candidates?.[0]) throw new Error('Gemini Vision returned no candidates');

    let text = '';
    const parts = raw.candidates[0].content?.parts || [];
    for (const p of parts) { if (p.text && !p.thought) text += p.text; }
    if (!text) { for (const p of parts) { if (p.text) text += p.text; } }
    if (!text) return res.status(502).json({ error: 'No response from AI' });

    text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    let result;
    try { result = JSON.parse(text); } catch (_) {
      const m = text.match(/\{[\s\S]*\}/);
      if (m) { try { result = JSON.parse(m[0]); } catch (_2) {} }
    }
    if (!result) {
      console.error('[FridgeScan] Failed to parse:', text.slice(0, 500));
      return res.status(502).json({ error: 'Could not parse AI response. Try again.' });
    }

    res.json(result);

  } catch (err) {
    console.error('[FridgeScan]', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
