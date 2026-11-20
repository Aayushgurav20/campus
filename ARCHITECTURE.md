# ARCHITECTURE.md

## 1. Purpose

This document describes the MVP architecture for Campus, including component responsibilities, communication paths, data flows, proposed data entities, error handling, and integration boundaries. It is aligned with:

- `PROJECT.md` (scope and modules)
- `REQUIREMENTS.md` (functional/non-functional requirements)
- `TECH_STACK.md` (approved technologies and conventions)
- `DEVELOPMENT_PLAN.md` (incremental implementation phases)

## 2. Architectural Goals and Constraints

### Goals
- Deliver a **small, maintainable MVP** for BSc CS and BSc IT (Mumbai University).
- Support two user-facing modules: **Resources** and **Exam Preparation**, with an **AI integration layer** inside Exam Preparation.
- Keep **business logic separate from presentation**.
- Use **deterministic, explainable logic** for prioritisation ordering, scheduling, countdowns, readiness, progress, and rescheduling.
- Use **AI for understanding and recommendations** (PYQ extraction/classification/pattern recognition, contextual explanations) without making the planner dependent on AI.
- Keep AI outputs **validated, provenance-tagged, and never silently treated as verified academic fact**.
- Keep the scraper **independent of frontend components**.

### Constraints (from approved stack/scope)
- Next.js (App Router), React, JavaScript (no TypeScript), Tailwind CSS, shadcn/ui, Lucide React.
- Backend via Next.js **Route Handlers** (`app/api/.../route.js`) on Node.js runtime.
- Cheerio for server-side HTML parsing/extraction only (not PDF parsing).
- Supabase-managed PostgreSQL for persistence.
- One configurable API-based LLM provider initially, accessed through a server-side provider-independent adapter.
- A PDF text-extraction capability is required for PYQ analysis; the specific library requires approval.
- No AI orchestration framework, custom model training, or vector database in MVP unless explicitly justified and approved.
- No bypassing of authentication, paywalls, CAPTCHAs, or access controls on third-party sites.

## 3. High-Level Architecture Overview

### 3.1 Component responsibilities

| Component | Responsibility | Runs where | Key notes |
| --- | --- | --- | --- |
| Frontend (React UI) | Render pages, forms, lists, schedules, progress states; collect user input; trigger API requests/actions | Browser + server-rendered React tree (RSC) | Prefer Server Components; Client Components only for interactivity |
| Next.js App Router | Route/layout composition, page rendering, loading/error boundaries, endpoint organisation | Next.js app (server) / framework routing | Organises Resources and Exam Preparation flows |
| API Route Handlers | HTTP boundary for frontend/backend communication; input validation; orchestration of service calls; response shaping | Next.js server (Node.js runtime) | Thin handlers; delegate logic to services |
| Resource service | Resource query logic, filtering, categorisation, mapping to UI-facing DTOs | Server-side (Node.js) | Reads from DB; independent of scraping execution |
| Scraper service | Orchestrates compliant resource collection workflows (fetch + parse + normalise) | Server-side/offline or controlled backend context (Node.js) | Independent of frontend; not invoked by UI components |
| Cheerio extraction | Parse HTML and extract candidate resource/PYQ metadata fields | Server-side (Node.js) | HTML extraction only; never used as a PDF parser |
| PDF text extraction | Extract text/page references from PYQ PDFs for analysis | Server-side (Node.js) | Library TBD/approved; unreadable papers flagged |
| Data validation | Validate user/API inputs, scraped/collected records, and AI outputs before use/persistence | Server-side (shared validation modules) | Enforces required fields, formats, provenance, constraints |
| Exam preparation service | Plan/topic CRUD orchestration, countdowns, progress updates, rescheduling triggers, context assembly | Server-side (Node.js) | Orchestrates AI and deterministic domain logic |
| AI analysis service | Coordinates PDF text extraction, AI question/topic/pattern analysis, and structured analysis persistence | Server-side (Node.js) | Calls provider adapter; validates before storage |
| AI provider adapter | Provider-independent server-side interface for LLM calls; normalises requests/responses | Server-side (Node.js) | One configurable provider initially; keys server-only |
| AI follow-up assistant service | Builds plan-scoped context, enforces guardrails, calls AI, validates/returns grounded responses | Server-side (Node.js) | Not a generic chatbot; no direct data mutation |
| Context builder | Assembles bounded, plan-scoped context from plans, analysis, progress, priorities, and remaining time | Server-side (Node.js) | Minimises data sent to provider; respects token limits |
| PYQ analysis and deterministic prioritisation | Combine validated PYQ evidence, AI recommendations, effort estimates, revision needs, and remaining time into explainable priority outputs | Server-side domain logic (Node.js) | AI recommends; deterministic rule computes final priority |
| Readiness engine | Compute deterministic readiness score/components from progress, coverage, revision, and time feasibility | Server-side domain logic (Node.js) | No AI dependency; explainable |
| Schedule generation | Generate and redistribute daily study/revision tasks within constraints | Server-side domain logic (Node.js) | Respects daily hours, blocks, revision policy, exam dates |
| AI provider (external) | Executes LLM inference for analysis/assistant operations | External HTTP API | Configured via server-side env; no direct browser access |
| Supabase | Managed data platform/client integration for PostgreSQL access | Managed platform + server integration | Credentials via environment variables |
| PostgreSQL | Persistent relational storage for catalog/resource/analysis/planning data | Supabase-managed database | Source of truth for MVP app data |

