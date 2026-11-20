# DEVELOPMENT_PLAN.md

## 1. Purpose

This document defines a practical, incremental development roadmap for the Campus MVP. It is aligned with:

- `PROJECT.md` (scope, modules, decisions)
- `REQUIREMENTS.md` (functional/non-functional requirements and acceptance criteria)
- `TECH_STACK.md` (approved technologies and conventions)
- `ARCHITECTURE.md` (four-engine architecture, contracts, data flows, entities)

**Planning principle:** deliver value incrementally, validate assumptions early (especially E-next discovery feasibility, official syllabus availability, PYQ/PDF quality, and AI provider behaviour), and keep the four engines independent. Build deterministic engines (Scheduling, Progress) so they work without live AI; use AI for understanding and recommendations only.

## 2. Global Delivery Rules

- Follow the approved stack only (Next.js, React, JavaScript, App Router, Tailwind CSS, shadcn/ui, Lucide React, Route Handlers, Node.js, Cheerio, Supabase/PostgreSQL, Supabase Storage for personal notes only, Git/GitHub) plus the approved AI integration and PDF text-extraction capability documented in `TECH_STACK.md`.
- Do not introduce TypeScript or additional technologies (frameworks, ORMs, state libraries, AI orchestration frameworks, vector DBs, queue/worker platforms, browser automation) without clear reason and explicit approval.
- Keep business logic separate from presentation; prefer Server Components and use Client Components only when necessary.
- **Engine separation principle:** Resource Discovery, AI Analysis, Scheduling, and Progress are independent engines with owned tables/contracts. No engine writes another engine's owned tables.
- **AI separation principle:** AI handles understanding and recommendations; deterministic application logic handles calculations, scheduling, progress, readiness, and data consistency.
- Deterministic prioritisation, scheduling, progress, and readiness must work when AI is unavailable.
- AI must never invent frequency statistics. Frequencies are computed from actual stored/accepted mappings; AI estimates are labelled with provenance/confidence.
- Discovery and AI analysis run via the **protected CLI/script execution model** (idempotent, lock-protected, status-reporting). Interactive Route Handlers must not run crawls or multi-paper AI analysis.
- Cheerio is for HTML only; PDFs require the approved text-extraction approach. Do not use Cheerio to parse PDFs.
- Validate inputs/outputs at boundaries and before persistence, including uploads, discovered records, and all AI JSON responses.
- Keep AI keys server-only; never expose provider credentials to the browser. Do not send personal notes to AI in MVP.
- Cache/reuse AI analysis for unchanged inputs to control cost and latency.
- Document decisions separately from assumptions and unresolved questions as implementation progresses.

## 3. Phase Overview

| Phase | Name | Primary outcome |
| --- | --- | --- |
| 1 | Project foundation and configuration | Runnable Next.js JS foundation, module/engine boundaries, env/config scaffolding, approval gates recorded |
| 2 | Database design and Supabase integration | Schema/access patterns for catalog, syllabus, sessions, discovery, classification, notes, plans, analysis, scheduling, progress, and AI audit data |
| 3 | Syllabus master data and onboarding | Versioned read-only syllabus, canonical topics/aliases, anonymous session, program/semester/subject/topic selection |
| 4 | Resource Discovery Engine | Feasibility-checked, compliant protected discovery job with dedupe, inactive marking, and coverage reporting |
| 5 | Resource classification and personal notes | AI-assisted classification/review workflow, BSc CS/BSc IT conflict handling, and session-private note upload/storage |
| 6 | Resources module UI | Academic navigation and subject-wise resource browsing from stored/published data with provenance and status states |
| 7 | Exam preparation foundation and AI adapter | Plan creation (syllabus-bound), exam dates/hours/topics, countdowns, and provider-independent AI adapter foundation |
| 8 | AI Analysis and Scheduling engines | Validated PYQ analysis, deterministic signals, canonical mappings, and deterministic revision-aware schedule generation/versioning |
| 9 | Progress, readiness, and assistant | Progress events, missed handling, readiness snapshots, adaptive rescheduling, and plan-scoped contextual assistant |
| 10 | Testing, hardening, and deployment preparation | Engine/contract verification, AI evaluation, failure/storage/session hardening, and deployment prep |

