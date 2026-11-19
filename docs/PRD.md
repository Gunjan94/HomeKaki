# PRD — HomeKaki

_Last updated: 2026-11-19 · Owner: Gunjan94 · Status: Draft for review_

## 1. Problem

Around a quarter of a million Singapore households employ a migrant domestic worker
(MDW). Coordination today runs on WhatsApp, paper notes and memory:

- Instructions are written in English; many helpers read Bahasa Indonesia, Tagalog,
  Burmese, Tamil or Sinhala more comfortably → misunderstandings.
- Several family members (parents, grandparents, adult children) all give
  instructions → conflicting or duplicated tasks.
- Cultural and religious routines (festival cleaning, dietary rules, prayer-room
  care, fasting-month meal timing) are taught verbally and forgotten.
- Employer legal obligations (rest days, salary timing, 6-monthly medical exams,
  permit renewal) are tracked ad hoc.

## 1a. Who pays vs. who uses (priority order)

Resident ethnic mix, Census 2020 ([SingStat](https://www.singstat.gov.sg/files/4773da80-9a25-459a-8473-ba957beb1110.pdf)):
**Chinese 74.3 % · Malay 13.5 % · Indian 9.0 % · Others 3.2 %.**

- **Employers (decide & pay):** mostly Chinese families → English + 简体中文 must be
  polished first; elderly members often prefer Chinese (large-font Viewer mode).
- **Helpers (daily users):** mainly from Indonesia, the Philippines and Myanmar →
  Bahasa Indonesia, Tagalog and Burmese are the top helper languages.
- **Culture Pack priority:** 1) Chinese (Buddhist/Taoist/Christian/free-thinker
  households), 2) Malay/Muslim, 3) Indian (Hindu, plus Muslim/Sikh/Christian), 4) others.

## 2. Verified Singapore rules the app must respect (MOM)

