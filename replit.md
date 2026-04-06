# NutriNext / ParivarSehat AI

A family nutrition planning app for Indian households — minimalist, premium UI.

## Stack
- **Frontend**: React 19 + Vite + Tailwind CSS v4
- **Backend**: Express.js API server (Sarvam AI voice, Gemini AI chat)
- **Auth**: Supabase Auth (direct from frontend)

## Design System (Apple/Glassmorphism — applies to ALL pages)
**Source:** `attached_assets/Pasted-You-are-working-on-the-NutriNext-ParivarSehat-AI-React-_1775421569169.txt`

### 10 Critical Design Rules
1. **NO emoji as icons.** Zero. Use Lucide React icons only (`import { Home, Leaf } from 'lucide-react'`)
2. **Frosted glass cards:** `bg-white/60 backdrop-blur-xl border border-white/70`
3. **Page background:** Fixed layered mesh gradient with radial-gradient blobs — not flat color
4. **Shadows:** Soft, layered — never harsh. `shadow-[0_8px_32px_rgba(0,0,0,0.08)]`
5. **Typography weights:** display=800, headings=700, body=500, captions=400
6. **Hover states:** Every interactive element gets smooth scale + shadow transition
7. **Bottom nav:** Floating frosted dark pill (`bg-slate-900/80 backdrop-blur-xl rounded-[28px]`) — NOT full-width bar
8. **Harmony ring:** SVG strokeDasharray animation with requestAnimationFrame counter on mount
9. **Member cards:** Horizontal scroll with `snap-x snap-mandatory` on mobile
10. **Color system:** `--brand: #00C58A`, `--brand-dark: #00956A`, `--surface: rgba(255,255,255,0.6)`

### Design Tokens (use in every page)
```
glass      = 'bg-white/60 backdrop-blur-xl border border-white/70'
glassDeep  = 'bg-white/80 backdrop-blur-2xl border border-white/80'
glassDark  = 'bg-slate-900/80 backdrop-blur-xl border border-white/10'
shadow     = 'shadow-[0_8px_32px_rgba(0,0,0,0.08)]'
shadowHover= 'hover:shadow-[0_16px_48px_rgba(0,0,0,0.13)]'
pill       = 'rounded-[20px]'
card       = `${glass} ${shadow} ${pill} transition-all duration-300`
```

### Background (fixed, mesh gradient)
```
background: linear-gradient(135deg, #f0fdf9 0%, #ecfdf5 30%, #f0fdfa 60%, #e0f2fe 100%)
+ 3 radial-gradient blobs: emerald top-left, cyan mid-right, green bottom-left (blur 50-60px, opacity 25-40%)
```

### Animations (inject via <style> tag)
```css
@keyframes shimmer { 0%{transform:translateX(-100%)} 100%{transform:translateX(100%)} }
@keyframes fadeUp  { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
.fade-up { animation: fadeUp 0.5s cubic-bezier(0.22,1,0.36,1) both }
.fade-up-1 through .fade-up-6 { staggered delays 0.05s increments }
```

### Responsive Breakpoints
All pages are responsive across three breakpoints:
- **Mobile** (< 640px): Single column, horizontal scroll cards, floating bottom pill nav
- **Tablet/md** (640-1024px): Wider containers (`max-w-2xl`), grid expansions (4-col quick actions, wrapping member cards, 2-col mode select)
- **Desktop/lg** (> 1024px): Side-by-side auth layout, sidebar nav (icons on lg, icons+labels on xl), 2-col This Week + Clinical Insights, `max-w-4xl`/`max-w-5xl` containers

Key responsive patterns:
- AuthLayout: stacked (mobile) → side-by-side hero + form (lg)
- Dashboard nav: floating bottom pill (mobile) → left sidebar (lg), icon-only (lg) → icon+label (xl)
- Member cards: horizontal snap-scroll (mobile) → wrapping flex grid (md)
- Quick actions: 2-col grid (mobile) → 3-col grid (lg) → 4-col grid (xl)
- FamilySetup Shell: `max-w-lg` (mobile) → `max-w-2xl` (md) → `max-w-3xl` (lg)
- AIProfileChat: `max-w-lg` (mobile) → `max-w-2xl` (md) → `max-w-3xl` (lg)

### Condition Badge Colors
diabetes=red, hypertension=orange, anaemia=yellow, obesity=purple, high_cholesterol=amber, hypothyroid=blue, pcos=pink, kidney_issues=indigo

