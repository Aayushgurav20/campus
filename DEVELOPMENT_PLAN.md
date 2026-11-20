# DEVELOPMENT_PLAN.md

## 1. Purpose

This document defines a practical, incremental development roadmap for the Campus MVP. It is aligned with:

- `PROJECT.md` (scope, modules, decisions)
- `REQUIREMENTS.md` (functional/non-functional requirements and acceptance criteria)
- `TECH_STACK.md` (approved technologies and conventions)
- `ARCHITECTURE.md` (component boundaries, data flows, entities)

**Planning principle:** deliver value incrementally, validate assumptions early (especially E-next scraping, PYQ/PDF quality, and AI provider behaviour), and avoid building the entire application in one go. Build the deterministic planner before layering AI on top, so AI enriches the system rather than becoming a dependency.

## 2. Global Delivery Rules

- Follow the approved stack only (Next.js, React, JavaScript, App Router, Tailwind CSS, shadcn/ui, Lucide React, Route Handlers, Node.js, Cheerio, Supabase, PostgreSQL, Git/GitHub) plus the approved AI integration and PDF text-extraction capability documented in `TECH_STACK.md`.
- Do not introduce TypeScript or additional technologies without clear reason and explicit approval. Do not add an AI orchestration framework unless a documented blocker makes direct HTTP integration impractical.
- Keep business logic separate from presentation; prefer Server Components and use Client Components only when necessary.
- **AI separation principle:** AI handles understanding and recommendations; deterministic application logic handles calculations, scheduling, progress, readiness, and data consistency.
- Implement prioritisation ordering, scheduling, readiness, and rescheduling as deterministic, explainable logic. These must work when AI is unavailable.
- AI must never invent frequency statistics. Frequencies are computed from actual stored papers; AI estimates are labelled with provenance/confidence.
- Keep scraper/extraction workflows independent of frontend components. Cheerio is for HTML only; PDFs require the approved text-extraction approach.
- Validate inputs/outputs at boundaries and before persistence, including all AI JSON responses.
- Keep AI keys server-only; never expose provider credentials to the browser.
- Cache/reuse AI analysis for unchanged papers to control cost and latency.
- Document decisions separately from assumptions and unresolved questions as implementation progresses.

## 3. Phase Overview

| Phase | Name | Primary outcome |
| --- | --- | --- |
| 1 | Project foundation and configuration | Runnable Next.js JS foundation, module boundaries, and AI/PDF configuration scaffolding |
| 2 | Database design and Supabase integration | Schema/access patterns for resources, PYQ evidence, plans, progress, readiness, and AI audit data |
| 3 | Resources module | Academic navigation and subject-wise resource browsing from stored data |
| 4 | E-next scraper and resource collection | Feasibility investigation and compliant ingestion/registration of resources and PYQ PDFs (if feasible) |
| 5 | Exam preparation module and AI integration foundation | Plan creation, topics, countdowns, and a safe provider-independent AI adapter |
| 6 | AI-powered PYQ analysis, prioritisation and schedule generation | Provenance-aware PYQ analysis, deterministic priority ordering, and revision-aware schedules |
| 7 | Progress, readiness, adaptive scheduling and follow-up assistant | Completion tracking, readiness indicator, adaptive rescheduling, and contextual assistant |
| 8 | Testing, optimisation and deployment preparation | Verified MVP quality, AI evaluation/failure testing, performance checks, and deployment prep |

## 4. Detailed Phase Plan

### Phase 1: Project foundation and configuration

#### Objectives
- Establish a clean, maintainable project foundation using the approved stack and conventions.
- Prepare the repository structure for modular development (UI, API, services, validation, data access).
- Ensure environment/configuration practices are in place before feature implementation.

#### Tasks
- Initialise/configure Next.js App Router project in **JavaScript** (no TypeScript).
- Configure Tailwind CSS and base styling conventions.
- Set up shadcn/ui usage approach and add only minimal foundational UI primitives needed later (incrementally).
- Add Lucide React usage convention for icons.
- Create baseline folder/module boundaries aligned with architecture (e.g., UI components, server services, validation, data access/integration, AI adapter/services placeholders, scraper module placeholder).
- Configure environment variable handling for Supabase and AI provider credentials/secrets (without committing secrets), including placeholders for provider/model/timeout/token/budget settings.
- Document the required PDF text-extraction decision and approval gate; do not install a library until approved.
- Establish the rule that AI keys are server-only and AI calls go through the adapter boundary.
- Set up linting/formatting/basic scripts only if they do not violate stack constraints (and document choices).
- Establish Git/GitHub workflow practices for incremental commits and documentation updates.