### 3.2 High-level architecture diagram (Mermaid)

```mermaid
flowchart LR
    subgraph Client[Client Browser]
      UI[Frontend UI\nReact + Tailwind + shadcn/ui]
      NOTE[UI never calls AI provider,\ndatabase, or scraper directly]
    end

    subgraph NextApp[Next.js Application - App Router on Node.js]
      AR[App Router\nPages/Layouts/Server Components]
      RH[API Route Handlers\napp/api/.../route.js]
      VAL[Data Validation & Provenance Checks]

      subgraph Domain[Server-side Services / Domain Logic]
        RS[Resource Service]
        EPS[Exam Preparation Service]
        CTX[Context Builder]
        PYQ[PYQ Evidence &\nDeterministic Prioritisation]
        SCH[Schedule Generation\nstudy + revision]
        READY[Readiness Engine]
        AIAS[AI Analysis Service]
        AIS[AI Follow-up Assistant Service]
      end

      subgraph AIBoundary[AI Integration Boundary]
        ADP[Provider Adapter\nserver-only]
      end

      subgraph Collection[Resource Collection - Independent of Frontend]
        SS[Scraper Service]
        CH[Cheerio HTML Extraction]
        PDF[PDF Text Extraction\nlibrary TBD/approved]
      end
    end

    subgraph External[External Services]
      AIP[(Configurable LLM API)]
      EN[(E-next Website)]
    end

    subgraph Data[Persistence]
      SB[Supabase]
      PG[(PostgreSQL)]
    end

    UI <--> AR
    UI <--> RH
    UI -.-> NOTE
    AR --> RS
    AR --> EPS
    RH --> VAL
    VAL --> RS
    VAL --> EPS
    VAL --> AIAS
    VAL --> AIS
    EPS --> PYQ
    EPS --> SCH
    EPS --> READY
    EPS --> CTX
    AIAS --> PDF
    AIAS --> ADP
    AIS --> CTX
    AIS --> ADP
    ADP --> AIP
    AIAS --> VAL
    AIS --> VAL
    RS --> SB
    EPS --> SB
    AIAS --> SB
    AIS --> SB
    SS --> VAL
    SS --> CH
    SS --> SB
    CH -. parses HTML from .-> SS
    SS -. compliant HTTP fetch\n(if feasible) .-> EN
    SB --> PG
```

### 3.3 AI-augmented exam preparation pipeline (conceptual)

The requested pipeline is represented below. Note that PYQ analysis is an **asynchronous/background-capable** stage with caching, and the scheduling/progress engines are deterministic. AI does not allocate tasks; it supplies validated analysis and recommendations.

**Terminology note:** "Frequency Analysis" in this pipeline refers to AI-assisted extraction of question/topic evidence. The numeric frequency totals are computed by application logic from actual stored question-paper mappings (see 6.2–6.3 and the frequency rule in `REQUIREMENTS.md`), not invented by the model.

```text
           EXAM PREPARATION
                  |
                  v
           STUDENT INPUT
                  |
                  v
             PYQ SERVICE
                  |
                  v
             AI ANALYSIS
                  |
          Topic Identification
          Frequency Analysis
          Pattern Recognition
                  |
                  v
          STRUCTURED RESULTS
                  |
                  v
          SCHEDULING ENGINE
                  |
          Daily Study Targets
          Priority Allocation
          Schedule Adjustment
                  |
                  v
          PROGRESS ENGINE
                  |
          Completion Tracking
          Readiness Calculation
                  |
                  v
          STUDENT DASHBOARD
                  |
                  v
          AI FOLLOW-UP ASSISTANT
                  |
          Contextual Responses
```

```mermaid
flowchart TD
    EP[Exam Preparation] --> SI[Student Input]
    SI --> PYQS[PYQ Service\npapers, metadata, readability]
    PYQS --> AIA[AI Analysis\nquestion extraction, topic classification,\nsimilarity/pattern suggestions]
    AIA --> SR[Structured Results\nsource-backed questions + labelled estimates]
    SR --> SE[Scheduling Engine\npriority ordering, study + revision allocation]
    SE --> PE[Progress Engine\ncompletion tracking, readiness]
    PE --> DASH[Student Dashboard]
    DASH --> ASST[AI Follow-up Assistant\nplan-scoped context]
    ASST --> RESP[Contextual Responses]

    AIA -. validated before storage .-> SR
    SE -. deterministic allocation .-> PE
    PE -. deterministic readiness .-> DASH
    ASST -. no direct mutation .-> PE
```

## 4. Frontend-to-Backend Communication

### 4.1 Communication patterns (MVP)
- **Server-rendered reads (preferred where suitable):** App Router Server Components call server-side service functions to fetch data for initial page rendering (e.g., resource listings, plan views), reducing client-side data-fetch complexity.
- **Client-initiated mutations/interactions:** Client Components submit forms or trigger actions (create plan, update progress, generate/reschedule) via HTTP requests to Route Handlers.
- **Route Handlers as boundary:** Route Handlers validate inputs, invoke services/domain logic, and return structured JSON responses (or appropriate HTTP errors).
- **No direct frontend-to-database access:** UI components do not connect directly to PostgreSQL.
- **No frontend scraping:** UI never fetches/parses E-next pages directly.
- **No direct frontend-to-AI access:** UI never calls the LLM provider or holds AI API keys. Analysis/assistant requests go through Route Handlers and server-side services.
- **Asynchronous analysis:** PYQ analysis requests return a status/job reference; the UI reflects `pending`/`processing`/`analysed`/`partial`/`unreadable`/`failed` states without blocking schedule or progress views.
- **Assistant requests:** Client Components send plan-scoped questions to a Route Handler; the server builds context, calls the provider, validates the response, and returns a grounded answer.

