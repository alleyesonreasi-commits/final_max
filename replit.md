# NutriNext / ParivarSehat AI

## Overview
NutriNext/ParivarSehat AI is a family nutrition planning application designed for Indian households (BIC 2025 Grand Finale). It provides personalized meal plans, manages groceries, tracks health, and offers clinical insights while maintaining a minimalist and premium UI. The app leverages AI for comprehensive nutritional guidance incorporating Indian dietary habits, cultural considerations, and regional food economics, with strong focus on clinical accuracy.

## User Preferences
- **Communication Style**: Clear and concise, avoiding jargon.
- **Workflow**: Iterative development with regular updates.
- **Code Style**: Adhere to established coding practices within the project.
- **Specific Restrictions**:
    - Do not modify `AuthContext.jsx`, `supabase.js`, `LoginPage.jsx`, `RegisterPage.jsx`, `ProtectedRoute.jsx`.
    - The recipe table name is `recepies` (with an 'e')—do not change this.

## System Architecture

### Backend (Python/Flask — NEW)
- **Framework**: Flask 3.x with Flask-CORS
- **AI Provider**: Google Gemini (`gemini-2.5-flash`) via `google-genai` SDK
- **Entry Point**: `main.py` (Flask app factory pattern)
- **Dev Port**: 5001 (Vite on 5000 proxies `/api` → Flask on 5001)
- **Prod Port**: 5000 (gunicorn serves Flask + dist/ static files)

**Engine Modules** (`engine/`):
- `ai_client.py` — Centralized Gemini API client (generate_text, generate_with_image); all routes import from here
- `icmr_constants.py` — ICMR calorie/protein RDA tables, GI tables, clinical rules, medication rules
- `conflict_detector.py` — 6-level conflict detection (allergy → preferences)
- `plate_modifier.py` — One Base Many Plates per-member modifications
- `rebalancer.py` — Real-time calorie rebalancing with clinical caps
- `grocery_extractor.py` — Deterministic grocery extraction (ZERO AI, provable to jury)
- `vrat_engine.py` — Fasting/vrat intelligence (Navratri, Ekadashi, Monday fast, etc.)
- `tiffin_optimizer.py` — School tiffin box optimizer for children
- `bazaar_price.py` — Real-time mandi price calibration via Gemini web search
- `language_middleware.py` — Universal language injection for 12 Indian languages

**Frontend:**
- **Frameworks**: React 19, Vite, Tailwind CSS v4.
- **UI/UX**: Focus on a minimalist, premium design. Features a fixed bottom navigation bar for core functionalities (Home, Meals, AI Chat, Grocery, Profile).
- **State Management**: Auth state managed via `AuthContext.jsx`. Global app state (language, current member, meals, rebalance alerts) managed via Zustand store (`src/lib/store.js`).
- **API Client**: `src/lib/api.js` wraps all Flask/Express API calls with automatic `X-Language`, `X-User-Id`, `X-Member-Id` header injection from Zustand store.
- **Multilingual Support**: `LanguageContext.jsx` and `LanguageSelector.jsx` (pill-style, 11 Indian languages) provide language selection persisted in `localStorage`.
- **Key Pages**: Daily Feed (main screen, replaces Dashboard as default), Dashboard (preserved), Family Setup, Meal Plan, Recipe Details, Grocery & Pantry (with item provenance panel), AI Chat (with member context injection), User Profile, Clinical Insights, Food Scanner, Pantry Scanner (camera + AI recipe suggestions), Vrat Calendar (fasting schedule management).
- **BIC 2025 Components**: `MealCard.jsx` (Skip/Eaten/Altered buttons with rebalancer integration), `TiffinBox.jsx` (school lunch card with 5-min morning timeline), `RebalanceAlert.jsx` (orange notification banner for meal adjustments), `LanguageSelector.jsx`.

**API Routes** (`routes/`):
- `meal_plan.py` — POST `/api/meal-plan/generate`, GET `/api/meal-plan/latest` (includes deterministic Harmony Score computation)
- `daily_feed.py` — GET `/api/daily-feed`
- `rebalance.py` — POST `/api/rebalance/log-and-adjust`
- `chat.py` — POST `/api/chat/message`
- `pantry_scanner.py` — POST `/api/scan-pantry`, POST `/api/nutrition/food-scan` (Claude Vision food macro analysis)
- `grocery.py` — GET `/api/grocery/perishables`, GET `/api/grocery/item-provenance/<item>`
- `vrat.py` — GET `/api/vrat/types`, GET/POST/PUT/DELETE `/api/vrat/calendar`, GET `/api/vrat/upcoming`, GET `/api/vrat/active`
- `profile.py` — GET/POST/PUT `/api/profile/family`, POST/PUT/DELETE `/api/profile/member`
- `voice.py` — POST `/api/voice/stt` (Sarvam AI speech-to-text), POST `/api/voice/tts` (Sarvam AI text-to-speech)
- `demo.py` — POST `/api/demo/quick-login` (demo account with pre-seeded Sharma family)