#### Expected output
- A runnable Next.js application skeleton (App Router) with JavaScript-only source.
- Baseline styling and UI component foundation.
- Documented/implemented project structure supporting separation of concerns, including AI provider/PDF boundaries.
- Environment variable template/guidance (without secrets) for local setup, including AI configuration names.
- A recorded PDF-extraction decision/approval gate.

#### Dependencies
- Approved pre-development documentation (`PROJECT.md`, `REQUIREMENTS.md`, `TECH_STACK.md`, `ARCHITECTURE.md`).
- Access to repository and local development environment.
- Confirmation of the initial AI provider (or a documented placeholder decision).

#### Completion criteria
- App runs locally using the approved stack.
- No TypeScript configuration/files introduced.
- Folder structure clearly separates presentation, route handlers/API boundaries, services/domain logic, AI integration, and data/collection integrations.
- Environment variable handling approach is documented and excludes secrets from version control.
- No AI framework or PDF library installed without explicit approval.
- AI key handling is documented as server-only.

---

### Phase 2: Database design and Supabase integration

#### Objectives
- Translate the proposed architecture/data model into a concrete MVP database design.
- Integrate Supabase/PostgreSQL access patterns safely and consistently.
- Enable persistence for Resources and Exam Preparation data.

#### Tasks
- Finalise MVP entities, fields, relationships, constraints, and indexes based on `ARCHITECTURE.md` and `REQUIREMENTS.md`.
- Design tables for academic catalog/resources and exam-planning data (plans, plan subjects, topics/signals, tasks/progress), with minimal necessary complexity.
- Design PYQ analysis tables: papers, questions, question-topic mappings, similarity groups/members, deterministic signals, AI insights, and analysis runs.
- Design provenance/confidence fields and status enums (including `unreadable`/`partial`/`failed` analysis states).
- Design AI audit/conversation tables: plan-scoped conversations/messages, usage logs, and readiness snapshots.
- Define cache/reuse keys (paper content hash + prompt/analysis version + model) and uniqueness rules.
- Implement Supabase project integration and server-side data access utilities/modules.
- Define and document key usage boundaries (server-side preferred for privileged operations; no secret exposure).
- Create seed/fixture strategy for BSc CS/BSc IT sample catalog, resource records, and a small PYQ analysis fixture (to support MVP without scraping/AI dependency).
- Implement basic query patterns for resource retrieval, analysis retrieval, and plan/task persistence.
- Validate schema decisions against deterministic scheduling, readiness, and progress-tracking needs.

#### Expected output
- Concrete database schema/migration definitions (or documented SQL/schema artifacts) for MVP.
- Working Supabase/PostgreSQL connectivity from server-side application code.
- Seed/sample data approach enabling Resources and Exam Prep (including analysis display) development/testing.
- Documented data-access conventions, provenance fields, and cache keys.

#### Dependencies
- Phase 1 completed.
- Supabase project availability and credentials (environment variables).
- Confirmed MVP assumptions for identifiers/ownership where possible (or temporary documented approach).

#### Completion criteria
- Application can perform basic read/write operations against Supabase/PostgreSQL for MVP entities.
- Schema supports academic navigation, resource categorisation, PYQ evidence/provenance, plan storage, topics, study/revision tasks, progress, readiness snapshots, conversations, and AI usage logs.
- Seed/sample data can populate enough records to exercise the Resources Module and display a sample analysis without calling AI.
- No secrets committed; environment configuration documented.

---

### Phase 3: Resources module

#### Objectives
- Deliver the Resources Module MVP user experience using stored data.
- Enable academic navigation and subject-wise access to PYQs and study materials.
- Ensure the module functions independently of live scraping.