## 4. Detailed Phase Plan

### Phase 1: Project foundation and configuration

#### Objectives
- Establish a clean, maintainable project foundation using the approved stack and conventions.
- Prepare repository structure for UI, Route Handlers, shared services, four engines, validation, and data access.
- Record approval gates and environment/configuration practices before feature implementation.

#### Tasks
- Initialise/configure Next.js App Router project in **JavaScript** (no TypeScript).
- Configure Tailwind CSS and base styling conventions.
- Set up shadcn/ui usage approach and add only minimal foundational UI primitives incrementally.
- Add Lucide React usage convention for icons.
- Create baseline folder/module boundaries aligned with architecture (UI, route handlers, shared services, `engines/discovery`, `engines/analysis`, `engines/scheduling`, `engines/progress`, validation, data access, jobs/scripts placeholders).
- Configure environment variable handling for Supabase, Supabase Storage, and AI provider settings (without committing secrets): provider/model/key, timeout, token/budget limits, storage bucket/config names.
- Document the required PDF text-extraction decision and approval gate; **do not install** a library until approved.
- Establish server-only AI key handling and the protected CLI/script execution model for discovery and analysis.
- Set up basic scripts (dev/build/lint/test if chosen) only if they do not violate stack constraints; prefer Node.js built-in test runner convention.
- Establish Git/GitHub workflow practices for incremental commits and documentation updates.

#### Expected output
- A runnable Next.js application skeleton (App Router) with JavaScript-only source.
- Baseline styling/UI foundation and documented project structure with engine boundaries.
- Environment variable template/guidance (without secrets), including AI and storage placeholders.
- Recorded PDF-extraction and AI-provider approval gates.

#### Dependencies
- Approved pre-development documentation (`PROJECT.md`, `REQUIREMENTS.md`, `TECH_STACK.md`, `ARCHITECTURE.md`).
- Access to repository and local development environment.

#### Completion criteria
- App runs locally using the approved stack; no TypeScript introduced.
- Folder structure clearly separates presentation, route handlers, shared services, engines, jobs, validation, and data/storage access.
- No AI framework, queue/worker, browser automation, or PDF library installed without approval.
- Secrets handling and server-only AI key rule are documented.

---

### Phase 2: Database design and Supabase integration

#### Objectives
- Translate the proposed architecture into a concrete MVP database/storage design.
- Integrate Supabase/PostgreSQL and Supabase Storage access patterns safely.
- Encode engine ownership, session scoping, syllabus versioning, and provenance.

#### Tasks
- Finalise MVP entities, fields, relationships, constraints, indexes, and enums based on `ARCHITECTURE.md` and `REQUIREMENTS.md`.
- Design catalog/syllabus tables: programs, academic terms, subjects, syllabus versions/units/topics (canonical), topic aliases.
- Design session tables: sessions and session context (onboarding selections), with expiry/retention hooks as decided.
- Design discovery tables: discovery runs/pages, resources (observed + applied fields), pyq_papers candidates, status/inactive markers.
- Design classification tables: resource_classifications with history, confidence, provenance, review status, original-label preservation.
- Design personal notes metadata table and private-storage path conventions (session-scoped, non-public).
- Design planning tables: exam plans (session-bound, syllabus-version-bound), plan subjects, plan topics (canonical/manual), schedule versions, study tasks.
- Design progress/readiness tables: study task events, readiness snapshots.
- Design analysis tables: analysis runs, pyq questions, question-topic mappings, similarity groups/members, topic PYQ signals, topic AI insights.
- Design AI audit/conversation tables: conversations/messages (plan/session-scoped), usage logs.
- Define cache/reuse keys, uniqueness/dedup rules, and provenance/status enums.
- Implement Supabase project integration and server-side data access utilities/modules; implement storage client/config for private notes bucket.
- Document key usage boundaries and session-scoping conventions.
- Create seed/fixture strategy for BSc CS/BSc IT catalog, sample syllabus, sample resources/PYQ metadata, and a small analysis/schedule fixture.