### 4.2 Frontend-to-backend communication diagram (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant UI as Frontend UI (React)
    participant AR as App Router / Server Components
    participant RH as API Route Handlers
    participant VAL as Data Validation
    participant SVC as Resource/Exam Services
    participant DB as Supabase/PostgreSQL

    U->>UI: Navigate / interact
    alt Server-rendered page load (read)
      UI->>AR: Request route
      AR->>SVC: Call server-side service
      SVC->>DB: Query data
      DB-->>SVC: Rows/results
      SVC-->>AR: View data/DTO
      AR-->>UI: Rendered HTML/UI
    else Client action (create/update/generate/reschedule)
      UI->>RH: HTTP request (JSON/form payload)
      RH->>VAL: Validate input
      VAL-->>RH: Valid / validation errors
      alt Invalid input
        RH-->>UI: 4xx with error details
      else Valid input
        RH->>SVC: Execute use case
        SVC->>DB: Read/write data
        DB-->>SVC: Persisted/results
        SVC-->>RH: Outcome
        RH-->>UI: Success response (JSON/state trigger)
        UI-->>U: Updated UI/progress/schedule
      end
    end
```

## 5. Resource Collection Data Flow (E-next to Storage)

### 5.1 Design intent and boundaries
- The **scraper service is independent of frontend components** and is not part of user-facing request/response rendering.
- Collection is a **backend/operational workflow** (manual trigger, script, or controlled server-side job) that stores validated records for later retrieval.
- Collection may register PYQ PDFs as analysis candidates (metadata/hash/readability status) but **must not invoke the LLM**; AI analysis is a separate, independently triggered workflow.
- **Do not assume E-next has a public API.** Before implementation, investigate:
  - Actual website structure and URL patterns
  - Content availability and consistency
  - Access restrictions (authentication, rate limits, CAPTCHAs, geo/IP restrictions)
  - Legal/ethical and terms-of-use constraints relevant to compliant collection
  - Technical scraping feasibility with Cheerio (static HTML vs dynamic/client-rendered content)
- **Compliance constraint:** Do not bypass authentication, access controls, or website restrictions.

### 5.2 Resource collection flow diagram (Mermaid)

```mermaid
flowchart TD
    A[Start collection workflow\nmanual/controlled trigger] --> B[Feasibility & access check\nstructure, permissions, restrictions]
    B -->|Not feasible or not permitted| X[Stop workflow\nlog reason and unresolved issues]
    B -->|Feasible and permitted| C[Scraper Service: request allowed pages/resources]
    C --> D[Receive HTML/content response]
    D --> E[Cheerio Extraction\nparse and extract fields]
    E --> F[Normalise candidate records\nprogram/year/semester/subject/type/title/ref]
    F --> G[Data Validation\nrequired fields, formats, safe references]
    G -->|Invalid| H[Reject/quarantine record\nlog validation errors]
    G -->|Valid| I[Deduplicate / upsert logic\n(service-level rule)]
    I --> J[Store resource metadata in Supabase/PostgreSQL]
    H --> K[Collection summary/report]
    J --> K
    X --> K
    K --> L[Resources Module reads stored records\n(no live scraping dependency)]
```

### 5.3 Resource retrieval flow (application runtime)
- User browses Resources UI → App Router/Route Handler requests data → Resource service queries PostgreSQL via Supabase → validated/stored records returned to UI.
- If scraper has never run or collection is incomplete, UI shows empty/partial states based on stored data (not scraper errors).

### 5.4 PYQ registration and analysis handoff
- Collected/curated PYQ PDFs are registered as `pyq_papers` with paper metadata, source, content hash/file identity, and an initial analysis status (`pending`).
- A readability/text-extraction step marks papers `unreadable`/`partial` where applicable.
- The AI analysis service consumes registered readable papers; the collection/scraper path does **not** invoke the LLM.
- The Resources Module continues to serve registered resources independently of whether analysis has run.
- Analysis results/evidence are stored separately from raw resource metadata, with provenance and cache keys.

## 6. Exam Preparation Data Flow

### 6.1 Exam preparation flow diagram (Mermaid)

```mermaid
flowchart TD
    A[User creates/edits exam plan] --> B[Input: subjects, exam dates,\ndaily study hours, topics]
    B --> C[Route Handler boundary\nvalidate input]
    C -->|Invalid| C1[Return validation errors]
    C -->|Valid| D[Exam Preparation Service]
    D --> E[Persist plan, subjects, topics\nSupabase/PostgreSQL]
    E --> F{Valid PYQ analysis\navailable/cached?}
    F -->|No| G[AI Analysis Service\nPDF text -> AI -> validation]
    G --> H[Store structured analysis\nsource-backed evidence + AI estimates]
    F -->|Yes| H
    H --> I[Deterministic prioritisation\nverified frequency + bounded AI recommendation\n+ urgency + revision need]
    I --> J[Revision-aware schedule generation\ndaily limits, block rules, exam boundaries]
    J --> K[Persist study/revision tasks]
    K --> L[Student dashboard\ncountdown, priorities, schedule, readiness]

    L --> M[User marks study/revision tasks]
    M --> N[Progress engine updates state]
    N --> O[Readiness engine recomputes\ncompletion, coverage, revision, time feasibility]
    O --> P{Reschedule needed?}
    P -->|No| L
    P -->|Yes| Q[Adaptive rescheduling\nremaining days only]
    Q --> R[Persist updated schedule\nor report overflow]
    R --> L

    L --> S[AI follow-up assistant\nplan-scoped context]
    S --> T[Grounded response\nno data mutation]
    T --> L

    G -. AI unavailable/failure .-> U[Deterministic fallback\nmanual/stored topics + labelled estimates]
    U --> I
