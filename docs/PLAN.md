# DietTracker — Implementation Plan

## Context
Greenfield repo (`ayush-pl/diettracker`, empty). Goal: a personal food/diet/calorie tracker covering the 30 listed features, built **for one user first (no sign-in, fully offline/local-first)** with an **optional "Connect to cloud"** that later grows into a multi-user product (auth, admin, subscriptions).

Decisions made:
- **Platform:** Android only (iOS later; Expo keeps that door open).
- **Stack:** React Native + Expo (TypeScript), dev builds via EAS (needed for Health Connect, ML/native modules).
- **Cloud:** Supabase (optional, opt-in; anonymous sign-in → upgradable to real account).
- **AI:** deferred — build behind a provider interface, plug in later (Claude API is the likely choice).
- **Food data:** bundled offline Indian dataset + Open Food Facts (barcodes/packaged) + USDA FoodData Central (international/micros).
- **Defaults:** vegetarian, metric, goal = recomposition (moderate deficit + high protein, ~1.8–2.0 g/kg).
- **Sequencing:** phased MVP.

## Architecture

```
app/ (expo-router screens)        UI layer
src/features/<feature>/           screens, hooks, components per feature
src/domain/                       pure TS logic: nutrition math, BMR/TDEE, unit conversion, scoring
src/data/db/                      SQLite schema + Drizzle ORM + migrations  ← source of truth
src/data/repos/                   repositories (FoodRepo, LogRepo, WeightRepo…)
src/data/sync/                    optional Supabase sync engine
src/services/                     foodApis (OFF, USDA), ai (interface), health, notifications
assets/data/indian_foods.db       pre-built bundled food DB
```

Key libraries:
- `expo-router` (navigation), `expo-sqlite` + `drizzle-orm` (local DB, migrations, typed queries)
- `zustand` (UI state), `@tanstack/react-query` (remote API calls/caching)
- `react-native-gifted-charts` or `victory-native` (charts)
- `expo-camera` (barcode + photos), `expo-notifications`, `expo-image-picker`, `expo-file-system`, `expo-sharing`
- `react-native-health-connect` (steps/sleep/exercise from Android Health Connect)
- `zod` (validation), `date-fns`
- `@supabase/supabase-js` (only loaded when cloud enabled)
- `expo-secure-store` (API keys, tokens); `expo-local-authentication` (optional app lock)

### Local-first + no sign-in
- On first launch: no login. A local `profile` row is created with a random UUID (`device_user_id`). All rows carry `user_id`, `id` (UUIDv7), `updated_at`, `deleted_at` (soft delete) — this makes later sync trivial.
- **Settings → Cloud Sync → "Connect":** Supabase anonymous auth (no email needed) → pushes local data. Later the user can "upgrade" to email/Google to restore on a new phone. Disconnect = keep local data, stop sync.
- Sync engine: per-table push/pull with `updated_at > last_synced_at`, last-write-wins, soft deletes, run on app foreground + manual "Sync now". Supabase tables mirror SQLite with Row Level Security `user_id = auth.uid()`.
- Independent of cloud: **JSON/CSV export + import** and local backup file (feature 30).

### Data model (core tables)
`profile`, `goals` (versioned by date), `foods` (source: bundled|off|usda|custom|recipe; per-100g nutrients incl. micros as JSON), `serving_units` (food_id, name e.g. "roti", "katori", grams_equivalent), `recipes` + `recipe_ingredients`, `food_logs` (date, meal_type, food_id, qty, unit, computed nutrient snapshot), `water_logs`, `weight_logs`, `body_measurements`, `progress_photos` (local file URI), `exercise_logs`, `activity_daily` (steps, sleep), `meal_plans` + `meal_plan_items`, `grocery_items`, `reminders`, `achievements`, `streaks`, `favorites`/`recent_foods`, `settings`, `sync_state`.

Nutrient snapshot is stored on each log row so editing a food later doesn't rewrite history.

