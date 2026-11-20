# HomeKaki — Production UI concept brief

## Why we are redoing the UI
User verdict on the current build: *"looks immature, like a mock-up, not a PROD version"* and *"confusing — so many things in one place, not well structured."*

Root causes in the current app (`src/app`, `src/core/ui`, `src/core/theme/tokens.ts`):
- Emoji used as icons in tabs and buttons; default system look; flat terracotta/cream palette; no type scale or elevation system.
- One navigation for everyone: Today / Shopping / Care / More. Today mixes tasks, requests, care, rest and culture items. **More** is a dumping ground with 15+ links.
- Dense screens: many cards of equal weight, no primary action, long forms.

## The product (unchanged)
A Singapore household app shared by a family and their live-in domestic helper. Roles:
- **O** owner (Mei Ling)
- **C** co-employer (Wei Jie, reads 中文)
- **F** family (Ethan, teen son)
- **V** viewer (Ah Ma, elderly, large text, 中文)
- **H** helper (Siti, reads Bahasa Indonesia; limited English)

Features (all exist in code):
- **Tasks:** recurring tasks with checklists; helper answers Done / Can't do / Need help / Need item.
- **Requests:** helper → family.
- **Groceries:** list by category, store mode, pantry levels.
- **Petty cash:** top-up, spend with receipt, approval.
- **Care:**
  - elderly: meds Given, readings, appointments, wellbeing, "Needs help now"
  - child: timetable, pick-up check-in, baby log, school items, daily note
  - pet: feeding, walks, grooming, vet, health note
- **Rest:** rest days, swaps, leave.
- **Culture packs:** CNY, Raya, Deepavali, Christmas.
- **Help / 🆘:** 999 / 995, MOM, NGOs, embassy.
- **Private helper notes.**
- **10 UI languages.**

Seed data to use for realistic content:
- `src/core/demo/household-seed.ts`
- `src/features/*/seed.ts`
- `src/features/tasks/demo-seed.ts`

## Required information architecture (all three directions use this)
Navigation is **role-based**. Each role gets at most 4 tabs; nothing goes in a "More" dumping ground.

**Helper (Siti):** her day, simple, big targets.
1. **Today:** a timeline grouped by Morning / Afternoon / Evening, one row per thing to do, whatever its source (task, medicine, pet feed, pick-up). One primary action per row (✓). A "Now / Next" hero card on top.
2. **Shopping:** list + "Start shopping" (store mode) + petty-cash balance chip.
3. **Ask:** quick requests (big tiles) + status of past requests.
4. **Me:** rest days and leave, my private notes, language, help numbers, privacy.

A persistent, calm 🆘 button sits in the header on every screen (not a red banner).

**Family (Mei Ling / Wei Jie / Ethan):** oversight, not doing.
1. **Home:** at-a-glance status.
   - "Needs you" inbox: approvals, requests, alerts, sorted by urgency.
   - Today's progress ring.
   - Care status strip: Ah Ma · Ethan · Dog.
2. **Plan:** tasks and the week view, the task library, culture packs.
3. **Care:** one card per person or pet. Inside each: Overview / Schedule / Log / Profile segmented tabs.
4. **Household:**
   - People and invites
   - Rest days and leave
   - Money (petty cash)
   - Settings
   - Privacy

**Viewer (Ah Ma):** a single screen, extra-large: today's medicines given? (✓ / ✗), "Call family", and the 🆘 button.

Progressive disclosure: secondary actions go in sheets or overflow; forms are bottom sheets with at most 5 fields visible; empty states have an illustration-style icon and one CTA.

## Visual quality bar ("production", not "mock-up")
- **Icons:** a real vector icon set, drawn as inline SVG in Lucide/Phosphor style with consistent stroke and size. **No emoji as UI icons.** Emoji may appear only inside user content.
- **Typography:** a defined type scale (display / title / headline / body / caption) and a weight scale. The font must cover Latin, CJK, Tamil, Sinhala, Burmese, Khmer and Devanagari: use Noto Sans plus its script families, or the system UI font with Noto fallbacks.
- **Spacing:** a 4/8-pt spacing grid.
- **Shape and depth:** a consistent radius scale; 2–3 elevation levels.
- **Colour:** a primary colour plus neutrals (10-step), and semantic success/warning/danger/info colours with soft tints. Contrast must be at least 4.5:1 for text.
- **Native feel:**
  - iOS-quality navigation bars with large titles
  - a bottom tab bar with a selected state
  - status-bar safe areas
  - list rows with leading icon tiles, trailing chevron or action
  - segmented controls, bottom sheets, toasts
- **Motion:** described in notes (for example, check-off animates and the row collapses). Optional CSS transitions in the prototype.
- **Touch targets:** at least 48 pt. The helper UI favours icon + short label, over sentences.
- **Benchmark:** Grab, DBS digibank, Apple Health, Todoist, Headspace-calm.

## Journey-based demo (must be shown in the prototype)
The demo opens on a **Journey picker**: a card per journey with persona avatar, title and duration ("2 min").

In a journey, a slim **story bar** sits above the phone:
- the step "3 / 6"
- the current persona
- a one-line narration
- Back / Next

The prototype switches persona automatically and highlights the element to tap (pulsing ring). Each journey starts from a clean seed.

Journeys:
1. **Setting up the home:** Mei Ling creates the household and invites Siti.
2. **Siti's first morning:** tour in Bahasa Indonesia → Today → Done → "Need item" → "Can't do" with reason.
3. **The grocery run:** low pantry item → list → store mode → substitute question → Mei Ling answers → spend + receipt → approval.
4. **Caring for Ah Ma:** med Given → missed-dose alert → BP out of range → "Needs help now" → 995.
5. **Ethan's school day:** timetable → pick-up check-in → parents notified → daily note.
6. **The dog:** fed → health note → family alert.
7. **Rest day & festivals:** Siti proposes a swap → Mei Ling approves → CNY spring-clean pack adds tasks.

## Deliverable for each direction
Write `design/poc/<direction>/index.html`. Requirements:
- **Self-contained:** inline CSS/JS/SVG. Google Fonts CDN links are allowed. No build step; it must open from a file:// URL.
- **Three views, switchable by top-level tabs:**
  1. **Design system:** colour tokens, type scale, spacing, radius, elevation, icon set (at least 24 icons), and components (buttons, list row, card, chip, segmented control, input, bottom sheet, toast, tab bar, header with 🆘, empty state).
  2. **Screens:** iPhone-size frames (393×852) side by side. The required screens are listed below.
  3. **Journeys:** the journey picker, plus a working clickable player for **journeys 2, 3 and 4** at minimum (fully clickable steps). Journeys 1, 5, 6 and 7 may be storyboard-only (static frames with captions).
- **Required screens:**
  1. Helper Today
  2. Task detail with checklist
  3. Store mode
  4. Ask (requests)
  5. Helper "Me"
  6. Family Home (Needs-you inbox)
  7. Care: Ah Ma overview
  8. Care: medicines
  9. Petty cash
  10. Viewer (Ah Ma) single screen
  11. 🆘 Help
  12. Journey picker
- **Language toggle:** show at least the Helper Today screen in Bahasa Indonesia, and one family screen in 简体中文. This proves the type scale handles other scripts.
- **Tokens file:** `design/poc/<direction>/tokens.json` with colours, type, spacing, radius and elevation, ready to map onto `src/core/theme/tokens.ts`.
- **Notes:** `design/poc/<direction>/NOTES.md`, at most 1 page: rationale, key interactions, and what changes in the RN app.
