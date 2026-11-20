# ARCHITECTURE.md

## 1. Purpose

This document describes the MVP architecture for Campus, including component responsibilities, engine contracts and ownership, communication paths, data flows, proposed data entities, error handling, and integration boundaries. It is aligned with:

- `PROJECT.md` (scope and modules)
- `REQUIREMENTS.md` (functional/non-functional requirements)
- `TECH_STACK.md` (approved technologies and conventions)
- `DEVELOPMENT_PLAN.md` (incremental implementation phases)

## 2. Architectural Goals and Constraints

### Goals
- Deliver a **small, maintainable MVP** for BSc CS and BSc IT (Mumbai University).
- Support two user-facing modules: **Resources** and **Exam Preparation**, backed by **four independent engines**: **Resource Discovery**, **AI Analysis**, **Scheduling**, and **Progress**.
- Keep **business logic separate from presentation** and keep engine ownership explicit.
- Use **deterministic, explainable logic** for prioritisation ordering, scheduling, countdowns, readiness, progress, and rescheduling.
- Use **AI for understanding and recommendations** (PYQ extraction/classification/pattern recognition, resource classification proposals, contextual explanations) without making the planner dependent on AI.
- Keep AI outputs **validated, provenance-tagged, and never silently treated as verified academic fact**.
- Keep discovery and AI analysis **independent of interactive request/response flows** and executable via a protected CLI/script job.

### Constraints (from approved stack/scope)
- Next.js (App Router), React, JavaScript (no TypeScript), Tailwind CSS, shadcn/ui, Lucide React.
- Backend via Next.js **Route Handlers** (`app/api/.../route.js`) on Node.js runtime for interactive requests only.
- Cheerio for server-side HTML parsing/extraction only (not PDF parsing).
- Supabase-managed PostgreSQL for persistence; Supabase Storage (private bucket) approved **only for personal notes**.
- One configurable API-based LLM provider initially, accessed through a server-side provider-independent adapter.
- A PDF text-extraction capability is required for PYQ analysis; the specific library requires approval.
- Protected CLI/script execution model for discovery and AI analysis; **no queue/worker** in MVP.
- No AI orchestration framework, custom model training, or vector database in MVP unless explicitly justified and approved.
- No bypassing of authentication, paywalls, CAPTCHAs, or access controls on third-party sites.
- Anonymous, server-issued session identity; no full accounts in MVP. Session-scoped data must be isolated.

## 3. High-Level Architecture Overview

### 3.1 Component responsibilities

| Component | Responsibility | Runs where | Key notes |
| --- | --- | --- | --- |
| Frontend (React UI) | Render pages, forms, lists, schedules, progress states; collect user input; trigger API requests/actions | Browser + server-rendered React tree (RSC) | Prefer Server Components; Client Components only for interactivity |
| Next.js App Router | Route/layout composition, page rendering, loading/error boundaries, endpoint organisation | Next.js app (server) / framework routing | Organises Resources and Exam Preparation flows |
| API Route Handlers | HTTP boundary for frontend/backend communication; input validation; session resolution; orchestration of engine contracts; response shaping | Next.js server (Node.js runtime) | Thin handlers; **do not** run crawls or multi-paper AI analysis |
| Session/Context service | Create/resolve anonymous session, persist onboarding (program/semester/subjects/topics) | Server-side (Node.js) | Server-issued session; scopes all session-owned data |
| Syllabus service | Seed/read versioned syllabus (subjects → units → canonical topics, aliases) | Server-side (Node.js) / maintenance | Read-only to students; master reference for selection, mapping, coverage |
| Resource service | Resource query logic, filtering, categorisation, provenance display, access mediation for notes | Server-side (Node.js) | Reads published outputs; does not discover or classify |
| Resource Discovery Engine | Traverse permitted E-next sections, register candidates, dedupe, mark inactive, report coverage | Protected CLI/script job (Node.js) | **Owns discovery data**; never calls LLM; never mutates plans |
| AI Analysis Engine | PDF text extraction, PYQ question/topic/pattern analysis, resource classification proposals, cache/validation/provenance | Protected CLI/script job (Node.js) | **Owns analysis/classification data**; calls provider adapter; never allocates schedules or marks progress |
| Scheduling Engine | Deterministic prioritisation, study/revision allocation, recalculation, overflow reporting, schedule versioning | Server-side domain logic (Node.js) | **Owns tasks/schedule versions**; no AI calls; no progress mutation |
| Progress Engine | Record completion/missed state, compute coverage/readiness snapshots, preserve history | Server-side domain logic (Node.js) | **Owns task events/readiness**; no scheduling generation; no AI calls |
| Personal Notes service | Validate and store/list/delete session-private uploads | Route Handler + Supabase Storage | Private bucket only; excluded from AI in MVP |
| AI provider adapter | Provider-independent server-side interface for LLM calls; normalises requests/responses | Server-side (Node.js) | One configurable provider initially; keys server-only |
| AI follow-up assistant service | Build plan-scoped context, enforce guardrails, call AI, validate/return grounded responses | Route Handler + server services (Node.js) | Reads engine outputs; writes only conversation/usage records |
| Context builder | Assemble bounded, plan-scoped context from plans, analysis, priorities, progress, readiness | Server-side (Node.js) | Minimises data sent to provider; respects token limits |
| Cheerio extraction | Parse static HTML and extract candidate resource/PYQ metadata | Discovery Engine (Node.js) | HTML only; not PDF parsing |
| PDF text extraction | Extract text/page references from PYQ PDFs | AI Analysis Engine (Node.js) | Library TBD/approved; unreadable papers flagged |
| Data validation | Validate user/API inputs, session scope, uploads, discovered records, and AI outputs before use/persistence | Shared server-side modules | Enforces required fields, formats, provenance, constraints |
| Supabase | Managed Postgres + Storage integration | Managed platform + server integration | Credentials via environment variables |
| PostgreSQL | Persistent relational storage | Supabase-managed database | Source of truth for MVP app data |
| Supabase Storage | Private object storage for personal notes | Supabase-managed storage | Scoped to session-private notes only |

### 3.2 Engine contracts and ownership matrix

> **Rule:** An engine may read another engine's **published outputs** through a read contract, but **must not write another engine's owned tables**. Route Handlers orchestrate by invoking contracts. Shared services (validation, session/context, AI adapter, assistant) are not engines.