### Domain logic (`src/domain`)
- BMR: Mifflin-St Jeor; TDEE = BMR × activity factor; target = TDEE − 15–20% (recomp) with floor safeguards.
- Macros: protein g/kg (default 1.8–2.0 for recomp), fat 25–30% kcal, carbs remainder; fiber 14 g/1000 kcal.
- Micros: RDA table (ICMR-NIN 2020 for Indians) for vitamins/minerals; sodium/sugar/cholesterol limits.
- Unit conversion: g/ml/cup/bowl/katori/piece/roti/tbsp/tsp via per-food `serving_units` with sensible defaults.
- Exercise kcal: MET × weight(kg) × hours.
- All pure functions with unit tests (Jest).

### Food data pipeline
- `scripts/build-food-db.ts`: builds `assets/data/indian_foods.db` from the Indian Nutrient Databank (INDB, ~1000 recipes, open) + IFCT 2017 raw-ingredient values, with Indian household serving units (roti, katori, bowl, piece). Copied into app storage on first launch; FTS5 full-text index for fast fuzzy search (incl. Hindi/Hinglish aliases like "dal", "rajma", "paneer bhurji").
- Open Food Facts: barcode lookup + text search, results cached into local `foods`.
- USDA FDC: text search for international/raw foods (free API key in settings/env), cached locally.
- Search ranking: recent/favorites → custom → bundled → cached → remote (online only).

## Phased roadmap

### Phase 0 — Foundation (week 1)
Expo TS project, expo-router, ESLint/Prettier, Jest, SQLite+Drizzle with migrations, theme (light/dark), bottom tabs (Today, Log, Progress, Plan, More), EAS dev build for Android, GitHub Actions (typecheck, lint, test).

### Phase 1 — Personal core MVP (weeks 2–4) → usable daily
Features: **2** onboarding (no login), **3** goals calc, **4** search (bundled DB + OFF + USDA), **5** meal logging (add/edit/delete/duplicate, copy yesterday, favorites, recents), **6** portions & Indian units, **8** barcode scanner (expo-camera + OFF), **10** custom foods & recipes, **11** calorie dashboard (ring + meal breakdown), **12** macro tracking with charts, **14** water tracking + reminders, **15** weight/BMI/measurements/progress photos (stored locally), **27** settings (units, prefs, goals), **30 (local part)** export/import JSON+CSV, delete-all-data, optional biometric app lock.

### Phase 2 — Depth & habits (weeks 5–7)
**13** micronutrient tracking (vs ICMR RDA), **22** exercise logging (MET library + custom), **23** Health Connect: steps, distance, sleep, workouts (Android), **24** reports (daily/weekly/monthly charts, trends, averages), **25** gamification (streaks, badges, challenges, milestones), **26** smart notifications (meal, water, workout, weigh-in; quiet hours; skip if already logged), **18** recipe discovery (bundled curated veg recipes, filters by kcal/protein/cuisine/time), **19** weekly planner + auto categorized grocery list, **16** rule-based diet plan generator (fills meals from recipe pool to hit kcal/protein targets, veg filter, allergy exclusions).

### Phase 3 — Optional cloud (weeks 8–9)
Supabase project, SQL migrations mirroring local schema, RLS policies, anonymous auth "Connect to cloud", sync engine, progress-photo upload to Supabase Storage (opt-in), account upgrade (email/Google), restore on new device, **30 (cloud part)** cloud data export & account deletion.

