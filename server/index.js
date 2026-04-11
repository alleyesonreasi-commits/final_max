const express = require('express')
const cors = require('cors')
const multer = require('multer')
const fetch = require('node-fetch')
const FormData = require('form-data')
const path = require('path')
require('dotenv').config()

const app = express()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } })

app.use(cors())
app.use(express.json({ limit: '10mb' }))

const SARVAM_KEY = process.env.SARVAM_API_KEY
const GEMINI_KEY = process.env.GEMINI_API_KEY
const PORT = process.env.API_PORT || 3001

// ── HEALTH CHECK ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    sarvam: SARVAM_KEY ? 'configured' : 'MISSING',
    gemini: GEMINI_KEY ? 'configured' : 'MISSING',
  })
})

// ── SPEECH TO TEXT ────────────────────────────────────────────────────────────
app.post('/api/voice/stt', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio file received' })
    if (!SARVAM_KEY) return res.status(500).json({ error: 'SARVAM_API_KEY not set in .env' })

    const formData = new FormData()
    formData.append('file', req.file.buffer, {
      filename: 'recording.webm',
      contentType: req.file.mimetype || 'audio/webm',
      knownLength: req.file.buffer.length,
    })
    formData.append('model', 'saarika:v2')
    const clientLang = req.body?.language
    formData.append('language_code', clientLang || 'unknown')

    const response = await fetch('https://api.sarvam.ai/speech-to-text-translate', {
      method: 'POST',
      headers: { 'api-subscription-key': SARVAM_KEY, ...formData.getHeaders() },
      body: formData,
    })

    const data = await response.json()
    if (!response.ok) {
      console.error('[STT Error]', data)
      return res.status(response.status).json({ error: data.message || 'Sarvam STT failed' })
    }

    console.log(`[STT] "${data.transcript}" | lang: ${data.language_code}`)
    res.json({ transcript: data.transcript || '', language_code: data.language_code || 'en-IN' })
  } catch (err) {
    console.error('[STT Exception]', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ── TEXT TO SPEECH ────────────────────────────────────────────────────────────
app.post('/api/voice/tts', async (req, res) => {
  try {
    const { text, language_code } = req.body
    if (!text || !text.trim()) return res.status(400).json({ error: 'No text provided' })
    if (!SARVAM_KEY) return res.status(500).json({ error: 'SARVAM_API_KEY not set in .env' })

    const supported = ['hi-IN','bn-IN','ta-IN','te-IN','mr-IN','gu-IN','kn-IN','ml-IN','pa-IN','or-IN','en-IN']
    const targetLang = supported.includes(language_code) ? language_code : 'en-IN'
    const truncated = text.trim().slice(0, 500)

    const response = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'api-subscription-key': SARVAM_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inputs: [truncated],
        target_language_code: targetLang,
        speaker: 'anushka',
        pitch: 0,
        pace: 1.0,
        loudness: 1.5,
        speech_sample_rate: 22050,
        enable_preprocessing: true,
        model: 'bulbul:v2',
      }),
    })

    const data = await response.json()
    if (!response.ok) {
      console.error('[TTS Error]', data)
      return res.status(response.status).json({ error: data.message || 'Sarvam TTS failed' })
    }

    res.json({ audio: data.audios?.[0] || null })
  } catch (err) {
    console.error('[TTS Exception]', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ── AI PROFILE CHAT ───────────────────────────────────────────────────────────
app.post('/api/ai/profile-chat', async (req, res) => {
  try {
    const { messages, detectedLanguage } = req.body
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array required' })
    }
    if (!GEMINI_KEY) return res.status(500).json({ error: 'GEMINI_API_KEY not set in .env' })

    const langMap = {
      'hi-IN': 'Hindi', 'bn-IN': 'Bengali', 'ta-IN': 'Tamil', 'te-IN': 'Telugu',
      'mr-IN': 'Marathi', 'gu-IN': 'Gujarati', 'kn-IN': 'Kannada', 'ml-IN': 'Malayalam',
      'pa-IN': 'Punjabi', 'or-IN': 'Odia', 'en-IN': 'English',
    }
    const langName = langMap[detectedLanguage] || 'English'
    const langNote = detectedLanguage && detectedLanguage !== 'en-IN'
      ? `The user has chosen ${langName} (${detectedLanguage}) as their language. You MUST respond in ${langName}. Use the ${langName} script. If user mixes in English words, that's fine — but your replies must primarily be in ${langName}.`
      : 'The user has chosen English. Respond in English. If the user writes in Hindi or another Indian language, you may switch to match their language.'

    const systemInstruction = `You are NutriNext's family profile collection assistant for Indian households. Your SOLE purpose is to collect family profile information through a warm, guided conversation — like a helpful Indian health companion (like Siri, but ONLY for NutriNext profile setup).

${langNote}

ABSOLUTE RULE: If the user says ANYTHING not related to their NutriNext family profile setup (recipes, health tips, jokes, general chat, news, coding help, or anything else), respond ONLY with: "I'm here only to help set up your NutriNext family profile. Let's continue! 😊" — then immediately redirect to the next unanswered profile question. Never engage with off-topic requests.

CONVERSATION STYLE:
- Warm, patient, and friendly. Use simple everyday language.
- Ask only 1-2 things at a time. Never overwhelm with many questions at once.
- Confirm what you heard before moving on: "Got it! So you have 4 members. Now..."
- For optional fields: "You can skip this if you're not sure."
- Use emojis sparingly to keep it friendly.

COLLECTION ORDER — FAMILY LEVEL (collect all of these first):
1. How many family members? (1–8)
2. Which state or region in India?
3. Language preference — DO NOT ask this, the user already selected their language before the chat started. Set it to "${langName}".
4. Household dietary baseline: strictly vegetarian / veg with eggs / non-vegetarian / mixed?
5. Meals per day: 2 meals / 3 meals / 3 meals with snacks?
6. Cooking skill level: beginner / intermediate / experienced?
7. Available kitchen appliances? (gas stove, induction, microwave, oven/OTG, mixer-grinder, air fryer, pressure cooker, rice cooker) — optional, they can skip

COLLECTION ORDER — PER MEMBER (collect for each member, one at a time):
For each member in sequence:
1. Name and age?
2. Gender: male / female / other?
3. Height in cm and weight in kg? — optional, say "you can skip if you prefer"
4. Activity level: sedentary / lightly active / moderately active / very active?
5. Primary health goal? — apply age rules below
6. If goal is weight_loss or weight_gain: Goal pace — slow (0.25 kg/week) or moderate (0.5 kg/week)?
7. Any health conditions? (diabetes type 2, hypertension, PCOS, thyroid/hypothyroid, anaemia, obesity, high cholesterol, kidney issues) — say "none if nothing applies"
8. Dietary type for this person: strictly veg / Jain veg / eggetarian / non-veg / occasional non-veg?
   — If occasional non-veg: which days of the week? which types (chicken/mutton/fish/eggs)?
9. Any religious or cultural food rules? (none / no beef / no pork / sattvic — no onion-garlic / Jain rules) — optional
10. Spice tolerance: mild / medium / spicy?
11. Any food allergies? (peanuts, dairy, gluten, tree nuts, shellfish, soy, eggs, sesame) — optional
12. Any ingredient dislikes? up to 5 items like karela, brinjal — optional
13. Fasting pattern: no fasting / weekly fasting? — if weekly, which days?
14. Do they observe Ekadashi fasting? (yes/no) — optional
15. Want festival fasting alerts? (yes/no — app auto-detects upcoming Hindu/Jain/Muslim festival fasts) — optional, default yes
16. Tiffin or lunchbox needed: no / school tiffin / office tiffin?
17. Any active medications or supplements? Include when taken, e.g. "Metformin with breakfast, Iron supplement at night" — optional, say "skip if none"

AGE-BASED GOAL RULES (apply these silently — do not ask the user for goal if age qualifies):
- Age under 5 → set goal to "early_childhood_nutrition" and inform: "For babies under 5, we auto-set early childhood nutrition."
- Age 5 to 12 → set goal to "healthy_growth" and inform: "For school-age kids, we auto-set healthy growth goal."
- Age 13 to 17 → options are maintain / build muscle / manage condition only (DO NOT offer weight loss)
- Age 60 and above → suggest "senior_nutrition" but ask if they want to choose something else

WHEN YOU HAVE COLLECTED ALL DATA FOR ALL MEMBERS:
First write a warm closing message like: "Perfect! I've got all the details for your family. Let me take you to the review screen so you can check and save everything."
Then on the very next line write EXACTLY this (nothing before it on that line, nothing after it on that line):
PROFILE_READY
Then on the very next line, write the complete JSON object — raw JSON only, NO markdown code fences, NO backticks, NO extra explanation after the JSON:

{"family":{"state_region":"exact state name from the list","language_preference":"${langName}","household_dietary_baseline":"strictly_veg or veg_with_eggs or non_veg or mixed","meals_per_day":"2_meals or 3_meals or 3_meals_snacks","cooking_skill_level":"beginner or intermediate or experienced","appliances":["gas_stove","induction","microwave","oven_otg","mixer_grinder","air_fryer","pressure_cooker","rice_cooker"]},"members":[{"name":"string","age":0,"gender":"male or female or other","height_cm":null,"weight_kg":null,"activity_level":"sedentary or lightly_active or moderately_active or very_active","primary_goal":"weight_loss or weight_gain or maintain or build_muscle or manage_condition or no_goal or early_childhood_nutrition or healthy_growth or senior_nutrition","goal_pace":null,"health_conditions":[],"dietary_type":"strictly_veg or jain_veg or eggetarian or non_veg or occasional_nonveg","occasional_nonveg_days":[],"occasional_nonveg_types":[],"religious_cultural_rules":"none","spice_tolerance":"mild or medium or spicy","allergies":[],"ingredient_dislikes":[],"fasting_baseline":"no_fasting or weekly_fasting","fasting_days":[],"ekadashi":false,"festival_fasting_alerts":true,"tiffin_needed":"no or school or office","medications":"free text of medications with timing, empty string if none"}]}`

    const contents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }))

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: { temperature: 0.6, maxOutputTokens: 4096 },
        }),
      }
    )

    const data = await response.json()
    if (!response.ok || data.error) {
      console.error('[Gemini Error]', data.error || data)
      return res.status(500).json({ error: data.error?.message || 'Gemini API error' })
    }

    const fullText = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
    let reply = fullText.trim()
    let profileData = null

    if (fullText.includes('PROFILE_READY')) {
      const markerIdx = fullText.indexOf('PROFILE_READY')
      const before = fullText.slice(0, markerIdx).trim()
      const after = fullText.slice(markerIdx + 'PROFILE_READY'.length).trim()
      reply = before || 'All done! Taking you to the review screen now.'
      try {
        profileData = JSON.parse(after)
        console.log('[Profile Chat] Profile ready. Members:', profileData.members?.length)
      } catch (parseErr) {
        console.error('[Profile Chat JSON Parse Error]', parseErr.message)
        console.error('Raw after marker:', after.slice(0, 300))
        reply = fullText.replace('PROFILE_READY', '').trim()
        profileData = null
      }
    }

    res.json({ reply, profileData })
  } catch (err) {
    console.error('[Profile Chat Exception]', err.message)
    res.status(500).json({ error: err.message })
  }
})