| Engine | Primary contract (inputs → outputs) | Owns (writes) | Reads (published) | Must not do |
| --- | --- | --- | --- | --- |
| **Resource Discovery** | `(config, seeds, scope) → discovery_run + candidates + coverage summary` | `discovery_runs`, `discovery_pages`, discovered `resources`, `pyq_papers` candidates, source observations | syllabus/catalog (read-only), existing resources for dedupe | Call LLM, classify authoritatively, create plans/tasks, compute readiness |
| **AI Analysis** | `(resource/paper ids or scope, options) → analysis_run + validated analysis + classification proposals` | `analysis_runs`, `pyq_questions`, `pyq_question_topics`, `pyq_similarity_groups`, `pyq_similarity_members`, `topic_ai_insights`, `topic_pyq_signals`, `resource_classifications`, AI usage records for its runs | discovered resources/papers, syllabus/canonical topics, prior valid analysis for cache | Allocate schedules, mark progress, compute readiness, promote estimates to verified facts without validation |
| **Scheduling** | `(plan, topics, evidence snapshot, constraints, reference_date, trigger) → schedule_version + study_tasks + overflow` | `schedule_versions`, `study_tasks` (planned allocation/state fields as defined) | plan/subjects/topics, syllabus version, validated analysis/signals, task completion state (read) | Call AI providers, write progress events/readiness, alter verified analysis |
| **Progress** | `(task event or recompute request) → task_event + progress state + readiness_snapshot` | `study_task_events`, task completion state (as owned), `readiness_snapshots` | schedule versions/tasks, plan/topic/syllabus context, deterministic signals | Generate/reallocate schedules, call AI, alter analysis |

**Shared, non-engine services:** `session/context`, `syllabus` (maintenance write, read-only to students), `personal notes`, `validation`, `AI provider adapter`, `assistant` (writes `ai_conversations`, `ai_messages`, assistant usage records only).

**Execution separation:**
- **Interactive (Route Handlers, short):** onboarding, syllabus/topic reads, resource browsing, plan CRUD, note upload/list/delete, marking progress, triggering deterministic schedule/recompute, assistant question, reading run/status.
- **Protected job (CLI/script, long-running):** discovery runs, AI analysis/classification runs. Jobs are idempotent, locked, and status-reporting.

### 3.3 High-level architecture diagram (Mermaid)

```mermaid
flowchart LR
    subgraph Client[Client Browser]
      UI[Frontend UI\nReact + Tailwind + shadcn/ui]
      NOTE[UI never calls AI provider,\ndatabase, storage, or discovery directly]
    end

    subgraph NextApp[Next.js Application - App Router on Node.js]
      AR[App Router\nPages/Layouts/Server Components]
      RH[API Route Handlers\ninteractive, short-lived]
      VAL[Validation + Session Scope]

      subgraph Shared[Shared Services]
        SES[Session/Context]
        SYL[Syllabus Read]
        RS[Resource Service]
        NOTES[Personal Notes Service]
        CTX[Context Builder]
        AIS[Assistant Service]
        ADP[AI Provider Adapter\nserver-only]
      end

      subgraph Engines[Independent Engines]
        SCH[Scheduling Engine\ndeterministic]
        PROG[Progress Engine\ndeterministic]
      end
    end

    subgraph Jobs[Protected CLI / Script Jobs]
      DISC[Resource Discovery Engine]
      AIA[AI Analysis Engine]
      CH[Cheerio HTML Extraction]
      PDF[PDF Text Extraction\nlibrary TBD/approved]
    end

    subgraph External[External Services]
      AIP[(Configurable LLM API)]
      EN[(E-next Website\npermitted sections)]
    end

    subgraph Data[Persistence]
      SB[Supabase]
      PG[(PostgreSQL)]
      ST[(Supabase Storage\nprivate notes bucket)]
    end

    UI <--> AR
    UI <--> RH
    UI -.-> NOTE

    RH --> VAL
    VAL --> SES
    VAL --> SYL
    VAL --> RS
    VAL --> NOTES
    VAL --> SCH
    VAL --> PROG
    VAL --> AIS

    RS --> PG
    NOTES --> ST
    NOTES --> PG
    SCH --> PG
    PROG --> PG
    AIS --> CTX
    CTX --> PG
    AIS --> ADP
    ADP --> AIP

    DISC --> CH
    DISC --> PG
    CH -. static HTML fetch .-> EN
    AIA --> PDF
    AIA --> ADP
    AIA --> PG

    AR --> RS
    AR --> SYL
    SB --- PG
    SB --- ST
```

### 3.4 Conceptual engine pipeline

```mermaid
flowchart TD
    ONB[Onboarding\nprogram + semester] --> SYL[Official Syllabus\nversioned canonical topics]
    SYL --> SEL[Subject/Topic Selection]
    SYL --> DISC[Resource Discovery Engine\npermitted E-next sections]
    DISC --> REG[Registered Resources &\nPYQ Candidates]
    REG --> CLASS[AI Analysis Engine\nresource classification]
    CLASS --> CAT[Classified Resources\nprovenance preserved]

    REG --> PYQA[AI Analysis Engine\nPYQ extraction/mapping]
    PYQA --> EVID[Validated Evidence +\nDeterministic Signals]
    SEL --> PLAN[Exam Plan]
    EVID --> SCH[Scheduling Engine\ndeterministic priority + allocation]
    PLAN --> SCH
    SCH --> TASKS[Schedule Versions +\nStudy/Revision Tasks]
    TASKS --> PROG[Progress Engine\ncompletion + readiness]
    PROG --> DASH[Student Dashboard]
    DASH --> ASST[AI Assistant\nplan-scoped, read-only]

    DISC -. no LLM .-> REG
    PYQA -. AI understanding only .-> EVID
    SCH -. no AI .-> TASKS
    PROG -. no AI .-> DASH
    ASST -. no mutation .-> DASH
```


## 4. Frontend-to-Backend Communication

