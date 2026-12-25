# Intervals — polyphasic sleep tracker

Source for [poly-tracker.freebuff.page](https://poly-tracker.freebuff.page), rebuilt from the live production bundle.

Plan a polyphasic schedule, log core sleeps and naps with a sleepiness rating before each one, and review a weekly verdict on sleep, alertness and Sleep Onset, plus plan vs actual with extra sleep kept separate, start-time consistency, nap success by slot, alertness by hour with schedule blocks, and sleep patterns on Insights.

## Stack

- Next.js 16 (App Router) and React 19
- Tailwind CSS 4
- Recharts for Insights charts
- Radix Dialog and lucide-react icons
- Local JSON storage (`data/db.json`) for local runs, and per-account Cloudflare D1 storage with Sign in with Freebuff on the hosted site, behind the same `/api/*` contract (`entries`, `checkins`, `schedule`, `export`, `import`, `data`)
- Installable PWA with a service worker, offline shell and IndexedDB save queue

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
npm start
```

Type-check:

```bash
npm run lint
```

## Data and configuration

- In local runs, sleeps, check-ins and schedule versions are stored in `data/db.json`. The folder and file are created on first write and are ignored by Git.
- `INTERVALS_DATA_FILE` overrides the local data file path.
- `INTERVALS_USER_NAME` overrides the local avatar name (default: `Local`).
- On the hosted site, each signed-in account's data is stored in D1 (`intervals_user_state`, keyed by Freebuff user id).
- `FREEBUFF_CLIENT_ID`, `FREEBUFF_ISSUER` and `APP_ORIGIN` enable hosted sign-in. Sites injects them on deploy; local runs leave them unset.
- Export and import use the app's JSON bundle. CSV is available for spreadsheets.

## Hosted and local modes

The same source runs in two modes. Local runs (`npm run dev` or `npm start` without Freebuff variables) need no sign-in and store one dataset in `data/db.json`. On [poly-tracker.freebuff.page](https://poly-tracker.freebuff.page), the app requires Sign in with Freebuff, scopes all reads and writes to the signed-in account in D1, and checks the request origin on writes. `proxy.ts` refreshes sessions; `app/auth/freebuff/[...freebuff]/route.ts` mounts sign-in and sign-out. Server storage code lives in `lib/server/db-local.ts` and `lib/server/db-d1.ts`.

The original minified bundle is kept outside Git for reference only; it is not part of this project.
