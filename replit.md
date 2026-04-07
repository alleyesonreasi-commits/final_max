# NutriNext / ParivarSehat AI

A family nutrition planning app for Indian households — minimalist, premium UI.
Prepared for BIC 2025 Grand Finale (April 17–18, 2026).

## Stack
- **Frontend**: React 19 + Vite + Tailwind CSS v4
- **Backend**: Express 5 API server (Sarvam AI voice, Gemini AI chat)
- **Auth**: Supabase Auth (direct from frontend)
- **Database**: Supabase PostgreSQL
- **AI**: Gemini 2.5 Flash (meal plan + profile chat + grocery + recipe), Sarvam AI (voice STT/TTS)

## Project Structure
```
index.html                        # Entry point (inline SVG favicon)
vite.config.js                    # Vite config (proxy /api → Express:3001)
package.json                      # Dependencies + scripts
server/
├── index.js                      # Express API (STT, TTS, AI profile chat, routes)
│                                 # Production: serves dist/ static + SPA fallback on port 5000
├── engine/
│   ├── icmrConstants.js          # ICMR-NIN calorie/protein RDA, GI table, clinical rules, macro targets
│   ├── icmrFileReader.js         # Reads ICMR .ts data files for supplementary context
│   ├── icmr/                     # ICMR-NIN nutrition constants (5 .ts data files)
│   ├── medicationRules.js        # 12 medication interaction rules
│   ├── conflict.js               # 6-level conflict detection (L1 allergy→L6 preferences)
│   ├── obmp.js                   # One Base Many Plates — per-member plate modifications
│   ├── budgetEngine.js           # Regional food cost baselines + budget splitting (40+ cities)
│   ├── harmonyScore.js           # Family dietary harmony scoring (0-100)
│   └── calorieCalculator.js      # ICMR calorie target ±400 kcal for goals
├── routes/
│   ├── mealGen.js                # Meal plan generation (3 Gemini calls: staples, meals, buffer)
│   ├── recipeGen.js              # Recipe detail (DB-first from `recepies` table + Gemini fallback)
│   ├── grocery.js                # Grocery list (perishables via Gemini, null-safe user_id guard)
│   └── chat.js                   # AI Chat (Gemini 2.5 Flash, family context, off-plan meal detection)
src/
├── lib/supabase.js               # Supabase client
├── contexts/AuthContext.jsx      # Auth state management
├── components/
│   ├── AuthLayout.jsx            # Split-screen auth wrapper
│   ├── BottomNav.jsx             # Fixed bottom navigation (Home, Meals, AI Chat, Grocery, Profile)
│   ├── FormField.jsx             # Reusable animated input
│   ├── AIProfileChat.jsx         # Voice + AI chat profile collection
│   └── ProtectedRoute.jsx        # Route guard
├── pages/
│   ├── LoginPage.jsx             # Login
│   ├── RegisterPage.jsx          # Register
│   ├── Dashboard.jsx             # Dashboard (HarmonyRing, MemberCards, QuickActions)
│   ├── FamilySetup.jsx           # Profile setup (AI chat or form wizard)
│   ├── MealPlanPage.jsx          # Weekly meal plan (context → generate → results, DB-based profile check)
│   ├── RecipePage.jsx            # Recipe detail (DB + Gemini, step tracking, clinical warnings)
│   ├── RecipesPage.jsx           # Recipe database browser (12,771 Indian recipes, search + filter)
│   ├── GroceryPage.jsx           # Grocery + Pantry (shopping list ↔ pantry toggle, CRUD, budget tracking)
│   ├── ChatPage.jsx              # AI Chat (voice overlay, Sarvam STT/TTS, quick chips, chat history)
│   ├── ProfilePage.jsx           # Editable family profile (household settings, members, account)
│   ├── ClinicalInsightsPage.jsx  # Clinical insights (BMI, nutritional gaps, medication timeline, harmony score, weekly trends, NutritionalDebtLedger, MedicationGuardrailTimeline, NutritionalShadowWarning, MealLogForm)
│   ├── FoodScannerPage.jsx       # Gemini Vision food scanner (photograph meal → AI estimates nutrition, log to nutrition logs)
│   ├── PantryScanPage.jsx        # Gemini Vision pantry scanner (photograph fridge → AI detects ingredients, add to pantry)
│   └── ComingSoon.jsx            # Placeholder for upcoming features
├── App.jsx                       # Router + route definitions + BottomNav wiring
├── main.jsx                      # React entry point
└── index.css                     # Tailwind v4
supabase/
├── schema.sql                    # Base tables (families, family_members)
├── migration_weekly_contexts_budgets.sql  # monthly_budgets + weekly_contexts + member_weekly_contexts
├── migration_meal_plans.sql      # meal_plans + grocery_lists + recepies
└── migration_chat_messages.sql   # chat_messages for AI chat history
```

## Architecture
- **Dev**: Vite (port 5000) proxies `/api` → Express (port 3001) via `concurrently`
- **Production**: Express serves built static files from `dist/` + API on port 5000
- **Deployment**: Autoscale — `npm run build` then `node server/index.js` with `NODE_ENV=production`