### Phase 4 — AI (when decided; weeks 10–12)
`src/services/ai/AiProvider.ts` interface (`recognizeFoodImage`, `parseMealText`, `chat`, `analyzeNutrition`, `suggestMeals`). First implementation: Claude API (vision for photos, structured JSON output mapped back to DB foods). Personal mode: key in SecureStore; multi-user mode: calls go through a Supabase Edge Function (key never on device).
Features: **7** photo recognition (user confirms/edits items + portions before saving), **9** voice logging (Android speech-to-text via `expo-speech-recognition` → `parseMealText`), **17** AI recommendations by remaining macros, **20** nutrition assistant chat (with context: today's log, goals, prefs), **21** daily/weekly AI analysis, AI-enhanced **16** plans.

### Phase 5 — Multi-user product (later)
**1** full auth (email/phone OTP/Google; Apple when iOS), onboarding wraps existing local data into the account; **28** admin panel (separate Next.js web app on Supabase: users, food DB moderation, recipes, plans, feedback, analytics); **29** subscriptions (Google Play Billing via RevenueCat; entitlements table + feature gating hook `usePremium()`; trials); **30** full: consent screens, privacy policy, encryption at rest for sensitive data (SQLCipher option), audit, GDPR/DPDP-style export & deletion; iOS build.

## Feature → phase map
P1: 2,3,4,5,6,8,10,11,12,14,15,27,30(local) · P2: 13,16,18,19,22,23,24,25,26 · P3: cloud sync, 30(cloud) · P4: 7,9,17,20,21 · P5: 1,28,29,30(full)

## Verification
- Unit tests (Jest) for all `src/domain` math (BMR/TDEE/macros/unit conversion/MET) and repos (in-memory SQLite).
- Component tests with React Native Testing Library for logging flow.
- Each phase: run on Android emulator/device via EAS dev build; manual checklist — onboarding → log a meal (search "dal", scan a barcode) → dashboard numbers match expected totals → export JSON and re-import.
- Phase 3: two devices/emulators syncing same anonymous account; offline edits then reconnect.
- CI on GitHub Actions: `tsc --noEmit`, lint, jest.

---

# NEXT ROUND — Finish Phase 1 (approved scope: Phase 1 only)

## Context
Commit `ce2fb3f` shipped Phase 0 + core of Phase 1 (onboarding/targets, starter food search, meal logging w/ Indian units, custom foods, Today dashboard, water, weight, JSON export, delete-all). User asked to "implement it" and chose **finish Phase 1**, then stop so they can test on their phone. Everything must still respect: no sign-in, local-first SQLite, Expo SDK 58 (read types in `node_modules`/versioned docs before using any Expo API, install with `npx expo install`), Expo Router in `src/app/`.

Findings: Open Food Facts and USDA FDC hosts are reachable. The public INDB GitHub repo has **no license**, so it must not be bundled; data plan below avoids that.

## Work items

1. **Food database (feature 4)**
   - Expand `src/data/seed/starterFoods.ts` into a curated ~250-item vegetarian/eggetarian Indian + common international set (breads, rice dishes, dals, sabzis, South Indian, snacks/street food, sweets, dairy, fruits, nuts/seeds, beverages, eggs flagged `is_veg=0`), with typical servings. Mark values approximate.
   - Migration v2: re-seed with `INSERT OR REPLACE` for `seed:*` ids (keeps user favorites via upsert of non-user columns), add `diet_tag` column (veg/egg/vegan/nonveg), add FTS5 virtual table `foods_fts(name, aliases, brand)` + triggers; switch `searchFoods` in `src/data/repos/foodRepo.ts` to FTS prefix queries with LIKE fallback.
   - `scripts/import-foods-csv.ts`: optional dev script to convert a user-supplied licensed CSV (IFCT/INDB) into seed rows — documented, not run in CI.
   - Diet filter: hide non-veg foods when profile `dietType` is vegetarian/vegan/jain (toggle "show all").

2. **Online search: Open Food Facts + USDA (feature 4)**
   - `src/services/foodApis/openFoodFacts.ts` (barcode lookup + text search, map `nutriments` per 100 g, serving_quantity → serving) and `usda.ts` (FDC search; API key from Settings, `DEMO_KEY` default). Pure mappers unit-tested with fixture JSON.
   - Add-food screen: local results first, then "Search online" section (debounced, only when online, errors shown inline). Selecting an online result caches it into `foods` (`source` off/usda, barcode) via `createFood`.

3. **Barcode scanner (feature 8)** — `npx expo install expo-camera`; new `src/app/scan.tsx` using `CameraView` barcode scanning (verify API in installed types); lookup order: local `foods.barcode` → OFF → "not found, create custom food" prefilled with barcode. Entry point: "Scan" button in add-food. Camera permission via config plugin in `app.json`.

4. **Recipes (feature 10)** — migration: `recipe_ingredients(recipe_food_id, food_id, grams)`; recipe stored as a `foods` row (`source='recipe'`) with per-100g computed from ingredients ÷ total cooked weight; servings = "serving" (total/num servings). New `src/app/recipe.tsx` (name, ingredients via food picker, cooked weight, servings); pure `computeRecipe()` in `src/domain/recipes.ts` with tests. Recipes appear in search; edit recomputes.

5. **Body measurements + progress photos (feature 15)** — migration: `body_measurements(date, waist, chest, hips, arm, thigh, neck, body_fat_pct)` and `progress_photos(date, uri, note)`. `npx expo install expo-image-picker expo-file-system`; photos copied into app document dir. Progress tab gets Measurements card + photo grid; weight chart gets target line.

6. **Water reminders (feature 14)** — `npx expo install expo-notifications`; Settings toggle + interval (every 2 h between wake/sleep times) scheduled as local daily notifications; stored in `settings` table (`src/data/repos/settingsRepo.ts`). Note: works in dev build; Expo Go limitations documented.

7. **Settings & data (features 27, 30 local)** — water/units prefs, USDA key, diet "show all foods" toggle; export as JSON **file** + CSV (food log) via `expo-file-system` + `expo-sharing`; **import** JSON backup via `expo-document-picker` (validate `app`/`schemaVersion`, transaction, replace-all with confirmation); optional biometric app lock with `expo-local-authentication` (gate in root layout on launch/foreground).

8. **Polish** — Today: "remaining" per macro, meal-wise kcal share; add-food: quick-add calories; favorites/recent already exist (reuse `recentFoods`, `favoriteFoods`).

## Reuse
`scaleNutrients`, `perServingToPer100g`, `sumNutrients` (`src/domain/nutrition.ts`); `toGrams`/`unitsForFood` (`src/domain/units.ts`); `createFood`, `searchFoods` (`foodRepo.ts`); `saveLog`/`computeLog` (`logRepo.ts`); `exportAll`/`deleteAllData` (`backupRepo.ts`); UI kit `src/ui/components.tsx`; test DB adapter `src/test/nodeSqlite.ts` (Node SQLite supports FTS5).

## Verification
- Jest: new tests for migration v2 (FTS search, reseed preserves favorites, diet filter), recipe math, OFF/USDA mappers (fixtures), import/export round-trip, measurements repo.
- `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor`, `npx expo export --platform android` all clean.
- Live smoke check from container: one OFF barcode lookup + one USDA search via the mappers (node script, not committed).
- Commit + push to `claude/beautiful-pasteur-nnwk8t`; README updated with what needs a dev build (`eas build --profile development`) vs Expo Go, and a manual phone test checklist.

## First implementation step (original, done)
Phase 0 + start of Phase 1 on branch `claude/beautiful-pasteur-nnwk8t`: scaffold Expo app, DB schema, domain math with tests, onboarding + goals screens.

---

## Status (updated)
- **Phase 0 — done.**
- **Phase 1 — done.** Notes vs. the original plan:
  - SQLite migrations are hand-written (`PRAGMA user_version`) instead of Drizzle; search uses FTS5.
  - Bundled data is a curated 236-food list (approximate values). The public INDB repository has no licence, so it
    is not bundled; `scripts/import-foods-csv.mjs` lets you add a dataset you're licensed to use.
  - Charts are simple built-in views (no chart library yet); one will be added with Phase 2 reports.
- **Next: Phase 2** (micronutrients, exercise, Health Connect, reports, gamification, smart notifications,
  recipe discovery, weekly planner + grocery list, diet plan generator).