#### Tasks
- Implement Resources Module routes/pages and navigation flow (Program → Year/Semester → Subject) for BSc CS and BSc IT.
- Implement server-side/resource service query logic for subjects and resources by academic context.
- Implement Route Handlers (if needed) for client-driven resource retrieval interactions.
- Build reusable UI components for navigation, resource lists/cards, type labels, metadata display, and empty/loading/error states.
- Implement resource categorisation and display for PYQs and study materials/downloadable PDFs.
- Implement safe access actions for stored resource references (open/download/link handling as applicable).
- Validate query inputs and handle missing/invalid resource references gracefully.
- Use seeded/curated data to verify end-to-end browsing and retrieval.

#### Expected output
- Functional Resources Module UI for BSc CS and BSc IT academic navigation.
- Subject-wise resource listings with metadata and type distinction.
- Read-only MVP resource access experience backed by database records.

#### Dependencies
- Phase 1 and Phase 2 completed.
- Seed/sample resource data available in PostgreSQL.

#### Completion criteria
- User can browse BSc CS/BSc IT to a subject and view categorised resources from stored data.
- Resource listings show required metadata and handle empty/unavailable states correctly.
- Module works without any scraper execution and without frontend scraping.
- Validation and user-safe error handling are in place for resource queries/access flows.

---

### Phase 4: E-next scraper and resource collection

#### Objectives
- Investigate E-next feasibility and implement a compliant, isolated collection workflow if feasible.
- Enable ingestion of resource metadata/references into existing storage structures without coupling to frontend.
- Preserve Resources Module stability regardless of scraping outcomes.

#### Tasks
- **Investigation (mandatory first):** analyse E-next website structure, content availability, access restrictions, and scraping feasibility (including whether content is static or dynamically rendered).
- Document findings, constraints, and a go/no-go decision for automated collection; do not proceed with non-compliant approaches.
- If feasible, implement scraper service modules (server-side/controlled context) separate from UI components.
- Use built-in runtime HTTP capabilities for permitted retrieval and Cheerio for HTML parsing/extraction. **Do not use Cheerio to parse PDFs.**
- Implement extraction/normalisation mapping to resource schema fields (program/term/subject/type/title/reference/source).
- Register collected/curated **PYQ PDFs** with paper metadata, source, content hash/file identity, and initial readability/analysis status (`pending`).
- Keep scraper/collection decoupled from AI analysis: collection registers candidates; it does not invoke the LLM.
- Implement ingestion validation, rejection/quarantine logging for invalid records, and deduplication/upsert rules where feasible.
- Implement operational execution path (script/controlled trigger) and ingestion run reporting/logging (as applicable).
- Integrate collected records into database for Resources Module retrieval; verify idempotent/safe re-runs where possible.

#### Expected output
- Documented E-next feasibility investigation and compliance constraints.
- If feasible: working, isolated scraper/extraction/validation/ingestion workflow and stored collected records.
- Registered PYQ paper candidates ready for the (separate) PDF/AI analysis pipeline.
- If not feasible: documented blockers and fallback reliance on curated/seeded/manual data processes.

#### Dependencies
- Phase 1 and Phase 2 completed (module structure, DB schema/access).
- Phase 3 recommended (to validate end-to-end visibility of ingested records), but scraper logic must remain independent.
- Access to inspect E-next publicly reachable content within permitted constraints.

#### Completion criteria
- Feasibility investigation is documented with explicit decisions/assumptions/unresolved issues.
- No implementation bypasses authentication, access controls, or site restrictions.
- Scraper (if implemented) runs independently of frontend and stores only validated records.
- PYQ PDFs are registered with sufficient metadata/hash/status for later analysis, without any AI call in the collection path.
- Resources Module continues to function using stored data regardless of scraper success/failure.

---

### Phase 5: Exam preparation module and AI integration foundation

#### Objectives
- Deliver core exam plan setup and management workflows.
- Capture inputs required for deterministic prioritisation and scheduling (subjects, dates, daily hours, topics).
- Establish a safe, provider-independent AI adapter boundary before analysis/assistant features are built.
- Ensure the module works when AI is disabled or unavailable.

