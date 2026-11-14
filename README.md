# DietTracker

A local-first food, diet & calorie tracker for Android, built with Expo (React Native + TypeScript).
No sign-in: all data lives in SQLite on the phone. Optional cloud sync (Supabase) comes later.

See **[docs/PLAN.md](docs/PLAN.md)** for the full 30-feature roadmap.

## What works today (Phase 0 + first part of Phase 1)

- Onboarding without an account: profile, activity, goal, diet, allergies
- Personalised targets: BMR (Mifflin-St Jeor), TDEE, calories, protein/carbs/fat/fiber
  (defaults: vegetarian, metric, fat loss + muscle gain with high protein)
- Food search over ~46 common vegetarian Indian foods (by name or alias: "arhar", "chawal", "kela"…)
- Logging by meal with Indian units (roti, katori, piece, plate, glass, tbsp…), edit / delete /
  duplicate, "copy previous day", favorites and recents
- Custom foods (per serving or per 100 g)
- Today dashboard: calories remaining, macro bars, meal breakdown, water tracking with undo
- Progress: weigh-ins, BMI (Asian cut-offs), trend chart, history
- Settings: edit profile/goals, water goal, JSON export, delete all data

> The starter food values are approximate typical values. They will be replaced by the full
> bundled INDB/IFCT dataset plus Open Food Facts and USDA lookups (see the plan).

## Run it

```bash
npm install
npm start          # then press "a" for an Android emulator/device
```

Expo Go works for now (only bundled Expo modules are used). Later phases add native modules
(Health Connect etc.) and will need a development build: `npx eas-cli@latest build --profile development --platform android`.

## Checks

```bash
npm run typecheck
npm run lint
npm test
```

Tests cover the nutrition math and run every repository's real SQL against an in-memory SQLite.

## Layout

```
src/app/           Expo Router screens (tabs: Today, Progress, Settings; modals: add-food, custom-food)
src/domain/        Pure logic: energy/targets, nutrition scaling, units, dates
src/data/db/       SQLite schema + migrations (PRAGMA user_version)
src/data/repos/    Data access (profile, foods, logs, water/weight, backup)
src/data/seed/     Starter food dataset
src/state/         Profile context
src/ui/            Theme (light/dark) and shared components
```