### 4.1 Communication patterns (MVP)
- **Server-rendered reads (preferred where suitable):** App Router Server Components call server-side service functions to fetch syllabus, resource listings, plan views, and status for initial rendering.
- **Client-initiated mutations/interactions:** Client Components submit forms or trigger actions (onboarding, plan create/update, progress update, schedule/recompute, note upload/delete, assistant question) via HTTP requests to Route Handlers.
- **Session resolution at boundary:** Every interactive request resolves the anonymous server-issued session and scopes reads/writes accordingly. Cross-session access returns no data.
- **Route Handlers as boundary:** Route Handlers validate inputs, enforce session scope, invoke engine contracts/shared services, and return structured JSON responses (or appropriate HTTP errors). They do **not** run discovery crawls or multi-paper AI analysis.
- **No direct frontend-to-database/storage/AI access:** UI components do not connect directly to PostgreSQL, Supabase Storage, the LLM provider, or third-party sites.
- **No frontend discovery/scraping:** UI never fetches/parses E-next pages.
- **Asynchronous discovery and AI analysis:** Discovery and AI analysis run via the **protected CLI/script execution model**. The UI reads run/status records (e.g., `pending`/`running`/`completed`/`partial`/`failed`, and paper states `unreadable`/`partial`) but does not block deterministic planning views.
- **Personal notes:** Uploads are sent to a Route Handler, validated server-side, stored in a private bucket, and served only through server-mediated, session-scoped access.
- **Assistant requests:** Client Components send plan-scoped questions to a Route Handler; the server builds bounded context from stored engine outputs, calls the provider, validates the response, stores conversation/usage records, and returns a grounded answer.

### 4.2 Frontend-to-backend communication diagram (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant UI as Frontend UI (React)
    participant AR as App Router / Server Components
    participant RH as API Route Handlers
    participant VAL as Validation + Session
    participant SVC as Shared Service / Engine Contract
    participant DB as Supabase/PostgreSQL
    participant ST as Supabase Storage (notes)

    U->>UI: Navigate / interact
    alt Server-rendered page load (read)
      UI->>AR: Request route
      AR->>SVC: Call server-side read/service
      SVC->>DB: Query scoped data
      DB-->>SVC: Rows/results
      SVC-->>AR: View data/DTO
      AR-->>UI: Rendered HTML/UI
    else Client action (onboarding, plan, progress, reschedule, assistant)
      UI->>RH: HTTP request
      RH->>VAL: Validate input + resolve session
      alt Invalid / unauthorised scope
        VAL-->>RH: Error
        RH-->>UI: 4xx
      else Valid
        RH->>SVC: Invoke contract/service
        SVC->>DB: Read/write owned tables
        DB-->>SVC: Result
        SVC-->>RH: Outcome
        RH-->>UI: JSON/state
        UI-->>U: Updated UI
      end
    else Personal note upload
      UI->>RH: multipart upload
      RH->>VAL: Validate session, type, size
      RH->>ST: Store private object
      RH->>DB: Store note metadata
      RH-->>UI: Success/error
    end
```

## 5. Resource Discovery, Classification, and Notes Data Flow

### 5.1 Design intent and boundaries
- **Discovery is independent of the frontend** and runs only via the protected CLI/script execution model.
- Discovery registers candidates and reports coverage; it **does not** invoke the LLM and does not assert certainty it lacks.
- **AI classification is a proposal step** owned by the AI Analysis Engine. High-confidence proposals may be auto-applied per the documented threshold; low-confidence or conflicting items require review. Original source labels are preserved.
- **Third-party resources are link-only by default.** Mirroring/re-hosting requires separate approval.
- **Personal notes are session-private**, stored in an approved private bucket, and excluded from AI in MVP.
- Before implementation, investigate E-next structure, static vs dynamic rendering, robots/terms, rate limits, and compliant access. Do not bypass authentication, CAPTCHAs, paywalls, or access controls.

### 5.2 Resource discovery flow (Mermaid)

```mermaid
flowchart TD
    A[Start protected discovery job\nCLI/script or cron hook] --> B[Load config, seeds, lock]
    B -->|Lock exists| X0[Reject: already running]
    B --> C[Feasibility/compliance check\nrobots, access, scope]
    C -->|Not permitted| X[Stop/skip sections\nrecord reason]
    C -->|Permitted| D[Traverse sections + pagination]
    D --> E[Cheerio: parse static HTML]
    E --> F[Normalise candidates\nURL, section context, observed type]
    F --> G[Validate + dedupe\nURL/hash, existing records]
    G --> H[Upsert resources / pyq_paper candidates\nmark removed inactive]
    H --> I[Record per-item results]
    X --> J[Persist run summary]
    X0 --> J
    I --> J
    J --> K[Coverage report\nattempted/found/failed/skipped]
    K --> L[UI reads stored results/status]
```

### 5.3 Resource classification flow (Mermaid)

```mermaid
flowchart TD
    A[Discovered resource/candidate] --> B[AI Analysis Engine\nclassification run]
    B --> C[Deterministic evidence\nsection, URL, filename, syllabus match]
    B --> D[Optional AI proposal\nprovider adapter]
    C --> E[Validate + score confidence]
    D --> E
    E --> F[Store classification record\nobserved + proposed + provenance]
    F --> G{Conflict or low confidence?}
    G -->|No, threshold met| H[Auto-apply classification]
    G -->|Yes| I[Mark pending_review\nflag BSc CS/BSc IT conflicts]
    H --> J[Preserve original labels\nupdate applied links]
    I --> J
    J --> K{Dependent PYQ/analysis?}
    K -->|Yes| L[Flag stale + recompute deterministically when accepted]
    K -->|No| M[Resource visible with provenance]
    L --> M
```

### 5.4 Personal notes upload flow (Mermaid)

```mermaid
flowchart TD
    A[Student selects file] --> B[Route Handler\nresolve session]
    B --> C[Validate MIME, extension, size\nreject unsafe/oversized]
    C -->|Invalid| D[Return error\nno partial record]
    C -->|Valid| E[Store in private bucket\nrandomised path]
    E --> F[Store metadata\nname, type, size, checksum, session]
    F --> G[List/delete via server-mediated access]
    G --> H[Excluded from AI prompts/context in MVP]