#### Tasks
- Implement Exam Preparation routes/pages and reusable UI components (plan forms, subject/date inputs, topic entry/list, status views).
- Implement Route Handlers and exam preparation service methods for plan CRUD (MVP scope), subject-date mapping, and topic management.
- Implement validation rules for plan name, subject selection, exam dates, and daily study hours.
- Implement exam countdown calculation and display logic (deterministic, reference-date based) per requirements.
- Implement persistence and retrieval of plans, plan subjects, and topics in Supabase/PostgreSQL.
- Support manual topic entry as the baseline; leave import-from-analysis integration for Phase 6.
- Implement the server-side AI provider adapter interface and one provider implementation using built-in runtime HTTP capabilities:
  - environment-driven provider/model/key configuration;
  - request timeouts, bounded retries/backoff, rate-limit/error mapping;
  - structured JSON request/parse behaviour;
  - usage logging (tokens/latency/status/cost estimate where available);
  - no client-side key exposure.
- Implement shared AI output validation/provenance helpers (schema-like checks, confidence bounds, provenance assignment).
- Implement an AI availability/health state and graceful "AI unavailable" UI behaviour.
- Implement loading/empty/error states for plan creation and plan detail views.

#### Expected output
- Functional Exam Preparation Module for creating and viewing exam plans with required inputs.
- Persisted plan data (subjects, exam dates, daily hours, topics) and visible countdown/status information.
- Working server-side AI adapter foundation with validation/usage logging and no frontend credential exposure.
- Baseline foundation for analysis, prioritisation, and schedule generation services.

#### Dependencies
- Phase 1 and Phase 2 completed.
- Phase 3 not strictly required, but shared UI/data conventions should remain consistent.
- AI provider configuration/credentials available for adapter testing (or a documented mock/disabled mode).
- PDF extraction is **not** required for this phase.

#### Completion criteria
- User can create a valid exam plan with at least one subject, exam date mapping, daily study hours, and topics.
- Invalid inputs are rejected with clear validation feedback.
- Countdown values are calculated and displayed consistently for stored exam dates.
- Plan data persists and can be retrieved for further processing in later phases.
- AI adapter calls succeed server-side in a controlled test, with timeouts/retries/usage logging and no key exposure to the browser.
- Invalid/non-JSON AI output is rejected safely; the app remains usable with AI disabled.

---

### Phase 6: AI-powered PYQ analysis, prioritisation and schedule generation

#### Objectives
- Implement provenance-aware PYQ analysis from actual readable papers.
- Compute deterministic frequency statistics from analysed evidence (not AI-invented totals).
- Implement deterministic, explainable topic prioritisation using evidence, bounded AI recommendations, revision needs, and remaining time.
- Generate revision-aware daily study recommendations within exam-date and study-hour constraints.
- Make analysis and scheduling outputs transparent, testable, and usable when AI is unavailable.

#### Tasks
- Finalise/approve the PDF text-extraction approach; implement text/page extraction with readable/partial/unreadable status handling.
- Implement the AI PYQ analysis service and prompts for question extraction, topic classification, similar/recurring question suggestions, and difficulty/effort/importance estimates.
- Enforce structured JSON schemas, source references, confidence bounds, and provenance on all AI outputs; reject/quarantine invalid output.
- Implement analysis caching/reuse keyed by paper content hash + prompt/analysis version + model; support explicit re-analysis while preserving prior valid results.
- Persist questions, question-topic mappings, similarity groups, AI insights, and analysis-run metadata.
- Implement deterministic topic signal computation (distinct paper counts, frequency, latest year where available) and ensure AI cannot overwrite it.
- Build/extend UI for analysis status, papers used/unreadable, structured topic results, source evidence, confidence, and provenance labels.
- Implement deterministic prioritisation with the documented formula, bounded AI component, fallback behaviour, and explainable components/tie-breakers.
- Implement schedule generation with daily limits, block-size rules, exam boundaries, revision reservation, first-pass/revision sequencing, and overflow detection.
- Implement schedule recalculation on exam-date/study-hour changes while preserving progress and reporting newly at-risk topics.
- Add deterministic and AI-validation test cases (manual or automated, as tooling allows) for frequency computation, prioritisation ordering, revision inclusion, hour/date compliance, invalid AI output, and cache reuse.

