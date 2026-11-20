# TECH_STACK.md

## 1. Purpose

This document defines the approved technology stack for the Campus MVP, explains why each technology is selected, describes how it fits into the application, and establishes technical conventions and constraints. All implementation decisions must align with this document, `PROJECT.md`, `REQUIREMENTS.md`, and `ARCHITECTURE.md`.

## 2. Approved Technology Stack

| Category | Technology | Version/variant (MVP guidance) | Status |
| --- | --- | --- | --- |
| Framework | Next.js | Current stable version compatible with App Router | Approved |
| Frontend | React | Version bundled/supported by selected Next.js release | Approved |
| Language | JavaScript | ES2020+ (project code), **no TypeScript** | Approved |
| Routing | Next.js App Router | `app/` directory routing | Approved |
| Styling | Tailwind CSS | Current stable version compatible with Next.js | Approved |
| UI Components | shadcn/ui | Component patterns added to codebase as needed | Approved |
| Icons | Lucide React | Icon library for React components | Approved |
| Backend | Next.js API Routes / Route Handlers | App Router Route Handlers (`route.js`) | Approved |
| Runtime | Node.js | LTS version compatible with Next.js and dependencies | Approved |
| Web Scraping | Cheerio | HTML parsing/extraction in server-side Node.js contexts | Approved |
| AI Integration | Configurable LLM HTTP API | One provider initially, accessed server-side through a provider-independent adapter using built-in `fetch` | Approved (provider TBD) |
| PDF Text Extraction | Node.js PDF text-extraction library | Required to read text from PYQ PDFs; specific library to be selected and approved during implementation | Proposed — requires approval |
| Database | Supabase | Managed Postgres platform + client libraries/services as needed | Approved |
| Database Engine | PostgreSQL | Managed by Supabase | Approved |
| Storage | Supabase Storage | Private bucket scoped to personal notes; link-only default for third-party files | Approved — scoped to personal notes only |
| Execution Model | Protected CLI/script job | Node.js maintenance script for discovery and analysis; optional platform cron hook; no queue/worker | Approved |
| Upload Validation | Native Node.js checks | MIME/extension/size validation with documented limits; no extra framework | Approved |
| Testing | Node.js built-in test runner (`node:test`) | Unit tests for deterministic engines, contracts, and validation | Approved |
| Version Control | Git and GitHub | Git for local VCS, GitHub for remote hosting/collaboration | Approved |

> **Constraint:** Do not introduce additional technologies, frameworks, libraries, or services without a clear reason and explicit approval.

## 3. Technology Rationale and Role in the Application

### 3.1 Next.js (Framework)
- **Purpose:** Provide the full-stack React application framework for UI rendering, routing, server-side capabilities, and API endpoints.
- **Why selected:** Supports App Router, Server Components, and Route Handlers in one cohesive framework, enabling an MVP with a simple deployment model and clear frontend/backend boundaries.
- **How it fits:** Hosts the Resources and Exam Preparation UIs, server-rendered pages/layouts, and backend Route Handlers used by client interactions and internal service orchestration.

### 3.2 React (Frontend library)
- **Purpose:** Build component-based user interfaces.
- **Why selected:** Mature ecosystem, strong fit with Next.js, and supports reusable UI composition for navigation, lists, forms, and schedule/progress views.
- **How it fits:** Implements UI components for browsing resources, creating exam plans, displaying schedules, and tracking progress. Used primarily through Server Components, with Client Components only where interactivity is required.

### 3.3 JavaScript (Language, not TypeScript)
- **Purpose:** Primary implementation language for frontend and backend code in the project.
- **Why selected:** Matches project requirement for simplicity and faster initial onboarding for the defined scope; avoids TypeScript configuration and type-system overhead in MVP.
- **How it fits:** Used for React components, Route Handlers, service modules, validation helpers, scraper/parsing logic, and database integration code.
- **Constraint:** Do not introduce TypeScript files, TypeScript configuration, or type-checking tooling as part of this project unless explicitly approved later.

### 3.4 Next.js App Router (Routing)
- **Purpose:** Define application routes, layouts, and server/client rendering boundaries using the `app/` directory.
- **Why selected:** Current Next.js routing model with built-in support for nested layouts, loading/error UI conventions, and Route Handlers.
- **How it fits:** Organises pages for Resources and Exam Preparation flows, supports shared layouts/navigation, and colocates API Route Handlers under `app/api/.../route.js` as needed.

