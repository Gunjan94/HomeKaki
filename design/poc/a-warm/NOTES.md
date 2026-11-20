# Direction A · Warm — notes

**Open:** `index.html` (self-contained; works from `file://`). Tabs: Design system · Screens · Journeys.
Deep link to any journey step: `index.html#play-3-6` (journey 3, step 6).

## Rationale
- **Warm, not cute.** The base is a warm "Sand" neutral ramp (bg `#F7F2EB`, text `#241F1A`) rather than grey. That warmth comes from the materials, so the UI can stay plain and grown-up: white cards, soft warm-tinted shadows, 16–24 radius.
- **One confident primary.** Deep teal `#136B62` (6.4:1 on white) is used for every primary action and the "Now" hero. Coral `#DC6A47` is kept for highlights, avatars, the tap ring and badges. Plum marks care/Ah Ma and amber marks money. Danger red is used only for real emergencies (SOS, 995, out-of-range BP).
- **Duotone icon tiles.** There are ~70 inline 24 px stroke icons (1.75 stroke, 16 % fill), each sitting in a tinted tile in its domain colour. You can scan by colour before you read anything.
- **Role-based IA, less clutter.** Helper: Today · Shopping · Ask · Me. Family: Home · Plan · Care · Household. Viewer (Ah Ma): one extra-large screen. Children: Ethan's own view. There is no "More" tab; SOS sits in every helper header. Each role sees at most four tabs, and each row has one obvious action.
- **Helper first.** Siti's Today has one Now card with one big "Selesai" button. The timeline below only shows what is left; done rows collapse into "5 selesai". Every message carries "Translated from …" with "See original", so no one has to work in a second language.
- **Type.** Noto Sans plus Noto script fallbacks (SC, Tamil, Sinhala, Myanmar, Khmer, Devanagari), so every locale shares the same metrics. Scale: Display 34 → Caption 13. Helper headlines are +1 pt; the Viewer uses a 24 pt minimum. Times and money use tabular figures.

## Key interactions & motion (ease `cubic-bezier(.2,.8,.2,1)`)
- **Check-off:** the tick pops (500 ms), then after a 500 ms beat the row collapses (550 ms) into the "done" group, and a dark toast offers *Urungkan* (Undo).
- **Sheets** slide up in 380 ms over a 38 % warm scrim. Can't-do, Need item, BP entry, Help now, substitution and the answer sheet are all ≤ 5 fields.
- **Push** drops in from the top with a blur (500 ms) and is tappable straight into the right sheet.
- **Tap ring** (journey player only): a pulsing coral ring sits on the next target. Tapping the target advances the story; Back replays from a clean seed; ←/→ keys work too. The persona switches automatically.
- `prefers-reduced-motion` turns all of the motion above into instant changes and stops the ring pulsing.

## What changes in the RN app
1. `src/core/theme/tokens.ts` → values in `tokens.json › app` (same keys, plus `radius.xs/xl/xxl` and `fontSize.callout/headline/title1`). Primary moves from terracotta to teal; terracotta becomes the coral accent.
2. Navigation: role-based tab sets (as above), remove the More tab, and put SOS in the helper header component.
3. Icons: port the inline SVG set to `react-native-svg` components (`<Icon name tone />` plus `<IconTile>`).
4. New shared components: NowCard, TimelineRow (with collapse), NeedsYouCard (translated, with actions), Sheet (≤ 5 fields), Chip, ProgressRing, WalletHero.
5. Elevation: `tokens.json › elevation.*.rn` gives iOS shadow and Android elevation pairs.

## Known gaps
- Journeys 1, 5, 6 and 7 are storyboards, not clickable. Only 2, 3 and 4 are fully interactive.
- Plan › Week/Library, Care › Ethan/Mochi detail tabs and Household sub-pages are mostly static.
- Chinese is shown on Wei Jie's Home and Ah Ma's Viewer only. Helper frames switch between Bahasa Indonesia and English. Other locales appear only in the type sampler. None of the translations have been reviewed by native speakers.
- Dark mode and a tablet layout are not designed.