```

### 6.2 Deterministic logic placement
- **Deterministic prioritisation**, **schedule generation**, **readiness**, and **rescheduling** are domain logic components (service modules), not UI components and not AI responsibilities.
- They consume explicit inputs (plan dates, daily hours, topics, verified PYQ evidence, bounded AI estimates, progress state, revision state, reference date) and produce explainable outputs (priority components, scheduled tasks, readiness components, overflow indicators).
- The same logic is reused for initial generation and adaptive rescheduling (with updated remaining time and pending work).
- AI outputs are **inputs** to this logic only after validation; AI never writes tasks, progress, readiness values, or verified academic facts directly.

### 6.3 AI PYQ analysis workflow (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant U as User/Maintenance
    participant RH as Route Handler
    participant AIAS as AI Analysis Service
    participant PDF as PDF Text Extraction
    participant ADP as AI Provider Adapter
    participant AIP as LLM Provider
    participant VAL as Validation/Provenance
    participant PYQ as Deterministic PYQ Logic
    participant DB as Supabase/PostgreSQL

    U->>RH: Request analysis for subject/papers
    RH->>AIAS: Validate request + start analysis
    AIAS->>DB: Load papers, hashes, cached analysis
    alt Valid cached analysis exists
      DB-->>AIAS: Cached structured analysis
      AIAS-->>RH: Return cached result + status
    else Analysis required
      AIAS->>PDF: Extract text + page references
      PDF-->>AIAS: Text or unreadable/partial status
      AIAS->>ADP: Request JSON analysis (untrusted text delimited)
      ADP->>AIP: Provider HTTP request
      AIP-->>ADP: Raw response
      ADP-->>AIAS: Parsed candidate JSON
      AIAS->>VAL: Validate schema, fields, confidence, provenance
      alt Invalid output
        VAL-->>AIAS: Reject/quarantine
        AIAS->>DB: Record failed status (preserve prior valid result)
        AIAS-->>RH: Failure/partial status
      else Valid output
        VAL-->>AIAS: Validated candidate data
        AIAS->>DB: Store questions/mappings/estimates with provenance
        AIAS->>PYQ: Compute frequencies from actual paper mappings
        PYQ->>DB: Store deterministic signals
        AIAS-->>RH: Structured analysis + papers used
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
    RH->>AIS: Validate plan/question/guardrails
    AIS->>CTX: Build bounded context
    CTX->>DB: Load plan, analysis, priorities, progress, readiness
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
- **Caching:** Analysis is keyed by paper content hash + prompt/analysis version + model. Unchanged papers are reused; explicit re-analysis can refresh results.
- **Usage and limits:** Log operation type, provider/model, token usage (when available), latency, status, and estimated cost. Enforce timeouts, bounded retries/backoff, concurrency, and budgets.
- **No direct data authority:** AI cannot write schedules, progress, readiness, or verified records. Application services own persistence and state transitions.
- **Provenance:** AI-generated inferences/estimates carry `ai_estimate` provenance and confidence where available; source-grounded extracted questions carry `source_backed` provenance with extraction confidence; deterministic calculations are labelled `deterministic_derived`. AI estimates are never silently promoted to verified/source-backed status.

## 7. Database Interaction Flow

### 7.1 Interaction principles
- Route Handlers and server-side services are the primary callers of data-access logic.
- Data validation occurs before writes and after/around external ingestion parsing where applicable.
- PostgreSQL (via Supabase) is the system of record for MVP application data.
- Queries should be scoped by academic context and plan identifiers to support efficient retrieval and predictable behaviour.

### 7.2 Database interaction flow diagram (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant UI as Frontend UI
    participant RH as Route Handler / Server Entry
    participant VAL as Data Validation
    participant SVC as Domain Service
    participant DAL as Data Access Layer (Supabase client/queries)
    participant PG as PostgreSQL

    UI->>RH: Read/write request
    RH->>VAL: Validate payload/params
    alt Validation fails
      VAL-->>RH: Errors
      RH-->>UI: 4xx response
    else Validation passes
      RH->>SVC: Execute use case
      SVC->>DAL: Query/command
      DAL->>PG: SQL over Supabase
      PG-->>DAL: Result set / write result
      DAL-->>SVC: Mapped data/result
      SVC-->>RH: Domain response
      RH-->>UI: JSON/render data
    end
```

## 8. Proposed Database Entities and Relationships