#### Expected output
- Concrete schema/migration definitions (or documented SQL/schema artifacts) for MVP.
- Working Supabase/PostgreSQL and Storage connectivity from server-side code.
- Seed/sample data approach enabling syllabus, onboarding, resources, and exam-prep development without live discovery/AI.
- Documented ownership/provenance/scoping conventions.

#### Dependencies
- Phase 1 completed.
- Supabase project availability, DB credentials, and (for later note tests) storage bucket/provisioning plan.

#### Completion criteria
- Application can perform basic scoped read/write operations for MVP entities.
- Schema supports syllabus versioning, sessions, discovery/classification, notes metadata, plans/schedule versions, task events/readiness, analysis evidence, conversations, and AI usage logs.
- Seed/sample data can exercise core flows without calling AI or E-next.
- No secrets committed; environment/storage configuration documented.

---

### Phase 3: Syllabus master data and onboarding

#### Objectives
- Provide the official syllabus as the read-only master topic reference.
- Implement anonymous session onboarding and academic context selection.

#### Tasks
- Implement syllabus seeding/maintenance path for versioned subjects → units → canonical topics and aliases.
- Implement syllabus read services/queries and Route Handlers for program/semester/subject/unit/topic navigation.
- Implement server-issued anonymous session creation/resolution and secure persistence.
- Implement onboarding UI/flow: select program (BSc CS/BSc IT) and semester; persist and restore session context.
- Implement subject and individual canonical topic selection UI (by unit/subject), with persistence and reuse for planning.
- Enforce session scoping and read-only syllabus behaviour; prevent cross-session access.
- Handle missing/unavailable syllabus state explicitly.

#### Expected output
- Versioned syllabus data available for supported program/semester contexts (seeded).
- Working onboarding and academic context selection persisted per session.
- Canonical topic selection ready for plan creation and coverage calculations.

#### Dependencies
- Phase 1 and Phase 2 completed.
- Seeded syllabus data (or a documented temporary fixture with clear source/version labels).

#### Completion criteria
- Student can select program/semester and subjects/topics without an account; selection persists across reloads in the same session.
- Syllabus is read-only, versioned, and exposes canonical topics/units.
- Session data does not leak across sessions.

---

### Phase 4: Resource Discovery Engine

#### Objectives
- Investigate E-next feasibility and implement a compliant, isolated discovery workflow if feasible.
- Register notes/PYQ candidates with dedupe, inactive marking, and explicit coverage reporting.
- Keep discovery independent of frontend and LLM.

#### Tasks
- **Investigation (mandatory first):** analyse E-next structure, static vs dynamic rendering, content availability, robots/terms, rate limits, and compliant access constraints. Document go/no-go and fallback.
- If feasible (static/permitted sections), implement the Discovery Engine as a protected CLI/script job:
  - load seeds/config/scope and acquire run lock;
  - traverse configured sections and pagination within limits;
  - fetch permitted pages and extract candidates with Cheerio (HTML only);
  - normalise observed metadata (URL, section context, observed type/labels);
  - validate, dedupe (URL/hash), upsert resources/PYQ candidates, and mark missing items inactive;
  - persist discovery runs/pages and per-item outcomes;
  - produce machine-readable and human-readable coverage summaries.
- If not feasible, implement/document curated/link-list import fallback producing the same published resource records/status fields where possible.
- Ensure no LLM calls, no UI-triggered runs, and no bypass of access controls.

#### Expected output
- Documented E-next feasibility investigation and compliance constraints.
- If feasible: working protected discovery job with idempotent runs and coverage reporting.
- If not feasible: documented blockers and operational fallback path.
- Stored discovery outputs consumable by classification and Resources UI.

#### Dependencies
- Phase 1 and Phase 2 completed (engine structure, schema/access).
- Phase 3 helpful for subject/syllabus context mapping but discovery must remain operable as a job.
- Permitted access to inspect/reach relevant E-next sections.

#### Completion criteria
- Feasibility investigation is documented with explicit decisions/assumptions/unresolved issues.
- Discovery runs only via protected job invocation, is lock-protected and idempotent, and never calls the LLM.
- Run summaries report attempted/found/updated/unchanged/failed/skipped and reasons.
- "No results" is distinguishable from "not discovered yet" in stored status/reporting.

---

### Phase 5: Resource classification and personal notes

