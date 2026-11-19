# HomeKaki — Overnight Build Report

_Branch `build/mvp` (local, not pushed) · generated 2026-11-20 (SGT) at commit 3605ee4_

## TL;DR
All 80 MVP features from `docs/FEATURES.md` are built on local branch `build/mvp`. 11 of them have limitations listed below. Elderly, child and pet care are included. Salary and compliance are left out as you asked. Type-check, lint, **1137 tests** (95.7% statement coverage, including RLS tests for all 11 migrations) and iOS + Android bundle exports are all green. Fresh-context reviewers checked every area. All HIGH findings are fixed and re-verified. **Nothing has been pushed.** The app runs local-first in demo mode. Real sign-in, server sync and free-text translation need a Supabase project, which is the next step.

## How to try it (Expo Go)
```
cd HomeKaki
N=$HOME/.nvm/versions/node/v22.16.0/bin; export PATH="$N:$PATH"
$N/npx expo start          # scan the QR with Expo Go (iOS camera / Android Expo Go app)
```
The app opens in **demo mode** (Tan Family, HDB, Chinese; Ah Ma, Ethan, a dog; helper Siti).
Tap the orange **Demo banner → View as** to switch between Mei Ling (owner), Wei Jie (co-employer, 中文),
Ethan (family), Ah Ma (viewer, large text, 中文) and **Siti (helper, Bahasa Indonesia)**. "Reset demo data" re-seeds.

## Verification (real tool output)
| Check | Result |
|---|---|
| `tsc --noEmit` (strict) | ✅ clean |
| `expo lint --max-warnings 0` | ✅ 0 errors / 0 warnings |
| `npm test` (jest-expo + PGlite) | ✅ **106 suites / 1137 tests pass**: 95 app suites, 11 database/RLS suites (one per migration) |
| Coverage (threshold 80%) | statements 95.7% · branches 89.1% · functions 93.2% · lines 96.9% |
| `expo export` iOS | ✅ Hermes bundle 5.8 MB |
| `expo export` Android | ✅ Hermes bundle 6.1 MB |
| Smoke test | every tab × 5 roles renders; helper and owner Today pull from ≥3 features |
| Secrets scan (src, supabase, app.json) | ✅ no keys or tokens |

## Feature status (MVP IDs from docs/FEATURES.md)
| Area | IDs | Status | Notes |
|---|---|---|---|
| A. Onboarding & household | A1 | ⚠️ Built, limited | Demo sign-in only; real Apple/Google/email/OTP needs a Supabase project + keys |
|  | A2 | ✅ Built · tested | 3-step onboarding: members, kids, elderly, pets, home type, cultures |
|  | A3 | ✅ Built · tested | Starter weekly schedule from profile |
|  | A4 | ⚠️ Built, limited | Invite link + QR shown + WhatsApp share; no in-app QR scanner |
|  | A5 | ✅ Built · tested | Per-member language, changeable in Settings |
|  | A6 | ✅ Built · tested | Picture tour in her language with 🔊 read-aloud (TTS) |
| B. Tasks | B1–B10, B12 | ✅ Built · tested | 215 templates (B2); proof photo, comments, nudges, conflict hint, rest-day aware |
|  | B11 | ⚠️ Built, limited | Week view; reschedule via day buttons, not drag |
| C. Helper requests | C1–C3 | ✅ Built · tested | Convert request → task / grocery / petty-cash in one tap |
| D. Groceries | D1–D7 | ✅ Built · tested | 164-item curated dictionary; store mode; pantry Full/Low/Out |
| E. Money | E1–E3 | ✅ Built · tested | Petty-cash wallet, receipt photo (local), approvals, monthly summary |
| F. Rest & leave | F1, F4, F5 | ✅ Built · tested | Rest pattern, swaps with chain + swap-back handling, leave records |
| I. Culture packs | I1–I5 | ✅ Built · tested | Chinese, Malay/Muslim, Indian/Hindu, Christian; editable, mixable |
|  | I7 | ⚠️ Built, limited | Festival data 2026–27; some lunar/Islamic dates flagged approximate |
| J. Language & a11y | J1 | ⚠️ Built, limited | 10 languages, key parity test; 7 not native-reviewed |
|  | J2 | ⚠️ Built, limited | Translate / Show original UI wired; no MT provider configured |
|  | J3 | ⚠️ Built, limited | 🔊 on task detail, tour, notes; not yet on every note |
|  | J4 | ⚠️ Built, limited | Icons, big targets, font scaling; system fonts (Noto not bundled) |
|  | J5 | ✅ Built · tested | "Translation unclear" flag → owner review queue |
|  | J6 | ✅ Built · tested | Viewer large-text mode (Ah Ma) |
| K. Notifications & offline | K1 | ⚠️ Built, limited | Local notifications, bundled, quiet hours, rest-day silence; no remote push |
|  | K2 | ⚠️ Built, limited | Offline outbox queue; no server sync yet |
| L. Safety | L1–L3 | ✅ Built · tested | 🆘 on every screen; numbers by nationality; address card; no-tracking statement |
| M. Elderly care | ME1–ME9 | ✅ Built · tested | Meds with Given + missed-dose alerts, readings + ranges, appointments, wellbeing, Needs-help-now |
| M. Child care | MC1–MC9 | ✅ Built · tested | Timetable → tasks, pick-up check-in vs allow-list, baby log, school items, daily note |
| M. Pet care | MP1–MP7 | ✅ Built · tested | Feeding, walks/litter, grooming, vet/licence, supplies → list, health note alerts |
| O. Privacy & platform | O1 | ⚠️ Built, limited | RLS on all tables, tested in PGlite; not deployed to a Singapore project yet |
|  | O2–O4 | ✅ Built · tested | Export (redacted to me) / delete account; private helper notes; leave export on exit |

