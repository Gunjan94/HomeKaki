# c-bold: Bold & Simple

## Rationale
- **Designed for Siti first.** It assumes a helper with limited English and works like Grab: every screen has one obvious action, actions are icon plus 1 to 3 words, and there are no sentences on buttons. The family screens use the same system in a calmer form, with tints instead of solid colour and tighter type.
- **Colour means category, everywhere.** Blue is tasks, green is shopping, rose is care, orange is money and violet is ask or rest. Red is kept for SOS and danger only. On solid colours, white text passes AA. Ink text on a tint is at least 6.4:1.
- **Less clutter through role-based navigation:**
  - Helper tabs: Today / Shopping / Ask / Me.
  - Family tabs: Home / Plan / Care / Household.
  - Viewer (Ah Ma): one large-type screen.
  - Every feature that used to live in the 12-tab app now sits inside one of these tabs.
- **Today is one timeline.** Tasks, medicines, pet feeds and pick-ups are merged and led by a single "Now" hero card. Finished items collapse into an "N done" row, so the list only shows what's left.
- **Calm SOS.** SOS is always a soft pill in the header. It turns solid red only on the Help-now screen and in the family "needs help now" alert.

## Key interactions
- **Check-off:**
  - Tapping the 52 pt tick fills it green (250 ms), strikes through the title and tints the row green.
  - The row then collapses into the "N done" summary (500 ms).
  - A dark toast appears ("Bagus! Selesai ✓").
  - The Now card moves on to the next due item.
- **Overdue:** the Now card shows a "Late 1 h 41 m" pill. The family is told once, in "Needs you" with a one-tap "Remind Siti". This is not repeated as push spam.
- **Sheets, not forms:** Need item, Can't do (reason required, one tap), BP steppers (no keyboard), substitute question and log spending. They slide up in 320 ms with `cubic-bezier(.2,.8,.2,1)` over a 45% scrim.
- **Store mode:** a full-screen green header shows the shop name and an "N left" counter. It lists only that shop's items, each with a 48 pt tick box. "Tidak ada" (not here) sends a pre-written question to the family, and the answer appears under the item in the helper's language.
- **Translation:** content is always shown in the reader's language, with a small "Translated from …" tag (globe icon).
- **Push banners:** they slide in from the top and dismiss themselves after 2.8 s.
- **Journey player:** it highlights the tap target with a pulsing amber ring and a "TAP" tag. A wrong tap shakes the ring. When the step's persona changes, a full-screen persona card fades in for about 1 s. You can deep-link with `#journeys&journey=3&step=6`.

## What changes in the RN app
1. **Navigation:** replace the single 12-tab navigator with role-based navigators (`HelperTabs`, `FamilyTabs`, `ViewerStack`), chosen from `member.role`. Move secondary features into stacks under those tabs.
2. **Icons:** replace the emoji tab and tile icons with `lucide-react-native`. All icons in the prototype are Lucide-compatible: 24 px grid, 2 px stroke.
3. **Tokens:** extend `src/core/theme/tokens.ts` from `tokens.json`. Add `category`, `neutral`, `type`, `elevation` and `touch`. Change `primary` from terracotta to tasks-blue.
4. **Components:**
   - `CategoryTile`, `NowCard`, `TimelineRow` (tick, overdue and done states, plus a collapsed-done row) and `BottomSheet` (`@gorhom/bottom-sheet`).
   - `NeedsYouItem` with inline one-tap actions.
   - `TranslatedTag`, `SOSPill`.
   - Everything takes a `category` prop for colour.
5. **Data:** add a `timeline` selector that merges tasks, care doses, pet feeds and child pick-ups into a single sorted list, and a `needsYou` selector that ranks approvals, requests and alerts by urgency.
6. **Shopping:** add store mode (filtered by store, with a remaining counter) and pantry levels (full / low / out). An item set to "out" is added to the list automatically.
7. **Viewer:** a separate large-type stack (72 to 96 pt targets) and a single primary action ("Call family").