> **Note:** This is a proposed logical model for MVP planning and documentation consistency. Exact table/column names, constraints, and indexes are finalised during Phase 2 (database design and Supabase integration).

### 8.1 Entity overview

| Entity | Purpose | Key fields (proposed) |
| --- | --- | --- |
| `programs` | Supported academic programs | `id`, `name` (BSc CS/BSc IT), `university` |
| `academic_terms` | Year/semester (or equivalent term) structure | `id`, `program_id`, `label`, `sequence_no` |
| `subjects` | Subject catalog entries | `id`, `program_id`, `academic_term_id` (nullable if flexible), `name`, `code` (optional) |
| `resources` | Resource metadata and access references | `id`, `subject_id`, `type` (PYQ/STUDY_MATERIAL), `title`, `academic_year`/`session` (optional), `source_name`, `source_url` (optional), `access_url`/`reference`, `content_hash` (optional), `metadata` (optional JSON) |
| `pyq_papers` | PYQ paper-level records and analysis status | `id`, `resource_id`, `subject_id`, `paper_year`, `exam_session`, `source_name`, `file_hash`, `text_status`, `analysis_status`, `analysis_version`, `notes` |
| `pyq_questions` | Questions extracted from actual papers | `id`, `pyq_paper_id`, `analysis_run_id`, `question_number`, `question_text`, `page_ref`, `marks` (optional), `extraction_confidence`, `provenance` (`source_backed`), `review_status` |
| `pyq_question_topics` | Question-to-topic classifications | `id`, `question_id`, `topic_id`, `confidence`, `provenance` (`ai_estimate`/`source_backed`), `review_status` |
| `pyq_similarity_groups` | Similar/recurring question groups suggested by AI | `id`, `subject_id`, `analysis_run_id`, `label`, `confidence`, `provenance` (`ai_estimate`) |
| `pyq_similarity_members` | Questions belonging to a similarity group | `id`, `group_id`, `question_id` |
| `topics` | Topics used for prioritisation/planning | `id`, `subject_id`, `name`, `source` (manual/pyq_derived), `default_effort_minutes` (optional) |
| `topic_pyq_signals` | Deterministic PYQ-derived evidence | `id`, `topic_id`, `subject_id`, `frequency_count`, `papers_count`, `latest_exam_year` (optional), `computed_at`, `provenance` (`deterministic_derived`) |
| `topic_ai_insights` | AI estimates for topic difficulty/effort/importance | `id`, `topic_id`, `analysis_run_id`, `difficulty_estimate`, `estimated_minutes`, `importance_recommendation`, `confidence`, `provider`, `model`, `prompt_version`, `provenance` (`ai_estimate`) |
| `pyq_analysis_runs` | Track analysis/caching/usage for PYQ processing | `id`, `subject_id`, `paper_ids` (JSON), `content_hash`, `prompt_version`, `provider`, `model`, `status`, `papers_used`, `papers_failed`, `token_usage`, `cost_estimate`, `started_at`, `completed_at`, `error_code` |
| `exam_plans` | Exam preparation plan header | `id`, `name`, `daily_study_hours`, `start_date` (optional), `revision_ratio` (default 0.20), `timezone/context` (optional), `created_at`, `updated_at` |
| `exam_plan_subjects` | Subjects included in a plan with exam dates | `id`, `exam_plan_id`, `subject_id`, `exam_date` |
| `exam_plan_topics` | Topics selected/attached to a plan (and optional overrides) | `id`, `exam_plan_id`, `topic_id` (nullable if manual-only), `subject_id`, `custom_title` (optional), `importance_override` (optional), `estimated_minutes`, `revision_required` |
| `study_tasks` | Generated study/revision items per day | `id`, `exam_plan_id`, `exam_plan_subject_id`, `exam_plan_topic_id` (nullable if generic), `task_type` (`study`/`revision`), `scheduled_date`, `planned_minutes`, `priority_rank/score_snapshot` (optional), `status` (pending/completed) |
| `readiness_snapshots` | Stored readiness history for explainability | `id`, `exam_plan_id`, `score`, `components` (JSON), `days_remaining`, `reference_date`, `computed_at` |
| `ai_conversations` | Plan-scoped assistant conversations | `id`, `exam_plan_id`, `created_at`, `updated_at` |
| `ai_messages` | Assistant/user messages and context metadata | `id`, `conversation_id`, `role`, `content`, `context_snapshot` (JSON, optional), `provenance`, `provider`, `model`, `tokens_in`, `tokens_out`, `created_at` |
| `ai_usage_logs` | AI operation usage/cost/error audit | `id`, `operation`, `exam_plan_id` (optional), `provider`, `model`, `tokens_in`, `tokens_out`, `latency_ms`, `status`, `error_code`, `estimated_cost`, `created_at` |
| `ingestion_runs` (optional, operational) | Track scraper/collection executions | `id`, `source_name`, `started_at`, `ended_at`, `status`, `summary`, `error_message` (optional) |

### 8.2 Relationships (logical)