## API Endpoints
- `GET /api/health` — health check
- `POST /api/voice/stt` — Sarvam STT (multipart audio)
- `POST /api/voice/tts` — Sarvam TTS
- `POST /api/ai/profile-chat` — Gemini profile chat
- `POST /api/meal-gen/generate` — Start async meal plan (returns jobId)
- `GET /api/meal-gen/status/:jobId` — Poll generation progress
- `POST /api/recipe-gen` — Recipe detail (DB-first + Gemini fallback, deterministic warning injection)
- `POST /api/chat/message` — AI Chat (Gemini with family context, multilingual)
- `GET /api/chat/ping` — Chat health check
- `GET /api/health/insights` — Clinical insights (auth required, BMI, nutritional gaps, medication slots)
- `GET /api/grocery/perishables` — Gemini-generated perishable grocery list
- `GET /api/pantry` — List pantry items (auth required)
- `POST /api/pantry` — Add pantry item (auth required)
- `PATCH /api/pantry/:id` — Update pantry item (auth required)
- `DELETE /api/pantry/:id` — Delete pantry item (auth required)
- `POST /api/meal-gen/adjust-remaining` — Adjust remaining days after off-plan meal (Gemini)
- `GET /api/health-logs` — Health logs (weight, blood sugar, BP) for family
- `POST /api/health-logs` — Log a health reading
- `GET /api/nutrition-logs` — Today's nutrition logs for family
- `POST /api/nutrition-logs` — Log a meal's nutrition
- `POST /api/nutrition/food-scan` — Gemini Vision food scan (auth required, base64 image)
- `POST /api/pantry/scan-image` — Gemini Vision pantry scan (auth required, base64 image)
- `GET /api/leftovers` — List active leftovers for family
- `POST /api/leftovers` — Add a leftover item with expiry
- `PATCH /api/leftovers/:id` — Mark leftover as used (family-scoped)
- `GET /api/meal-feedback/:mealPlanId` — Get feedback for a meal plan
- `POST /api/meal-feedback` — Submit like/dislike/skip for a meal (upsert)

## Environment Variables (Replit Secrets)
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase anon/public key
- `SUPABASE_SERVICE_KEY` — Supabase service role key (backend only)
- `SARVAM_API_KEY` — Sarvam AI key (STT/TTS)
- `GEMINI_API_KEY` — Google Gemini API key
- `NODE_ENV` — Set to `production` in production environment

## Routes
| Path | Access | Component | BottomNav |
|------|--------|-----------|-----------|
| `/login` | Public | LoginPage | No |
| `/register` | Public | RegisterPage | No |
| `/dashboard` | Protected | Dashboard | Yes |
| `/family-setup` | Protected | FamilySetup | No |
| `/meal-plan` | Protected | MealPlanPage | Yes |
| `/recipe` | Protected | RecipePage | Yes |
| `/chat` | Protected | ChatPage | Yes |
| `/grocery` | Protected | GroceryPage | Yes |
| `/profile` | Protected | ProfilePage | Yes |
| `/health` | Protected | ClinicalInsightsPage | Yes |
| `/recipes` | Protected | RecipesPage | Yes |
| `/scanner` | Protected | FoodScannerPage | Yes |
| `/pantry-scan` | Protected | PantryScanPage | Yes |
| `/` & `/*` | — | Redirect to login/dashboard | No |

## AI Models (permanent — do not change)
- **Gemini**: `gemini-2.5-flash` (REST API v1beta)
- **Sarvam STT**: `saarika:v2`
- **Sarvam TTS**: `bulbul:v2`, speaker `anushka`

## Meal Generation
- 3 sequential Gemini calls: staples (2048 tokens) → 7-day meal plan (65536 tokens) → buffer (2048 tokens)
- Day-by-day retry fallback if full 7-day plan fails to parse
- Robust JSON repair for truncated Gemini responses
- Conflict engine: L1 allergy → L2 religious → L3 medication → L4 clinical → L5 goals → L6 preferences

## Clinical Engine (5,000+ lines, zero-AI deterministic logic)
- **conflict.js**: 6-level conflict detection (L1 allergy → L6 preferences)
- **obmp.js**: One Base Many Plates — per-member plate modifications (pull-before technique)
- **medicationRules.js**: 12 drug interaction rules (Warfarin, Metformin, Levothyroxine, etc.)
- **harmonyScore.js**: Family dietary harmony scoring (0-100) with transparent breakdown
- **budgetEngine.js**: 40+ Indian city baselines, 40/50/10 budget split, eating-out multipliers
- **calorieCalculator.js**: ICMR-based calorie targets with goal adjustments
- **icmrConstants.js**: Full ICMR-NIN 2024 nutrition tables, GI values, macro targets

## Development
```bash
npm run dev     # Vite (5000) + Express (3001)
npm run build   # Production build → dist/
npm start       # Production server (serves dist/ + API on 5000)
```

