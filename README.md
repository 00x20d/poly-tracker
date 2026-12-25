# Intervals — polyphasic sleep tracker

Source for [poly-tracker.freebuff.page](https://poly-tracker.freebuff.page), rebuilt from the live production bundle.

Plan a polyphasic schedule, log core sleeps and naps, check in on how you feel, and review sleep, adherence, alertness and timing on Insights.

## Stack

- Next.js 16 (App Router) and React 19
- Tailwind CSS 4
- Recharts for Insights charts
- Radix Dialog and lucide-react icons
- Local JSON storage (`data/db.json`) behind the same `/api/*` contract as the hosted app (`entries`, `checkins`, `schedule`, `export`, `import`, `data`)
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

- Sleeps, check-ins and schedule versions are stored in `data/db.json`. The folder and file are created on first write and are ignored by Git.
- `INTERVALS_DATA_FILE` overrides the data file path.
- `INTERVALS_USER_NAME` overrides the avatar name (default: `Local`).
- Export and import use the app's JSON bundle. CSV is available for spreadsheets.

## Difference from the hosted version

The hosted app signs in through Freebuff SSO and stores data per account. This source runs in **single-user local mode**: no sign-in is required, and there is one local dataset. The UI, API shapes, validation, schedule model, offline queue and storage format follow the production bundle.

The original minified bundle is kept outside Git for reference only; it is not part of this project.