| Rule | Source |
|---|---|
| 1 rest day per week, day mutually agreed; working it ⇒ ≥1 day's salary as extra pay, not part of basic salary | [MOM – Rest days & well-being](https://www.mom.gov.sg/passes-and-permits/work-permit-for-foreign-domestic-worker/employers-guide/rest-days-and-well-being) |
| ≥1 rest day per month **cannot be compensated away** (since 1 Jan 2023); can be full day or 2 half-days; may be deferred by up to 1 month | same page; [MOM EA alert 01/2024](https://www.mom.gov.sg/-/media/mom/documents/employment-agencies/ea-alerts/2024/ea-alert-012024-reminder-on-one-mandatory-rest-day-each-month-for-migrant-domestic-workers.pdf) |
| Salary paid monthly, **no later than 7 days** after the salary period ends; bank transfer encouraged, not into a joint account | [MOM – Salary guidelines](https://www.mom.gov.sg/passes-and-permits/work-permit-for-foreign-domestic-worker/employers-guide/salary-guidelines) |
| Employer pays all medical costs incl. **six-monthly medical exams**; must hold medical + personal accident insurance | Rest days & well-being page |
| 3 meals a day; don't force food against religious beliefs | same |
| Cameras must be disclosed; never in sleeping/changing/bathroom areas | same |

The app **records and reminds**; it never claims to give legal advice. Amounts such as
levy and insurance minimums change, so they are configured as data, not hard-coded.

## 3. Competitive landscape (Nov 2026)

| App | Notable features | Gaps we can exploit |
|---|---|---|
| [SG Helper (sg-helper.com)](https://sg-helper.com/) | Tasks, grocery + stock, petty cash, payslips, MOM permit warnings, points/rewards, AI assistant, 5 langs (EN/ZH/ID/MY/TL), PWA | **Same name** as ours; PWA only; no Tamil/Sinhala; no culture/religion packs; single employer view |
| [HAH! Help At Home](https://play.google.com/store/apps/details?id=sg.hah.app) | Payslips, rest-day proposal/approval, scheduler, noticeboard, groceries, home-country radio | 4 langs (EN/MS/ID/ZH — **no Tagalog/Burmese**); one helper per household; paid |
| [HelperMate](https://play.google.com/store/apps/details?id=com.myhelper.my_helper_sg) | Tasks, salary, petty cash, MOM compliance, 10 langs, receipt OCR | No cultural awareness |
| [Mitrio](https://apps.apple.com/hk/app/mitrio-helper-manager/id6761687459) | Salary/levy reminders, permit expiry | iPhone only, employer-only |
| [Entrust](https://entrust-app.com/) | Tasks, salary logs, admin | Pre-launch |

**Conclusion:** basic task/grocery/salary is table stakes. To be loved we must win on
(1) culture & religion awareness, (2) true family-group coordination, (3) helper-first
language & accessibility (voice, pictures, two-way translation), (4) fairness & trust
for the helper.

## 4. Differentiators

1. **Household Profile → Culture Packs.** On setup the family picks ethnicity/religion
   (Chinese, Malay/Muslim, Indian/Hindu, Indian/Sikh, Christian, Buddhist/Taoist,
   Eurasian, mixed — multi-select). The app then offers:
   - **Festival calendar** with prep checklists auto-scheduled backwards from the date:
     **Chinese (built first, deepest):** CNY spring-clean before Eve, no sweeping on
     day 1–2, reunion dinner, mandarin oranges & ang pao prep, visiting-day hosting;
     Chap Goh Mei; Qing Ming; Hungry Ghost month (7th lunar month) etiquette and
     offerings; Dumpling Festival; Mid-Autumn (mooncakes, lanterns); Dongzhi (tangyuan);
     lunar 1st/15th vegetarian & altar/incense care; Hari Raya Puasa/Haji, Ramadan (sahur/iftar meal timing);
     Deepavali (kolam, oil lamps, sweets), Pongal, Thaipusam, Navratri; Vesak;
     Good Friday/Easter, Christmas.
   - **Dietary & household rules** as reusable cards: halal separation of utensils,
     no beef/vegetarian days, lunar 1st/15th vegetarian, prayer-room / altar care,
     shoes-off areas.
   - All packs are editable templates — never assumptions forced on a family.
   - Helper's own religion is also respected: helper can mark her prayer times,
     fasting days and festivals; the employer sees suggested lighter schedules.
2. **Family Group with roles.** Owner, Co-employer (spouse), Family member,
   Helper(s), optional Viewer (elderly parent). One task inbox for the helper with
   who-asked-what; conflict hint when two members assign overlapping tasks.
3. **Helper-first language.** UI in EN, 中文, Bahasa Indonesia, Bahasa Melayu,
   Tagalog, Burmese (မြန်မာ), Tamil (தமிழ்), Sinhala (සිංහල), Hindi, Khmer.
   Every task/note is stored in the author's language and **auto-translated** into each
   reader's language, with "show original". Voice notes with transcription +
   translation; text-to-speech read-out; icon + photo for every task.
4. **Trust & fairness.** Salary ledger both sides see; helper confirms receipt; rest-day
   balance meter (incl. the non-compensable monthly day); helper can propose rest days;
   private "my documents" and helplines screen.

## 5. Users & roles

| Role | Can |
|---|---|
| Owner (employer of record) | Everything; salary, documents, invite/remove members |
| Co-employer | Tasks, groceries, approvals; salary view (config) |
| Family member | Create tasks/requests, groceries, view progress |
| Helper | See & complete tasks, submit evidence/receipts, groceries, propose rest days/leave, confirm salary, own private notes |
| Viewer | Read-only (e.g. elderly parent large-font mode) |

## 6. Feature scope

### MVP (v1)
- Phone-number OTP sign-in; create household; invite via link/QR.
- Tasks: one-off & recurring (daily/weekly/monthly), time slot, priority, assignee,
  photo/icon, checklist steps; helper marks **Done / Can't do (reason) / Need help**;
  optional photo proof; employer reviews.
- **Requests from helper** ("Need to buy groceries", "Detergent running low",
  "Child's school form") → become tasks or grocery items.
- Groceries: shared list by category, quantity, preferred shop (NTUC, Sheng Siong,
  wet market, Mustafa), stock level; helper checks off in store; receipt photo +
  amount → petty-cash ledger with running balance.
- Rest days & leave: weekly rest day setting, helper proposes, owner approves; tasks
  paused on rest days. (MOM rest-day meter & compensation → optional v1.1 module.)
- Care duties: elderly (medication, health readings, appointments, "needs help now"),
  child (timetable, pick-up check-in, baby log, school items), pet (feeding, walks, vet).
- _Moved to optional v1.1 module (2026-11-19):_ salary ledger: monthly salary, rest-day compensation, advances/deductions(with note),
  due-date reminder (period end + 7 days), helper acknowledges.
- _Optional v1.1:_ compliance reminders: work-permit expiry, passport expiry, 6-monthly medical exam,
  insurance renewal, levy (all user-entered dates).
- Culture Packs v1: festival calendar + prep checklists for Chinese, Malay/Muslim,
  Indian/Hindu, Christian; dietary rule cards.
- i18n: UI in 10 languages; auto-translation of user content; TTS read-out.
- Push notifications; offline read + queued completion.
- Emergency & helplines screen (999, 995, MOM, CDE/HOME/FAST contacts).

### v1.1+
Voice notes w/ transcription, meal planner, multiple helpers, payslip PDF,
analytics, rewards/appreciation (opt-in, non-coercive), Salary & Compliance module,
(medication times, school pickup), Ramadan mode, wearable-friendly widgets.

### Non-goals (v1)
Hiring/agency marketplace, payroll payments, CCTV integration, AI auto-actions
without explicit approval.

## 7. Non-functional

- **PDPA**: data hosted in Singapore region; minimal PII; helper documents visible only
  to helper + owner; export & delete account; no ads, no data sale.
- Accessibility: large tap targets, icons, font scaling, WCAG 2.2 AA, low-literacy
  friendly (pictures + audio).
- Works on low-end Android (Android 9+, 2 GB RAM) and iOS 16+; offline-tolerant.
- Fonts render Burmese, Tamil, Sinhala, Khmer, CJK correctly (Noto family).

## 8. Success metrics

- Week-4 retention ≥ 40 % of households.
- ≥ 70 % of tasks completed through the app by helpers in active households.
- ≥ 50 % of helpers using a non-English UI language.
- App-store rating ≥ 4.5.

## 9. Open questions

1. ~~Final product name~~ → **HomeKaki** (decided 2026-11-19; verify IPOS trademark & app-store availability before launch). Must appeal to Chinese-majority employers
   *and* feel friendly to helpers.
2. Free vs. freemium (helper always free?).
3. Translation provider budget (Google Cloud Translation covers all 10 languages;
   DeepL lacks Burmese/Tamil/Sinhala).