## Database
- SQL migration order: schema.sql → migration_weekly_contexts_budgets.sql → migration_meal_plans.sql → migration_chat_messages.sql → migration_audit_tables.sql
- All migrations have been applied (tables exist in Supabase)
- RLS enabled: users can only read/write their own data
- Backend uses `supabaseAdmin` (service role key) for meal plan saves

### Tables
| Table | Purpose |
|-------|---------|
| `families` | Household profile (region, diet baseline, appliances, meals/day) |
| `family_members` | Per-member data (age, gender, health, diet, allergies, medications, fasting) |
| `meal_plans` | Generated 7-day meal plans (days JSON, harmony score, nutritional summary) |
| `grocery_lists` | Grocery lists by type (staples, perishables, buffer) with costs |
| `recepies` | 12,771 Indian recipes (recipe_name, cuisine, course, diet, time, ingredients, instructions) |
| `monthly_budgets` | Per-family monthly food budget with staples/perishables/buffer split |
| `weekly_contexts` | Weekly cooking preferences (eating out, cooking time, special requests) |
| `member_weekly_contexts` | Per-member weekly context (goals, weight, medications, fasting, tiffin) |
| `chat_messages` | AI chat history (per-user, per-session) |
| `pantry_items` | Family pantry inventory (item, quantity, category, availability) |
| `health_logs` | Per-member health readings (weight, blood sugar, BP, symptoms) |
| `nutrition_logs` | Per-member daily meal nutrition logs (calories, protein, carbs, fat) |
| `leftover_items` | Family leftover tracking (ingredient, quantity, expiry, used-up flag) |
| `meal_feedback` | Meal feedback (like/dislike/skip per meal per day, per plan) |

## Bug Fixes Applied
1. **Grocery perishables user_id null crash** — Added null-safe guard in `grocery.js` STEP 6; skips DB save if no user_id found instead of crashing with NOT NULL violation
2. **MealPlanPage profile_complete false lockout** — Replaced unreliable `user_metadata.profile_complete` check with direct `families` table lookup via `maybeSingle()`
3. **Recipe table name mismatch** — Standardized on `recepies` (with 'e') across all files: `mealGen.js`, `recipeGen.js`, `RecipesPage.jsx`
4. **Bottom navigation missing** — Created `BottomNav.jsx` and wired to all protected routes except `/family-setup`

## Features Added (April 2026)
1. **Pantry Scan (Feature A)** — GroceryPage has Shopping List ↔ My Pantry toggle. Pantry CRUD with categories. Available pantry items auto-injected into meal generation prompt for zero-waste priority.
2. **Nutritional Debt Tracking (Feature B)** — ClinicalInsightsPage shows Weekly Wellness Trends: bar chart of harmony scores across last 8 plans, trend indicator (↑↓ vs previous week), conflicts resolved per week.
3. **Off-plan Meal Logging (Feature C)** — Chat AI detects off-plan meals (e.g., "I had biryani at a wedding"), shows amber banner offering to adjust remaining meals. Calls Gemini to lighten next 1-2 days in Supabase meal plan.

## 8-Discrepancy Audit (April 2026)
1. **ClinicalInsightsPage** — Added NutritionalDebtLedger (actual intake vs ICMR bars), MedicationGuardrailTimeline (drug-food rules), NutritionalShadowWarning (genetic risk patterns), MealLogForm (quick meal logging), link to Food Scanner.
2. **Food Scanner + Pantry Scanner** — FoodScannerPage (/scanner) and PantryScanPage (/pantry-scan) with Gemini Vision, auth-protected, hardened response parsing.
3. **Leftover Tracker** — LeftoverTracker component in GroceryPage with add/mark-used/expiry tracking, link to Pantry Scanner.
4. **Weekly Context UX** — Already implemented (No Changes fast path in context_review state).
5. **Harmony Score Full Breakdown** — Removed .slice(0,2) limit on deductions/additions in MealPlanPage, shows all items with scroll.
6. **Health Conditions Expanded** — FamilySetup HEALTH_CONDITIONS: added Type 1 Diabetes, 3 pregnancy trimesters, 2 breastfeeding stages, 5 CKD stages (11 new options).
7. **Recipe Member Modifications** — Already implemented (inline step warnings + Family Plate Summary in RecipePage).
8. **Meal Feedback** — Like/dislike/skip buttons on each meal card in MealPlanPage with persistence via /api/meal-feedback.
- **New DB tables**: health_logs, nutrition_logs, leftover_items, meal_feedback (migration: migration_audit_tables.sql)
- **IMPORTANT**: User must run `supabase/migration_audit_tables.sql` in Supabase SQL Editor before new features work.

## DO NOT MODIFY
- AuthContext.jsx, supabase.js, LoginPage.jsx, RegisterPage.jsx, ProtectedRoute.jsx
- Clinical engine files (conflict.js, obmp.js, medicationRules.js, harmonyScore.js, budgetEngine.js, calorieCalculator.js, icmrConstants.js)
- Recipe table name is `recepies` (not `recipes`) — do not change
