# Campus

Campus is a study companion for Mumbai University **BSc Computer Science** and **BSc IT** students. It brings syllabus-aligned resources and previous year question papers (PYQs) together with a deterministic, time-aware exam preparation planner, progress tracking, and an explainable readiness estimate.

The project is built with **Next.js 16 (App Router)**, **React 19**, and **Supabase (PostgreSQL + Storage)**. Business logic lives in small services and engines, separate from the UI and route handlers.

## Features

- **Resources & PYQs** — browse materials by program, semester, and subject; view sources in-app and download through a same-origin proxy.
- **Personal notes** — session-private upload, listing, and deletion with strict file type/size validation. Falls back to metadata-only mode when Supabase Storage is not configured.
- **Exam preparation** — create plans with subjects, topics, exam dates, and daily study hours.
- **Deterministic scheduling** — prioritise topics using syllabus coverage, PYQ signals, and progress, then generate Learn / Practice / Revise tasks within study-time and exam-date constraints.
- **Progress & readiness** — mark tasks complete or missed, recalculate schedules, and view component-based readiness snapshots with an explicit "not a mark prediction" disclaimer.
- **Anonymous sessions** — server-issued, cookie-backed sessions scope all personal data; no full account is required.
- **System status** — `/status` shows configuration readiness, engine boundaries, and protected job status.

## Tech Stack

- Next.js 16.4 (App Router, Cache Components), React 19, Tailwind CSS 4
- Supabase PostgreSQL and Storage via `@supabase/supabase-js`
- Node.js built-in test runner (`node --test`)
- ESLint with `eslint-config-next`

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy the template and fill in your Supabase project details:

```bash
cp .env.example .env.local
```

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Public anon key (optional for server-only usage) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side key used by repositories and jobs — never expose to the browser |
| `SESSION_COOKIE_NAME`, `SESSION_TTL_DAYS` | Anonymous session cookie settings |
| `SUPABASE_STORAGE_NOTES_ENABLED`, `SUPABASE_STORAGE_BUCKET_NOTES` | Enable private note object storage; leave `false` for metadata-only notes |
| `AI_*`, `PDF_EXTRACTION_*`, `DISCOVERY_*`, `ANALYSIS_*` | Reserved feature flags for later phases; disabled by default |

Secrets are server-only. Public feature flags are exposed through `getPublicConfig()`.

### 3. Apply database migrations

Run the SQL files in order using the Supabase SQL editor or CLI:

1. `db/migrations/0001_initial_mvp.sql`
2. `db/migrations/0002_priority_scheduling.sql`
3. `db/migrations/0003_notes_metadata_only.sql`

The schema is session-scoped and covers catalog data, resources, PYQs, plans, schedules, task events, readiness snapshots, and personal notes. RLS policies are not included in this draft; session scoping is enforced server-side.

### 4. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```text
src/
  app/                  App Router pages and API route handlers
  components/           Client and UI components
  engines/              Scheduling, progress, discovery, and analysis contracts/logic
  jobs/                 Protected CLI job entrypoints
  lib/                   Config, DB client/repositories, storage, session helpers
  services/             Application services (catalog, plans, notes, readiness, status)
  validation/           Input and upload validation
db/migrations/          SQL schema migrations
tests/                  Node.js unit tests
scripts/                Manual operational/verification scripts
```

Engine ownership and data-flow details are documented in [`ARCHITECTURE.md`](ARCHITECTURE.md), with scope and requirements in [`PROJECT.md`](PROJECT.md) and [`REQUIREMENTS.md`](REQUIREMENTS.md).

## Available Scripts

```bash
npm run dev            # Start development server
npm run build          # Production build
npm run start          # Serve production build
npm run lint           # Run ESLint
npm test               # Run unit tests (tests/*.test.js)
npm run job:discovery  # Protected discovery job (placeholder)
npm run job:analysis   # Protected analysis job (placeholder)
```

## API Overview

Interactive endpoints live under `src/app/api`:

- `GET /api/health` — service and foundation status
- `GET/POST/DELETE /api/notes` — session-scoped personal notes
- `GET /api/materials`, `GET /api/materials/download` — resource browsing and download proxy
- `GET /api/catalog/*` — programs, subjects, syllabus versions, topics
- `GET/POST /api/session`, `GET/POST /api/session/context` — session and onboarding context
- `GET/POST /api/plans` and `/api/plans/[planId]/*` — plans, tasks, events, schedule recalculation, readiness

## Notes and Limitations

- **This is an MVP in progress.** Resource discovery, AI-based PYQ analysis, and the AI assistant are represented by contracts/placeholders and are disabled unless configured in later phases.
- Scheduling, priority, progress, and readiness calculations are deterministic and covered by unit tests.
- Personal notes are excluded from AI context by design. When Supabase Storage is disabled, note metadata is stored and file contents are not persisted.
- Manual scripts under `scripts/` may require a local `.env.local` and a live database; they are intentionally excluded from `npm test`.
- No account system: clearing cookies starts a new anonymous session and its data is not recoverable from another browser.

## License

Private portfolio project. See the repository owner for reuse questions.
