# HomeKaki — Data & Privacy (O1)

Plain-language summary of where household data lives, who can see it, and which tables hold
personal data. Applies to the Supabase backend; the MVP also runs fully local in demo mode.

## 1. Where data is hosted

- **Region: Singapore.** The Supabase project (Postgres database, Auth and Storage) is created in
  AWS **`ap-southeast-1` (Singapore)**. Database rows, backups and uploaded files stay in that region.
- **On the phone.** The app is local-first: each feature keeps a copy of its household data in
  AsyncStorage (zustand stores, `homekaki:<feature>` keys) so it works offline. Changes made offline
  wait in the local **sync outbox** (K2, `homekaki:contentOutbox`) until they can be sent. The outbox
  never leaves the device except as the normal API call it represents.
- **Notifications are local.** Daily digests, task reminders and family alerts (K1) are scheduled on the
  device with `expo-notifications`. No push service or third-party notification provider receives
  their content.
- **Translation.** User-written text is translated through a pluggable provider
  (`src/core/translate`). In demo mode there is no provider and nothing leaves the phone. Any provider
  added later must be listed here with its hosting region.
- **In transit / at rest.** All API traffic is HTTPS (TLS). Supabase encrypts the database and backups
  at rest.

## 2. Role-based access, enforced in the database

Every household-scoped table has **Row Level Security (RLS) enabled**. The app's role checks
(`can(role, action)` in `src/core/session/permissions.ts`) only shape the UI. The database is the
source of truth, so a modified app or a direct API call still cannot read or change another
household's rows, or rows its role does not allow.

| Role | Who | Typical rights |
|---|---|---|
| `owner` | Employer who created the household | Everything, including household settings and removing members |
| `coEmployer` | Second employer (e.g. spouse) | Same as owner except household settings and removing members |
| `family` | Other family members | Create/review tasks and requests, edit shopping, log care |
| `helper` | Live-in domestic helper | Complete tasks, check off shopping, record spends, propose rest days, private notes |
| `viewer` | Read-only, large-text (e.g. grandparent) | Read |

The policies use the core helpers from `20261119000000_core.sql` (all `security definer`, keyed on
`auth.uid()`):

- `is_member(household)`: the caller belongs to that household. This is the baseline for every
  read, and it is what keeps households isolated from each other.
- `is_family` / `is_employer` / `is_helper` / `has_role(household, roles[])`: role limits.
- Ownership checks (`author_id = auth.uid()`, `user_id = auth.uid()`) for personal rows.

Anonymous (signed-out) clients have no grants on household tables. Every feature ships a PGlite RLS
test (`supabase/tests/*.test.ts`) that checks household isolation and the helper / employer / viewer
limits.

Platform tables (`20261122010000_platform.sql`):

| Table | Insert | Read | Update / delete |
|---|---|---|---|
| `translation_feedback` | Any member, only as herself (`author_id = auth.uid()`), status `open` | Employers: all rows in the household. Others: only their own | Employers only (resolve / remove) |
| `notification_prefs` | Only that member, for a household she belongs to | Only that member (employers cannot see the helper's settings) | Only that member |

## 3. Tables that hold personal data

| Table | Personal data | Notes |
|---|---|---|
| `auth.users` (Supabase Auth) | Email / phone used to sign in | Managed by Supabase Auth |
| `households` | Household name, home address, helper's weekly rest day, quiet hours | Members read. Owner edits |
| `household_members` | Display name, role, language, large-text setting, avatar | Links a person to a household |
| `household_invites` | Invitee display name, invite token, who invited | Employers only. Expires after 7 days |
| `translation_feedback` | Original and translated text written by members (may contain names, health or routine details), reporter, reader language | Visible to employers and the author |
| `notification_prefs` | Per-person notification habits (digest time, reminder lead time) | Low sensitivity, private to the member |
| Feature tables (tasks, shopping & petty cash, rest & leave, care, help) | Task text and photos, spends and receipts, leave history, care logs (medication, meals, child pickup, pet health), emergency contacts | Each one is household-scoped with RLS. See that feature's migration header |

**Special-category data.** Care logs (elderly medication, child details) and the helper's leave and
rest records are the most sensitive. Their tables limit writes by role. The helper's private
notes (O3) are designed so that only she can read them.

**Not stored in the cloud:** the sync outbox, scheduled notifications, demo-mode data, and the
translation cache (in memory only).

## 4. Rights and retention (PDPA)

- Export my data / delete my account is O2. Deleting a household cascades (`on delete cascade`) to every
  household-scoped table. Deleting a person's account (`auth.users`) cascades to her membership rows,
  her `notification_prefs` and the `translation_feedback` she wrote.
- Removing someone from a household cuts off her access right away, because every policy checks
  `is_member`. Her rows stay with the household until the account is deleted or the employer removes them.
- When a helper leaves, she can export her leave history (O4) before her membership is removed (planned).