#### Objectives
- Classify discovered resources with AI assistance, confidence/provenance, review handling, and original-label preservation.
- Detect and surface BSc CS / BSc IT mis-categorisations.
- Implement optional, session-private personal notes upload/storage (excluded from AI).

#### Tasks
- Implement AI Analysis Engine support for **resource classification** (separate from PYQ analysis):
  - collect deterministic evidence and optional AI proposal via provider adapter (or stubbed/fixture mode until provider approved);
  - store classification records with observed/proposed values, confidence, provenance, threshold decision;
  - auto-apply only when documented threshold/rules are met; route low-confidence/conflicts to `pending_review`;
  - preserve original source labels; support operator accept/reject/correct actions (CLI/tooling path acceptable in MVP);
  - flag dependent PYQ papers/analyses stale on accepted reclassification.
- Implement BSc CS vs BSc IT conflict detection and surfacing.
- Implement personal notes service and Route Handlers:
  - server-side validation (type, extension, size, non-empty);
  - store in private Supabase Storage bucket with randomised, session-scoped paths;
  - persist metadata; list and delete within session;
  - enforce session isolation and exclude content from AI/assistant context.
- Add UI/operational states for pending review, conflict, and note privacy/limitations.

#### Expected output
- Classification records and review workflow with provenance and preserved original labels.
- Working session-private personal notes upload/list/delete with strict validation.
- Clear status states for uncertain/conflicting classifications and note handling.

#### Dependencies
- Phase 2 schema/storage integration completed.
- Phase 4 discovery outputs available (or seeded discovered resources).
- Phase 3 syllabus/topics available for subject disambiguation.
- AI provider adapter may be stubbed/disabled if provider not yet available; classification logic must remain testable.

#### Completion criteria
- High-confidence classifications can be applied per documented rules; low-confidence/conflicts remain pending review.
- Original source labels are never lost; BSc CS/BSc IT conflicts are explicitly detectable.
- Personal notes are private to the session, stored only in approved private storage, and never included in AI prompts/context.
- Invalid uploads and storage failures are handled safely without breaking core flows.

---

### Phase 6: Resources module UI

#### Objectives
- Deliver the Resources Module user experience using stored/published data.
- Expose syllabus-anchored navigation, discovered/classified resources, and personal notes with correct provenance/status.

#### Tasks
- Implement Resources routes/pages and navigation flow (Program → Semester → Subject) using onboarding context and syllabus.
- Implement resource query/display services for stored resources, classification provenance, and session-private notes.
- Build reusable UI components for navigation, resource lists/cards, type labels, provenance/status badges, metadata, and empty/loading/error states.
- Display distinctions: PYQ vs study material vs personal note; curated/discovered/uploaded; applied vs observed classification; pending review/conflict/coverage gap.
- Implement safe access actions for stored references and server-mediated note access/download where applicable.
- Ensure the module reads stored data only (no live discovery, no AI calls, no frontend scraping).

#### Expected output
- Functional Resources Module for BSc CS and BSc IT backed by syllabus, discovery, classification, and notes data.
- Subject-wise listings with provenance/status and safe access behaviour.

#### Dependencies
- Phases 2 and 3 completed.
- Phases 4 and 5 outputs recommended; seeded/fixture data acceptable for UI development.

#### Completion criteria
- User can browse by syllabus-anchored context and view categorised resources with provenance.
- Pending review/conflicts/coverage gaps are visible and not misrepresented as authoritative.
- Module functions without live discovery, AI, or frontend scraping.

---

### Phase 7: Exam preparation foundation and AI adapter

#### Objectives
- Deliver core exam plan setup bound to syllabus version and canonical topics.
- Establish a safe, provider-independent AI adapter and validation/provenance helpers.
- Ensure deterministic planning inputs can be captured without AI.

#### Tasks
- Implement Exam Preparation routes/pages and UI components (plan forms, subject/date inputs, topic/unit selection, countdown/status views).
- Implement Route Handlers and services for plan CRUD, subject-date mapping, and canonical topic selection/attachment (with manual fallback as documented).
- Bind plans to session and syllabus version(s); enforce validation rules.
- Implement deterministic exam countdown and plan status display.
- Implement server-side AI provider adapter (one configurable provider, direct HTTP) with:
  - environment-driven configuration;
  - timeouts, bounded retries/backoff, rate-limit/error mapping;
  - structured JSON request/parse;
  - usage logging (tokens/latency/status/cost estimate where available);
  - server-only keys.