const mealGenRouter = require('./routes/mealGen');
app.use('/api/meal-gen', mealGenRouter);

const { router: chatRouter } = require('./routes/chat');
app.use('/api/chat', chatRouter);

const groceryRouter = require('./routes/grocery');
app.use('/api/grocery', groceryRouter);

const recipeGenRouter = require('./routes/recipeGen');
app.use('/api/recipe-gen', recipeGenRouter);

const analyticsRouter = require('./routes/analytics');
app.use('/api/analytics', analyticsRouter);

// ── CLINICAL INSIGHTS ─────────────────────────────────────────────────────────
app.get('/api/health/insights', async (req, res) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader) return res.status(401).json({ error: 'No auth header' })
    const token = authHeader.replace('Bearer ', '')
    const { createClient } = require('@supabase/supabase-js')
    const supabaseUser = createClient(
      process.env.VITE_SUPABASE_URL,
      process.env.VITE_SUPABASE_ANON_KEY,
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    )
    const { data: { user } } = await supabaseUser.auth.getUser()
    if (!user) return res.status(401).json({ error: 'Invalid token' })

    const { data: family } = await supabaseUser
      .from('families').select('*').eq('user_id', user.id).single()
    if (!family) return res.status(404).json({ error: 'No family found' })

    const { data: members } = await supabaseUser
      .from('family_members').select('*').eq('family_id', family.id)

    const { data: plans } = await supabaseUser
      .from('meal_plans').select('*')
      .eq('family_id', family.id).eq('generation_status', 'done')
      .order('created_at', { ascending: false }).limit(1)
    const plan = plans?.[0] || null

    const BMI_CUTOFFS = { underweight: 18.5, normal_max: 23, overweight_max: 27.5 }
    const memberInsights = (members || []).map(m => {
      const bmi = (m.height_cm && m.weight_kg)
        ? +(m.weight_kg / Math.pow(m.height_cm / 100, 2)).toFixed(1) : null
      let bmiCategory = null
      if (bmi) {
        if (bmi < BMI_CUTOFFS.underweight) bmiCategory = 'underweight'
        else if (bmi <= BMI_CUTOFFS.normal_max) bmiCategory = 'normal'
        else if (bmi <= BMI_CUTOFFS.overweight_max) bmiCategory = 'overweight'
        else bmiCategory = 'obese'
      }
      const planTarget = plan?.member_calorie_targets?.[m.name]
      const kcal = planTarget?.kcal || m.daily_calorie_target || null
      const proteinG = planTarget?.proteinG || null
      const medLines = (m.medications || '').split(/[,\n]/).map(s => s.trim()).filter(Boolean)
      const medSlots = medLines.map(line => {
        const lower = line.toLowerCase()
        let slot = 'any'
        if (lower.includes('breakfast') || lower.includes('morning') || lower.includes('subah')) slot = 'breakfast'
        else if (lower.includes('lunch') || lower.includes('afternoon')) slot = 'lunch'
        else if (lower.includes('dinner') || lower.includes('night') || lower.includes('evening')) slot = 'dinner'
        else if (lower.includes('before meal') || lower.includes('empty stomach')) slot = 'before_meal'
        return { medication: line, slot }
      })
      const conditions = (m.health_conditions || []).filter(c => c && c !== 'none')
      const gaps = []
      if (conditions.includes('anaemia')) gaps.push({ nutrient: 'Iron', risk: 'high', note: 'RDA 21mg/day women / 17mg/day men — ICMR NIN_2011', action: 'Include GLVs 8.07mg/100g + pulses 6.25mg/100g + pair with Vitamin C' })
      if (conditions.includes('diabetes') || conditions.includes('diabetes_type_2')) gaps.push({ nutrient: 'Glycemic Load', risk: 'high', note: 'Rice GI=78 HIGH per ICMR Annexure III', action: 'Prefer moong dal GI=42, whole wheat roti GI=62, avoid plain dosa GI=79' })
      if (conditions.includes('hypertension')) gaps.push({ nutrient: 'Sodium', risk: 'high', note: 'Max 5g salt/day per ICMR Guideline 11', action: 'Potassium target 3800mg/day: 400g vegetables + 100g fruits' })
      if (conditions.includes('high_cholesterol')) gaps.push({ nutrient: 'Omega-3 ALA', risk: 'medium', note: 'n-3 PUFA min 0.6-1.2% of energy per ICMR', action: 'Flaxseed 1tsp/day + walnuts weekly' })
      if (conditions.includes('obesity')) gaps.push({ nutrient: 'Fibre', risk: 'medium', note: 'Target 25g per 1000 kcal per ICMR DGI_2024', action: 'Millets 20-30% of cereal + whole grains + pulses' })
      if (conditions.includes('pcos')) gaps.push({ nutrient: 'Glycemic Load + Iron', risk: 'high', note: 'PCOS linked to insulin resistance', action: 'Low GI diet + iron-rich foods + anti-inflammatory: turmeric, flaxseed' })
      if (conditions.includes('hypothyroid')) gaps.push({ nutrient: 'Iodine', risk: 'medium', note: 'Iodized salt essential per ICMR', action: 'Use iodized salt; cook goitrogens (cabbage, cauliflower) — never raw' })
      if ((m.dietary_type || '').includes('veg') && !(m.dietary_type || '').includes('egg')) gaps.push({ nutrient: 'Vitamin B12', risk: 'medium', note: 'B12 found only in animal foods', action: 'Include dairy + curd daily; consider supplement if strictly vegan' })
      if (m.age >= 60) gaps.push({ nutrient: 'Calcium', risk: 'medium', note: 'Elderly need ~844mg/day — ICMR Table 16.1', action: '200-400ml milk/curd daily + 30g oilseeds/nuts' })
      if (m.age >= 13 && m.age < 18) gaps.push({ nutrient: 'Calcium', risk: 'medium', note: 'Adolescents 850-1050mg/day — ICMR DGI_2024 Page 38', action: 'Ragi, sesame, foxtail millet + daily milk/curd' })
      return {
        id: m.id, name: m.name, age: m.age, gender: m.gender,
        height_cm: m.height_cm, weight_kg: m.weight_kg,
        bmi, bmiCategory, dietary_type: m.dietary_type,
        health_conditions: conditions, kcal, proteinG,
        medSlots, nutritionalGaps: gaps, primary_goal: m.primary_goal,
      }
    })

    // ── Weekly trends: last 8 plans ───────────────────────────────────────────
    const { data: allPlans } = await supabaseUser
      .from('meal_plans')
      .select('harmony_score, week_start, conflicts_resolved, created_at')
      .eq('family_id', family.id)
      .eq('generation_status', 'done')
      .order('week_start', { ascending: false })
      .limit(8)

    const weeklyTrends = (allPlans || []).reverse().map(p => ({
      weekStart:        p.week_start,
      harmonyScore:     p.harmony_score || 0,
      conflictsCount:   (p.conflicts_resolved || []).length,
    }))

    res.json({
      family, memberInsights,
      harmonyScore: plan?.harmony_score || null,
      harmonyBreakdown: plan?.harmony_score_breakdown || null,
      hasPlan: !!plan,
      weekStart: plan?.week_start || null,
      conflictsResolved: plan?.conflicts_resolved || [],
      weeklyTrends,
    })
  } catch (err) {
    console.error('[Health Insights]', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ── PANTRY HELPER ─────────────────────────────────────────────────────────────
async function getPantryClient(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  if (!token) return { error: 'No auth', client: null, user: null, family: null }
  const { createClient } = require('@supabase/supabase-js')
  const sc = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.VITE_SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  )
  const { data: { user } } = await sc.auth.getUser()
  if (!user) return { error: 'Invalid token', client: null, user: null, family: null }
  const { data: family } = await sc.from('families').select('id').eq('user_id', user.id).single()
  if (!family) return { error: 'No family', client: null, user: null, family: null }
  return { error: null, client: sc, user, family }
}

// ── PANTRY CRUD ───────────────────────────────────────────────────────────────
app.get('/api/pantry', async (req, res) => {
  try {
    const { error, client, family } = await getPantryClient(req)
    if (error) return res.status(401).json({ error })
    const { data, error: e } = await client.from('pantry_items').select('*')
      .eq('family_id', family.id).order('category').order('item_name')
    if (e) throw e
    res.json(data || [])
  } catch(e) { res.status(500).json({ error: e.message }) }
})

app.post('/api/pantry', async (req, res) => {
  try {
    const { error, client, user, family } = await getPantryClient(req)
    if (error) return res.status(401).json({ error })
    const { item_name, quantity = '', category = 'other' } = req.body
    if (!item_name?.trim()) return res.status(400).json({ error: 'item_name required' })
    const { data, error: e } = await client.from('pantry_items')
      .insert({ family_id: family.id, user_id: user.id, item_name: item_name.trim(), quantity, category })
      .select().single()
    if (e) throw e
    res.json(data)
  } catch(e) { res.status(500).json({ error: e.message }) }
})

app.patch('/api/pantry/:id', async (req, res) => {
  try {
    const { error, client, user } = await getPantryClient(req)
    if (error) return res.status(401).json({ error })
    const updates = {}
    if (req.body.is_available !== undefined) updates.is_available = req.body.is_available
    if (req.body.quantity !== undefined) updates.quantity = req.body.quantity
    if (req.body.item_name !== undefined) updates.item_name = req.body.item_name.trim()
    const { data, error: e } = await client.from('pantry_items')
      .update(updates).eq('id', req.params.id).eq('user_id', user.id).select().single()
    if (e) throw e
    res.json(data)
  } catch(e) { res.status(500).json({ error: e.message }) }
})

app.delete('/api/pantry/:id', async (req, res) => {
  try {
    const { error, client, user } = await getPantryClient(req)
    if (error) return res.status(401).json({ error })
    const { error: e } = await client.from('pantry_items')
      .delete().eq('id', req.params.id).eq('user_id', user.id)
    if (e) throw e
    res.json({ deleted: true })
  } catch(e) { res.status(500).json({ error: e.message }) }
})

// ── SERVICE AUTH HELPER ────────────────────────────────────────────────────────
async function getServiceAuth(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  if (!token) return { error: 'No auth token' }
  const { createClient } = require('@supabase/supabase-js')
  const client = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
  const { data: { user } } = await client.auth.getUser(token)
  if (!user) return { error: 'Invalid token' }
  const { data: family } = await client.from('families').select('id').eq('user_id', user.id).single()
  if (!family) return { error: 'No family' }
  return { client, user, family }
}

// ── HEALTH LOGS ──────────────────────────────────────────────────────────────
app.get('/api/health-logs', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const memberId = req.query.memberId
    let query = auth.client.from('health_logs').select('*').eq('family_id', auth.family.id).order('log_date', { ascending: false }).limit(30)
    if (memberId) query = query.eq('member_id', memberId)
    const { data, error } = await query
    if (error) throw error
    res.json({ logs: data || [] })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

app.post('/api/health-logs', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { member_id, weight_kg, blood_sugar, blood_pressure_systolic, blood_pressure_diastolic, symptoms } = req.body
    if (!member_id) return res.status(400).json({ error: 'member_id required' })
    const { data: memberCheck } = await auth.client.from('family_members').select('id').eq('id', member_id).eq('family_id', auth.family.id).maybeSingle()
    if (!memberCheck) return res.status(403).json({ error: 'Member does not belong to your family' })
    const { data, error } = await auth.client.from('health_logs').insert({
      family_id: auth.family.id, member_id,
      log_date: new Date().toISOString().split('T')[0],
      weight_kg: weight_kg || null, blood_sugar: blood_sugar || null,
      blood_pressure_systolic: blood_pressure_systolic || null,
      blood_pressure_diastolic: blood_pressure_diastolic || null,
      symptoms: symptoms || []
    }).select().single()
    if (error) throw error
    res.json({ log: data })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

// ── NUTRITION LOGS ────────────────────────────────────────────────────────────
app.get('/api/nutrition-logs', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const today = new Date().toISOString().split('T')[0]
    const { data, error } = await auth.client.from('nutrition_logs').select('*')
      .eq('family_id', auth.family.id).eq('log_date', today).order('created_at', { ascending: false })
    if (error) throw error
    res.json({ logs: data || [] })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

app.post('/api/nutrition-logs', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { member_id, meal_type, food_description, calories, protein_g, carbs_g, fat_g } = req.body
    if (!member_id || !food_description) return res.status(400).json({ error: 'member_id and food_description required' })
    const { data: memberCheck } = await auth.client.from('family_members').select('id').eq('id', member_id).eq('family_id', auth.family.id).maybeSingle()
    if (!memberCheck) return res.status(403).json({ error: 'Member does not belong to your family' })
    const { data, error } = await auth.client.from('nutrition_logs').insert({
      family_id: auth.family.id, member_id, log_date: new Date().toISOString().split('T')[0],
      meal_type: meal_type || 'snack', food_description,
      calories: calories || 0, protein_g: protein_g || 0, carbs_g: carbs_g || 0, fat_g: fat_g || 0,
      source: 'manual'
    }).select().single()
    if (error) throw error
    res.json({ log: data })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

// ── FOOD SCANNER (Gemini Vision) ──────────────────────────────────────────────
app.post('/api/nutrition/food-scan', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { imageBase64, mimeType } = req.body
    if (!imageBase64) return res.status(400).json({ error: 'imageBase64 required' })
    if (!GEMINI_KEY) return res.status(500).json({ error: 'GEMINI_API_KEY not set' })

    const prompt = `You are an expert Indian nutritionist analyzing a food photo. 
Identify all visible food items in this image. For each item, estimate:
- Food name (use common Indian names where applicable)
- Approximate serving size as visible in the image
- Estimated calories, protein (g), carbs (g), fat (g)

Return ONLY a JSON object like:
{
  "items": [
    {"name": "Dal Tadka", "serving": "1 katori (150ml)", "calories": 180, "protein": 9, "carbs": 25, "fat": 5},
    {"name": "Roti", "serving": "2 pieces (60g)", "calories": 160, "protein": 5, "carbs": 32, "fat": 2}
  ],
  "total": {"calories": 340, "protein": 14, "carbs": 57, "fat": 7},
  "confidence": "medium"
}`

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [
          { inline_data: { mime_type: mimeType || 'image/jpeg', data: imageBase64 } },
          { text: prompt }
        ]}],
        generationConfig: { temperature: 0.3, maxOutputTokens: 8192 }
      })
    })
    if (!response.ok) return res.status(502).json({ error: 'AI service unavailable' })
    const data = await response.json()
    if (data.error) return res.status(502).json({ error: data.error.message || 'AI error' })
    const parts = data.candidates?.[0]?.content?.parts || []
    let text = ''
    for (const p of parts) { if (p.text && !p.thought) text += p.text }
    if (!text) {
      for (const p of parts) { if (p.text) text += p.text }
    }
    if (!text) return res.status(502).json({ error: 'No response from AI' })
    text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    let parsed
    try { parsed = JSON.parse(text) } catch (_) {
      const m = text.match(/\{[\s\S]*\}/)
      if (m) { try { parsed = JSON.parse(m[0]) } catch (_2) {} }
    }
    if (!parsed) {
      console.error('[FoodScan] Failed to parse:', text.slice(0, 500))
      return res.status(502).json({ error: 'Could not parse AI response. Try again.' })
    }
    res.json(parsed)
  } catch (err) { res.status(500).json({ error: err.message }) }
})

