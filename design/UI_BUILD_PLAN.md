# UI rebuild to Direction A: build plan

## Sources of truth
- `design/poc/a-warm/index.html`: open it, or read its HTML and CSS.
- `design/poc/a-warm/tokens.json`
- `design/poc/a-warm/NOTES.md`
- `design/BRIEF.md`: the screen structure.

## Rules
- Follow `docs/ARCHITECTURE.md`: folder ownership, every string in all 10 locales, no hard-coded strings, tests.
- **Expo Go only.** No new native modules. JS-only Expo Go-safe packages are allowed (for example `@expo-google-fonts/*`).
- **Never use `git stash`.** Commit only to your own branch. Never push.

## Phase 1: Core UI foundation
One agent, branch `ui-core`. It owns:
- `src/core/**`
- `src/app/_layout.tsx`
- `src/app/(tabs)/**`
- `package.json`
- the smoke test

### 1. Tokens
Rewrite `src/core/theme/tokens.ts` from `tokens.json`. Include:
- the `app` keys
- the neutral, teal and coral ramps
- semantic tints: success, warning, danger, info, care (plum), money (amber)
- a type scale: size, line height and weight for each style
- elevation 1–3, as RN shadow + elevation pairs
- motion timings
- `helperMinTouch`

Keep the old export names working so the features still compile.

### 2. Fonts
- Bundle Noto Sans in weights 400, 500, 600 and 700 with `@expo-google-fonts/noto-sans` and `expo-font`. Load them in the root layout behind the splash screen.
- For CJK, Tamil, Sinhala, Myanmar, Khmer and Devanagari, rely on the system fonts; bundling them would be too large. Document this.
- `AppText` takes a `variant` and a `weight`. Variants: display, title1, title, headline, body, callout, caption.
- Times and money use tabular numbers.

### 3. Icons
- Port direction A's inline SVG icons into `src/core/ui/icons/` as `react-native-svg` components.
- `<Icon name size color />`, with the names as a typed union.
- `<IconTile name tone size />`, where tone is one of teal, coral, plum, amber, sky, sand or danger.
- No emoji as UI icons anywhere in core.

### 4. Components
Rebuild or add these in `src/core/ui` to match direction A. Each one needs tests. Keep existing props compatible; if that isn't possible, fix the callers.
- Screen: large title, optional back, SOS pill in the header, safe areas, scrolling
- Button: primary, secondary, ghost and danger; sizes md and lg; with icon and loading states
- Card: elevation levels
- ListRow: inset grouped, with a leading IconTile, title, subtitle, and a trailing chevron, value or action
- Section header with a count
- Chip and StatusPill
- SegmentedControl
- Sheet: a Modal bottom sheet with scrim, title and close button
- Toast: with an Undo action
- EmptyState
- ProgressRing (SVG)
- NowCard
- TimelineRow: a check with a collapse animation (reanimated)
- NeedsYouCard: translated body, plus actions
- WalletHero
- Avatar
- TranslatedText, restyled to show "Translated from … · See original"

### 5. Navigation by role
Done in `src/app/(tabs)/_layout.tsx`, using one `Tabs` with a custom tab bar: icon plus label, with a pill behind the selected tab. Hide tabs per role with `href: null`.

| Role | Tabs |
|---|---|
| Helper | index (Today) · shopping · ask · me |
| Owner, co-employer, family | home · plan · care · household |
| Viewer | `viewer` only, with no tab bar |

- The landing tab depends on the role.
- **Remove the More tab.** Every link that was in More must be reachable from Me (helper) or Household (family). All existing stack routes keep working.
- Each tab file is a thin wrapper that shows the owning feature's screen, or the existing screen until the restyle is done.

Who owns each tab's content:

| Tab | Owner |
|---|---|
| Today | tasks |
| Shopping | shopping |
| Ask | tasks (requests) |
| Me | household-settings |
| Home | new feature `src/features/home` |
| Plan | tasks + culture |
| Care | care-hub |
| Household | household-settings |
| Viewer | care-elderly / help |

### 6. Inbox contract
Add `src/core/inbox/` for the family Home "Needs you" list. It works like `core/today`:
- Each item has:
  - an `id`
  - a `kind`: approval, request, alert, substitution or restProposal
  - an `urgency`
  - a `title` and `body`
  - `authorLang`
  - `createdAt`
  - `persona`
  - `actions[]` (label key + handler)
- `useAllInboxItems()` merges the sources from `features/<f>/inbox.ts`.
- Phase 1 may stub these sources as empty. The feature agents fill them in.

### 7. Journey player
Build this in `src/core/journey/`.
- A journey is defined in data:
  - an id, title, personas and length in minutes
  - its steps. Each step has a persona (member id), a route, a narration key, an optional target id and an optional setup.
- `JourneyProvider` and a store.
- `<JourneyTarget id>` puts a pulsing coral ring around the element the current step targets. Tapping it moves to the next step.
- `StoryBar` overlay: step x/y, the person's avatar and name, the narration, Back, Next and Exit.
- A `JourneyPicker` screen at `/demo` replaces "View as". The DemoBanner opens it.
- Starting a journey resets the demo data, then runs the step setup.
- Phase 1 ships the player plus one sample journey. The 7 real journeys are Phase 3.

### 8. Web screenshots
- Make `npx expo export --platform web` (or `expo start --web`) work.
- Document in `scripts/screens.md` how to open each role's screens for screenshots.

### 9. Checks
- Update the smoke test: the role tabs render for all 5 roles, there is no More tab, and the viewer has no tab bar.
- Run tsc, lint, `npm test` and `expo export` for iOS and Android. All must pass.

## Phase 2: Restyle the feature screens
6 agents in parallel, each on a branch `ui-<name>`. Each agent:
- uses only the core components and rebuilds its screens to match direction A's frames
- fills in its `inbox.ts` source
- updates its tests
- adds JourneyTarget ids to the key tap targets

| Agent | Owns |
|---|---|
| **ui-tasks** | Helper Today: timeline, NowCard, folded "done" group.<br>Task detail: checklist plus the Can't do / Need help / Need item sheets.<br>Task form, as a sheet.<br>Plan tab: week, library, entry to culture.<br>Ask tab: request tiles and "My requests".<br>Inbox source: requests. |
| **ui-shopping** | Shopping list with balance chip and "Start shopping".<br>Store mode, pantry.<br>Petty cash with WalletHero.<br>Inbox sources: approvals, substitutions. |
| **ui-care-elderly** | Care hub tab: one card per person or pet.<br>Elderly screens: Overview / Schedule / Log / Profile segments, medicines, readings, appointments.<br>Viewer screen.<br>Inbox source: alerts. |
| **ui-care-child-pet** | Child and pet screens, using the same segment pattern.<br>Pick-up check-in, daily note. |
| **ui-household** | Family Home tab (`src/features/home`): greeting, Needs you, progress ring, care strip.<br>Household hub, Me tab.<br>Members, invite, onboarding, tour.<br>Settings, help, privacy, content/feedback. |
| **ui-rest-culture** | Rest screens (inside Me and Household): swap and leave sheets.<br>Culture packs and festival screens.<br>Inbox source: rest proposals. |

## Phase 3: Journeys
One agent, after the Phase 2 branches are merged.
- Build the 7 journeys from BRIEF.md as data, with narration in all 10 languages.
- Every step must work on the real screens.
- Each journey gets a test that walks every step: the route renders and the target exists.

## Phase 4: Review, fix, verify
- A fresh-context reviewer checks design and accessibility, comparing web screenshots against the concept.
- Fix what it finds.
- Run the full checks.
- Write `docs/UI_REPORT.md`.
