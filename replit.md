# NutriNext / ParivarSehat AI

A family nutrition planning app for Indian households — minimalist, premium UI.

## Stack
- **Frontend**: React 19 + Vite + Tailwind CSS v4
- **Backend**: Express 5 API server (Sarvam AI voice, Gemini AI chat)
- **Auth**: Supabase Auth (direct from frontend)
- **Database**: Supabase PostgreSQL
- **AI**: Gemini 2.5 Pro (meal plan + profile chat), Sarvam AI (voice STT/TTS)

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
│   ├── budgetEngine.js           # Regional food cost baselines + budget splitting
│   ├── harmonyScore.js           # Family dietary harmony scoring (0-100)
│   └── calorieCalculator.js      # ICMR calorie target ±400 kcal for goals
├── routes/
│   ├── mealGen.js                # Meal plan generation (3 Gemini calls: staples, meals, buffer)
│   ├── recipeGen.js              # Recipe detail (DB-first + Gemini fallback, deterministic warning injection)
│   ├── grocery.js                # Grocery list (perishables via Gemini, cached in grocery_lists table)
│   └── chat.js                  # AI Chat (Gemini 2.5 Flash, family context injection, multilingual)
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
│   ├── MealPlanPage.jsx          # Weekly meal plan (context → generate → results)
│   ├── RecipePage.jsx            # Recipe detail (DB + Gemini, step tracking, clinical warnings)
│   ├── GroceryPage.jsx           # Grocery lists (perishables/staples/buffer, tick-off, budget tracking)
│   ├── ChatPage.jsx              # AI Chat (voice overlay, Sarvam STT/TTS, quick chips, chat history)
│   ├── ProfilePage.jsx           # Editable family profile (household settings, members, account)
│   ├── ClinicalInsightsPage.jsx  # Clinical insights (BMI, nutritional gaps, medication timeline, harmony score)
│   └── ComingSoon.jsx            # Placeholder for upcoming features
├── App.jsx                       # Router + route definitions
├── main.jsx                      # React entry point
└── index.css                     # Tailwind v4
supabase/
├── schema.sql                    # Base tables (families, family_members)
├── migration_weekly_contexts_budgets.sql  # monthly_budgets + weekly_contexts
├── migration_meal_plans.sql      # meal_plans + grocery_lists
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

## Environment Variables (Replit Secrets)
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase anon/public key
- `SUPABASE_SERVICE_KEY` — Supabase service role key (backend only)
- `SARVAM_API_KEY` — Sarvam AI key (STT/TTS)
- `GEMINI_API_KEY` — Google Gemini API key
- `NODE_ENV` — Set to `production` in production environment

## Routes
| Path | Access | Component |
|------|--------|-----------|
| `/login` | Public | LoginPage |
| `/register` | Public | RegisterPage |
| `/dashboard` | Protected | Dashboard |
| `/family-setup` | Protected | FamilySetup |
| `/meal-plan` | Protected | MealPlanPage |
| `/recipe` | Protected | RecipePage |
| `/chat` | Protected | ChatPage |
| `/grocery` | Protected | GroceryPage |
| `/profile` | Protected | ProfilePage |
| `/health` | Protected | ClinicalInsightsPage |
| `/recipes` | Protected | ComingSoon |
| `/` & `/*` | — | Redirect to login/dashboard |

## AI Models (permanent — do not change)
- **Gemini**: `gemini-2.5-flash` (REST API v1beta)
- **Sarvam STT**: `saarika:v2`
- **Sarvam TTS**: `bulbul:v2`, speaker `anushka`

## Meal Generation
- 3 sequential Gemini calls: staples (2048 tokens) → 7-day meal plan (65536 tokens) → buffer (2048 tokens)
- Day-by-day retry fallback if full 7-day plan fails to parse
- Robust JSON repair for truncated Gemini responses
- Conflict engine: L1 allergy → L2 religious → L3 medication → L4 clinical → L5 goals → L6 preferences

## Development
```bash
npm run dev     # Vite (5000) + Express (3001)
npm run build   # Production build → dist/
npm start       # Production server (serves dist/ + API on 5000)
```

## Database
- SQL migration order: schema.sql → migration_weekly_contexts_budgets.sql → migration_meal_plans.sql → migration_chat_messages.sql
- RLS enabled: users can only read/write their own data
- Backend uses `supabaseAdmin` (service role key) for meal plan saves

## Recipe Database
- Table: `recepies` (lowercase columns: `recipe_name`, `cuisine`, `course`, `diet`, `total_time_mins`, `servings`, `ingredients`, `instructions`)
- DB-first lookup in `recipeGen.js` — Gemini fallback only when DB misses
- Deterministic `injectMemberWarnings()` for clinical safety (zero AI for warning injection)
- Conflict levels: L1 allergy → L2 religious → L3 medication → L4 clinical → L5 goals → L6 preferences

## DO NOT MODIFY
- AuthContext.jsx, supabase.js, LoginPage.jsx, RegisterPage.jsx, Dashboard.jsx, ProtectedRoute.jsx
