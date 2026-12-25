# DietTracker

A local-first food, diet & calorie tracker for Android, built with Expo SDK 58 (React Native + TypeScript).
No sign-in: all data lives in SQLite on the phone. Optional cloud sync (Supabase) comes in a later phase.

See **[docs/PLAN.md](docs/PLAN.md)** for the full 30-feature roadmap. **Phase 1 (personal core tracker) is complete.**

## Features

**Profile & goals** — onboarding without an account; BMR (Mifflin-St Jeor), TDEE and daily calorie / protein /
carbs / fat / fiber targets (defaults: vegetarian, metric, fat loss + muscle gain with high protein).

**Food database**
- 587 bundled foods, mostly Indian: everyday home food, regional dishes from every part of the country, street food,
  sweets, packaged snacks, drinks, and the raw ingredients used in cooking. Indian servings throughout (roti, katori,
  piece, plate, glass, "medium aloo"…). Values are approximate typical values.
- Fast offline search that forgives spelling: "bindi masla", "chappati", "panner", "arhar", "chawal" all work.
- Foods outside your diet are hidden, with a button to show them. Veg / egg / non-veg markers.
- **Online search** (when connected): Open Food Facts (Indian packaged brands) + USDA FoodData Central
  (international/raw foods). Chosen results are cached so they work offline afterwards.
- **Barcode scanner**: phone → Open Food Facts → "create from label" with the barcode pre-filled.
- **Describe a home dish** when you don't know grams or calories: pick the kind of dish, what's in it (a little / some /
  mostly this) and how oily it was. The app estimates calories and macros per katori and shows the likely range.
- Custom foods (per serving or per 100 g, editable) and **recipes** (ingredients, servings, optional cooked weight;
  logged per serving like any food). Manage both under Settings → My foods & recipes.
- Optional: import a nutrition CSV you're licensed to use — see `scripts/import-foods-csv.mjs`.

**Diary** — breakfast / lunch / dinner / snacks; edit, delete, duplicate, copy previous day; favorites and recents;
calories left and protein / carbs / fat / fibre shown as a thali that fills up as you eat; water tracking with undo.

**Progress** — weigh-ins with trend chart and target line, BMI (Asian cut-offs), body measurements
(waist, chest, hips, arm, thigh, neck, body fat %) with change since last entry, private progress photos.

**Settings & data** — edit profile/goals, water goal, **water reminders** (every 1–3 h within chosen hours),
**app lock** (fingerprint / face / PIN), USDA API key, JSON backup export + **restore**, food diary CSV export,
delete all data.

## Run it on your phone

This version uses native modules (camera, notifications, biometrics), so use a **development build** rather
than Expo Go:

```bash
npm install
```

```bash
npx eas-cli@latest build --profile development --platform android
```

Install the APK it produces, then start the dev server and open the app:

```bash
npx expo start --dev-client
```

(Expo Go can still open the app for a quick look, but scanning, reminders and app lock may not work there.)

### Phone test checklist
1. Onboard → check the targets look right.
2. Today → + Add food → search "dal", "kela", "paneer"; log 2 roti; edit and delete an entry.
3. Scan the barcode on a packet (e.g. Amul paneer) → amount → add.
4. Search something packaged ("haldiram bhujia") → see online results → add one.
5. Create a recipe (rajma + rice + oil, 4 servings) and log 1 serving.
6. Progress → log weight, add measurements, add a photo.
7. Settings → enable water reminders (allow notifications) and app lock; background the app for >1 min and reopen.
8. Export a JSON backup → Delete all data → onboard → Restore from backup → everything is back.

### USDA key
Online search uses USDA's shared `DEMO_KEY` by default, which is rate-limited. Get a free personal key at
api.data.gov and paste it in Settings → Food search.

## Checks

```bash
npm run typecheck
npm run lint
npm test
```

Tests cover the nutrition math and the API response mappers, and run every repository's real SQL
(migrations, FTS search, recipes, backup round-trip…) against an in-memory SQLite.

### Testing the app like a user
`.claude/agents/app-tester.md` defines a Claude Code subagent that runs the app in a phone-sized browser, logs meals,
checks the numbers and reports bugs, missing foods and UI problems. In Claude Code, ask: "use the app-tester agent".
It uses the web build, which exists only for testing. To open that build yourself:

```bash
node scripts/app-test/serve.mjs
```

## Layout

```
src/app/            Expo Router screens: (tabs) Today / Progress / Settings; add-food, scan, custom-food,
                    recipe, my-foods, onboarding
src/domain/         Pure logic: energy/targets, nutrition, units, recipes, diet filter, reminders, csv, dates,
                    dish estimator, fuzzy search, amount parsing
src/data/db/        SQLite migrations (PRAGMA user_version) + bundled-food seeding
src/data/repos/     Data access: profile, foods (FTS), logs, body (water/weight/measurements/photos),
                    recipes, settings, backup
src/data/seed/      Bundled food dataset (+ extraFoods.json from the CSV import script)
src/services/       Open Food Facts / USDA clients, photos, reminders, app lock, backup files
src/state/          Profile & settings contexts, app-lock gate
src/ui/             Theme (light/dark), shared components, badges
scripts/            import-foods-csv.mjs; app-test/ (web build server + phone driver for the app-tester agent)
```