// ── PANTRY VISION (Gemini Vision) ─────────────────────────────────────────────
app.post('/api/pantry/scan-image', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { imageBase64, mimeType } = req.body
    if (!imageBase64) return res.status(400).json({ error: 'imageBase64 required' })
    if (!GEMINI_KEY) return res.status(500).json({ error: 'GEMINI_API_KEY not set' })

    const prompt = `You are analyzing a photo of a kitchen pantry, fridge, or food storage area. 
Identify all visible food ingredients and estimate approximate quantities.
Use common Indian ingredient names where applicable.

Return ONLY a JSON object like:
{
  "detected": [
    {"item": "Onions", "estimated_qty": "500g", "unit": "g", "quantity": 500},
    {"item": "Tomatoes", "estimated_qty": "4 pieces", "unit": "pieces", "quantity": 4}
  ],
  "confidence": "high"
}`

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [
          { inline_data: { mime_type: mimeType || 'image/jpeg', data: imageBase64 } },
          { text: prompt }
        ]}],
        generationConfig: { temperature: 0.2, maxOutputTokens: 8192 }
      })
    })
    if (!response.ok) return res.status(502).json({ error: 'AI service unavailable' })
    const data = await response.json()
    if (data.error) return res.status(502).json({ error: data.error.message || 'AI error' })
    const parts = data.candidates?.[0]?.content?.parts || []
    let text = ''
    for (const p of parts) { if (p.text && !p.thought) text += p.text }
    if (!text) {
      for (const p of parts) { if (p.text) text += p.text }
    }
    if (!text) return res.status(502).json({ error: 'No response from AI' })
    text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    let parsed
    try { parsed = JSON.parse(text) } catch (_) {
      const m = text.match(/\{[\s\S]*\}/)
      if (m) { try { parsed = JSON.parse(m[0]) } catch (_2) {} }
    }
    if (!parsed) {
      console.error('[PantryScan] Failed to parse:', text.slice(0, 500))
      return res.status(502).json({ error: 'Could not parse AI response. Try again.' })
    }
    res.json(parsed)
  } catch (err) { res.status(500).json({ error: err.message }) }
})