#### Expected output
- Working PYQ analysis pipeline from readable PDFs to validated, provenance-tagged structured results.
- Deterministic frequency signals based only on actual analysed papers.
- Deterministic prioritisation engine using verified evidence, bounded AI recommendations, revision needs, and remaining preparation time.
- Revision-aware schedule generation within constraints, with explicit overflow/at-risk reporting.
- UI views showing analysed evidence, estimates, priorities, schedule, and warnings.

#### Dependencies
- Phase 5 completed (plan persistence, AI adapter, validation helpers).
- Phase 2 schema supports analysis evidence, tasks/schedules, and provenance.
- Approved PDF text-extraction capability.
- Available readable PYQ PDFs and AI provider access.
- Phase 4 collection/registration is helpful but not strictly required; curated/seeded PYQs can be used.

#### Completion criteria
- Readable papers are analysed into structured questions/topics/patterns with source references; unreadable papers are reported without blocking others.
- Frequency counts match the actual stored paper/question mappings and update deterministically when evidence changes.
- AI estimates are labelled and never overwrite source-backed evidence or deterministic counts.
- Unchanged papers are not automatically re-analysed; explicit re-analysis preserves prior valid results on failure.
- Given the same stored analysis/evidence snapshot, plan state, and reference date, priority ordering and schedule outputs are repeatable; AI re-analysis can change evidence only through an explicit analysis run.
- Generated schedules do not exceed daily study-hour limits, do not schedule tasks on/after exam dates, and include revision according to policy when capacity allows.
- System clearly indicates unscheduled/at-risk work when capacity is insufficient.
- Prioritisation and scheduling remain usable with AI disabled using fallback/manual inputs.

---

### Phase 7: Progress, readiness, adaptive scheduling and follow-up assistant

#### Objectives
- Enable users to track completion of scheduled study and revision work.
- Implement the deterministic Exam Readiness Indicator with transparent components and disclaimer.
- Implement deterministic adaptive rescheduling for incomplete tasks across remaining days, including exam-date/study-hour changes.
- Implement the plan-scoped AI follow-up assistant with grounded context, guardrails, and graceful failure.
- Preserve progress history and maintain schedule validity under changing completion states.

#### Tasks
- Implement task/topic progress state updates (`pending`/`completed`) for study and revision tasks in UI, Route Handlers, and services.
- Persist progress changes and update plan/schedule summaries.
- Implement the deterministic readiness engine:
  - high-priority completion, overall coverage, revision status, and time feasibility components;
  - documented weights, renormalisation for unavailable components, clamping, and `not available` state;
  - component breakdown and non-prediction disclaimer;
  - readiness snapshots where feasible.
- Implement rescheduling trigger(s) and workflow (explicit user action and/or defined recalculation flow) per requirements.
- Implement adaptive rescheduling logic that:
  - considers only remaining days before relevant exam dates;
  - excludes completed first-pass tasks from pending redistribution (while allowing revision where required);
  - respects daily study-hour limits, block rules, and revision policy;
  - reuses deterministic prioritisation/scheduling rules;
  - reports overflow/at-risk remainder and prioritises essentials.
- Protect against unintended data loss (e.g., do not overwrite valid state on failed recalculation).
- Implement the assistant context builder using only plan-scoped stored data (subjects, dates, analysis evidence, priorities, progress, revision, readiness, remaining time).
- Implement assistant guardrails: scope enforcement, question length limits, token/context budgeting, provenance/estimate labelling, prompt-injection resistance, and no direct data mutation.
- Implement conversation persistence and multi-turn handling with bounded recent history plus a structured plan summary.
- Build/extend UI for progress summaries, readiness view, reschedule outcomes, and the contextual assistant.
- Add tests/scenarios for readiness formula/edge cases, rescheduling constraints, assistant grounding, scope refusal, and provider failure fallback.

#### Expected output
- Progress tracking for scheduled study/revision tasks within exam plans.
- Deterministic readiness score with component context and disclaimer.
- Adaptive rescheduling capability with deterministic redistribution and clear overflow handling.
- Plan-scoped contextual assistant that answers exam-preparation questions using stored context.
- Updated plan views reflecting current progress, readiness, and revised schedules.