- Implement shared AI output validation/provenance helpers and AI availability state.
- Support "AI unavailable/disabled" behaviour without blocking planning.

#### Expected output
- Functional plan creation/viewing with syllabus-bound subjects/topics, exam dates, daily hours, and countdowns.
- Working AI adapter foundation with validation/logging and no frontend credential exposure.

#### Dependencies
- Phases 1–3 completed; Phase 2 schema available.
- AI provider credentials/config may be unavailable; adapter must support disabled/stubbed mode for tests.

#### Completion criteria
- User can create a valid session-scoped plan using canonical syllabus topics and valid date/hour inputs.
- Invalid inputs are rejected with clear feedback; data persists correctly.
- AI adapter is server-only, bounded, and safely rejects invalid/non-JSON output; app remains usable with AI disabled.

---

### Phase 8: AI Analysis and Scheduling engines

#### Objectives
- Implement validated PYQ analysis and deterministic signal computation in the AI Analysis Engine.
- Implement deterministic, revision-aware scheduling and versioning in the Scheduling Engine.
- Keep interactive planning usable with cached/manual/syllabus data when analysis is unavailable.

#### Tasks
- Finalise/approve PDF text-extraction approach; implement extraction with readable/partial/unreadable status handling.
- Implement AI Analysis Engine PYQ workflow (protected job): question extraction, canonical topic mapping, similarity/pattern suggestions, difficulty/effort/importance estimates.
- Enforce structured validation, source references, confidence/provenance, untrusted-input prompt delimiting, and cache/reuse keys.
- Persist questions, mappings, similarity groups, insights, and run metadata; compute/store deterministic `topic_pyq_signals` (distinct-paper counts, window, recency) from accepted mappings only.
- Ensure reclassification/changed evidence marks stale results appropriately; failed reruns preserve prior valid results.
- Implement Scheduling Engine: deterministic prioritisation (verified evidence + bounded AI recommendations + urgency + revision need), revision-aware allocation, block/hour/date constraints, overflow/at-risk reporting, and schedule versioning.
- Implement recalculation triggers/flows (initial generation, exam-date/hour changes, manual) using remaining days and preserved progress.
- Add deterministic tests (Node built-in runner) for frequency counting, priority ordering, scheduling constraints, revision policy, rescheduling, and overflow handling; add AI fixture/stub tests for validation and cache behaviour.

#### Expected output
- Protected PYQ analysis pipeline producing validated, provenance-tagged results and deterministic signals.
- Deterministic, revision-aware schedules with version history and explicit overflow reporting.
- UI/status views showing analysis availability, papers used/unreadable, priorities, schedule, and warnings.

#### Dependencies
- Phase 7 completed (plans, adapter, validation helpers).
- Phase 2 schema supports analysis, signals, schedule versions, and tasks.
- Approved PDF text-extraction capability and available readable PYQ PDFs/provider access (or fixtures for development).

#### Completion criteria
- Frequency counts are derived only from actual/accepted stored mappings (never AI-invented totals).
- AI estimates are labelled and cannot overwrite verified/deterministic data.
- Schedules respect hour/date/block/revision rules, preserve progress on recalculation, and report overflow when capacity is insufficient.
- Deterministic engines produce repeatable results for identical inputs/reference date and run without live AI/network in tests.

---

### Phase 9: Progress, readiness, and assistant

#### Objectives
- Implement Progress Engine ownership of completion/missed events and deterministic readiness.
- Enable adaptive rescheduling integrated with Scheduling Engine contracts.
- Implement the plan-scoped AI follow-up assistant with guardrails and graceful failure.

