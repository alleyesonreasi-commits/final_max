# NutriNext / ParivarSehat AI

## Overview
NutriNext/ParivarSehat AI is a family nutrition planning application designed for Indian households. It aims to provide personalized meal plans, manage groceries, track health, and offer clinical insights, all while maintaining a minimalist and premium user interface. The project's vision is to leverage AI for comprehensive nutritional guidance, incorporating specific Indian dietary habits, cultural considerations, and regional food economics, with a strong focus on clinical accuracy and user convenience.

## User Preferences
- **Communication Style**: The agent should communicate clearly and concisely, avoiding jargon where possible.
- **Workflow**: I prefer an iterative development approach, with regular updates and opportunities for feedback.
- **Interaction**: Ask before making major architectural changes or introducing new external dependencies.
- **Code Style**: Adhere to established coding practices within the project.
- **Specific Restrictions**:
    - Do not modify `AuthContext.jsx`, `supabase.js`, `LoginPage.jsx`, `RegisterPage.jsx`, `ProtectedRoute.jsx`.
    - Do not modify clinical engine files (`conflict.js`, `obmp.js`, `medicationRules.js`, `harmonyScore.js`, `budgetEngine.js`, `calorieCalculator.js`, `icmrConstants.js`).
    - The recipe table name is `recepies` (with an 'e')—do not change this.

## System Architecture

The application is built with a React 19 frontend using Vite and Tailwind CSS v4, and an Express 5 backend API server. Supabase handles authentication and serves as the PostgreSQL database. AI capabilities are primarily powered by Google Gemini 2.5 Flash for meal planning, chat, grocery generation, and recipe suggestions, while Sarvam AI provides voice-to-text (STT) and text-to-speech (TTS) functionalities.

**Frontend:**
-   **Frameworks**: React 19, Vite, Tailwind CSS v4.
-   **UI/UX**: Focus on a minimalist, premium design. Features a fixed bottom navigation bar for core functionalities (Home, Meals, AI Chat, Grocery, Profile).
-   **State Management**: Auth state managed via `AuthContext.jsx`.
-   **Multilingual Support**: `LanguageContext.jsx` provides support for 10 Indian languages, with language selection persisted in `localStorage`.
-   **Key Pages**: Dashboard, Family Setup, Meal Plan, Recipe Details, Grocery & Pantry, AI Chat, User Profile, Clinical Insights, Food Scanner, Pantry Scanner.

**Backend:**
-   **Framework**: Express 5.
-   **Core Logic**: Contains a comprehensive "engine" with `icmrConstants.js` (ICMR-NIN guidelines, GI tables, clinical rules), `medicationRules.js` (12 drug interaction rules), `conflict.js` (6-level conflict detection: allergy to preferences), `obmp.js` (One Base Many Plates for per-member modifications), `budgetEngine.js` (regional food cost baselines), `harmonyScore.js` (family dietary harmony scoring), `calorieCalculator.js` (ICMR-based calorie targets), and `fastingCalendar.js` (2026 Indian fasting calendar).
-   **API Endpoints**: Comprehensive set of endpoints for health checks, voice processing, AI interactions (profile chat, meal generation, recipe details, grocery lists, general chat), clinical insights, pantry management, health and nutrition logging, leftover tracking, and analytics.
-   **Meal Generation**: Involves three sequential Gemini calls (staples, 7-day meal plan, buffer) with day-by-day retry logic and robust JSON repair for AI responses.
-   **Clinical Engine**: Contains deterministic, zero-AI logic for conflict resolution, plate modifications, medication interactions, harmony scoring, budget calculations, and calorie targets based on ICMR-NIN guidelines.
-   **Database Interaction**: Utilizes `supabaseAdmin` (service role key) for sensitive operations like meal plan saving, with Row Level Security (RLS) ensuring users only access their own data.

**Deployment:**
-   **Development**: Vite (port 5000) proxies `/api` to Express (port 3001) using `concurrently`.
-   **Production**: Express serves built static files from `dist/` and the API on port 5000. Deployment involves building with `npm run build` and then running `node server/index.js` with `NODE_ENV=production`.

## External Dependencies

-   **Authentication & Database**: Supabase (PostgreSQL).
-   **AI Services**:
    -   Google Gemini 2.5 Flash (`gemini-2.5-flash`) for general AI tasks (meal planning, profile chat, grocery generation, recipe details, vision-based scanning).
    -   Sarvam AI for Speech-to-Text (`saarika:v2`) and Text-to-Speech (`bulbul:v2`, speaker `anushka`).
-   **Frontend Tooling**: Vite, Tailwind CSS v4, React 19.
-   **Backend Tooling**: Express 5.