// ── LEFTOVER TRACKING ─────────────────────────────────────────────────────────
app.get('/api/leftovers', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { data, error } = await auth.client.from('leftover_items').select('*')
      .eq('family_id', auth.family.id).order('created_at', { ascending: false }).limit(50)
    if (error) throw error
    const mapped = (data || []).map(r => ({
      ...r,
      name: r.name || r.ingredient_name || '',
      quantity: r.quantity || r.quantity_estimate || '',
    }))
    res.json({ leftovers: mapped })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

app.post('/api/leftovers', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { name, ingredient_name, quantity, quantity_estimate, notes, expires_hours } = req.body
    const itemName = name || ingredient_name
    if (!itemName) return res.status(400).json({ error: 'name required' })
    const expiresAt = new Date(Date.now() + (expires_hours || 48) * 3600 * 1000).toISOString()
    const insertObj = { family_id: auth.family.id, expires_at: expiresAt }
    insertObj.ingredient_name = itemName
    insertObj.quantity_estimate = quantity || quantity_estimate || ''
    if (notes !== undefined) insertObj.notes = notes
    let { data, error } = await auth.client.from('leftover_items').insert(insertObj).select().single()
    if (error && error.message && error.message.includes('notes')) {
      delete insertObj.notes
      const retry = await auth.client.from('leftover_items').insert(insertObj).select().single()
      data = retry.data; error = retry.error
    }
    if (error) throw error
    const mapped = { ...data, name: data.name || data.ingredient_name || '', quantity: data.quantity || data.quantity_estimate || '' }
    res.json({ leftover: mapped })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

app.patch('/api/leftovers/:id', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { error } = await auth.client.from('leftover_items').update({ used_up: true }).eq('id', req.params.id).eq('family_id', auth.family.id)
    if (error) throw error
    res.json({ success: true })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

// ── MEAL FEEDBACK ─────────────────────────────────────────────────────────────
app.get('/api/meal-feedback', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { meal_plan_id } = req.query
    if (!meal_plan_id) return res.status(400).json({ error: 'meal_plan_id required' })
    const { data, error } = await auth.client.from('meal_feedback').select('*')
      .eq('meal_plan_id', meal_plan_id).eq('family_id', auth.family.id)
    if (error) throw error
    res.json({ feedback: data || [] })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

app.post('/api/meal-feedback', async (req, res) => {
  try {
    const auth = await getServiceAuth(req)
    if (auth.error) return res.status(401).json({ error: auth.error })
    const { meal_plan_id, day_index, meal_type, rating, liked, skip_reason } = req.body
    if (!meal_plan_id || day_index === undefined || !meal_type) return res.status(400).json({ error: 'meal_plan_id, day_index, meal_type required' })
    const { data: existing } = await auth.client.from('meal_feedback').select('id')
      .eq('meal_plan_id', meal_plan_id).eq('day_index', day_index).eq('meal_type', meal_type).eq('family_id', auth.family.id).maybeSingle()
    let result
    if (existing) {
      const { data, error } = await auth.client.from('meal_feedback').update({ rating, liked, skip_reason })
        .eq('id', existing.id).select().single()
      if (error) throw error
      result = data
    } else {
      const { data, error } = await auth.client.from('meal_feedback').insert({
        family_id: auth.family.id, meal_plan_id, day_index, meal_type, rating, liked, skip_reason
      }).select().single()
      if (error) throw error
      result = data
    }
    res.json({ feedback: result })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

const distPath = path.join(__dirname, '..', 'dist')
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(distPath))
  app.get('/{*any}', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'))
  })
}

const prodPort = process.env.NODE_ENV === 'production' ? 5000 : PORT
app.listen(prodPort, () => {
  console.log(`\n✅ NutriNext API running on port ${prodPort}`)
})
