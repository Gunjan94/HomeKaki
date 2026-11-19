# ADR-0001: Expo (React Native) + Supabase (Singapore region)

- Status: Proposed
- Date: 2026-11-19

## Context
Need one codebase for iOS + Android, built by a solo developer, with realtime shared
lists, role-based household data, file uploads, push notifications, 10 UI languages
(incl. Burmese, Tamil, Sinhala, Khmer scripts) and PDPA-friendly hosting in Singapore.

## Options
| Option | Pros | Cons |
|---|---|---|
| **Expo + Supabase** | TypeScript end to end; EAS builds/OTA updates; Postgres + RLS fits household/role model and is testable in SQL; realtime + storage + edge functions included; SG region | RN performance tuning on low-end Android; Supabase phone OTP needs an SMS provider |
| Flutter + Firebase | Great performance/UI consistency; Firestore offline built in | Dart only; Firestore rules harder for relational data (salary, ledgers); vendor lock-in |
| Native (Swift + Kotlin) | Best UX | Two codebases — unrealistic solo |

## Decision
Expo (managed workflow, Expo Router, TypeScript strict) + Supabase hosted in
Singapore. Translation via Google Cloud Translation from an Edge Function with a
cache table (covers all 10 target languages; DeepL lacks Burmese/Tamil/Sinhala).

## Consequences
- Authorization enforced in Postgres RLS, covered by SQL tests (pgTAP) in CI.
- Offline: expo-sqlite cache + queued mutations for "Done"/check-off actions.
- Can add a web employer dashboard later with the same Supabase backend.