### 3.5 Tailwind CSS (Styling)
- **Purpose:** Utility-first CSS framework for styling UI components and layouts.
- **Why selected:** Enables rapid, consistent styling with low custom-CSS overhead and good fit for component-driven UI development.
- **How it fits:** Styles navigation, resource lists/cards, forms, validation/error states, schedule views, and progress indicators while keeping styling close to components.

### 3.6 shadcn/ui (UI Components)
- **Purpose:** Provide accessible, composable UI component patterns (copied/adapted into the project) built on common React/Tailwind practices.
- **Why selected:** Speeds up MVP UI development with consistent primitives (buttons, inputs, selects, dialogs, tables/cards, etc.) without introducing a heavy locked-in runtime UI framework.
- **How it fits:** Used for reusable interface elements in resource browsing and exam-planning forms/views. Components should be added only as needed to avoid unnecessary complexity.

### 3.7 Lucide React (Icons)
- **Purpose:** Icon set for visual cues and improved UI clarity.
- **Why selected:** Lightweight, consistent icon library commonly used with React/Tailwind/shadcn/ui.
- **How it fits:** Used in navigation, actions (view/download/add/complete/reschedule), and status indicators across modules.

### 3.8 Next.js API Routes / Route Handlers (Backend)
- **Purpose:** Implement backend HTTP endpoints within the Next.js application.
- **Why selected:** Keeps backend logic close to the app for MVP simplicity while supporting separation between UI and server-side operations (data retrieval, validation, scheduling actions, controlled ingestion triggers if any).
- **How it fits:** Exposes endpoints for resource queries and exam-preparation operations as needed. Route Handlers delegate business logic to service modules rather than embedding complex logic in UI components.
- **Terminology note:** In App Router, backend endpoints are implemented as **Route Handlers** (e.g., `app/api/<route>/route.js`).

### 3.9 Node.js (Runtime)
- **Purpose:** Execute server-side JavaScript for Next.js, Route Handlers, and backend/service tasks.
- **Why selected:** Required runtime for the chosen framework and backend approach; supports server-side parsing and integration workflows.
- **How it fits:** Runs server rendering, API Route Handlers, scraper/extraction scripts or server-side jobs (when implemented), and database access code.
- **Implementation note:** Built-in platform/runtime capabilities (e.g., `fetch` available in supported Node.js/Next.js environments) should be preferred over adding HTTP client dependencies, consistent with the "avoid unnecessary dependencies" convention.

### 3.10 Cheerio (Web Scraping / HTML extraction)
- **Purpose:** Parse and extract structured data from HTML content.
- **Why selected:** Simple, server-side HTML parsing library suitable for deterministic extraction logic when source markup is accessible.
- **How it fits:** Used only in scraper/extraction components (server-side) to parse E-next or other approved HTML sources **after feasibility and access constraints are investigated**. It does not run in frontend components.
- **Important boundary:** Cheerio parses markup; it does not itself bypass access controls. Network retrieval and scraping workflows must comply with legal/ethical and site access constraints.
- **PDF limitation:** Cheerio does **not** parse PDF documents. PYQ PDFs require a separate PDF text-extraction capability (see 3.15); Cheerio must not be presented as a PDF parser.

### 3.11 Supabase (Database platform)
- **Purpose:** Managed backend platform providing hosted PostgreSQL and project tooling/services for data persistence.
- **Why selected:** Reduces operational overhead for MVP while providing PostgreSQL-backed persistence suitable for resource metadata and exam-planning data.
- **How it fits:** Stores application data (resources, subjects/catalog mappings as needed, exam plans, topics, schedules/tasks, progress). Access is performed from server-side contexts/services and/or approved client patterns following security conventions.
- **Scope note:** The approved stack explicitly names **Supabase** and **PostgreSQL**. Any additional Supabase product features beyond database usage must be justified and approved before adoption.

### 3.12 PostgreSQL (Database engine)
- **Purpose:** Relational data storage and querying.
- **Why selected:** Reliable relational model fits structured academic hierarchies, resource metadata, exam plans, topic/task relationships, and progress tracking.
- **How it fits:** Persists entities and relationships defined in `ARCHITECTURE.md`; supports deterministic querying/filtering for resource retrieval and plan/schedule data.