**Auth Middleware** (`middleware/`):
- `auth.py` — JWT-based auth via Supabase `auth.get_user(token)`. All data endpoints use `@require_auth` decorator; user identity derived server-side, never from client-supplied `user_id`.

**Database Layer** (`db/`):
- `connection.py` — Supabase client singleton
- `members.py` — Family and member queries (uses `families` + `family_members` tables)
- `meal_plans.py` — Meal plan CRUD and grocery list storage
- `consumption.py` — Daily consumption logging + `build_live_context_block()` + `get_todays_summary()`
- `pantry.py` — Pantry item management

**Prompt Files** (`prompts/`):
- `nutritionist_system.txt` — Poshan Mitra chat persona
- `meal_planner_base.txt` — Meal plan generation instructions
- `pantry_scanner_system.txt` — Pantry scanner instructions

### Frontend (React/Vite)
- **Frameworks**: React 19, Vite, Tailwind CSS v4
- **State Management**: Auth via `AuthContext.jsx`, language via `LanguageContext.jsx`
- **Key Pages**: Dashboard, Family Setup, Meal Plan, Recipe Details, Grocery & Pantry, AI Chat, Profile, Clinical Insights, Food Scanner, Pantry Scanner

### Database
- **Provider**: Supabase (PostgreSQL with REST API)
- **Key Tables**: `families`, `family_members`, `meal_plans`, `grocery_lists`, `daily_consumption`, `chat_messages`, `vrat_calendar`, `pantry_items`
- **Schema file**: `supabase/schema.sql` (base), `supabase/migration_flask_tables.sql` (Flask-specific tables)

## External Dependencies

### Backend (Python)
- flask, flask-cors — Web framework
- google-genai — Gemini AI SDK (model: `gemini-2.5-flash`)
- supabase — Database client
- python-dotenv — Environment variable loading
- Pillow — Image processing for pantry scanner
- gunicorn — Production WSGI server

### Frontend
- React 19, Vite, Tailwind CSS v4, Zustand

### Environment Variables (Secrets)
- `GEMINI_API_KEY` — Google Gemini API key
- `SUPABASE_URL` / `VITE_SUPABASE_URL` — Supabase project URL
- `SUPABASE_SERVICE_KEY` — Service role key (backend only)
- `SUPABASE_ANON_KEY` / `VITE_SUPABASE_ANON_KEY` — Anon key (used for auth verification + frontend)
- `SARVAM_API_KEY` — Sarvam AI key for voice STT/TTS (graceful degradation if missing)

## Key Architecture Decisions
1. **Deterministic Grocery Lists**: `grocery_extractor.py` uses ZERO AI — extracts directly from meal plan JSON ingredients arrays. This is provable to jury and eliminates hallucination.
2. **Language Injection Pattern**: Every AI prompt passes through `inject_language()` as the last step before API call, ensuring all user-visible text is in the selected language.
3. **Clinical Safety**: ICMR rules, medication interactions, and allergy constraints are deterministic engine logic — never delegated to AI.
4. **Shared Family Meals**: One base recipe per meal slot with per-member plate modifications (One Base Many Plates pattern).
5. **Meal Plan JSON**: Every meal includes `ingredients[]` array with `is_staple` flags — enables deterministic grocery extraction.

## Development
```bash
npm run dev     # Vite (5000) + Flask (5001) via concurrently
npm run build   # Production build → dist/
npm start       # gunicorn production server on 5000
```

## Bug Fixes Applied (April 2026)

### Frontend–Backend API Contract Fixes
All frontend API calls have been aligned with the actual Flask backend routes:

1. **`src/lib/api.js`** — Complete rewrite: all endpoint paths now match Flask routes exactly
2. **`MealPlanPage.jsx`** — Changed from async polling (`/api/meal-gen/generate` + `/api/meal-gen/status`) to synchronous `/api/meal-plan/generate`. Meal feedback now uses Supabase directly instead of missing `/api/meal-feedback` endpoint.
3. **`DailyFeed.jsx`** — Fixed `meal_slot` → `slot` field name, fixed `adjustments` dict handling (was treating as array), replaced missing `/api/analytics/fasting-today` with `/api/vrat/active`
4. **`ChatPage.jsx`** — Fixed `handleAdjustPlan` from old `/api/meal-gen/adjust-remaining` to `/api/rebalance/log-and-adjust`
5. **`GroceryPage.jsx`** — Pantry CRUD now uses Supabase directly. Fixed `estimatedCost` → `estimated_cost_rs` field mapping. Fixed `mealPlanId` → `meal_plan_id` query param. Replaced "Gemini" text with "AI".
6. **`PantryScanPage.jsx`** — Fixed scan endpoint from `/api/pantry/scan-image` (JSON) to `/api/scan-pantry` (multipart FormData). Recipe suggestions now use chat endpoint. Pantry add uses Supabase directly.