```

### 5.5 Resource retrieval flow (application runtime)
- User browses Resources UI → session/onboarding context resolved → Resource service queries stored, published data (syllabus, discovered/classified resources, and session-private personal notes where applicable).
- UI displays type, subject mapping, classification provenance, and "found under X, classified as Y" where different.
- "No results" is distinguished from "not discovered yet" / "pending review" / "coverage gap" using run summaries and classification status.
- External sites are not queried at browse time in MVP.

## 6. Exam Preparation Data Flow

### 6.1 Exam preparation flow (Mermaid)

```mermaid
flowchart TD
    A[Onboarding/session context] --> B[Select subjects + canonical topics\nfrom syllabus version]
    B --> C[Create/edit exam plan\nsubjects, exam dates, daily hours]
    C --> D[Route Handler: validate + persist]
    D --> E[Load available validated analysis/evidence]
    E --> F{Sufficient analysis cached?}
    F -->|No| G[Continue with syllabus/manual topics\nand available deterministic data]
    F -->|Yes| H[Use cached analysis + deterministic signals]
    G --> I[Scheduling Engine\nprioritise, allocate study/revision]
    H --> I
    I --> J[Persist schedule version + tasks\nreport overflow/at-risk]
    J --> K[Dashboard\ncountdown, priorities, schedule, readiness]
    K --> L[Progress Engine\nrecord events, missed/completed]
    L --> M[Update progress + readiness snapshot]
    M --> N{Reschedule needed?}
    N -->|No| K
    N -->|Yes| O[Scheduling Engine recalculates\nremaining days only, new version]
    O --> J
    K --> P[Assistant: plan-scoped read-only context]
    P --> K

    Q[Protected AI analysis job\nCLI/script] -. produces/refreshes .-> E
```

### 6.2 Deterministic logic placement
- **Scheduling Engine** owns deterministic prioritisation, schedule generation, recalculation, overflow detection, and schedule versioning. It consumes validated evidence snapshots, syllabus/plan inputs, constraints, and current progress state (read-only).
- **Progress Engine** owns task completion/missed events, progress summaries, syllabus/selected coverage, and readiness snapshots.
- Both engines are deterministic, explainable, and independent of live AI availability. They do not import provider-specific AI code.
- AI outputs enter scheduling only after validation and provenance tagging; AI never writes tasks, progress, readiness values, or verified records.

### 6.3 AI PYQ analysis workflow (protected job, Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant OP as Operator / Protected Job
    participant AIA as AI Analysis Engine
    participant PDF as PDF Text Extraction
    participant ADP as AI Provider Adapter
    participant AIP as LLM Provider
    participant VAL as Validation/Provenance
    participant DB as Supabase/PostgreSQL

    OP->>AIA: Start analysis run (scope, lock)
    AIA->>DB: Load papers, syllabus topics, cache keys
    alt Valid cached analysis exists
      DB-->>AIA: Cached structured analysis
      AIA->>DB: Record run status/reuse
    else Analysis required
      AIA->>PDF: Extract text + page references
      PDF-->>AIA: Text or unreadable/partial status
      AIA->>ADP: Request JSON analysis (untrusted text delimited)
      ADP->>AIP: Provider HTTP request
      AIP-->>ADP: Raw response
      ADP-->>AIA: Parsed candidate JSON
      AIA->>VAL: Validate schema, mappings, confidence, provenance
      alt Invalid output
        VAL-->>AIA: Reject/quarantine
        AIA->>DB: Record failed status (preserve prior valid result)
      else Valid output
        VAL-->>AIA: Validated candidate data
        AIA->>DB: Store questions/mappings/estimates with provenance
        AIA->>DB: Compute/store deterministic signals from accepted mappings
        AIA->>DB: Record run success/partial + usage
      end
    end
```

### 6.4 AI follow-up assistant workflow (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant UI as Assistant UI
    participant RH as Route Handler
    participant AIS as Assistant Service
    participant CTX as Context Builder
    participant DB as Supabase/PostgreSQL
    participant ADP as AI Provider Adapter
    participant AIP as LLM Provider

    U->>UI: Ask exam-preparation question
    UI->>RH: POST plan-scoped question
    RH->>AIS: Validate session, plan ownership, guardrails
    AIS->>CTX: Build bounded context
    CTX->>DB: Load plan, syllabus, analysis, priorities, progress, readiness
    DB-->>CTX: Stored state
    CTX-->>AIS: Context snapshot + token budget
    AIS->>ADP: Request grounded response
    ADP->>AIP: Provider HTTP request
    AIP-->>ADP: Response
    ADP-->>AIS: Candidate answer
    AIS->>AIS: Validate scope/grounding, attach provenance
    AIS->>DB: Store conversation + usage log
    AIS-->>RH: Grounded answer
    RH-->>UI: Answer + estimates/disclaimer
    UI-->>U: Contextual response
```

### 6.5 AI integration layer responsibilities

- **Provider independence:** A small adapter interface isolates provider-specific HTTP details. Domain logic and UI depend on normalised operations/results, not provider payloads.
- **Configuration:** Provider, model, key, base URL, timeout, token limits, and budget settings are environment-driven and server-only.
- **Structured output:** Requests ask for JSON; responses are parsed defensively and validated against required fields/types before persistence.
- **Caching:** Analysis is keyed by paper content hash + prompt/analysis version + model (and scope/config where relevant). Unchanged inputs are reused; explicit re-analysis can refresh results.
- **Usage and limits:** Log operation type, provider/model, token usage (when available), latency, status, and estimated cost. Enforce timeouts, bounded retries/backoff, concurrency, and budgets.
- **No direct data authority:** AI cannot write schedules, progress, readiness, or verified records. Engines own persistence and state transitions.
- **Provenance:** Extracted source-grounded questions may carry `source_backed` extraction provenance; classifications/mappings/estimates carry `ai_estimate` or reviewed provenance as applicable; deterministic calculations are `deterministic_derived`. AI estimates are never silently promoted to verified/source-backed status.

## 7. Database Interaction Flow

### 7.1 Interaction principles
- Route Handlers and server-side services/engines are the primary callers of data-access logic.
- Every interactive request resolves the anonymous session and scopes reads/writes to that session where applicable.
- Data validation occurs before writes and after/around discovery parsing, upload handling, and AI output parsing.
- PostgreSQL (via Supabase) is the system of record for MVP application data; Supabase Storage holds only approved personal-note objects.
- Queries should be scoped by session, academic context, plan identifiers, syllabus version, and engine ownership to support correctness and predictable behaviour.
- Engines write only their owned tables; cross-engine reads use published outputs/contracts.

### 7.2 Database interaction flow diagram (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant UI as Frontend UI
    participant RH as Route Handler / Server Entry
    participant VAL as Validation + Session
    participant SVC as Service / Engine Contract
    participant DAL as Data Access (Supabase client)
    participant PG as PostgreSQL
    participant ST as Supabase Storage

    UI->>RH: Read/write request
    RH->>VAL: Validate payload/params + resolve session
    alt Validation/scope fails
      VAL-->>RH: Errors
      RH-->>UI: 4xx response
    else Validation passes
      RH->>SVC: Execute use case / contract
      alt Personal note upload
        SVC->>ST: Store private object
        SVC->>DAL: Write metadata (owned)
      else DB operation
        SVC->>DAL: Query/command (owned/published reads)
        DAL->>PG: SQL over Supabase
        PG-->>DAL: Result
        DAL-->>SVC: Mapped data
      end
      SVC-->>RH: Outcome
      RH-->>UI: JSON/render data
    end
```