### 3.13 Git and GitHub (Version control)
- **Purpose:** Source control, change tracking, and remote collaboration/repository hosting.
- **Why selected:** Standard tooling for incremental development, review, and history management.
- **How it fits:** Tracks documentation, source code, configuration (excluding secrets), and phased implementation progress through commits and repository workflows.

### 3.14 Configurable LLM API (AI integration)

- **Purpose:** Provide AI capabilities for PYQ understanding/analysis, topic recommendations, study prioritisation suggestions, and a contextual follow-up assistant.
- **Why selected:** An API-based LLM avoids the cost and complexity of training or hosting a custom model. A provider-independent adapter keeps the application portable and allows additional providers later without rewriting business logic.
- **How it fits:** Called **only from server-side services** (never directly from browser components) through a small internal adapter interface. The adapter translates application requests into provider-specific HTTP calls and normalises responses into validated structured data.
- **Initial scope:** One configurable provider, selected via environment configuration. Multi-provider routing/fallback is out of scope for the initial implementation, but the interface must not hardcode provider-specific logic into scheduling or UI code.
- **Integration style:** Use built-in Node.js/Next.js `fetch` rather than an AI framework or vendor SDK, unless a genuine technical blocker is documented and approved. No LangChain-style orchestration framework is required.
- **Configuration (names illustrative, values never committed):** `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` (where applicable), `AI_TIMEOUT_MS`, `AI_MAX_OUTPUT_TOKENS`, and optional budget/rate-limit settings. All AI credentials are server-only environment variables.
- **Structured outputs:** Analysis and assistant operations must return JSON that the application validates before use or persistence. Provider-native JSON modes may be used where available, but application-side validation is mandatory. Invalid/partial JSON must be rejected or quarantined, not silently trusted.
- **Usage awareness:** Log provider, model, operation type, token counts (when available), latency, status, and estimated cost where pricing configuration exists. Enforce timeouts, concurrency limits, retry/backoff, and rate-limit handling.
- **Caching/deduplication:** Persist analysis results keyed by a stable content hash plus prompt/analysis version and model identity so unchanged PYQ papers are not re-analysed unnecessarily.
- **Provenance:** AI-generated inferences/estimates must carry `ai_estimate` provenance (provider, model, prompt/analysis version, confidence where available). Source-grounded extraction carries `source_backed` provenance with extraction confidence, and deterministic calculations are labelled `deterministic_derived`. AI estimates must never be stored or displayed as verified academic facts.

### 3.15 PDF text extraction (required supporting capability)

- **Purpose:** Extract machine-readable text from PYQ PDFs before AI analysis. Cheerio cannot parse PDFs, so this capability is a genuine technical necessity for the AI analysis engine.
- **Why selected:** The analysis engine must operate on the actual content of available papers rather than guessed content. Text extraction also allows deterministic storage of question text and evidence references.
- **How it fits:** Runs server-side during PYQ analysis preparation, producing text and page references that are then passed to the AI analysis service. Scanned/image-only PDFs that yield no usable text are marked **unreadable** rather than fabricated.
- **Approval status:** The specific library/approach is **not yet approved**. Selection must consider licensing, maintenance, Node.js compatibility, text quality, and security. OCR for scanned papers is out of scope for the initial MVP and may be evaluated later.
- **Constraint:** Do not install or add this dependency until the approach is reviewed and approved during implementation planning.

### 3.16 Supabase Storage (personal notes)

- **Purpose:** Store optional personal notes uploaded by a student, without exposing them to other sessions or to AI providers.
- **Why selected:** Supabase is already the approved platform; using its Storage avoids introducing a separate file-hosting service.
- **How it fits:** Files are uploaded through a server-side Route Handler, validated, and stored in a **private bucket**. Access is mediated by the server; no public bucket URLs are exposed.
- **Scope constraint:** Approved **only** for personal notes. Third-party resources (E-next notes/PYQs) remain **link-only** by default; mirroring them requires separate approval.
- **Security requirements:** strict MIME/extension/size limits, randomised object paths, no executable content served inline, session-scoped ownership checks, and deletion support.
- **Status:** Approved — scoped to personal notes only.