#### Tasks
- Implement task progress UI and Route Handlers for completed/pending/reopen flows as defined; record events via Progress Engine.
- Detect and represent missed/overdue tasks per documented rule; include them in rescheduling inputs.
- Implement readiness computation: H/C/R/T components, selected vs syllabus coverage, syllabus-version context, weight handling, `not available` states, and snapshots.
- Integrate progress/readiness changes with Scheduling Engine recalculation (new schedule versions, remaining days only, completed history preserved).
- Implement assistant context builder using only session/plan-scoped stored data (syllabus, plan, analysis, priorities, progress, readiness, remaining time).
- Implement assistant guardrails: scope enforcement, length/budget limits, provenance/estimate labelling, prompt-injection resistance, no data mutation.
- Persist conversations/messages and usage logs per session/plan; handle bounded history/summary.
- Add tests/scenarios for readiness formula/edge cases, missed-task handling, rescheduling integration, assistant grounding/refusal, and provider failure fallback.

#### Expected output
- Progress tracking with event history and readiness snapshots.
- Adaptive rescheduling across remaining days with preserved completion history and versioning.
- Plan-scoped contextual assistant grounded in stored data.

#### Dependencies
- Phase 8 completed (schedule generation/versioning, analysis evidence).
- Phase 7 plan foundation and adapter available.
- Phase 2 schema supports events, snapshots, conversations, and usage logs.

#### Completion criteria
- Readiness matches the documented formula, distinguishes selected vs syllabus coverage, and displays the non-prediction disclaimer.
- Missed/completed states are persisted correctly; rescheduling never duplicates completed work or overwrites valid progress on failure.
- Assistant answers only from plan-scoped stored context, cannot mutate data, refuses out-of-scope requests, and degrades safely when AI fails.

---

### Phase 10: Testing, hardening, and deployment preparation

#### Objectives
- Verify MVP correctness, engine contracts, and usability across both modules.
- Evaluate AI/discovery quality and failure behaviour within MVP scope.
- Harden security, privacy, session/storage behaviour, and performance.
- Prepare for deployment without introducing unapproved technologies.

#### Tasks
- Perform end-to-end verification of MVP journeys (onboarding, syllabus selection, discovery status, classification/provenance, notes upload, resource browsing, plan creation, analysis, scheduling, progress, readiness, rescheduling, assistant).
- Validate deterministic engines with representative scenarios and Node built-in tests: repeatability, boundary dates, insufficient capacity, missing evidence, revision overflow, readiness edge cases, and frequency counting.
- Verify engine ownership/contracts: no cross-engine writes, correct published reads, and isolated failure handling.
- Evaluate AI analysis/classification/assistant on a small reviewed sample; document measured quality and limitations (no accuracy claims beyond evidence).
- Test failure modes: discovery restrictions/partial runs, invalid AI JSON, timeouts/rate limits/provider errors, unreadable PDFs, upload/storage failures, session expiry/missing context, token overflow, and prompt injection in content.
- Verify caching/reuse, idempotent reruns, and preservation of prior valid state on failures.
- Review security/privacy: server-only secrets, session scoping, private note storage, no personal notes in AI/logs, safe access handling, and untrusted-input treatment.
- Perform basic performance checks for resource queries, schedule/readiness computation, and status views at MVP scale; optimise obvious bottlenecks.
- Verify UI copy: readiness is not a mark prediction; AI estimates and coverage gaps are clearly labelled.
- Update documentation with actual decisions, deviations, blockers, and unresolved questions.
- Prepare deployment configuration/documentation compatible with the approved stack.

#### Expected output
- MVP verification results/issues list and fixes for critical issues within scope.
- Evaluation notes (discovery coverage, AI quality sample, failure handling, known limitations).
- Deployment preparation notes/checklist and updated documentation.

#### Dependencies
- Phases 1–9 completed to the extent required for MVP validation.
- Available seeds/fixtures, sample readable PYQs, and (where feasible) test discovery/provider environments.

#### Completion criteria
- MVP acceptance criteria in `REQUIREMENTS.md` are demonstrably met or gaps are explicitly documented with rationale.
- Deterministic engines pass agreed scenarios and remain usable without live AI.
- Security/privacy constraints (session isolation, private notes, server-only AI keys, no AI on notes) are verified.
- No critical validation, data integrity, or secret-handling issues remain unresolved.
- Project is ready for deployment preparation/handoff with updated documentation.

## 5. Cross-Phase Dependencies and Critical Path