## 8. Proposed Database Entities and Relationships

> **Note:** This is a proposed logical model for MVP planning and documentation consistency. Exact table/column names, constraints, indexes, enums, and RLS/policy choices are finalised during Phase 2 (database design and Supabase integration). Ownership indicates which engine/service is the primary writer.

### 8.1 Entity overview

| Entity | Owner / writer | Purpose | Key fields (proposed) |
| --- | --- | --- | --- |
| `programs` | catalog/seed | Supported programs | `id`, `name` (BSc CS/BSc IT), `university` |
| `academic_terms` | catalog/seed | Semester structure | `id`, `program_id`, `label`, `sequence_no` |
| `subjects` | catalog/syllabus seed | Subject catalog per term | `id`, `program_id`, `academic_term_id`, `name`, `code` (optional) |
| `syllabus_versions` | syllabus maintenance | Versioned official syllabus | `id`, `subject_id`, `version_label`, `source_ref`, `effective_date`, `status` |
| `syllabus_units` | syllabus maintenance | Units within a syllabus subject | `id`, `syllabus_version_id`, `unit_no`, `title` |
| `syllabus_topics` | syllabus maintenance | Canonical topics | `id`, `syllabus_unit_id`, `syllabus_version_id`, `subject_id`, `code`, `name`, `normalized_name`, `sequence_no` |
| `topic_aliases` | syllabus maintenance / reviewed AI mapping | Alternative labels mapped to canonical topics | `id`, `syllabus_topic_id`, `alias`, `normalized_alias`, `provenance`, `status` |
| `sessions` | session service | Anonymous server-issued sessions | `id`, `created_at`, `last_seen_at`, `expires_at`, `status` |
| `session_contexts` | session service | Onboarding selections | `id`, `session_id`, `program_id`, `academic_term_id`, `selected_subject_ids` (JSON), `selected_topic_ids` (JSON), `updated_at` |
| `discovery_runs` | Resource Discovery | Discovery job execution/audit | `id`, `scope`, `config_version`, `status`, `started_at`, `completed_at`, `summary` (JSON), `error_summary` |
| `discovery_pages` | Resource Discovery | Pages/sections visited | `id`, `run_id`, `url`, `section_context` (JSON), `status`, `skip_reason`, `visited_at` |
| `resources` | Resource Discovery (register), AI Analysis/review (applied classification links) | Discovered/curated resource records | `id`, `subject_id` (applied, nullable if uncertain), `type` (applied), `title`, `academic_year/session` (optional), `source_name`, `source_url`, `observed_section` (JSON), `observed_labels` (JSON), `access_reference`, `content_hash`, `discovery_run_id`, `status` (active/inactive/pending_review), `first_seen_at`, `last_seen_at` |
| `pyq_papers` | Resource Discovery (candidate), AI Analysis (analysis/readability status) | PYQ paper records | `id`, `resource_id`, `subject_id` (applied), `paper_year`, `exam_session`, `file_hash`, `text_status`, `analysis_status`, `analysis_version`, `stale_reason`, `notes` |
| `resource_classifications` | AI Analysis / operator review | Classification proposals and decisions | `id`, `resource_id`, `run_id` (optional), `observed` (JSON), `proposed` (JSON), `confidence`, `provenance`, `model/prompt_version`, `threshold_applied`, `status` (proposed/auto_applied/pending_review/accepted/rejected), `reviewed_by/context`, `reviewed_at`, `created_at` |
| `personal_notes` | Personal Notes service | Session-private uploaded notes | `id`, `session_id`, `subject_id` (optional), `original_filename`, `storage_path`, `mime_type`, `size_bytes`, `checksum`, `uploaded_at`, `deleted_at` (optional) |
| `exam_plans` | Scheduling (header via service) | Plan header | `id`, `session_id`, `name`, `daily_study_hours`, `start_date`, `revision_ratio`, `syllabus_version_refs` (JSON), `created_at`, `updated_at` |
| `exam_plan_subjects` | Scheduling/service | Subjects and exam dates in plan | `id`, `exam_plan_id`, `session_id`, `subject_id`, `syllabus_version_id`, `exam_date` |
| `exam_plan_topics` | Scheduling/service | Selected/manual topics in plan | `id`, `exam_plan_id`, `session_id`, `exam_plan_subject_id`, `syllabus_topic_id` (nullable if manual), `is_canonical`, `custom_title`, `estimated_minutes`, `revision_required`, `provenance` |
| `schedule_versions` | Scheduling Engine | Schedule generation/recalculation history | `id`, `exam_plan_id`, `version_no`, `trigger`, `reference_date`, `inputs_snapshot` (JSON), `overflow_summary` (JSON), `created_at` |
| `study_tasks` | Scheduling Engine | Planned study/revision tasks | `id`, `schedule_version_id`, `exam_plan_id`, `session_id`, `exam_plan_subject_id`, `exam_plan_topic_id`, `task_type` (study/revision), `scheduled_date`, `planned_minutes`, `priority_snapshot`, `is_current` |
| `study_task_events` | Progress Engine | Completion/missed/reopen history | `id`, `study_task_id`, `exam_plan_id`, `session_id`, `event_type`, `effective_at`, `metadata` (JSON) |
| `readiness_snapshots` | Progress Engine | Readiness history | `id`, `exam_plan_id`, `session_id`, `score` (nullable when not available), `components` (JSON), `selected_coverage`, `syllabus_coverage`, `syllabus_version_refs` (JSON), `reference_date`, `computed_at` |
| `analysis_runs` | AI Analysis Engine | PYQ/classification analysis runs | `id`, `scope_type`, `scope_ids` (JSON), `content_hash`, `prompt_version`, `provider`, `model`, `status`, `papers_used`, `papers_failed`, `token_usage` (JSON), `cost_estimate`, `started_at`, `completed_at`, `error_code` |
| `pyq_questions` | AI Analysis Engine | Extracted questions | `id`, `pyq_paper_id`, `analysis_run_id`, `question_number`, `question_text`, `page_ref`, `marks` (optional), `extraction_confidence`, `provenance`, `review_status` |
| `pyq_question_topics` | AI Analysis Engine | Question-to-canonical-topic mappings | `id`, `question_id`, `syllabus_topic_id` (nullable if unmapped), `mapping_label`, `confidence`, `provenance`, `accepted_status` |
| `pyq_similarity_groups` | AI Analysis Engine | Suggested similar/recurring groups | `id`, `subject_id`, `analysis_run_id`, `label`, `confidence`, `provenance` |
| `pyq_similarity_members` | AI Analysis Engine | Group membership | `id`, `group_id`, `question_id` |
| `topic_pyq_signals` | AI Analysis Engine (deterministic computation) | Deterministic frequency/evidence per canonical topic | `id`, `syllabus_topic_id`, `subject_id`, `frequency_count`, `papers_count`, `window`, `latest_exam_year` (optional), `computed_at`, `provenance` (`deterministic_derived`) |
| `topic_ai_insights` | AI Analysis Engine | AI estimates (difficulty/effort/importance) | `id`, `syllabus_topic_id`, `analysis_run_id`, `difficulty_estimate`, `estimated_minutes`, `importance_recommendation`, `confidence`, `provider`, `model`, `prompt_version`, `provenance` (`ai_estimate`) |
| `ai_conversations` | Assistant service | Plan-scoped conversations | `id`, `exam_plan_id`, `session_id`, `created_at`, `updated_at` |
| `ai_messages` | Assistant service | Conversation messages | `id`, `conversation_id`, `session_id`, `role`, `content`, `context_snapshot` (JSON, optional), `provenance`, `provider`, `model`, `tokens_in`, `tokens_out`, `created_at` |
| `ai_usage_logs` | AI adapter / engines / assistant | AI operation usage/audit | `id`, `operation`, `engine_or_service`, `exam_plan_id` (optional), `session_id` (optional), `provider`, `model`, `tokens_in`, `tokens_out`, `latency_ms`, `status`, `error_code`, `estimated_cost`, `created_at` |