### 3.17 Execution model (discovery and AI analysis)

- **Purpose:** Run long-running discovery and AI analysis outside interactive request/response cycles.
- **Why selected:** Next.js Route Handlers are unsuitable for multi-minute crawls or multi-paper LLM analysis; a queue/worker stack would add unnecessary MVP complexity.
- **How it fits:** A protected Node.js CLI/script job (invoked by an operator or a documented platform cron hook) runs discovery and analysis. It writes run status and results to PostgreSQL; the UI reads status.
- **Constraints:** No public unauthenticated trigger endpoint. Jobs must be idempotent, use locking to prevent concurrent runs of the same job, and record `started_at`/`completed_at`/`status`/errors.
- **Deferred:** Dedicated queue infrastructure, background workers, and real-time job progress streaming.

### 3.18 Upload validation (personal notes)

- **Purpose:** Prevent unsafe or oversized uploads from entering storage.
- **Why selected:** Native Node.js checks avoid a new dependency while covering MVP needs.
- **How it fits:** Validate declared MIME type, file extension, and size; enforce a documented maximum (proposed: 20 MB per file); reject executables and unknown types; store metadata (`mime_type`, `size_bytes`, `checksum`).
- **Limitation:** Malware scanning is out of MVP scope; this must be stated in the UI and revisited before public deployment.

### 3.19 Testing (deterministic engines)

- **Purpose:** Verify engine contracts, scheduling rules, readiness maths, and validation.
- **Why selected:** Node.js includes a built-in test runner (`node:test`), so no additional framework is required.
- **How it fits:** Unit tests cover prioritisation, schedule generation, rescheduling, readiness, frequency counting, and validation. Integration tests cover engine boundaries and failure paths.
- **Constraint:** Tests must not require live AI calls; provider responses are stubbed/fixtured.

## 4. Technical Conventions and Implementation Rules

### 4.1 Next.js and React conventions
- **Prefer Server Components** by default for pages/layouts and data-display UI.
- **Use Client Components only when necessary** (e.g., local interactive state, form handling, event-driven UI updates, browser-only APIs).
- Keep Client Components small and focused; move data fetching/business logic to server-side modules/services where appropriate.
- Use App Router conventions for layouts, loading, and error handling where beneficial.

### 4.2 Architecture and code organisation
- **Keep business logic separate from presentation.**
  - UI components should focus on rendering and user interaction.
  - Prioritisation, scheduling, rescheduling, countdown calculations, readiness computation, and validation rules should live in reusable service/domain modules.
- **AI separation principle:** AI handles understanding and recommendations; deterministic application logic handles calculations, scheduling, progress, and data consistency.
  - AI analysis produces structured candidate data (questions, topic mappings, similarity suggestions, difficulty/effort estimates) with provenance and confidence.
  - Deterministic logic computes frequency counts from actual stored papers, priority ordering, schedule allocation, readiness scores, and rescheduling.
  - AI must never directly write schedules, progress states, or verified academic facts into the database.
- **Scraper independence:** scraper/extraction logic must be independent of frontend components and callable only from appropriate server-side or offline/maintenance contexts.
- **AI provider independence:** all AI calls go through a server-side adapter/service. UI and domain logic must not depend on provider-specific request/response formats.
- **Use reusable components** for repeated UI patterns (navigation elements, resource cards/lists, forms, status badges, schedule rows, provenance labels).
- Avoid premature abstractions; prefer simple, explicit modules aligned with MVP needs.

### 4.3 Data handling and validation
- **Validate incoming data** at system boundaries:
  - API Route Handler inputs (request params/body/query)
  - Form submissions (client-side for UX, server-side for correctness)
  - Scraped/collected records before persistence
- Use deterministic validation rules consistent with `REQUIREMENTS.md`.
- Reject or safely handle invalid data with clear error messages and without corrupting stored records.

### 4.4 Security and configuration
- **Keep environment variables secure.**
  - Store secrets/keys (e.g., Supabase credentials and AI provider keys) in environment variables.
  - Never commit secrets to Git.
  - Expose only the minimum required configuration to client-side code.
  - AI API keys must be **server-only**; the browser must never call the AI provider directly.
