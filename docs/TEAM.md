# HomeKaki — Team & Execution Plan

_2026-11-19 · How the build is staffed and how quality is enforced._

## 1. Team

### You (Product owner) — the only human role that is required
| Responsibility | Time |
|---|---|
| Approve plans, merge PRs (each push/merge needs your OK) | 30–60 min/day |
| Create accounts: Supabase, Expo/EAS, Apple Developer (US$99/yr), Google Play (US$25 once) | one-off |
| Test builds on your phone (Expo Go / TestFlight) | 15 min/day during waves |
| Recruit 5–10 beta households **and their helpers** | P7 |
| Arrange native-speaker review of templates (ID, TL, MY, ZH first) | P4–P6 |

### AI team (run by me as Lead)
| # | Role | ECC prompt / skills | Owns | Profile |
|---|---|---|---|---|
| 0 | **Lead / Orchestrator** (me) | planner, architect | Breaks work into issues, assigns, integrates, merges after your OK, keeps docs current | — |
| 1 | **Backend Dev** | backend-patterns, postgres-patterns, database-migrations | Supabase schema, migrations, RLS, Edge Functions (translate, push, reminders), pgTAP tests | akisa |
| 2 | **Mobile Dev A** — core | react-native-patterns, typescript-patterns | App shell, design system, auth & onboarding (A), Tasks & Today (B), requests (C), notifications & offline (K) | akisa |
| 3 | **Mobile Dev B** — household & care | react-native-patterns, typescript-patterns | Groceries (D), petty cash (E), rest days (F), **care duties (M: elderly, child, pet)**, help screen (L) | akisa |
| 4 | **Content & i18n Dev** | i18n-sync | 10 locale files, ~200 task templates, grocery dictionary, Culture Pack data (I), festival dates | akisa |
| 5 | **QA / Test Engineer** | tdd-guide | Writes the failing tests *before* each feature; Maestro E2E flows for mobile | akisa |
| 6 | **Code Reviewer** | code-reviewer + typescript-reviewer | Reviews every PR in a fresh context | teammate-general |
| 7 | **Database Reviewer** | database-reviewer | Every migration / RLS / query change | teammate-general |
| 8 | **Security Reviewer** | security-reviewer | Auth, RLS, storage, Edge Functions; full audit before beta | teammate-general |
| 9 | **Accessibility Reviewer** | a11y-architect | Helper screens at P2 and full pass at P7 | teammate-general |
| — | On demand | build-error-resolver, performance-optimizer, doc-updater | Broken builds, low-end Android perf, docs | — |

**9 specialist roles, but at most 4 running at the same time** (2–3 builders + 1 reviewer).
More parallel builders would collide on shared files (navigation, schema, design system) and
create more PRs than you can review. Reviewers never review their own code — each runs in a
fresh context.

## 2. Workflow for every feature

```
GitHub issue (from FEATURES.md ID)
  → QA writes failing tests (unit + RLS + E2E flow)
  → Builder implements on a feature branch (separate git worktree)
  → CI: lint · typecheck · unit tests · pgTAP RLS tests · coverage ≥ 80 %
  → Code Reviewer (+ Database / Security Reviewer when relevant)
  → Builder fixes findings → CI green again
  → Lead runs Maestro smoke flow on iOS simulator + Android emulator
  → You approve → squash-merge to main
```

Branching: GitHub Flow, `main` protected, Conventional Commits, one feature ID per PR.

## 3. Definition of Done (quality gates)

- [ ] Tests written first and passing; coverage ≥ 80 % on changed code
- [ ] `tsc --noEmit`, ESLint, Prettier clean; no `any` without justification
- [ ] RLS test proves other households / roles can't read or write the data
- [ ] All UI strings in locale files (no hard-coded text); EN + 简体中文 + Bahasa Indonesia reviewed
- [ ] Works with large font, screen reader labels set, tap targets ≥ 44 pt
- [ ] Works offline where the feature says so
- [ ] No secrets in code; inputs validated with Zod at every boundary
- [ ] Code Reviewer: no CRITICAL / HIGH findings open
- [ ] Docs / FEATURES.md status updated

## 4. Waves (parallel schedule)

| Wave | Phases | Running in parallel | Exit check |
|---|---|---|---|
| **0 Foundation** | P0 | Lead + Backend + Mobile A | CI green; app boots in EN + 中文 on both platforms; Supabase SG project linked |
| **1 Household** | P1 | Backend + Mobile A · Content starts locales & templates | Helper joins via QR < 1 min; RLS isolation tests pass |
| **2 Daily loop** | P2 + P3 | Mobile A (tasks) · Mobile B (grocery, petty cash) · Backend | Task assigned → done with photo, seen live; grocery → receipt → balance |
| **3 Care & languages** | P4 + P5 + P6 | Mobile B (rest days, elderly/child/pet care) · Backend + Content (translation, culture packs) · Mobile A (culture UI) | Missed-medicine alert & child pick-up check-in reach family; CNY pack schedules prep |
| **4 Harden & beta** | P7 | Security + A11y + Performance reviewers · builders fix | Security audit clean; TestFlight + Play internal test with beta households |

**Timeline estimate:** about **7–9 weeks to beta** (care duties add ~1 week). Writing the code is not the slow part.
The real limits are your review time, native-speaker translation review, testing on devices,
and Apple/Google store review. The 13-week solo estimate in PLAN.md assumed one human
developer.

## 5. What the AI team cannot do
- Test on your physical phone or sign store builds with your Apple/Google accounts
- Create paid accounts or accept store terms on your behalf
- Guarantee translation quality in Burmese / Sinhala / Khmer without native-speaker review
- Talk to beta households
