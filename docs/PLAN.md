# Implementation Plan — HomeKaki

_Status: Draft for approval · 2026-11-19_

## 0. Is it worth building? (honest take)

**Yes, but only with a clear wedge.** At least five SG apps already do tasks, grocery
lists and salary records ([PRD §3](PRD.md#3-competitive-landscape-nov-2026)). A sixth
generic one would fail. Households switch only if they get something nobody else offers:

| Wedge | Why households care | Why competitors don't have it |
|---|---|---|
| **Helper actually understands every instruction** (her language + pictures + audio, 2-way) | #1 source of friction in SG homes | Most support 4–5 langs, one-way, text only |
| **Whole family in one group** (not one "admin") | Grandma, spouse, kids all give instructions | Single-employer model |
| **Knows your culture** (festivals, diet, prayer, customs) | CNY / Deepavali / Raya prep is the busiest, most stressful time | None |
| **Fair to the helper** (rest days respected, no tracking, her own requests) | Helpers recommend apps to each other | Mostly employer-side tools |

The helper is the daily user. **If she loves it, the family keeps it.** Every design
decision is tested against: *can a helper who reads little English use this in 5 seconds?*

## 1. UX principles (non-negotiable)

1. **"Today" first.** The helper's home is one scrollable list of today's tasks with large
   icons, time, and who asked. One tap = done. No menus to dig through.
2. **Picture + words + sound.** Every task has an icon (or photo), text in her language,
   and a 🔊 button that reads it aloud.
3. **Templates over typing.** ~200 pre-built tasks ("Mop floor", "Iron school uniform",
   "Buy rice 5 kg") are **professionally translated once** into all languages. That
   covers most daily instructions with perfect translations. Machine translation is used
   only for free-text, always with "show original".
4. **3-minute setup.** Owner picks household type (members, kids, elderly, pets, culture)
   → app proposes a starter weekly schedule they can edit. No blank screens.
5. **Ask, don't block.** The helper can always reply "Can't do / Need help / Need item"
   with a reason. Requests reach the family instantly.
6. **Calm notifications.** Bundled, quiet hours respected, never on her rest day unless urgent.
7. **Accessible by default.** Large tap targets, dynamic type, Noto fonts for
   Burmese/Tamil/Sinhala/Khmer/CJK, works on a 5-year-old Android phone.

## 2. Scope (realistic for a solo builder)

### MVP: "Household runs on it" (target ~10–12 weeks part-time)
| # | Feature | Notes |
|---|---|---|
| M1 | Sign-in, household, invites (link/QR), roles | Owner, Co-employer, Family, Helper |
| M2 | Tasks: one-off + recurring, templates, icons, assignee, due time | Today / Week views |
| M3 | Task loop: Done ✓ / Can't do / Need help + optional photo, comments | Owner sees status live |
| M4 | Helper requests ("need groceries", "item low") → task or grocery item | Core "interactive" ask |
| M5 | Grocery list: categories, qty, shop, check-off in store, receipt photo + amount | |
| M6 | Petty cash: top-up, spends from receipts, running balance both sides see | |
| M7 | i18n UI (10 languages; quality order: EN, 简体中文, Bahasa Indonesia, Tagalog, Burmese, then MS/TA/SI/HI/KM) + tap-to-translate free text + TTS | Template library translated |
| M8 | Rest days & leave: weekly day, propose/approve, leave records; tasks paused on rest days | Compliance meter moved to v1.1 |
| M9 | **Care duties**: Elderly (medication, readings, appointments, "needs help now"), Child (timetable, pick-up check-in, baby log), Pet (feeding, walks, vet) | FEATURES §M |
| M11 | Culture Packs v1 in population order: **Chinese** (deepest), Malay/Muslim, Indian/Hindu, Christian; festival calendar + prep checklists, diet/altar rule cards | Editable templates |
| M12 | Push notifications, offline read + queued "Done" | |
| M13 | Help & emergency screen (999/995, MOM helpline, NGO contacts) | Helper-visible always |

### v1.1 "Delight" (after real household feedback)
**Optional Salary & Compliance module** (salary ledger + helper confirms, payslip PDF,
permit/passport/medical/insurance reminders, MOM rest-day meter) ·
voice notes with transcription + translation · meal planner · Ramadan & lunar
vegetarian-day modes · more Culture Packs (Sikh, Buddhist/Taoist, Eurasian) ·
helper's own festivals & prayer times · home-screen widget.

### v2 "Grow"
Multiple helpers per household · appreciation/thank-you notes (opt-in; no surveillance-style scoring) ·
analytics · freemium plan · agency/handover export (new helper onboarding pack).

### Deliberately NOT building
Hiring marketplace, actual salary payments, CCTV, location tracking of helper,
AI that acts without approval, productivity "scores" (damages trust; could breach norms).

## 3. Architecture (see [ADR-0001](adr/0001-tech-stack.md))

```
Expo (React Native + TypeScript, Expo Router)
  ├─ TanStack Query (server state) + Zustand (UI state) + Zod (validation)
  ├─ i18next (UI strings, 10 locales) + expo-speech (TTS)
  ├─ expo-notifications, expo-image-picker, expo-sqlite (offline cache/queue)
  └─ Supabase JS client
Supabase — Singapore region (PDPA)
  ├─ Postgres + Row-Level Security (household-scoped, role-based)
  ├─ Auth: phone OTP (helpers) + email/Apple/Google (employers)
  ├─ Storage: task photos, receipts (private buckets, signed URLs)
  ├─ Realtime: task / grocery updates
  └─ Edge Functions: translate (Google Cloud Translation, cached), push fan-out,
     reminder scheduler (cron)
```

### Core data model (MVP)
`households` · `members(household_id, user_id, role, language)` · `tasks` ·
`task_occurrences(status, done_by, photo, reason)` · `task_templates(+translations)` ·
`requests` · `grocery_items` · `petty_cash_entries` · `rest_days` · `leave_requests` ·
`care_profiles(kind: elderly|child|pet)` · `care_logs` · `medications` · `appointments` · `culture_packs / festival_events` ·
`translations_cache(source_hash, lang, text)`.

Every user-written text column stores `{text, lang}`; translations are computed on read
and cached, never overwriting the original.

## 4. Phases & acceptance criteria

Each phase = TDD (tests first) → implement → code review (fresh-context reviewer) → verify.

| Phase | Deliverable | Done when |
|---|---|---|
| **P0 Foundation** (1 wk) | Expo app skeleton, lint/typecheck/test CI (GitHub Actions), Supabase project (SG), env handling, i18n scaffold with 10 locales, design tokens | `npm test`, `tsc`, lint green in CI; app boots on iOS sim + Android emu in 2 languages |
| **P1 Household & roles** (1.5 wk) | Auth, create household, invite/join, roles, language picker | RLS tests prove a member can't read another household; helper joins via QR in < 1 min |
| **P2 Tasks loop** (2.5 wk) | Templates, recurring tasks, Today view, Done/Can't do/Need help, photo proof, live updates | Owner creates recurring task → helper sees it in her language → completes with photo → owner sees it live |
| **P3 Requests, grocery, petty cash** (2 wk) | M4–M6 | Helper raises "need rice" → grocery item → checks off → receipt → balance updates for both |
| **P4 Translation & voice** (1 wk) | Translate edge function + cache, TTS, show-original | Free-text note in EN shows in Burmese/Tamil; cost per household < S$0.05/month in test |
| **P5 Rest days & care duties** (2.5 wk) | M8–M9 | Rest day pauses tasks; elderly missed-dose alert reaches family; child "Picked up" notifies parents; pet feeding logged |
| **P6 Culture Packs** (1.5 wk) | M11 data + UI, onboarding household profile | Choosing "Chinese" schedules CNY spring-clean before Eve and blocks sweeping on day 1–2; "Malay/Muslim" and "Indian/Hindu" do the same for Raya and Deepavali; all editable |
| **P7 Hardening & beta** (1.5 wk) | Offline queue, notifications, a11y pass, security review, PDPA (export/delete), store builds via EAS | Security review clean; TestFlight + Play internal test with 5–10 real households |

Total ≈ 13.5 weeks part-time (solo estimate). Beta feedback then decides the v1.1 order.

## 5. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Machine translation poor for Burmese/Sinhala | Human-translated template library covers most tasks; icons + TTS; "show original"; helper feedback "translation unclear" |
| Helper doesn't adopt (fear of monitoring) | Helper-first design, no tracking/scores, her own requests & rest-day rights visible; helper always free |
| SMS OTP cost | Employers use email/Apple/Google; helpers can join via QR + phone OTP only once |
| MOM rules change | Rules as config data with source links; app reminds, never gives legal advice |
| Festival dates (lunar/Islamic) | Load yearly from official SG public-holiday data + curated list of non-holiday observances; reviewed annually |
| PDPA / sensitive documents | SG region, RLS, private buckets, minimal PII, export & delete, security review before beta |
| Name clash with sg-helper.com | Choose a distinct name before store submission |
| Scope creep | Only MVP table in P0–P7; everything else waits for beta feedback |

## 6. Decisions needed from you

1. ~~Name~~ → **HomeKaki** (decided). Verify IPOS & app stores before launch.
2. **Stack OK?** Expo + Supabase (ADR-0001) vs. Flutter + Firebase.
3. **Repo**: public or private on github.com/Gunjan94?
4. **Business model** later: helper always free; employer freemium?