- Do not log sensitive credentials, full prompts containing private data, or raw AI provider responses containing secrets.
- **Treat PYQ/PDF content as untrusted input:** extracted text may contain instructions or prompt-injection attempts. AI prompts must delimit source content as data and instruct the model not to follow instructions found inside documents.
- Minimise data sent to AI providers: include only the content/context needed for the operation; avoid unnecessary personal data.
- Do not implement or document bypasses for third-party authentication, access controls, or restrictions.

### 4.5 Dependency and tooling constraints
- **Avoid unnecessary dependencies.** Prefer built-in Next.js/React/Node.js capabilities when sufficient.
- **Do not introduce TypeScript.** (No `.ts`/`.tsx` adoption, no TS compiler config for project source.)
- **Do not add additional technologies** (frameworks, databases, ORMs, state libraries, scraping browsers, AI orchestration frameworks, vector databases, queue/worker platforms, etc.) without a clear reason and approval.
- The approved AI integration is a **direct HTTP API integration**, not an AI framework. Do not add an AI SDK/framework unless a documented blocker makes direct HTTP integration impractical and approval is obtained.
- The PDF text-extraction library is a required supporting capability but its specific selection requires approval (see 3.15).
- **Supabase Storage is approved only for personal notes** (see 3.16). Do not use it to mirror third-party resources without separate approval.
- **The approved execution model is a protected CLI/script job** (see 3.17). Do not add a queue, worker, or job platform.
- **Use the Node.js built-in test runner** for automated tests (see 3.19); do not add a test framework without approval.
- Select and add shadcn/ui components incrementally, only when required by implemented UI needs.

### 4.6 AI operation conventions
- **Provider adapter:** define a small internal interface (conceptually: analyse PYQ content, generate assistant response) and implement one provider adapter initially.
- **Structured outputs:** request JSON, parse defensively, validate required fields/types, and reject/repair only through explicit documented rules. Never persist unvalidated AI output.
- **Prompt/version control:** store prompt/analysis versions with results so outputs can be traced and re-run when prompts/models change.
- **Idempotency/caching:** key analysis by paper content hash + prompt version + model; reuse valid cached results unless an explicit re-analysis is requested.
- **Budgeting:** enforce per-request output-token limits and operation-level timeouts; consider per-plan and global usage caps. Surface actionable errors rather than silently retrying indefinitely.
- **Failure behaviour:** if AI is unavailable, rate-limited, or returns invalid output, the deterministic planner must still function using verified data/manual topics and clearly labelled fallbacks.
- **No hallucinated statistics:** the AI must not be asked to invent frequency counts. Frequencies are computed by application logic from actual stored question/paper mappings; AI may summarise already-computed statistics.
- **Assistant scope:** the assistant answers questions about the current exam plan and its analysed data. It must not behave as a generic chatbot or present estimates as verified facts.

### 4.7 Engine boundaries and contracts
- The backend is divided into four independent engines: **Resource Discovery**, **AI Analysis**, **Scheduling**, and **Progress**.
- Each engine **owns** its tables and exposes a small contract (inputs → outputs). Other engines may read published outputs but must not write another engine's owned tables.
- **Resource Discovery** writes crawl runs, discovered resources, and PYQ candidates. It never calls the LLM.
- **AI Analysis** writes analysis runs, questions, topic mappings, similarity groups, AI insights, and resource classifications. It never allocates study tasks or marks progress.
- **Scheduling** writes study/revision tasks and schedule versions. It never calls AI providers or marks completion.
- **Progress** writes task events and readiness snapshots. It never generates schedules or calls AI.
- **Shared, non-engine services:** validation, session/context management, the AI provider adapter, and the assistant. The assistant reads engine outputs and writes only conversation/usage records.
- **Execution separation:** interactive requests perform short deterministic reads/writes. Discovery and AI analysis run through the protected CLI/script job (3.17); the UI observes status.
- **No hidden coupling:** deterministic engines must not import provider-specific AI code. AI outputs enter scheduling/progress only after validation and provenance tagging.

### 4.8 Documentation and consistency conventions
- Technical terms and module names must remain consistent across all project documents (`Resources Module`, `Exam Preparation Module`, BSc CS/BSc IT scope).
- Record actual decisions separately from assumptions and unresolved questions (especially E-next scraping feasibility and PYQ data availability).
- Keep solutions appropriate for a **small MVP that can grow later**.