### 8.2 Relationships (logical)

- A **program** has many **academic terms** and **subjects**. A **subject** has many **syllabus_versions**.
- A **syllabus_version** has many **syllabus_units**; a **syllabus_unit** has many **syllabus_topics** (canonical). A **syllabus_topic** may have many **topic_aliases**.
- A **session** has one current **session_context** (or history) and many **personal_notes**, **exam_plans**, and session-scoped records.
- A **discovery_run** has many **discovery_pages** and may register many **resources** and **pyq_papers** candidates.
- A **resource** may have many **resource_classifications** (history) and may be linked to one **pyq_paper**. A **pyq_paper** belongs to a subject (applied mapping) and has many **pyq_questions**.
- An **analysis_run** produces **pyq_questions**, **pyq_question_topics**, **pyq_similarity_groups/members**, **topic_ai_insights**, **topic_pyq_signals**, and may produce **resource_classifications**.
- **pyq_question_topics** map questions to **syllabus_topics** (canonical). **topic_pyq_signals** and **topic_ai_insights** are keyed to **syllabus_topics**.
- An **exam_plan** belongs to a **session**, references syllabus version(s), and has many **exam_plan_subjects**, **exam_plan_topics**, **schedule_versions**, **readiness_snapshots**, and **ai_conversations**.
- A **schedule_version** has many **study_tasks**. **study_task_events** record progress against **study_tasks**. Progress and readiness are derived/persisted by the Progress Engine.
- An **ai_conversation** has many **ai_messages** and is scoped to a plan and session.

### 8.3 Entity relationship diagram (Mermaid)

```mermaid
erDiagram
    PROGRAMS ||--o{ ACADEMIC_TERMS : has
    PROGRAMS ||--o{ SUBJECTS : includes
    ACADEMIC_TERMS ||--o{ SUBJECTS : groups
    SUBJECTS ||--o{ SYLLABUS_VERSIONS : versions
    SYLLABUS_VERSIONS ||--o{ SYLLABUS_UNITS : contains
    SYLLABUS_UNITS ||--o{ SYLLABUS_TOPICS : contains
    SYLLABUS_TOPICS ||--o{ TOPIC_ALIASES : maps

    SESSIONS ||--o{ SESSION_CONTEXTS : has
    SESSIONS ||--o{ PERSONAL_NOTES : uploads
    SESSIONS ||--o{ EXAM_PLANS : owns

    DISCOVERY_RUNS ||--o{ DISCOVERY_PAGES : visits
    DISCOVERY_RUNS ||--o{ RESOURCES : discovers
    RESOURCES ||--o{ RESOURCE_CLASSIFICATIONS : classified_by
    RESOURCES ||--o| PYQ_PAPERS : may_be
    PYQ_PAPERS ||--o{ PYQ_QUESTIONS : contains

    ANALYSIS_RUNS ||--o{ PYQ_QUESTIONS : extracts
    PYQ_QUESTIONS ||--o{ PYQ_QUESTION_TOPICS : mapped_to
    SYLLABUS_TOPICS ||--o{ PYQ_QUESTION_TOPICS : canonical_target
    ANALYSIS_RUNS ||--o{ PYQ_SIMILARITY_GROUPS : suggests
    PYQ_SIMILARITY_GROUPS ||--o{ PYQ_SIMILARITY_MEMBERS : includes
    PYQ_QUESTIONS ||--o{ PYQ_SIMILARITY_MEMBERS : member
    SYLLABUS_TOPICS ||--o{ TOPIC_PYQ_SIGNALS : evidenced
    SYLLABUS_TOPICS ||--o{ TOPIC_AI_INSIGHTS : estimated
    ANALYSIS_RUNS ||--o{ TOPIC_AI_INSIGHTS : produces
    ANALYSIS_RUNS ||--o{ RESOURCE_CLASSIFICATIONS : proposes

    EXAM_PLANS ||--o{ EXAM_PLAN_SUBJECTS : includes
    EXAM_PLANS ||--o{ EXAM_PLAN_TOPICS : selects
    EXAM_PLANS ||--o{ SCHEDULE_VERSIONS : versions
    SCHEDULE_VERSIONS ||--o{ STUDY_TASKS : allocates
    STUDY_TASKS ||--o{ STUDY_TASK_EVENTS : tracked_by
    EXAM_PLANS ||--o{ READINESS_SNAPSHOTS : reports
    EXAM_PLANS ||--o{ AI_CONVERSATIONS : has
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains

    SESSIONS {
      string id PK
      datetime created_at
      datetime expires_at
    }
    SYLLABUS_VERSIONS {
      string id PK
      string subject_id FK
      string version_label
      string source_ref
    }
    SYLLABUS_TOPICS {
      string id PK
      string syllabus_unit_id FK
      string syllabus_version_id FK
      string name
      string normalized_name
    }
    DISCOVERY_RUNS {
      string id PK
      string status
      datetime started_at
      json summary
    }
    RESOURCES {
      string id PK
      string subject_id FK
      string type
      string source_url
      string content_hash
      json observed_labels
      string status
    }
    RESOURCE_CLASSIFICATIONS {
      string id PK
      string resource_id FK
      json observed
      json proposed
      float confidence
      string status
    }
    PERSONAL_NOTES {
      string id PK
      string session_id FK
      string storage_path
      string mime_type
      int size_bytes
    }
    EXAM_PLANS {
      string id PK
      string session_id FK
      string name
      float daily_study_hours
    }
    SCHEDULE_VERSIONS {
      string id PK
      string exam_plan_id FK
      int version_no
      string trigger
      json overflow_summary
    }
    STUDY_TASKS {
      string id PK
      string schedule_version_id FK
      string exam_plan_id FK
      date scheduled_date
      string task_type
      int planned_minutes
    }
    STUDY_TASK_EVENTS {
      string id PK
      string study_task_id FK
      string event_type
      datetime effective_at
    }
    READINESS_SNAPSHOTS {
      string id PK
      string exam_plan_id FK
      float score
      json components
      float syllabus_coverage
    }
    ANALYSIS_RUNS {
      string id PK
      string status
      string content_hash
      string model
    }
    TOPIC_PYQ_SIGNALS {
      string id PK
      string syllabus_topic_id FK
      int frequency_count
      int papers_count
      string window
    }
```

