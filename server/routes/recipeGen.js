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
      generationConfig: { temperature: 0.6, maxOutputTokens: 4096 },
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
    const last = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    if (last > 0) { try { return JSON.parse(text.slice(0, last + 1)); } catch (__) {} }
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
      const prompt = `You are an expert Indian cook. Generate a detailed recipe for "${recipeName}".
Family size: ${familySize || 4} people
Meal type: ${mealType || 'main course'}

Return ONLY valid JSON, no markdown:
{
  "ingredients": ["1 cup basmati rice", "2 tbsp oil", "1 tsp cumin seeds"],
  "instructions": ["Wash and soak rice for 20 minutes.", "Heat oil in a pan and add cumin seeds.", "Add rice and fry for 2 minutes.", "Add 2 cups water, salt and cook covered for 15 minutes.", "Fluff with fork and serve hot."],
  "cuisine": "North Indian",
  "prepTimeMin": 30,
  "servings": 4,
  "course": "main"
}`;
      const generated = await callGemini(prompt, apiKey);
      rawIngredients = generated.ingredients || [];
      rawInstructions = generated.instructions || [];
      cuisine = generated.cuisine || 'Indian';
      prepTimeMin = generated.prepTimeMin || 30;
      servings = generated.servings || familySize || 4;
      course = generated.course || '';
    }

    const ingredients = parseIngredients(rawIngredients);
    const instructionSteps = parseInstructions(rawInstructions);
    const steps = injectMemberWarnings(instructionSteps, memberPlates || {});

    res.json({ recipeName, ingredients, steps, cuisine, prepTimeMin, servings, course, dbFound });
  } catch (err) {
    console.error('[RecipeGen] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