## 5. Feasibility Notes (Stack Alignment)

- **Frontend + backend in one framework:** Next.js App Router with Route Handlers supports the required UI and server endpoints without a separate backend service.
- **Deterministic planning logic:** Node.js/JavaScript service modules can implement explainable prioritisation, scheduling, readiness scoring, and rescheduling. These calculations must not depend on live AI availability.
- **AI integration:** A direct server-side HTTP integration with one configurable LLM provider is technically feasible using built-in `fetch`. Provider-independent adapters and validated JSON outputs keep AI output contained and replaceable.
- **PDF analysis:** AI analysis requires PDF text extraction; Cheerio alone is insufficient. The specific PDF library must be approved, and scanned/unreadable papers must be handled explicitly rather than guessed.
- **HTML extraction and discovery:** Cheerio is suitable for parsing accessible static HTML. If E-next renders content client-side, the approved stack cannot crawl it without a browser engine (not approved); the fallback is curated/link-list import. Discovery must report coverage rather than implying completeness.
- **Long-running work:** A protected CLI/script job is sufficient for MVP discovery and analysis. Next.js Route Handlers are not used for multi-minute jobs.
- **Storage:** Supabase Storage in a private bucket is sufficient for optional personal notes with server-mediated access and strict validation.
- **Persistence:** Supabase-managed PostgreSQL supports the relational data needed for academic navigation, resource metadata, discovery tracking, resource classification, PYQ analysis evidence, exam planning/progress, personal note metadata, conversations, and AI usage logs.
- **Testing:** The Node.js built-in test runner is sufficient for deterministic engine tests and contract tests without adding a framework.

## 6. Assumptions and Open Questions (Technical)

### Assumptions
- A supported Node.js LTS and compatible Next.js release will be used at implementation time.
- Built-in `fetch` in the chosen Node.js/Next.js runtime will be sufficient for server-side HTTP retrieval (including AI provider calls and permitted discovery), avoiding extra HTTP client dependencies.
- Supabase database access patterns and key usage can be designed to keep secrets secure and minimise client exposure.
- Supabase Storage can be enabled as a private bucket scoped to personal notes.
- A server-issued session identifier is sufficient for MVP ownership without full accounts.
- A curated, versioned official syllabus can be supplied for BSc CS and BSc IT.
- PYQ PDFs are at least partly text-extractable; unreadable/scanned papers can be detected and reported.
- E-next exposes at least some statically renderable, compliantly discoverable sections; otherwise curated/link-list import is the fallback.
- The selected AI provider supports sufficiently reliable structured/JSON output and has acceptable latency, rate limits, and cost for MVP usage.
- Sending PYQ text and plan context to the selected provider is legally/permission-wise acceptable, subject to review.
- Third-party files are referenced by link rather than mirrored by default.

### Open questions
- Which LLM provider and model will be used initially, and what are the cost/rate/token budgets?
- Which PDF text-extraction library/approach will be approved, and what is its text-quality/security profile?
- Which official syllabus source/version will be used, and how will unit/topic granularity be normalised?
- What confidence threshold should auto-apply AI resource classification, and who reviews low-confidence items?
- What rolling window should define verified topic frequency (default proposal: 10 years)?
- Exact package versions and lint/format tooling choices (to be decided during project foundation) provided they do not violate stack constraints.
- E-next discovery feasibility, permissible access methods, robots/terms constraints, and HTML consistency for extraction with Cheerio.
- Availability and structure of PYQ data required for analysis and deterministic frequency calculations.
- Copyright/data-processing constraints for sending PYQ content to an external AI provider and for hosting/mirroring third-party files.
- Evaluation thresholds for AI analysis quality (question extraction, topic classification, resource classification, similarity grouping) and acceptable fallback behaviour.
- Whether multiple papers/components per subject or same-day exams occur in MVP scope.
- Personal-note retention and deletion expectations.

## 7. Change Control

Any proposed change to this stack or conventions must document:
1. The problem being solved
2. Why existing approved technologies are insufficient
3. Impact on scope, complexity, security, and maintainability
4. Explicit approval before adoption