- A **program** has many **academic terms** and many **subjects** (directly or via terms, depending on final model).
- An **academic term** belongs to a **program** and can have many **subjects**.
- A **subject** has many **resources**, many **topics**, and many **pyq_papers**.
- A **pyq_paper** has many **pyq_questions**; each question may have one or many **pyq_question_topics** mappings to **topics**.
- A **pyq_similarity_group** belongs to a subject/analysis run and has many **pyq_similarity_members**, each referencing a question.
- A **topic** may have one or many **topic_pyq_signals** (deterministic evidence) and one or many **topic_ai_insights** (AI estimates).
- A **pyq_analysis_run** belongs to a subject, references analysed paper IDs, and can produce questions, similarity groups, and AI insights.
- An **exam plan** has many **exam_plan_subjects**, **exam_plan_topics**, **study_tasks**, **readiness_snapshots**, **ai_conversations**, and **ai_usage_logs**.
- An **exam_plan_subject** links a plan to a subject and stores the subject-specific **exam date**.
- An **exam_plan_topic** links a plan to a topic/subject context and stores planning-specific effort/overrides and revision requirement.
- A **study_task** belongs to a plan and is associated with a scheduled date, subject/topic context, task type (study/revision), and completion status.
- A **readiness_snapshot** belongs to a plan and stores a deterministic score/components at a point in time.
- An **ai_conversation** belongs to a plan and has many **ai_messages**; conversation data is plan-scoped.
- An **ai_usage_log** records an AI operation's provider/model/token/latency/status/cost metadata and may reference a plan.

### 8.3 Entity relationship diagram (Mermaid)

```mermaid
erDiagram
    PROGRAMS ||--o{ ACADEMIC_TERMS : has
    PROGRAMS ||--o{ SUBJECTS : includes
    ACADEMIC_TERMS ||--o{ SUBJECTS : groups

    SUBJECTS ||--o{ RESOURCES : has
    SUBJECTS ||--o{ TOPICS : has
    SUBJECTS ||--o{ PYQ_PAPERS : has
    SUBJECTS ||--o{ PYQ_ANALYSIS_RUNS : analyses

    PYQ_PAPERS ||--o{ PYQ_QUESTIONS : contains
    PYQ_ANALYSIS_RUNS ||--o{ PYQ_QUESTIONS : produces
    PYQ_QUESTIONS ||--o{ PYQ_QUESTION_TOPICS : classified_as
    TOPICS ||--o{ PYQ_QUESTION_TOPICS : receives

    PYQ_ANALYSIS_RUNS ||--o{ PYQ_SIMILARITY_GROUPS : suggests
    PYQ_SIMILARITY_GROUPS ||--o{ PYQ_SIMILARITY_MEMBERS : includes
    PYQ_QUESTIONS ||--o{ PYQ_SIMILARITY_MEMBERS : member

    TOPICS ||--o{ TOPIC_PYQ_SIGNALS : evidenced_by
    TOPICS ||--o{ TOPIC_AI_INSIGHTS : estimated_by

    EXAM_PLANS ||--o{ EXAM_PLAN_SUBJECTS : includes
    EXAM_PLANS ||--o{ EXAM_PLAN_TOPICS : includes
    EXAM_PLANS ||--o{ STUDY_TASKS : generates
    EXAM_PLANS ||--o{ READINESS_SNAPSHOTS : records
    EXAM_PLANS ||--o{ AI_CONVERSATIONS : has
    EXAM_PLANS ||--o{ AI_USAGE_LOGS : logs

    AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains

    SUBJECTS ||--o{ EXAM_PLAN_SUBJECTS : planned_for
    SUBJECTS ||--o{ EXAM_PLAN_TOPICS : planned_for
    TOPICS ||--o{ EXAM_PLAN_TOPICS : referenced_by

    EXAM_PLAN_SUBJECTS ||--o{ STUDY_TASKS : schedules
    EXAM_PLAN_TOPICS ||--o{ STUDY_TASKS : schedules

    PROGRAMS {
      string id PK
      string name
      string university
    }
    ACADEMIC_TERMS {
      string id PK
      string program_id FK
      string label
      int sequence_no
    }
    SUBJECTS {
      string id PK
      string program_id FK
      string academic_term_id FK
      string name
      string code
    }
    RESOURCES {
      string id PK
      string subject_id FK
      string type
      string title
      string source_name
      string access_reference
      string content_hash
    }
    PYQ_PAPERS {
      string id PK
      string resource_id FK
      string subject_id FK
      int paper_year
      string exam_session
      string file_hash
      string text_status
      string analysis_status
      string analysis_version
    }
    PYQ_ANALYSIS_RUNS {
      string id PK
      string subject_id FK
      string content_hash
      string prompt_version
      string provider
      string model
      string status
      int papers_used
      int papers_failed
      json token_usage
      float cost_estimate
    }
    PYQ_QUESTIONS {
      string id PK
      string pyq_paper_id FK
      string analysis_run_id FK
      int question_number
      string question_text
      string page_ref
      float extraction_confidence
      string provenance
      string review_status
    }
    PYQ_QUESTION_TOPICS {
      string id PK
      string question_id FK
      string topic_id FK
      float confidence
      string provenance
      string review_status
    }
    PYQ_SIMILARITY_GROUPS {
      string id PK
      string subject_id FK
      string analysis_run_id FK
      string label
      float confidence
      string provenance
    }
    PYQ_SIMILARITY_MEMBERS {
      string id PK
      string group_id FK
      string question_id FK
    }
    TOPICS {
      string id PK
      string subject_id FK
      string name
      string source
    }
    TOPIC_PYQ_SIGNALS {
      string id PK
      string topic_id FK
      int frequency_count
      int papers_count
      int latest_exam_year
      string provenance
    }
    TOPIC_AI_INSIGHTS {
      string id PK
      string topic_id FK
      string analysis_run_id FK
      float difficulty_estimate
      int estimated_minutes
      float importance_recommendation
      float confidence
      string provider
      string model
      string prompt_version
      string provenance
    }
    EXAM_PLANS {
      string id PK
      string name
      float daily_study_hours
      date start_date
      float revision_ratio
    }
    EXAM_PLAN_SUBJECTS {
      string id PK
      string exam_plan_id FK
      string subject_id FK
      date exam_date
    }
    EXAM_PLAN_TOPICS {
      string id PK
      string exam_plan_id FK
      string topic_id FK
      string subject_id FK
      int estimated_minutes
      boolean revision_required
    }
    STUDY_TASKS {
      string id PK
      string exam_plan_id FK
      string exam_plan_subject_id FK
      string exam_plan_topic_id FK
      string task_type
      date scheduled_date
      int planned_minutes
      string status
    }
    READINESS_SNAPSHOTS {
      string id PK
      string exam_plan_id FK
      float score
      json components
      int days_remaining
      date reference_date
    }
    AI_CONVERSATIONS {
      string id PK
      string exam_plan_id FK
      string created_at
    }
    AI_MESSAGES {
      string id PK
      string conversation_id FK
      string role
      string content
      json context_snapshot
      string provenance
      string provider
      string model
      int tokens_in
      int tokens_out
    }
    AI_USAGE_LOGS {
      string id PK
      string operation
      string exam_plan_id FK
      string provider
      string model
      int tokens_in
      int tokens_out
      int latency_ms
      string status
      string error_code
      float estimated_cost
    }
```