#### Dependencies
- Phase 6 completed (analysis, prioritisation, schedule generation, task persistence).
- Phase 5 plan/subject/date/adapter foundation available and valid.
- AI provider access for assistant testing (with documented disabled/mock fallback).
- Phase 2 schema supports conversations, usage logs, and readiness snapshots.

#### Completion criteria
- Users can mark study/revision tasks completed/pending and see persisted progress summaries.
- Readiness matches the documented formula, handles missing components, and displays the non-prediction disclaimer.
- Rescheduling redistributes only incomplete work across remaining valid days within constraints and revision policy.
- Completed tasks remain completed and are not duplicated after rescheduling; overflow is explicitly reported.
- Assistant answers supported exam-preparation intents using stored plan evidence and refuses out-of-scope/generic requests.
- Assistant cannot mutate schedules/progress/verified data and does not invent statistics.
- Assistant/provider failures show a safe message while deterministic plan information remains available.

---

### Phase 8: Testing, optimisation and deployment preparation

#### Objectives
- Validate MVP correctness, consistency, and usability across both modules.
- Evaluate AI analysis/assistant quality and failure behaviour within MVP scope.
- Improve reliability/performance without adding unnecessary complexity.
- Prepare the project for deployment and future incremental development.

#### Tasks
- Perform end-to-end verification of MVP user journeys (Resources browsing, plan creation, PYQ analysis, prioritisation/schedule generation, progress tracking, readiness, rescheduling, assistant).
- Validate deterministic logic with representative scenarios (same-input repeatability, boundary dates, zero/insufficient capacity, missing PYQ signals, revision overflow, readiness edge cases).
- Evaluate AI PYQ analysis on a small reviewed sample: question extraction completeness, topic classification sanity, similarity-group evidence, and hallucination checks. Document measured results and known limitations rather than claiming perfect accuracy.
- Test AI failure modes: timeout, HTTP 429/rate limit, provider 5xx, invalid JSON, context/token overflow, prompt injection in paper text, and assistant outage.
- Verify analysis caching/reuse prevents unnecessary repeated processing and that re-analysis failure preserves prior valid results.
- Verify AI keys are server-only, usage logs/cost estimates are recorded, and no sensitive prompts/credentials are exposed.
- Review and strengthen input validation, error handling, and empty/loading states across UI and Route Handlers.
- Perform basic performance checks for resource queries, analysis status flows, and schedule/readiness generation at MVP scale; optimise obvious bottlenecks.
- Review security/configuration practices (environment variables, secret handling, safe access reference handling, AI data minimisation).
- Verify readiness UI never implies a mark prediction and that provenance labels are visible.
- Clean up documentation to reflect actual implemented decisions, assumptions, and unresolved questions (especially E-next/PYQ/PDF/AI realities).
- Prepare deployment configuration/documentation for the chosen hosting approach compatible with the approved stack (without introducing unapproved technologies).

#### Expected output
- MVP verification results/issues list (and fixes for critical issues within scope).
- AI evaluation notes (sample size, observed quality, limitations, failure handling).
- Refined, consistent behaviour across modules and documented known limitations.
- Deployment preparation notes/checklist aligned with stack and environment requirements.

#### Dependencies
- Phases 1–7 completed to the extent required for MVP validation.
- Available test data/seeds for BSc CS/BSc IT resources and sample exam plans.
- At least a small set of readable PYQ PDFs and AI provider access for evaluation.

#### Completion criteria
- MVP acceptance criteria in `REQUIREMENTS.md` are demonstrably met or any gaps are explicitly documented with rationale.
- Deterministic planning behaviours (countdown, prioritisation, generation, readiness, rescheduling) pass agreed test scenarios.
- AI analysis/assistant failure modes are handled safely; deterministic planning remains usable without AI.
- AI frequency statistics are demonstrably derived from actual analysed papers, not invented.
- No critical validation, data integrity, or secret-handling issues remain unresolved.
- Project is ready for deployment preparation/handoff with updated documentation of decisions, assumptions, and unresolved questions.

## 5. Cross-Phase Dependencies and Critical Path