### Diet Badge Colors
strictly_veg=emerald, jain_veg=stone, eggetarian=amber, non_veg=rose, occasional_non_veg=orange

### Member Icons (Lucide, not emoji)
age<5=Baby, age<18=GraduationCap, age>=60=Heart, default=User

## Project Structure
```
server/
├── index.js                     # Express API (STT, TTS, AI profile chat, meal-gen routes)
├── engine/
│   ├── icmrConstants.js         # ICMR-NIN calorie/protein RDA, GI table, clinical rules, macro targets
│   ├── medicationRules.js       # 12 medication interaction rules (metformin, levothyroxine, insulin, etc.)
│   ├── conflict.js              # 6-level conflict detection (L1 allergy→L2 religious→L3 medication→L4 clinical→L5 goals→L6 preferences)
│   ├── obmp.js                  # One Base Many Plates — per-member plate modifications
│   ├── budgetEngine.js          # Regional food cost baselines + budget splitting (staples/perishables/buffer)
│   ├── harmonyScore.js          # Family dietary harmony scoring (0-100)
│   ├── conflictEngine.js       # Composite wrapper: computeConstraintPacket (combines conflict + obmp + harmony + meds)
│   └── calorieCalculator.js    # Wrapper: getMemberDailyTarget (ICMR target ±400 kcal flat for goals, min 1000)
├── routes/
│   ├── mealGen.js               # Meal plan generation API (3 Gemini calls: staples, meals, buffer)
│   └── testEngine.js            # Internal engine test routes (ping, OBMP stress test, recipe DB check)
src/
├── lib/
│   └── supabase.js              # Supabase client initialisation
├── contexts/
│   └── AuthContext.jsx          # Auth state (signUp, signIn, signOut, isProfileComplete)
├── components/
│   ├── AuthLayout.jsx           # Split-screen auth wrapper (brand panel + form panel)
│   ├── FormField.jsx            # Reusable underline input with animated label
│   ├── AIProfileChat.jsx        # Voice + AI chat profile collection component
│   └── ProtectedRoute.jsx       # Route guard for authenticated pages
├── pages/
│   ├── LoginPage.jsx            # Login — uses AuthLayout + FormField
│   ├── RegisterPage.jsx         # Register — uses AuthLayout + FormField
│   ├── Dashboard.jsx            # Full dashboard (HarmonyRing, MemberCards, QuickActions, BottomNav)
│   ├── FamilySetup.jsx          # ModeSelect + AI chat + form wizard (protected)
│   ├── MealPlanPage.jsx         # Weekly meal plan generation (context form → progress → results)
│   └── OBMPTestPage.jsx         # Internal engine test UI (ping, recipe DB, OBMP stress test)
├── App.jsx                      # BrowserRouter + route definitions
├── main.jsx                     # React entry point
└── index.css                    # Tailwind v4 @import
```

## Architecture
- **Vite dev server** runs on port 5000 (host 0.0.0.0) with proxy `/api` → Express on port 3001
- **Express API server** runs on port 3001, provides:
  - `GET /api/health` — health check (shows key status)
  - `POST /api/voice/stt` — Sarvam AI speech-to-text (multipart audio upload)
  - `POST /api/voice/tts` — Sarvam AI text-to-speech
  - `POST /api/ai/profile-chat` — Gemini 2.5 Pro AI profile chat
  - `POST /api/meal-gen/generate` — Start async meal plan generation (returns jobId)
  - `GET /api/meal-gen/status/:jobId` — Poll generation progress/result
  - `POST /api/meal-gen/recipe` — Phase 3 on-demand recipe generation (step-by-step with clinical warnings)
- **concurrently** runs both Vite + Express via single `npm run dev`

## Environment Variables (Replit Secrets)
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase anon/public key
- `SUPABASE_SERVICE_KEY` — Supabase service role key (backend only, bypasses RLS for meal plan saves)
- `SARVAM_API_KEY` — Sarvam AI key (STT/TTS)
- `GEMINI_API_KEY` — Google Gemini API key (AI chat)

> Important: In Supabase dashboard, disable email confirmations under Authentication → Settings so sign-up works instantly.

