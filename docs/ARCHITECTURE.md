# HomeKaki — Architecture & Conventions

Read this before changing code. Expo SDK 58 · React Native 0.88 · React 19.3 · TypeScript 6 (strict).

## Commands (use Node 22 from nvm — the shell's `node`/`npm` may be aliased)
```
N=$HOME/.nvm/versions/node/v22.16.0/bin; export PATH="$N:$PATH" CI=1
$N/npx tsc --noEmit                    # typecheck
$N/npx expo lint                       # lint (must be 0 errors, 0 warnings)
$N/npm test                            # all tests (app + db)
$N/npm run test:app / test:db          # one project
$N/npx expo export --platform ios --output-dir ~/.aki/tmp/hk-export-<name>   # bundle check
```

## Layout
```
src/app/                 Expo Router routes ONLY (thin files re-exporting feature screens)
  (tabs)/                Today · Shopping · Care · More
  <feature>/             each feature owns its own route folder, e.g. src/app/tasks/[id].tsx
src/core/                shared foundation (owned by Lead — do not edit; request changes)
  ui/                    design system: AppText, Button, Card, Chip, ListRow, Screen, TextField,
                         SpeakButton, TranslatedText, Pill, Row, SectionHeader, EmptyState
  theme/tokens.ts        colors, spacing, radius, fontSize, minTouch
  i18n/                  i18next setup, 10 languages, resources registry (static requires)
  session/               household, members, roles, permissions (`can(role, action)`)
  data/                  createPersistedStore, newId, clock (now/todayKey/setClock)
  today/                 TodayItem type + registry merging every feature's useTodayItems()
  translate/             translateText + useTranslatedText + provider interface
  demo/                  demo household seed + "view as" screen
src/features/<feature>/  everything for one feature: domain/, store.ts, screens/, components/,
                         today.ts, section.tsx (care), locales/<lang>.json, __tests__/
supabase/migrations/     one SQL file per feature (timestamp-prefixed)
supabase/tests/          PGlite RLS tests (harness.ts provides as(user)/anon/admin)
```

## Rules
1. **Expo Go only.** No new native dependencies. Allowed libs are already installed (expo-* modules,
   zustand, @tanstack/react-query, zod, date-fns, i18next, react-native-svg). Need something else? Stop and report.
2. **Immutability.** Never mutate state or inputs; actions set new arrays/objects.
3. **Pure domain first.** Business rules (recurrence, balances, schedules) live in `domain/*.ts` as pure,
   unit-tested functions. Stores call them. Screens stay thin.
4. **Stores:** `createPersistedStore<Data, Actions>('<feature>', seed, actions)`. The seed is demo data
   generated relative to `now()` (so "today" always has content). Keys must be unique per feature.
5. **Permissions:** gate UI and actions with `can(role, action)` from `@/core/session/permissions`.
6. **i18n:** no hard-coded user-facing strings. Use `const { t } = useT('<namespace>')`. Fill
   `en.json`, `zh-Hans.json`, `id.json` for your namespace; other languages are filled by the content pass.
   User-written text is stored with its language (`{ text, lang }`) and shown with `<TranslatedText>`.
7. **Accessibility:** touch targets ≥ 48 (use core Button/ListRow), `accessibilityLabel` on icon-only
   controls, text via `AppText` (respects large-text mode).
8. **Validation:** validate user input with zod in the domain layer before it reaches a store.
9. **Integration points (only these shared files may be touched by features):**
   - `src/features/<f>/today.ts` → items on the Today screen
   - `src/features/care-*/section.tsx` → section on the Care tab
   - links to your routes from `src/features/household/screens/MoreScreen.tsx` (household feature owns it)
10. **Database:** each feature writes `supabase/migrations/<timestamp>_<feature>.sql` with RLS enabled
    on every table, using `is_member / is_family / is_employer / is_helper / has_role` from core, and a
    `supabase/tests/<feature>.test.ts` proving isolation between households and role limits.
11. **Tests:** jest + @testing-library/react-native. Domain ≥ 90 % covered, overall ≥ 80 %.
    Use `setClock()` for time-dependent tests and `resetAllStores()` in `beforeEach`.
12. **Done = ** typecheck, lint, all tests and the bundle check pass; conventional commit on your branch.
    **Never push.**

## Data & sync (MVP status)
The app currently runs **local-first in demo mode**: each feature's zustand store (persisted to
AsyncStorage) is the source of truth. The Supabase schema + RLS is built and tested in parallel so a
sync adapter can be added per store without changing screens.