### Critical path (MVP)
1. **Phase 1** (foundation) → **Phase 2** (data model/integration)
2. **Phase 2** → **Phase 3** (Resources) and **Phase 5** (Exam Prep + AI adapter foundation) in parallel where practical
3. **Phase 5** → **Phase 6** (AI PYQ analysis + prioritisation/scheduling) → **Phase 7** (progress/readiness/rescheduling/assistant)
4. **Phase 4** (collection/registration, if feasible) informs Phase 6 but must not block it; curated/seeded PYQs are the fallback.
5. **Phases 3, 4 (if feasible), 7** → **Phase 8** (testing/AI evaluation/optimisation/deployment prep)

### Key dependency notes
- **Phase 4 (E-next scraper)** depends on investigation outcomes and must not block core Resources browsing if seeded data exists.
- **Phase 6** depends on the Phase 5 AI adapter/validation foundation, an approved PDF text-extraction approach, and Phase 2 analysis schema.
- **Phase 7** depends on stable plan/topic/task data structures from Phase 2, schedule generation from Phase 6, and AI adapter behaviour from Phase 5.
- **PYQ/PDF availability and quality** affect analysis quality but not feasibility; deterministic fallback and manual topics are required.
- **AI provider rate limits/cost** can affect analysis throughput; caching and budgets must be in place before broad use.

## 6. Risks, Assumptions, and Unresolved Questions (Planning View)

### Risks
- E-next structure/access restrictions may prevent compliant automated collection.
- PYQ data may lack consistent topic-level mapping/frequency signals, and some PDFs may be scanned/unreadable.
- AI may misclassify topics, over-group similar questions, or produce invalid JSON; provenance, validation, and evaluation are required mitigations.
- Sending PYQ content to an external LLM may raise copyright/privacy constraints.
- Prompt injection embedded in paper text could attempt to steer AI output; prompts and validation must treat content as untrusted data.
- AI cost/rate limits may make broad analysis expensive or slow; caching and budgets are required.
- Ambiguity in plan ownership without authentication may affect persistence expectations in shared/multi-device contexts.
- Overly complex scheduling or readiness rules could delay MVP; rule simplicity and explainability must be preserved.
- Over-reliance on AI could make the planner brittle; the deterministic core must remain primary for calculations and allocation.

### Planning assumptions
- Seeded/curated BSc CS and BSc IT data will be available early enough to develop and demo Modules 3 and 5–7.
- At least a small set of readable, text-extractable PYQ PDFs will be available for development/evaluation.
- An AI provider (API key/quota) and an approved PDF text-extraction approach will be available before Phase 6.
- Sending PYQ text/plan context to the selected provider is acceptable under project/legal review.
- Deterministic scheduling with simple time units/blocks is sufficient for MVP acceptance.
- Supabase/PostgreSQL will be available and stable for development and testing.

### Unresolved questions to track during execution
- E-next scraping feasibility, permitted methods, and maintenance burden.
- PYQ topic extraction/mapping source and granularity for MVP.
- Standard scheduling unit (hours/minutes/fixed blocks) and effort estimation approach.
- Exam-date model details (one date per subject vs other cases) and timezone/reference-date policy.
- MVP data ownership/session strategy in absence of authentication.
- Resource file hosting/reference strategy for downloadable PDFs within approved constraints.
- Initial AI provider/model, token/rate/cost budgets, and structured-output reliability.
- Approved PDF text-extraction library/approach and scanned-PDF handling.
- Copyright/privacy approval for sending PYQ content to an external provider.
- AI quality thresholds and review process for question extraction/topic classification/similarity grouping.
- Whether students can trigger analysis directly or only authorised/maintenance users can, and how cost abuse is controlled.
- Whether users can correct/accept AI topic mappings in MVP or whether provenance/confidence display is sufficient.
- Assistant conversation retention and privacy controls.

## 7. Documentation and Review Checkpoints

At the end of each phase:
- Update relevant documentation to reflect actual decisions (not just initial assumptions).
- Record deviations, blockers, and unresolved questions.
- Verify alignment with `REQUIREMENTS.md` acceptance criteria impacted by the phase.
- Confirm no unapproved technologies or scope expansions were introduced.

This roadmap is complete when all MVP requirements are covered by delivered increments or explicitly deferred with documented rationale and approval.