## Routes
| Path | Access | Component |
|------|--------|-----------|
| `/login` | Public | LoginPage |
| `/register` | Public | RegisterPage |
| `/dashboard` | Protected | Dashboard |
| `/family-setup` | Protected | FamilySetup (ModeSelect → AI Chat or Form Wizard) |
| `/meal-plan` | Protected | MealPlanPage (context → generate → results) |
| `/test-engine` | Public | OBMPTestPage (internal engine test — no auth required) |
| `/` & `/*` | — | Redirect to `/login` |

## Family Setup Flow
1. **ModeSelect** — User chooses "Talk to AI Assistant" or "Fill the Form"
2. **AI Chat mode** — Language picker popup → voice/text conversation with Gemini AI in selected language → auto-transitions to Review step
   - Supports 11 Indian languages: English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia
   - Greeting shown in chosen language, AI responds in that language, TTS speaks in that language
   - If voice is used, STT auto-detects language and can override the initial selection
3. **Form Wizard mode** — Manual step-by-step: Welcome → Family Basics → Appliances → Member profiles → Review & Save

## API Models (current versions)
- **Gemini**: `gemini-2.5-pro` (via REST API v1beta, maxOutputTokens: 4096)
- **Sarvam STT**: `saaras:v2` (speech-to-text-translate endpoint)
- **Sarvam TTS**: `bulbul:v2`, speaker `anushka` (text-to-speech endpoint)

## Database (Supabase)
- Schema: `supabase/schema.sql` — run in Supabase SQL Editor to create tables
- Migration for new tables: `supabase/migration_meal_plans.sql`
- Migration for budget/context tables: `supabase/migration_weekly_contexts_budgets.sql` (monthly_budgets + weekly_contexts)
- Tables:
  - `families` (household data) + `family_members` (per-member profiles)
  - `monthly_budgets` (per-month grocery budget with 40/50/10 split)
  - `weekly_contexts` (per-week meal preferences, member overrides, fasting days)
  - `meal_plans` (generated meal plans with harmony score, days, calorie targets, weekly context)
  - `grocery_lists` (staples + perishables + buffer lists linked to meal_plan_id)
- RLS enabled: users can only read/write their own data
- Save flow: Form/AI → Review step → handleSave() → Supabase insert
- Meal plan save: Backend uses `supabaseAdmin` (service role key, bypasses RLS) to insert into `meal_plans` + `grocery_lists` after generation completes
- Meal plan flow: Budget setup → Weekly context form → Generate → poll status → backend saves to Supabase → frontend reloads from DB
- Recipe pool: `fetchRecipePool()` in mealGen.js queries Supabase `recipes` table (if it exists), filters by diet/cook-time, samples up to 100 names, injects into Gemini prompt to constrain recipe name selection
- Phase 3 recipe: Tapping a meal card in MealPlanPage opens a bottom sheet modal, calls `POST /api/meal-gen/recipe` which sends recipe name + member plates to Gemini and returns step-by-step instructions with inline clinical warnings
- On meal plan page mount, loads most recent saved plan from Supabase (if any)
- All 21 member fields + calorie target are stored, matching form + AI chat exactly

## Development
```bash
npm run dev     # Starts Vite (port 5000) + Express (port 3001) via concurrently
npm run build   # Production build → dist/
```

## Dietary Type Normalization
The frontend form and AI chat save shorthand values (`strictly_veg`, `jain_veg`, `occasional_nonveg`, `non_veg`) while the engine expects canonical values (`strictly_vegetarian`, `jain_vegetarian`, `occasional_non_veg`, `non_vegetarian`). A `normalizeDiet()` function with `DIET_ALIAS` map is defined in:
- `server/engine/conflictEngine.js` — normalizes at entry to `computeConstraintPacket()`
- `server/routes/mealGen.js` — normalizes at entry to `runGeneration()`
- `server/engine/conflict.js` — normalizes inline before diet comparisons
Dashboard.jsx and MealPlanPage.jsx handle both forms in label/color maps.

## Jain Exclusion List (canonical)
All engine files use the same expanded list: onion, garlic, potato, carrot, beet, beetroot, turnip, radish, leek, spring onion, green onion, scallion, ginger. This list appears in:
- `conflictEngine.js` (hardExclusions + globalExclusions)
- `conflict.js` (hardConstraints text)
- `obmp.js` (withheld list)
- `mealGen.js` (Gemini prompt Rule 11)

## DO NOT MODIFY
- AuthContext.jsx, supabase.js, LoginPage.jsx, RegisterPage.jsx, Dashboard.jsx, ProtectedRoute.jsx