## 9. Separation of Responsibilities

### 9.1 Boundaries
- **Presentation layer (Frontend/UI):** rendering, navigation, form interaction, user feedback states. No scraping, no direct DB access, no direct AI provider access, and no embedded scheduling/prioritisation/readiness algorithms beyond display formatting.
- **Routing and API boundary (App Router + Route Handlers):** request/response handling, parameter parsing, input validation invocation, mapping service outcomes to HTTP/UI responses, and triggering asynchronous analysis/assistant operations.
- **Domain/service layer:** reusable business logic and orchestration:
  - Resource service: retrieval/filtering/categorisation rules
  - Exam preparation service: plan workflows, progress updates, readiness/reschedule orchestration
  - PYQ evidence & deterministic prioritisation: frequency-derived evidence and explainable priority computation
  - Schedule generation: deterministic study/revision allocation and redistribution
  - Readiness engine: deterministic score/components
- **AI integration layer:** server-side AI analysis and assistant services plus a provider adapter. It converts validated application requests into provider calls, validates structured outputs, and returns candidate data. It does not own persistence, scheduling, progress, or verified academic data.
- **Context building layer:** assembles bounded, plan-scoped context for the assistant from stored plan/analysis/progress/readiness data.
- **Data access/integration layer:** Supabase/PostgreSQL queries and persistence operations.
- **Collection/extraction layer (independent):** scraper service + Cheerio HTML extraction + PDF text extraction + ingestion validation for external resource collection/analysis preparation.

### 9.2 Dependency direction (intended)
- UI → App Router/Route Handlers → Services → Data access → Supabase/PostgreSQL
- AI Analysis Service → PDF extraction + Provider Adapter → External LLM; validated results → Data access
- Assistant Service → Context Builder + Provider Adapter → External LLM; validated response → conversation storage
- Scraper Service → Cheerio/PDF extraction + Data Validation → Data access → Supabase/PostgreSQL
- Deterministic scheduling/readiness services must not import provider-specific AI code; they consume normalised, validated data.
- Services may share validation/utilities but must not depend on React components or browser-only APIs.

### 9.3 AI/non-AI responsibility split

| Concern | AI responsibility | Deterministic application responsibility |
| --- | --- | --- |
| Question extraction | Propose question text/topics from extracted PDF text | Validate/store evidence, retain source references, compute counts |
| Topic importance | Suggest importance/difficulty/effort with confidence | Compute final priority ordering using documented rule |
| Similar questions | Suggest groups/patterns with evidence | Validate minimum evidence, label as AI-suggested, store provenance |
| Schedule | Recommend priorities/strategies | Allocate tasks, respect hours/dates/blocks/revision, redistribute |
| Progress | Explain/answer questions | Store states, compute completion/coverage/readiness |
| Readiness | Explain components in natural language | Compute score, weights, and disclaimer |
| Assistant | Generate contextual explanations | Enforce scope, ground in stored data, prevent mutations |

## 10. Error Handling Strategy

### 10.1 Frontend/UI
- Render explicit **loading**, **empty**, and **error** states for resource lists, plan views, and schedule/progress sections.
- Show user-friendly validation messages for form/input issues (e.g., invalid dates, daily hours out of range).
- Provide retry affordances for recoverable data-fetch failures where appropriate.

### 10.2 API Route Handlers (boundary)
- Validate all incoming params/body/query before invoking services.
- Return consistent error responses with:
  - appropriate HTTP status codes (e.g., 400 validation, 404 not found, 500 unexpected)
  - safe, user-understandable messages
  - field-level details for validation failures when useful
- Avoid leaking secrets, stack traces, or sensitive internal details to clients.