**Totals: 80 MVP items. 69 are fully built and tested. 11 are built with the limitations listed in the Notes column.** Nothing in MVP is missing. Not in MVP (as planned): G salary, H compliance, F2/F3, and the v1.1/v2 items.

## Reviews
Five fresh-context reviewers checked the build: code review of tasks+shopping, household/help/content, care, and rest/culture/core, plus a security review of the migrations.
- **First pass:** 1 APPROVE, 3 WARNING (7 HIGH findings) and a security review with 0 CRITICAL / 0 HIGH / 5 MEDIUM.
- **Fixes:** 5 fixer agents fixed the findings test-first, each on its own branch, and the branches were merged.
- **Re-review (fresh context):** 40 HIGH/MEDIUM findings checked. **37 are verified fixed and 2 partly fixed.** Both partly fixed items were completed by the swap-back fix in `3605ee4`. **1 was deliberately not fixed:** an empty "collected by" on a child pick-up means the carer collected the child herself. **Confirmed as product policy by Gunjan on 2026-11-20.**
- **New HIGH found by the re-review:** swapping a rest day back to its original day lost the rest day. It is now fixed, with a regression test.
- **Open LOW follow-ups:**
  - Some task actions (skip, reschedule, comment) have no store-level role guard; the UI already gates them.
  - `createHousehold` has no store-level guard; the UI is gated.
  - Delete confirmation uses `Alert`, which does nothing on web. Only iOS and Android are targeted.
  - tasks imports two helpers from shopping (feature coupling).
  - Photo columns expect upload paths, so the future sync layer must upload photos first.
  - Migrations were edited in place. That is fine because nothing is deployed yet.
- Reports are kept in `~/.aki/tmp/hk/review-*.txt` and `rereview-high.txt`.

## Pending / known limitations
Honest list. Each item below is either v1.1 by plan or a gap in this MVP build.

**Not built, by plan (v1.1 / v2 in FEATURES.md)**
- G Salary (G1–G5) and H Compliance (H1–H4): optional, v1.1 as agreed.
- F2/F3 rest-day meter and the "no non-compensated rest day" warning: v1.1 (a placeholder card is shown).
- B13, B14, D8, E4, F6, I6, K3, N1, N2 (v1.1). A7, A8, O5, O6 (v2).

**MVP items built with limitations**
- **A1 sign-in:** demo sign-in only. Apple, Google, email and phone OTP need a Supabase project plus provider keys.
- **A4 QR invite:** the QR is shown and the link can be shared. Scanning is not built because expo-camera is not added; the app sticks to Expo Go-safe dependencies.
- **J2 translate free text:** the UI is wired (Translate / Show original on comments, notes and requests) and tested, but no machine-translation provider is configured, so free text stays in the author's language. Template tasks, grocery names and culture packs are pre-translated. A provider needs to go behind `setTranslationProvider` (for example a Supabase Edge Function calling an MT API).
- **J3 read-aloud:** the 🔊 button is on task detail, the helper tour, private notes and the privacy screen. It is not yet on every comment or care note.
- **J4 fonts:** uses system fonts with font scaling. Noto fonts are not bundled. Modern iOS and Android ship Burmese, Khmer, Sinhala and Tamil system fonts.
- **J1 translations:** tl, my, ms, ta, si, hi and km were machine-written by agents. They need native-speaker review before launch.
- **K1 notifications:** local notifications only, with quiet hours and rest-day silence. Remote push needs EAS and a push service.
- **K2 offline:** an outbox queue is built. Nothing syncs to Supabase yet; the app runs local-first in demo mode.
- **O1 hosting / RLS:** RLS migrations are written and tested in PGlite. They have not been deployed to a Singapore Supabase project yet.
- **B11:** reschedule uses day buttons in week view, not drag and drop.
- **Dates and times:** typed as text fields (validated). There is no native date picker yet.
- **Photos:** stored only on the device, at local URIs. No upload yet.
- **I7 festival dates:** data covers 2026–27. Lunar and Islamic dates marked "approximate" need checking against MUIS and the official calendars.
- **Verification:** no iOS/Android simulator was available. The app was checked with jest (unit, screen and RLS tests), tsc, eslint, and `expo export` bundles for iOS and Android. A first manual pass in Expo Go is still needed.

## Next steps
1. Run it in Expo Go (steps above) and try each role. Start with Siti's Today and Mei Ling's More tab.
2. Approve pushing `build/mvp` (and 2 unpushed doc commits on `main`) to GitHub.
3. ~~Decide the pick-up policy~~ Confirmed: an empty "collected by" means the carer who checked in collected the child herself.
4. Create a Supabase project in Singapore. Then: apply the migrations, wire auth and sync, and add an MT provider for J2.
5. Get native-speaker review of the translations (tl, my, ms, ta, si, hi, km) and check the approximate festival dates.
6. Native additions that need a dev build (EAS): QR scanner, date picker, remote push, photo upload.
7. v1.1: G salary, H compliance, F2/F3 rest-day meter.