## 9. Separation of Responsibilities

### 9.1 Boundaries
- **Presentation layer (Frontend/UI):** rendering, navigation, onboarding, form interaction, upload selection, user feedback states. No discovery, no direct DB/storage access, no direct AI provider access, and no embedded scheduling/prioritisation/readiness algorithms beyond display formatting.
- **Routing and API boundary (App Router + Route Handlers):** request/response handling, session resolution, parameter parsing, validation, orchestration of engine contracts/services, and status reads. **No** long-running discovery or multi-paper AI analysis in interactive requests.
- **Shared services:** session/context, syllabus reads, resource reads, personal notes validation/storage mediation, validation, AI provider adapter, and assistant. The assistant reads published outputs and writes only conversation/usage records.
- **Resource Discovery Engine:** compliant traversal, candidate registration, dedupe, inactive marking, coverage reporting. Owns discovery tables; no LLM.
- **AI Analysis Engine:** PDF extraction, PYQ analysis, resource classification proposals, caching, validation, deterministic signal computation from accepted mappings. Owns analysis/classification tables; no schedule/progress mutation.
- **Scheduling Engine:** deterministic prioritisation, study/revision allocation, recalculation, overflow, schedule versioning. Owns schedule tables; no AI, no progress mutation.
- **Progress Engine:** completion/missed events, progress summaries, coverage/readiness computation and snapshots. Owns progress/readiness tables; no schedule generation, no AI.
- **Data access/integration layer:** Supabase/PostgreSQL and Supabase Storage operations, scoped and aligned with ownership.

### 9.2 Dependency direction (intended)
- UI → App Router/Route Handlers → Validation/Session → Shared services or Engine contracts → Data access → Supabase/PostgreSQL/Storage
- Protected jobs → Discovery Engine or AI Analysis Engine → (Cheerio/PDF extraction, AI adapter as applicable) → Data access
- AI Analysis Engine → PDF extraction + Provider Adapter → External LLM; validated results → owned tables
- Assistant Service → Context Builder + Provider Adapter → External LLM; validated response → conversation/usage tables
- Scheduling/Progress engines consume published, validated data; they must not import provider-specific AI code.
- Engines may not write each other's owned tables.

### 9.3 AI/non-AI responsibility split

| Concern | AI responsibility | Deterministic application responsibility |
| --- | --- | --- |
| Resource discovery | None | Traverse, register, dedupe, coverage reporting |
| Resource classification | Propose type/program/semester/subject with confidence | Apply threshold/rules, review, preserve original labels, propagate accepted changes |
| Question extraction | Propose question text/topics from extracted PDF text | Validate/store evidence, retain references, compute deterministic signals |
| Topic mapping & importance | Suggest mappings/difficulty/effort/importance with confidence | Bind to canonical topics, compute final priority and verified frequency |
| Similar questions | Suggest groups/patterns with evidence | Validate minimum evidence, label as AI-suggested, store provenance |
| Schedule | None (no direct allocation) | Allocate tasks, respect hours/dates/blocks/revision, version and report overflow |
| Progress & readiness | Explain in natural language (assistant) | Store events/states, compute coverage and readiness, persist snapshots |
| Personal notes | None in MVP | Validate, store privately, serve session-scoped, exclude from AI |

## 10. Error Handling Strategy

### 10.1 Frontend/UI
- Render explicit **loading**, **empty**, and **error** states for onboarding, resource lists, discovery/analysis status, notes, plan views, schedules, progress, and readiness.
- Distinguish "no results" from "not discovered yet", "pending review", and "coverage gap/failed run".
- Show user-friendly validation messages for forms and uploads (invalid dates/hours, unsupported file type/size).
- Provide retry affordances for recoverable failures where appropriate.
- Never claim completeness, verified correctness, or mark prediction when data is partial/unavailable.

### 10.2 API Route Handlers (boundary)
- Resolve session and validate all incoming params/body/query/uploads before invoking services.
- Enforce session scoping; cross-session identifiers must not return data.
- Return consistent error responses with appropriate HTTP status codes, safe messages, and field-level details for validation failures.
- Do not start discovery or multi-paper analysis runs in interactive handlers; return status/read operations instead.
- Avoid leaking secrets, stack traces, storage paths, or sensitive internal details to clients.

### 10.3 Engine and domain/service layer
- **Discovery:** isolate per-item failures, persist partial success, record skips/reasons, enforce locks/idempotency, and never corrupt existing resources on failure.
- **AI Analysis/Classification:** validate outputs before persistence; reject/quarantine invalid output; preserve prior valid analysis on failed reruns; mark dependent analysis stale on reclassification rather than silently reusing it.
- **Scheduling:** apply deterministic fallbacks, produce feasible partial schedules with overflow/at-risk reporting, create new schedule versions, and never overwrite valid progress on failure.
- **Progress:** persist events atomically where possible, compute readiness from stored state, and handle unavailable components/syllabus as `not available` (not zero) per rules.
- **Notes:** reject invalid uploads before storage, avoid partial metadata/object creation, and keep storage failures isolated from core workflows.

