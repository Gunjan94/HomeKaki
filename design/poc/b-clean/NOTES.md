# b-clean · Clean & Calm — notes

**Open:** `index.html` (self-contained, works from file://). Three views: Design system · Screens · Journeys. Deep link example: `#journeys/j3/9`.

## Rationale
- **Calm by default.** Neutral cool greys, one trusted indigo (`#3446CB`) for actions and selection. Green, amber, red and blue appear **only** to show status (done, due soon or waiting, overdue or alert, info or translated), so a red element always means something.
- **iOS-native structure.** Large titles, inset grouped lists, hairline separators, 48 px+ targets (64 px rows on helper screens). Dense but airy: one primary action per card.
- **Role-based IA, as in the brief.** Family: Home · Plan · Care · Household. Helper: Today · Shopping · Me. Viewer: one screen. Each role has at most 4 tabs and there is no "More" tab. SOS sits in the header on every helper and viewer screen, not in a tab.
- **Two hero patterns carry the app.** The helper's **Now / Next** card and the family's **Needs you** inbox. Everything else is one tap below them.

## Key interactions shown
- **Check-off:** the ring fills green (200 ms), then the row collapses into the "N done" line (450 ms). A toast confirms.
- **Sheets** slide up (320 ms) for Need item, Can't do, Not here → ask family, Record spend and BP entry.
- **Now / Next turns red when overdue.** It shows a "TERLEWAT" label and the scheduled time. Out-of-range readings show the family limit and no medical advice.
- **Translation:** each message carries a "Translated from Bahasa Indonesia · Show original" line. Quick answers are one tap and reach the helper in her language.
- **Journey player:** story bar (step, persona, narration, Back/Next, progress), a pulsing ring on the tap target, a "Now viewing as" overlay when the persona changes, an end card, and ← → keys.

## What changes in the RN app
1. Replace `src/core/theme/tokens.ts` values with `tokens.json → mapToTokensTs`, and add tints, fills and line heights.
2. An `Icon` component on `lucide-react-native` (24 px, stroke 1.75). The inline set here matches Lucide names.
3. `RoleTabs` that build the navigator per role (family / helper / viewer).
4. A **Today timeline** aggregator that merges tasks, meds, child pick-ups and pet feeds into one sorted list with Now/Next selection.
5. A **Needs-you** selector that sorts alerts, questions, approvals and swap requests by severity.
6. `GroupedList` / `Row` primitives (lead tile, title, sub, value, chip, chevron). `BottomSheet`, `Toast`, `Chip`, `Stepper`.
7. A persistent header `SosButton` and a large-type `ViewerScreen`.

## Known gaps
- Journeys 1, 5, 6 and 7 are storyboards (4 frames each). Only 2, 3 and 4 are clickable.
- Care-recipient Log and Profile tabs are present but not built out. Plan → Task library and Festivals are partial.
- Some family-side strings are English-only. Helper screens are fully in Bahasa Indonesia and English. The viewer and Wei Jie screens are in 中文.
- Swipe gestures are not shown. Motion is a CSS approximation of native springs.
- On short viewports, some sheet buttons sit below the fold and need a page scroll.
- Fonts load from Google Fonts. Offline, scripts fall back to system fonts.