### Critical path (MVP)
1. **Phase 1** (foundation) → **Phase 2** (schema/storage/integration)
2. **Phase 2** → **Phase 3** (syllabus/onboarding)
3. **Phase 3** → **Phase 4** (discovery) and **Phase 7** (exam prep foundation/adapter) in parallel where practical
4. **Phase 4** → **Phase 5** (classification/notes) → **Phase 6** (resources UI)
5. **Phase 7** → **Phase 8** (AI analysis + scheduling) → **Phase 9** (progress/readiness/assistant)
6. **Phases 6 and 9** → **Phase 10** (testing/hardening/deployment prep)

### Key dependency notes
- **Phase 4 (discovery)** depends on investigation outcomes and must not block core syllabus/onboarding/planning if seeded data exists.
- **Phase 5 (classification)** depends on discovery outputs (or seeded discovered resources) and syllabus context for disambiguation; AI provider may be stubbed for development if not yet available.
- **Phase 8** depends on Phase 7 adapter/validation, Phase 2 schema, approved PDF extraction, and (for live analysis) provider access; curated/seeded PYQs and fixtures are required fallbacks.
- **Phase 9** depends on stable schedule/version/task structures from Phase 8 and session-scoped plan data from Phase 7.
- **Personal notes** require Supabase Storage provisioning/configuration; failure must not block non-notes features.

## 6. Risks, Assumptions, and Unresolved Questions (Planning View)

### Risks
- E-next may be dynamic, restricted, or non-compliant to crawl, limiting automatic discovery coverage.
- Official syllabus source/granularity may be unavailable or inconsistent, weakening canonical mapping and coverage claims.
- PYQ PDFs may be scanned/unreadable or inconsistently structured; extraction quality may vary.
- AI may misclassify resources (especially BSc CS vs BSc IT), mis-map topics, or produce invalid JSON; provenance, thresholds, validation, and review are required.
- Sending PYQ content to an external LLM and hosting/mirroring third-party files may raise copyright/privacy constraints.
- Prompt injection in papers/discovered content could attempt to steer AI output.
- AI cost/rate limits may constrain analysis/classification/assistant usage; caching, budgets, and protected jobs are required.
- Anonymous session expiry/loss could affect continuity; retention/deletion of notes/conversations must be handled carefully.
- Over-complexity across four engines could delay MVP; contracts, ownership, and deterministic fallbacks must stay simple and testable.

### Planning assumptions
- Seeded/curated syllabus, catalog, and resource/PYQ data will be available early enough to develop and demo without live discovery/AI.
- Supabase Storage can be provisioned for private personal notes under the approved scope.
- At least a small set of readable, text-extractable PYQ PDFs will be available for development/evaluation.
- An approved PDF text-extraction approach and AI provider access (or stubs/fixtures) will be available before live Phase 8 analysis.
- Sending PYQ text/plan context to the selected provider is acceptable under project/legal review.
- A protected CLI/script execution model is sufficient for MVP discovery and analysis workloads.

### Unresolved questions to track during execution
- E-next discovery feasibility, permitted methods, and coverage limits.
- Official syllabus source/version and unit/topic normalisation.
- Initial AI provider/model, token/rate/cost budgets, and structured-output reliability.
- Approved PDF text-extraction library/approach and scanned-PDF handling.
- Classification confidence threshold and operator review workflow.
- Copyright/privacy approval for external AI processing and for hosting/mirroring files.
- Analysis triggering/cost-control policy (maintenance-only vs student-triggerable).
- Frequency window (default proposed: 10 years) and exam model details (same-day/multiple components).
- Session expiry, note/conversation retention, and deletion/export expectations.
- Readiness weight validation and presentation details.

## 7. Documentation and Review Checkpoints

At the end of each phase:
- Update relevant documentation to reflect actual decisions (not just initial assumptions).
- Record deviations, blockers, and unresolved questions.
- Verify alignment with `REQUIREMENTS.md` acceptance criteria and `ARCHITECTURE.md` engine contracts/ownership impacted by the phase.
- Confirm no unapproved technologies, scope expansions, or cross-engine ownership violations were introduced.

This roadmap is complete when all MVP requirements are covered by delivered increments or explicitly deferred with documented rationale and approval.
