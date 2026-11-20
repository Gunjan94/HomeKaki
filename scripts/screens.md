# Screenshots of each role's screens (web)

Node: `N=$HOME/.nvm/versions/node/v22.16.0/bin; export PATH="$N:$PATH" CI=1` (plain `node`/`npx` may be bun aliases).

## Build and serve

```sh
$N/npx expo export --platform web --output-dir ~/.aki/tmp/hk-web
$N/npx serve ~/.aki/tmp/hk-web -l 8091 -s     # -s: single-page fallback (app.json web.output = "single")
```

Or live: `$N/npx expo start --web` (port 8081).

Use a phone-sized viewport (390 × 844) to compare with `design/poc/a-warm/shot-*.png`.

## Pick who you are

Demo data lives in the browser's local storage. Open **`/demo`** (or tap the coral demo strip at the top of any screen):

- **Or look around as…** → tap a person (`view-as-<memberId>`). The app switches person and opens their landing tab.
- **Try a story** → plays a journey from fresh demo data with the StoryBar at the bottom (Back / Next / Exit).
- **Reset demo data** clears every store back to the seed.

| Person | Member id | Role | Lands on | Tabs |
|---|---|---|---|---|
| Siti | `m_siti` | helper | `/` (Today) | Today `/` · Shopping `/shopping` · Ask `/ask` · Me `/me` |
| Mei Ling | `m_meiling` | owner | `/home` | Home `/home` · Plan `/plan` · Care `/care` · Household `/household` |
| Wei Jie | `m_weijie` | coEmployer | `/home` | same as owner (reads Chinese) |
| Ethan | `m_ethan` | family | `/home` | same as owner |
| Ah Ma | `m_ahma` | viewer | `/viewer` | none — single simple screen, no tab bar |

Opening `/` as a non-helper redirects to that role's landing tab. Every stack route (`/tasks/…`, `/care-elderly/…`, `/help`, `/settings/…`, …) is reachable by URL for any person; the screen itself enforces permissions.

## Screens to capture for the design review

1. Helper Today — view as Siti, `/`
2. Family Home — view as Mei Ling, `/home`
3. Viewer — view as Ah Ma, `/viewer`
4. Journey picker — `/demo`
5. A journey step — `/demo` → *Siti's first morning* → Next (shows the StoryBar and the coral ring on the target)