### 10.4 Protected jobs and ingestion workflows
- Jobs must be lock-protected, idempotent, and resumable/re-runnable without duplicating data.
- Log operational errors with sufficient context for debugging (without secrets or sensitive content).
- Stop or skip non-compliant/infeasible collection paths when access restrictions are detected; report reasons in run summaries.

### 10.5 AI operations
- Apply request timeouts, bounded retries with exponential backoff, and respect provider rate-limit responses. Never retry indefinitely.
- Enforce output-token limits, concurrency limits, and usage/cost budgets; return an explicit unavailable/limited state when exceeded.
- Validate structured output before persistence. Invalid/partial JSON must not overwrite valid analysis or classifications.
- Mark papers `unreadable`/`partial`/`failed` explicitly and continue with readable papers where possible.
- If AI is unavailable, deterministic planning, progress, and readiness remain usable with stored/manual/syllabus data and clear fallback labelling.
- A failed assistant call must preserve deterministic plan access and expose a safe retry path.
- Treat PDF/PYQ text and discovered content as untrusted input; delimit it in prompts and resist instruction injection.

### 10.6 Database/storage integration layer
- Handle connection/query/storage failures gracefully and surface actionable service-level errors.
- Use transactional/atomic operations where appropriate for multi-step writes (e.g., plan + related records, schedule version + tasks, classification decision + propagation flags, note metadata + object consistency).
- Preserve data integrity with schema constraints (foreign keys, enums/checks, uniqueness, session scoping) and engine-ownership conventions.

## 11. Security, Compliance, and Operational Notes

- Store Supabase, AI provider, and other secrets in environment variables; never commit secrets.
- AI API keys are **server-only**; the browser must never call the provider directly or receive the key.
- Use a server-issued, anonymous session identifier (HTTP-only cookie or equivalent). Scope all session-owned data (context, plans, progress, notes, conversations) to the session.
- Validate all untrusted inputs (user input, request payloads, uploads, discovered content-derived records, AI outputs).
- Treat PDF/PYQ/discovered text as untrusted data for prompt-injection purposes; delimit source content and ignore embedded instructions.
- **Personal notes:** store only in a private bucket, validate type/size, use randomised paths, mediate access server-side, exclude from AI prompts/context in MVP, and state that malware scanning is out of MVP scope.
- **Discovery:** comply with robots/terms, rate limits, and access constraints. Do not bypass authentication, CAPTCHAs, paywalls, or other protections. Discovery runs only via protected operator/job invocation.
- **Third-party resources:** link-only by default. Mirroring/hosting third-party PDFs requires separate approval and legal review.
- Minimise data sent to AI providers; do not include secrets, personal notes, or unrelated personal data. Confirm copyright/data-processing constraints before production use of PYQ content.
- Log AI usage/error metadata and engine run summaries without logging secrets, full sensitive prompts, or personal-note contents.

## 12. Architectural Decisions, Assumptions, and Unresolved Questions

### Documented decisions
- Use a **single Next.js App Router application** for frontend and backend (Route Handlers) in MVP.
- Organise backend behaviour into **four independent engines** — **Resource Discovery, AI Analysis, Scheduling, Progress** — with explicit ownership/contracts and no cross-engine writes.
- Use an **anonymous, server-issued session** (no full accounts) for MVP identity and data scoping.
- Use the **official syllabus** as a read-only, versioned master reference (subjects → units → canonical topics) for selection, mapping, and coverage.
- Run **discovery and AI analysis** through a protected CLI/script execution model; no queue/worker in MVP. Interactive requests read status/results.
- **AI handles understanding/recommendations; deterministic logic handles calculations, allocation, progress, and data consistency.** Deterministic engines must work without live AI.
- **Resource classification is AI-assisted, not AI-authoritative:** proposals carry confidence/provenance, high-confidence may be auto-applied by documented threshold, low-confidence/conflicts require review, and original source labels are preserved.
- **Personal notes** are optional, session-private, stored in Supabase Storage (private bucket) only, and excluded from AI in MVP.
- Persist AI analysis/classification with provenance/confidence and cache by content hash + prompt/analysis version + model (and scope/config as relevant).
- Third-party resources are **link-only** by default; mirroring requires separate approval.
- Use **Supabase/PostgreSQL** as the persistence layer and **Node.js built-in test runner** for deterministic engine/contract tests.

### Assumptions
- Built-in Node.js/Next.js `fetch` is sufficient for permitted server-side HTTP retrieval and AI provider calls.
- A curated, versioned official syllabus for BSc CS and BSc IT can be supplied.
- E-next has at least some statically renderable, compliantly discoverable sections; curated/link-list fallback is acceptable when not.
- At least some PYQ PDFs are text-extractable; unreadable/scanned papers are detected and reported.
- The selected AI provider supports sufficiently reliable structured JSON output and acceptable latency/cost for MVP usage.
- Sending PYQ text/plan context to the selected provider is legally/permission-wise acceptable, subject to review.
- Supabase Storage can be enabled for session-private personal notes under the approved scope.

### Unresolved questions
- **E-next feasibility:** actual page structure, dynamic rendering, robots/terms constraints, and how much is compliantly discoverable.
- **Syllabus source:** official source/version and unit/topic granularity/normalisation.
- **PDF extraction:** which library/approach is approved and how reliably text-based vs scanned papers are distinguished.
- **AI provider/model:** initial provider, model, token/rate/cost budgets, and structured-output reliability.
- **Classification threshold and review:** confidence threshold for auto-apply and operator review workflow.
- **AI evaluation:** acceptable thresholds for question extraction, topic mapping, resource classification, and similar-question grouping.
- **Copyright/privacy:** whether sending extracted PYQ text to an external LLM is permitted, and whether mirroring third-party files is allowed.
- **Analysis triggering and cost control:** maintenance-only vs student-triggerable analysis and abuse controls.
- **Frequency window:** default 10-year rolling window vs all available papers.
- **Exam model:** multiple components per subject and same-day handling details.
- **Session/retention:** session expiry, note/conversation retention, and deletion policy.
- **Readiness weights:** validation of default weights and presentation details (must never be a mark prediction).