### Data Format Fixes
- Grocery items: backend returns `estimated_cost_rs`, frontend normalizes to `estimatedCost`
- Rebalance response: `adjustments` is a dict (keyed by slot name), not an array
- Vrat/fasting data: uses `display_name`/`vrat_type` fields from vrat engine

## Migration Notes
- Old Node.js/Express + Gemini backend (`server/`) has been fully removed. Flask is the sole backend.
- Member profile updates auto-recompute ICMR calorie/protein targets.
- All data endpoints enforce JWT auth via `@require_auth` middleware.
- Post-merge setup script: `scripts/post-merge.sh` (npm install + pip install)

## BIC Grand Finale Fixes (April 2026)
All 8 rubric gaps from the 100/100 Technical Manual have been implemented:
1. **Food Scan endpoint** (`/api/nutrition/food-scan`) — Gemini Vision macro analysis for FoodScannerPage
2. **Sarvam Voice STT/TTS** (`/api/voice/stt`, `/api/voice/tts`) — Hindi/regional voice input in ChatPage
3. **Harmony Score** — Deterministic `compute_harmony_breakdown()` with tier, deductions[], additions[]
4. **Generation Status Messages** — 14-step timed status ticker during meal plan generation
5. **Demo Mode** — "Demo Mode" quick-login button on LoginPage with pre-seeded Sharma family
6. **OBMP All-Plates View** — MealCard shows all family members' plate modifications when expanded
7. **T1D Carb Floor** — Type 1 diabetes gets MINIMUM carb floor (vs T2D carb ceiling) in plate_modifier.py
8. **Impact Stats** — Dashboard shows 4-tile impact card with India nutrition statistics and tagline

## BIC Manual G2–G9 Implementation (April 2026)
Complete implementation of all remaining BIC Technical Manual gaps:

### G2 — Hardened Chat System Prompt
- **File**: `prompts/nutritionist_system.txt`
- Identity lock (prevents prompt injection), ICMR clinical protocols per condition (Diabetes, Hypertension, Anaemia, PCOS, Thyroid, CKD, Pregnancy, Lactation), medication-food interaction rules (Metformin, Levothyroxine, Warfarin, Insulin, etc.), response format rules

### G3 — Fridge-to-Recipe Scan
- **File**: `routes/pantry_scanner.py` — POST `/api/recipe-gen/from-fridge-scan`
- AI-powered fridge photo analysis → ingredient detection → 3-4 recipe suggestions with nutritional info, missing ingredients, and ICMR notes. Family context injection (region, dietary baseline, health conditions, allergies).

### G9-A — Preference Profile Backend
- **File**: `routes/feedback.py` — POST `/api/meals/feedback`, GET `/api/meals/preference-profile`
- Star ratings (1-5), feedback tags (too_spicy, too_bland, too_heavy, etc.), preference profile aggregation (loved/avoided recipes, ingredient preferences, spice preference, slot compliance, adherence %)

### G9-B — Preference Injection into Meal Generation
- **File**: `routes/meal_plan.py` — generate endpoint injects `FAMILY PREFERENCE PROFILE` block
- Loved recipes included as similar, disliked recipes blacklisted, tag-based preferences (oil, heaviness, speed, kid-friendliness), spice level preference

### G9-C — Star Rating UI
- **File**: `src/pages/MealPlanPage.jsx` — `StarRating` component
- 5-star rating widget on each meal card, feedback tag chips (toggle), instant API submission, visual feedback

### G9-D — Learning Profile Page
- **File**: `src/pages/LearningProfilePage.jsx`, route `/learning`
- Learning Strength bar, Loved/Avoided recipe lists, Ingredient preferences, Spice preference bar, Meal slot compliance bars, Adherence donut chart, "How AI Adapts" flow explainer, empty state guidance

### Navigation Update
- **File**: `src/components/BottomNav.jsx` — "AI Learns" (Brain icon) replaces "Grocery" in bottom nav
- **File**: `src/App.jsx` — Route `/learning` added

### Database Migration Required
- **File**: `supabase/migration_g9_feedback_columns.sql`
- Adds `day_name`, `recipe_name`, `feedback_tags` columns to `meal_feedback` table
- Backend handles missing columns gracefully (fallback to basic columns)