### 10.3 Domain/service layer
- Enforce deterministic fallbacks for missing optional inputs (e.g., no PYQ frequency data → default importance baseline) instead of failing hard.
- Protect existing valid state during recalculation failures (do not overwrite a valid saved schedule/progress on unexpected errors).
- Detect impossible scheduling conditions (e.g., no remaining days, insufficient capacity) and return explicit overflow/at-risk outcomes.

### 10.4 Scraper and ingestion workflows
- Isolate scraper failures from frontend runtime paths.
- Validate and reject malformed extracted records; do not corrupt existing valid data.
- Log operational errors (fetch failures, parse/extraction issues, validation failures, dedupe conflicts) with enough context for debugging.
- Stop or skip non-compliant/infeasible collection paths when access restrictions or feasibility checks fail.

### 10.5 AI operations
- Apply request timeouts, bounded retries with exponential backoff, and respect provider rate-limit responses (e.g., `Retry-After`). Never retry indefinitely.
- Enforce output-token limits, concurrency limits, and usage/cost budgets; return an explicit unavailable/queued state when limits are reached.
- Validate structured output before persistence. Invalid/partial JSON is rejected or quarantined; it must not overwrite valid analysis.
- Mark papers `unreadable`/`partial`/`failed` explicitly and continue with readable papers.
- If AI is unavailable, fall back to stored/manual data; deterministic scheduling, progress, and readiness must remain usable.
- A failed re-analysis or assistant call must preserve prior valid analysis/schedule/progress and expose a safe retry path.
- Treat PDF/PYQ text as untrusted input; delimit it in prompts and resist instruction injection from document content.

### 10.6 Database/integration layer
- Handle connection/query failures gracefully and surface actionable service-level errors.
- Use transactional/atomic operations where appropriate for multi-step writes (e.g., plan + related records, schedule regeneration, analysis results + deterministic signals) during implementation.
- Preserve data integrity with schema constraints (foreign keys, enums/checks, uniqueness where applicable) as defined in database design.

## 11. Security, Compliance, and Operational Notes

- Store Supabase, AI provider, and other secrets in environment variables; never commit secrets.
- AI API keys are **server-only**; the browser must never call the provider directly or receive the key.
- Validate all untrusted inputs (user input, request payloads, scraped content-derived records, AI outputs).
- Treat PDF/PYQ text as untrusted data for prompt-injection purposes; delimit source content and ignore embedded instructions.
- Minimise data sent to AI providers; do not include secrets or unrelated personal data. Confirm copyright/data-processing constraints before production use of PYQ content.
- Scraper must comply with E-next access constraints and must not bypass authentication, CAPTCHAs, paywalls, or other protections.
- Prefer server-side execution for privileged operations and sensitive integrations.
- Log AI usage/error metadata without logging full sensitive prompts or credentials.

## 12. Architectural Decisions, Assumptions, and Unresolved Questions

### Documented decisions
- Use a **single Next.js App Router application** for frontend and backend (Route Handlers) in MVP.
- Keep **scraper/extraction independent** from frontend and from runtime resource browsing.
- Implement **prioritisation ordering, scheduling/rescheduling, progress, and readiness as deterministic server-side domain logic**.
- Use **one configurable API-based LLM provider** initially through a server-side provider-independent adapter.
- **AI handles understanding/recommendations; deterministic logic handles calculations, allocation, progress, and data consistency.**
- Persist AI analysis with provenance/confidence and cache it by content hash + prompt/analysis version + model.
- Use **Supabase/PostgreSQL** as the persistence layer for MVP data.

### Assumptions
- Built-in Node.js/Next.js `fetch` (runtime capability) is sufficient for permitted server-side HTTP retrieval (including AI provider calls and collection workflows), avoiding extra HTTP client dependencies.
- MVP can operate with curated/seeded resource and PYQ-derived data when live scraping is unavailable.
- At least some PYQ PDFs are text-extractable; unreadable/scanned papers are detected and reported.
- The selected AI provider supports sufficiently reliable structured JSON output and acceptable latency/cost for MVP usage.
- Sending PYQ text/plan context to the selected provider is legally/permission-wise acceptable, subject to review.
- MVP persistence can proceed without full authentication, using a simple plan/data access approach to be finalised during implementation.

### Unresolved questions
- **E-next feasibility:** page structure stability, dynamic rendering requirements, and compliant access constraints.
- **PYQ granularity:** availability of topic-level mappings/frequency signals suitable for deterministic prioritisation.
- **PDF extraction:** which library/approach is approved, and how reliably text-based vs scanned papers are distinguished.
- **AI provider/model:** initial provider, model, token/rate/cost budgets, and structured-output reliability.
- **AI evaluation:** acceptable thresholds for question extraction, topic classification, and similar-question grouping.
- **Copyright/privacy:** whether sending extracted PYQ text to an external LLM is permitted and what minimisation/redaction is required.
- **Analysis triggering:** whether students can trigger analysis directly or whether it is an authorised/maintenance action, and how cost abuse is controlled.
- **Data ownership model:** whether plans/tasks/conversations need user/session scoping in MVP deployment contexts.
- **File hosting/reference strategy:** external URLs vs managed storage for PDFs/resources, within approved stack constraints and future approvals if needed.
- **Scheduling unit standard:** fixed time blocks vs variable durations (minutes/hours) and UI representation.
