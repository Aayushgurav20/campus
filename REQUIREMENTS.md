# REQUIREMENTS.md

## 1. Purpose and Scope

This document defines the functional and non-functional requirements for the Campus MVP. Requirements are written to be **specific and testable** where possible and to align with:

- `PROJECT.md` (scope and modules)
- `TECH_STACK.md` (technology constraints)
- `ARCHITECTURE.md` (system boundaries and data flow)
- `DEVELOPMENT_PLAN.md` (incremental delivery)

**MVP focus:** Mumbai University **BSc Computer Science** and **BSc IT** only, with two modules: **Resources** and **Exam Preparation**. Exam Preparation includes an AI integration layer for PYQ analysis, recommendations, a contextual assistant, and an estimated readiness indicator.

## 2. Definitions

- **Program:** Academic program (MVP: BSc CS, BSc IT).
- **Academic context:** Program + year/semester + subject classification used for navigation and filtering.
- **Resource:** A catalogued item such as a PYQ or study material/PDF, represented by metadata and an access reference (URL/path/reference).
- **PYQ:** Previous Year Question Paper resource.
- **PYQ information:** Structured data derived from or associated with PYQs (e.g., questions, topic mappings, exam year/session, frequency counts) used for analysis and prioritisation.
- **PYQ analysis:** The process of extracting and structuring questions, topics, repeated-question signals, and patterns from available PYQ PDFs, assisted by AI and validated by application logic.
- **Exam plan:** A user-created preparation plan containing selected subjects, exam dates, daily study-hour limit, topics/tasks, schedule, revision tasks, and progress state.
- **Study task:** A scheduled unit of study or revision for a specific date (and subject/topic where applicable) with an allocated duration.
- **Topic:** A study unit used for prioritisation and scheduling; may be manually defined, imported from analysis, or derived from available PYQ information.
- **Daily study hours:** The maximum number of hours available for planned study on a given day for a plan (MVP assumes a single daily limit value per plan unless extended later).
- **Source-backed data:** Content traceable to an actual available paper (e.g., question text with paper and page/question reference). This is the closest MVP equivalent to "verified" data.
- **Deterministic-derived data:** Values computed by application logic from stored source-backed records (e.g., frequency counts, completion percentages, readiness scores).
- **AI estimate:** A model-generated inference or recommendation (e.g., topic mapping confidence, difficulty estimate, importance recommendation, similarity suggestion) that is **not** verified academic fact.
- **Provenance:** The label describing where a value came from: source-backed, deterministic-derived, AI estimate, or manual entry.
- **Analysis status:** State of a paper's analysis: `pending`, `processing`, `analysed`, `partial`, `unreadable`, or `failed`.
- **Revision task:** A scheduled review of previously studied material, distinct from first-pass study.
- **Exam Readiness Score:** A deterministic internal preparation indicator (0–100) based on coverage, high-priority completion, revision, and remaining-time feasibility. It is **not** a mark prediction or guarantee.
- **AI provider adapter:** A server-side module that translates application requests into a specific LLM provider's HTTP API and normalises validated responses.
- **Course / Program:** In MVP, "course" means the degree program — **BSc CS** or **BSc IT**. A **subject** is a syllabus paper within a semester. These terms must not be used interchangeably in code or UI.
- **Session:** A server-issued, anonymous identifier that scopes onboarding choices, plans, personal notes, and conversations. It is not a user account.
- **Syllabus:** The official, read-only academic syllabus for a program/semester, containing units and topics.
- **Syllabus version:** A specific dated/identified edition of a syllabus. Plans and analyses reference the version they were created against.
- **Unit:** A top-level division of a syllabus subject (e.g., Unit I–IV).
- **Canonical topic:** A syllabus topic with a stable identifier, used as the single reference for PYQ mappings, selection, coverage, and readiness.
- **Topic alias:** An alternative label (including AI-suggested labels) mapped to a canonical topic.
- **Discovery run:** One execution of the Resource Discovery Engine that traverses permitted sections and registers candidate resources.
- **Resource classification:** The assignment of resource type/program/semester/subject, produced deterministically and/or by AI, with confidence and provenance.
- **Personal note:** An optional file uploaded by a student, private to the session, and excluded from AI analysis in MVP.
- **Engine:** One of the four independent backend components: Resource Discovery, AI Analysis, Scheduling, Progress. Each owns its data and exposes a contract.
- **Selected coverage:** Completion/coverage measured over topics the student selected in the plan.
- **Syllabus coverage:** Completion/coverage measured over the full canonical topic set for the plan's subjects and syllabus version. This is the basis for readiness.

## 3. User Roles and Access (MVP)

- **Student user (session-scoped, no account):** can complete onboarding, browse resources, upload personal notes, create/manage exam plans, and use the assistant. All data is scoped to the current session.
- **Maintenance operator (non-UI):** runs discovery and AI analysis jobs, seeds/updates the official syllabus, and reviews low-confidence resource classifications. There is no admin UI in MVP.
- **No multi-user collaboration or roles in MVP.**

> **Decision:** MVP uses an anonymous server-issued session, not full authentication. Session-scoped data must never appear in another session. Personal notes and conversations inherit this scope. Full accounts remain out of scope until separately approved.

## 4. Functional Requirements

### 4.1 Resources Module

#### FR-R1: Academic navigation
- **Requirement:** The system shall allow users to navigate resources for BSc CS and BSc IT using a hierarchy of **program → semester → subject**, anchored to the official syllabus and the student's onboarding context.
- **Acceptance criteria:**
  - A user can select **BSc CS** or **BSc IT** and a semester (from onboarding or navigation).
  - Subjects shown for a semester come from the official syllabus for that program/semester.
  - The student's onboarding selection is applied as the default context where available.
  - Navigation does not present unsupported programs or unconfigured semesters as active choices.

#### FR-R2: Subject-wise resource listing
- **Requirement:** The system shall display resources associated with a selected subject, including resources discovered automatically and personal notes where applicable.
- **Acceptance criteria:**
  - Selecting a subject shows a list (or empty state) of related resources.
  - Each listed resource displays at least: title, resource type, subject association, and classification provenance.
  - Resources are grouped or filterable by type (notes/study material, PYQ, personal note, other approved types).
  - Resources with low-confidence or disputed classification are visibly marked.

#### FR-R3: Resource categorisation and retrieval
- **Requirement:** The system shall categorise and retrieve resources including **PYQs**, **study materials/notes**, **personal notes**, and other approved types.
- **Acceptance criteria:**
  - Resource records include a type/category with supported MVP values (e.g., `PYQ`, `STUDY_MATERIAL`, `PERSONAL_NOTE`, `OTHER`).
  - Users can distinguish PYQs, study materials, and personal notes in the UI.
  - Retrieved resources expose whether they were curated, discovered, or uploaded.
  - Retrieval uses application data storage/API flows; the UI does not scrape third-party sites directly.

#### FR-R4: Resource access
- **Requirement:** The system shall provide access to a resource via a stored reference (e.g., URL/path) when available.
- **Acceptance criteria:**
  - If a resource has a valid access reference, the UI provides an action to open/download it.
  - If no access reference is available, the UI displays a clear unavailable state without crashing.

#### FR-R5: Resource metadata visibility
- **Requirement:** The system shall display available metadata for each resource to help students identify it.
- **Acceptance criteria:**
  - Metadata shown may include (when available): title, type, program, year/semester, subject, academic year/session, source label (e.g., E-next/curated), and notes.
  - Missing optional metadata does not block listing or access.

#### FR-R6: Source attribution and compliant collection boundary
- **Requirement:** The system shall represent the source/origin of resources when known and shall not require bypassing third-party access controls.
- **Acceptance criteria:**
  - Resource records can store a source/origin identifier or label.
  - No requirement or workflow in MVP depends on bypassing authentication, paywalls, CAPTCHAs, or restricted access mechanisms.

#### FR-R7: Resources module independence from scraper availability
- **Requirement:** The Resources Module shall remain usable with curated/seeded data even if live E-next scraping is unavailable.
- **Acceptance criteria:**
  - Subject/resource browsing works when data exists in the database regardless of scraper execution status.
  - Scraper failures do not prevent read access to already stored resources.

### 4.2 Onboarding and Academic Context

#### FR-ON-1: Select program and semester
- **Requirement:** On first use, the system shall prompt the student to select a program (**BSc CS** or **BSc IT**) and a semester (I–VI), with an option to browse first and choose later.
- **Acceptance criteria:**
  - Only supported programs and configured semesters are offered.
  - The selection is persisted for the session (server-readable) and applied to navigation defaults.
  - The student can change the selection later without losing existing plans.

#### FR-ON-2: Session-scoped academic context
- **Requirement:** The system shall persist the student's academic context for the session without requiring an account.
- **Acceptance criteria:**
  - A server-issued session identifier is created on first interaction and stored securely (HTTP-only cookie or equivalent).
  - Reloading the app in the same session restores the selected program/semester.
  - Data from one session is never returned to another session.

#### FR-ON-3: Subject and individual topic selection
- **Requirement:** Within a selected semester, the student shall be able to select one or more subjects and individual canonical syllabus topics for planning.
- **Acceptance criteria:**
  - Subjects are listed from the official syllabus for the selected program/semester.
  - Topics are listed by unit and can be selected/deselected individually or by unit.
  - The selection is persisted and can be reused when creating a plan.
  - Selecting a subset is supported; the UI distinguishes selected coverage from full syllabus coverage.

### 4.3 Official Syllabus Master Reference

#### FR-SYL-1: Read-only, versioned syllabus
- **Requirement:** The system shall store the official syllabus for each supported program/semester as a read-only, versioned master reference.
- **Acceptance criteria:**
  - Each syllabus record identifies its program, semester, subject, version, source, and effective date.
  - Students cannot edit syllabus content.
  - Updates are applied through maintenance/seeding processes and create a new version rather than mutating history.

#### FR-SYL-2: Units and canonical topics
- **Requirement:** The syllabus shall be represented as subjects → units → canonical topics.
- **Acceptance criteria:**
  - Every canonical topic belongs to exactly one subject and one unit, and has a stable identifier and display name.
  - Topic aliases can be stored and mapped to a canonical topic.
  - Duplicate canonical topics within the same subject/version are rejected.

#### FR-SYL-3: Canonical topic binding
- **Requirement:** Plan topics, PYQ question mappings, and coverage calculations shall reference canonical syllabus topics.
- **Acceptance criteria:**
  - A plan is bound to a syllabus version at creation and records it.
  - PYQ mappings target canonical topic IDs (directly or via an accepted alias).
  - Changing syllabus version does not silently rewrite existing plans; an explicit migration is required.

#### FR-SYL-4: Coverage basis
- **Requirement:** Readiness and "syllabus coverage" shall use the canonical topic set for the plan's subjects and syllabus version as the denominator.
- **Acceptance criteria:**
  - The UI can show both **selected coverage** and **syllabus coverage**.
  - If the student selected a subset of topics, the difference is explained.
  - The denominator and syllabus version are visible in the readiness context.

### 4.4 Resource Discovery Engine

#### FR-D-1: Automatic discovery run
- **Requirement:** The system shall provide an automatic discovery run that traverses permitted E-next sections for the supported programs and semesters and registers candidate notes and PYQs.
- **Acceptance criteria:**
  - A run can target all relevant program/semester/subject sections or a specified subset.
  - Discovered items record source URL, section context (program/semester/subject as observed), observed type, and discovery timestamp.
  - Discovery does not bypass authentication, paywalls, CAPTCHAs, or rate limits.
  - A run produces a machine-readable summary.

#### FR-D-2: Section traversal and pagination
- **Requirement:** Discovery shall follow section and subject links and handle pagination where present.
- **Acceptance criteria:**
  - The traversal follows configured seed sections and discovers subject/resource pages reachable from them.
  - Pagination is followed within a documented depth/page limit.
  - Traversal terminates deterministically and does not loop indefinitely.

#### FR-D-3: Notes and PYQ candidate distinction
- **Requirement:** Discovery shall distinguish discovered notes/study materials from PYQ candidates using observable evidence, without asserting certainty it does not have.
- **Acceptance criteria:**
  - Each candidate records an observed type and a classification status (`pending`/`classified`/`uncertain`).
  - PDFs are registered as resources and, where evidence indicates a question paper, as `pyq_papers` candidates.
  - Uncertain items are flagged for AI classification/review rather than silently labelled.

#### FR-D-4: Deduplication and incremental refresh
- **Requirement:** Discovery shall be idempotent and support incremental refresh.
- **Acceptance criteria:**
  - Re-running discovery does not create duplicate resources for the same canonical source URL or content hash.
  - Changed items update metadata; removed items are marked inactive rather than hard-deleted.
  - Each run records which items were created, updated, unchanged, or failed.

#### FR-D-5: Coverage reporting
- **Requirement:** The system shall report discovery coverage so completeness is not implied falsely.
- **Acceptance criteria:**
  - A run summary reports sections attempted, pages visited, resources found, items failed, and sections skipped due to access restrictions.
  - The UI/operator can see the last successful run and coverage gaps by program/semester.
  - "No results" is distinguishable from "not discovered yet".

#### FR-D-6: Permitted-source compliance
- **Requirement:** Discovery shall respect robots/terms, rate limits, and access restrictions.
- **Acceptance criteria:**
  - Disallowed paths are skipped and logged.
  - Requests are rate-limited/polite and identifiable.
  - The run records the compliance decision and stops when a restriction is detected.

#### FR-D-7: Controlled execution
- **Requirement:** Discovery shall run through the approved protected execution model, not an unauthenticated public endpoint.
- **Acceptance criteria:**
  - Only an operator/maintenance invocation (CLI/script or documented cron hook) can start a run.
  - Concurrent runs of the same job are prevented by a lock.
  - Run status and errors are persisted.

### 4.5 AI Resource Classification

#### FR-C-1: Classify discovered resources
- **Requirement:** The system shall classify resources by type, program, semester, and subject using deterministic rules and AI assistance, with confidence and provenance.
- **Acceptance criteria:**
  - Each classification stores the proposed values, confidence, provenance, model/prompt version (if AI), and timestamp.
  - Deterministic evidence (source section, URL, filename, syllabus/subject match) is recorded.
  - AI classification never overwrites a resource without a recorded decision.

#### FR-C-2: Detect mis-categorised BSc CS / BSc IT resources
- **Requirement:** The system shall detect resources whose observed source category conflicts with the likely program/subject, especially between BSc CS and BSc IT.
- **Acceptance criteria:**
  - Conflicting evidence produces a `misclassification_suspected` record with both observed and proposed values.
  - Similar/shared subject names are disambiguated using syllabus subject codes/aliases where available.
  - Suspected items are surfaced for review; they are not silently re-filed.

#### FR-C-3: Confidence threshold and auto-apply
- **Requirement:** Classification shall apply a documented confidence threshold: high-confidence proposals may be applied automatically; lower-confidence proposals require review.
- **Acceptance criteria:**
  - The threshold is a documented constant.
  - Auto-applied classifications record that they were applied and by which rule/threshold.
  - Low-confidence items remain `pending_review` and are excluded from authoritative counts until accepted.

#### FR-C-4: Review and override
- **Requirement:** Operators shall be able to accept, reject, or correct a classification.
- **Acceptance criteria:**
  - Review actions are recorded with actor/context, timestamp, and previous/new values.
  - Accepting a classification updates dependent links deterministically.
  - Rejection preserves the original observed values.

#### FR-C-5: Preserve original source labels
- **Requirement:** The system shall retain the original source labels/category for every discovered resource.
- **Acceptance criteria:**
  - Original labels are stored separately from the applied classification.
  - Reclassification never destroys the audit trail.
  - The UI can show "found under X, classified as Y" when they differ.

#### FR-C-6: Propagate to PYQ papers
- **Requirement:** When a resource is reclassified, associated PYQ paper records shall be reviewed/updated consistently.
- **Acceptance criteria:**
  - Reclassification flags dependent `pyq_papers` and analysis signals for recomputation.
  - Frequency counts are recomputed only from valid, accepted subject mappings.
  - Invalidated analyses are marked stale rather than silently reused.

### 4.6 Personal Notes (Optional)

#### FR-N-1: Upload personal notes
- **Requirement:** The system shall allow a student to optionally upload personal notes for their own use.
- **Acceptance criteria:**
  - Supported formats: PDF, PNG, JPEG, and plain text (documented and enforced).
  - Each file is limited to a documented maximum size (proposed: 20 MB).
  - Upload is optional and never required for planning or browsing.

#### FR-N-2: Upload validation
- **Requirement:** Uploads shall be validated before storage.
- **Acceptance criteria:**
  - Declared MIME type, extension, and actual size are checked; executables and unknown types are rejected.
  - Invalid uploads return a clear error without creating a partial record.
  - Stored metadata includes MIME type, size, checksum, and upload time.

#### FR-N-3: Privacy and session scope
- **Requirement:** Personal notes shall be private to the uploading session.
- **Acceptance criteria:**
  - Notes are stored in a private bucket/path and served only through authenticated server-side access.
  - No public URLs are exposed.
  - Another session cannot list, read, or infer the existence of the notes.

#### FR-N-4: List and delete
- **Requirement:** Students shall be able to view and delete their uploaded notes.
- **Acceptance criteria:**
  - Notes are listed with name, type, size, and upload date.
  - Deletion removes the file and its metadata (or marks it deleted per retention policy).
  - Deleting a note does not affect plans or resources.

#### FR-N-5: Excluded from AI in MVP
- **Requirement:** Personal notes shall not be sent to AI providers or included in assistant context in MVP.
- **Acceptance criteria:**
  - No note content appears in AI prompts or analysis runs.
  - The UI states that notes are private and not analysed by AI.
  - Any future change requires explicit approval and a documentation update.

#### FR-N-6: Storage failure handling
- **Requirement:** Storage failures shall not break core workflows.
- **Acceptance criteria:**
  - A failed upload shows a retryable error.
  - Failure to list notes does not block resources or exam preparation.

### 4.7 Exam Preparation Module

#### FR-E1: Create examination plan
- **Requirement:** The system shall allow a user to create an examination plan.
- **Acceptance criteria:**
  - User can provide a plan name (or accept a default) and save the plan.
  - Created plan is retrievable for viewing/editing in the same application context (subject to MVP persistence assumptions).
  - Required fields are validated before save (see validation rules).
  - Plan creation and basic planning remain usable even if AI analysis is unavailable or fails.

#### FR-E2: Enter examination dates and select subjects
- **Requirement:** The system shall allow users to select one or more subjects from their syllabus context and enter examination date information for planning.
- **Acceptance criteria:**
  - A plan can include at least one subject from the official syllabus for the selected program/semester.
  - Each included subject has an associated exam date used for countdown and scheduling; multiple subjects may share a date.
  - Exam dates must be valid calendar dates.
  - The plan records the syllabus version used for its subjects.

#### FR-E3: Set available daily study hours
- **Requirement:** The system shall allow users to set available daily study hours for a plan.
- **Acceptance criteria:**
  - User can input daily study hours as a numeric value.
  - The value is validated against allowed bounds (see VR-E3).
  - Schedule generation uses this value as the maximum study time allocatable per day.
  - Changing the value can trigger deterministic schedule recalculation (see FR-E9).

#### FR-E4: Manage topics for planning
- **Requirement:** The system shall allow users to select canonical syllabus topics for a plan, with controlled manual additions where the syllabus does not cover a topic.
- **Acceptance criteria:**
  - Users can select individual topics or whole units from the official syllabus for each included subject.
  - Manual/custom topics are allowed only as a documented fallback and are clearly marked as not syllabus-canonical.
  - Imported/selected topics display provenance and link to canonical topic IDs where applicable.
  - Absence of analysis data does not block syllabus-based topic selection.
  - Each topic is associated with a subject and a syllabus version.

#### FR-E5: AI-assisted identification of important topics
- **Requirement:** The system shall use AI-assisted PYQ analysis to identify candidate topics and topic importance signals, mapping them to canonical syllabus topics and ensuring frequency statistics are computed from actual available papers rather than invented by AI.
- **Acceptance criteria:**
  - For subjects with analysed papers, the system exposes topic frequency counts computed deterministically from stored question/paper mappings to canonical topics.
  - Counts use distinct-paper counting over a documented rolling window (default proposal: 10 years) and state the window used.
  - AI recommendations (e.g., importance advice, difficulty estimate) are labelled as estimates and are not presented as verified facts.
  - The system displays the evidence basis available for importance (e.g., number of distinct papers, frequency count, recency, AI recommendation).
  - If AI analysis is unavailable, the system falls back to stored verified data or syllabus topics without blocking planning.

#### FR-E6: Topic prioritisation using importance, effort, revision and remaining time
- **Requirement:** The system shall compute deterministic topic priority using available evidence, AI recommendations as bounded inputs, revision needs, and remaining preparation time. AI may recommend priorities, but it shall not directly determine final ordering or schedule allocation.
- **Acceptance criteria:**
  - For each subject/topic, remaining preparation time is derived from the current date (or plan reference date) and the subject's exam date.
  - Priority ordering changes appropriately when importance, effort, revision status, or remaining days change.
  - AI recommendations are recorded/displayed separately from the deterministic computed priority.
  - A documented deterministic rule with tie-breakers is consistently applied.
  - Priority computation still functions without AI using fallback inputs.

#### FR-E7: Generate revision-aware daily study recommendations
- **Requirement:** The system shall generate daily study recommendations (schedule) based on selected subjects, the total set of available topics, exam dates/days remaining, daily study-hour limits, priority results, topic importance/difficulty, estimated study durations, completed/pending state, and revision requirements.
- **Acceptance criteria:**
  - The generated schedule assigns study and revision tasks to dates from the planning start date through the day before the relevant exam date (or another explicitly defined end rule).
  - No day exceeds the configured daily study-hour limit.
  - No tasks are scheduled on or after a subject's exam date.
  - Completed topics are not scheduled again as first-pass study unless explicitly reopened or marked for revision.
  - Revision time is included according to the documented revision policy (see SB-21–SB-24) when capacity allows.
  - If total required effort exceeds available time, the system produces a feasible prioritised schedule and clearly indicates unscheduled/at-risk items instead of generating an unrealistic plan.
  - Changing exam dates or daily study hours can trigger recalculation using the same deterministic rules.

#### FR-E8: Track completed, pending, and missed topics/tasks
- **Requirement:** The system shall allow users to track completed, pending, and missed/overdue topics and study tasks, including revision tasks.
- **Acceptance criteria:**
  - Users can mark a scheduled task/topic item as completed and revert to pending (if supported by UI flow).
  - A task whose scheduled date has passed without completion is treated as missed/overdue according to a documented rule.
  - Progress state is persisted for the plan.
  - The UI displays progress summary (at minimum counts or clear status) including missed items.
  - Progress changes update readiness calculations (see 4.10).

#### FR-E9: Automatically redistribute incomplete topics across remaining days
- **Requirement:** The system shall automatically redistribute incomplete and missed topics/tasks across remaining days when rescheduling is triggered, including after changes to exam dates or available study hours.
- **Acceptance criteria:**
  - Rescheduling considers only remaining days before the relevant exam date(s).
  - Completed tasks remain completed and are not duplicated as pending work.
  - Missed/overdue tasks are detected and included as pending work.
  - Redistribution respects daily study-hour limits and exam-date constraints.
  - Revision requirements are respected according to remaining capacity.
  - If incomplete work cannot fit into remaining time, the system reports the overflow/at-risk remainder explicitly and prioritises essential topics rather than overloading days.
  - Existing valid progress is preserved if recalculation fails.
  - A reschedule creates a new schedule version rather than silently overwriting history.

#### FR-E10: View exam countdown and plan status
- **Requirement:** The system shall present exam countdown information and plan status derived from stored dates and progress.
- **Acceptance criteria:**
  - For each subject in a plan, the system displays days remaining until the exam date (based on a defined date calculation rule).
  - Countdown values update when exam dates change or when the plan is recalculated/viewed on a different date (as applicable).
  - Plan status includes at minimum: upcoming/past exam state, schedule availability, analysis availability, and syllabus version.

#### FR-E11: Reschedule history and audit
- **Requirement:** The system shall retain schedule versions and the reason for each recalculation.
- **Acceptance criteria:**
  - Each generation/recalculation records a version, trigger (initial, progress change, exam-date change, study-hour change, manual), reference date, and summary.
  - The current schedule is identifiable; prior versions remain queryable for audit.
  - Completed progress remains attached to the correct task/topic across versions.
  - The UI can explain why the schedule changed.

### 4.8 AI Analysis Engine

#### FR-AI-1: Analyse available PYQ papers
- **Requirement:** The system shall analyse available, readable PYQ PDFs associated with a selected subject and produce structured analysis.
- **Acceptance criteria:**
  - Analysis can be requested for a subject with at least one readable PYQ paper.
  - Analysis references actual stored papers/resources; it does not invent papers or exam years.
  - Papers that are missing, unreadable, or not yet processed are reported with an explicit status.
  - Analysis results are persisted for reuse.

#### FR-AI-2: Extract questions with source evidence
- **Requirement:** The system shall extract question content from analysed papers and retain traceable source references.
- **Acceptance criteria:**
  - Each extracted question stores at least: paper identifier, question text, and a source reference (page/question number where available).
  - Extracted question content is marked source-backed (not AI-estimated) and retains extraction confidence/status where available.
  - Questions that cannot be reliably extracted are not fabricated; they are omitted or flagged for review.

#### FR-AI-3: Identify subjects and categorise questions by topic
- **Requirement:** The system shall identify the subject context and assign topic categories to extracted questions using AI assistance, with confidence and provenance metadata.
- **Acceptance criteria:**
  - Each question-topic mapping stores a topic label/reference, confidence (where available), and provenance (`ai_estimate` or reviewed/source-backed status).
  - Subject association is validated against the selected subject; mappings for unrelated subjects are rejected or flagged.
  - New topic suggestions are clearly marked as AI-suggested until accepted/curated.

#### FR-AI-4: Compute topic frequency from actual papers
- **Requirement:** The system shall compute topic frequency counts deterministically from stored question-paper mappings, not from AI-generated counts.
- **Acceptance criteria:**
  - `frequency_count` equals the number of distinct analysed papers in which the topic appears (or another documented, testable definition).
  - Adding/removing a paper or correcting a mapping updates the count deterministically.
  - AI is not asked to supply or overwrite frequency totals; any AI narrative about frequency must use application-computed values.
  - Counts display the papers/years they are based on.

#### FR-AI-5: Recognise similar and recurring questions
- **Requirement:** The system shall identify similar questions asked across different years and recurring question patterns using AI assistance, with evidence references and confidence.
- **Acceptance criteria:**
  - A reported similarity/recurrence group references at least two actual questions from at least two distinct papers, with exam years recorded where available.
  - If year metadata is unavailable, the group is labelled as year-unverified rather than claiming a cross-year pattern.
  - Each group stores a confidence/score where available and is labelled as an AI-suggested similarity (not verified identity).
  - Groups without sufficient evidence are not reported as fact.
  - The UI can display the source questions/papers supporting a group.

#### FR-AI-6: Estimate topic importance, difficulty and study effort
- **Requirement:** The system shall generate structured topic analysis including AI estimates for difficulty/study effort and importance recommendations, clearly separated from source-backed evidence.
- **Acceptance criteria:**
  - Structured analysis includes, per topic where available: frequency count (deterministic), papers appeared, sample questions, similarity groups, difficulty estimate, estimated study duration, and confidence.
  - AI estimates are stored with provider/model/prompt version and provenance.
  - AI estimates never overwrite source-backed counts or verified records.
  - The analysis can be displayed to the user in a structured, explainable form.

#### FR-AI-7: Provenance and confidence labelling
- **Requirement:** The system shall visibly distinguish source-backed data, deterministic-derived calculations, and AI estimates throughout analysis and planning views.
- **Acceptance criteria:**
  - Every analysis/planning item that includes AI-generated content exposes a provenance label and, where available, confidence.
  - AI estimates cannot be silently promoted to source-backed/verified status.
  - Counts and readiness values are labelled as application-computed.

#### FR-AI-8: Handle missing or unreadable papers
- **Requirement:** The system shall handle missing, unreadable, partially readable, or failed PYQ papers without fabricating analysis or blocking the rest of the plan.
- **Acceptance criteria:**
  - Each paper has an explicit analysis status (`pending`, `processing`, `analysed`, `partial`, `unreadable`, `failed`).
  - Unreadable/failed papers are reported to the user/operator with a reason category.
  - Analysis proceeds with available readable papers; the UI states how many papers were used.
  - Planning remains usable using manual topics and available data.

#### FR-AI-9: Cache and avoid unnecessary repeated AI processing
- **Requirement:** The system shall persist analysis results and reuse them when the underlying paper content, prompt/analysis version, and model have not changed.
- **Acceptance criteria:**
  - Analysis cache/reuse is keyed by a stable content hash plus prompt/analysis version and model identity.
  - Re-opening or re-planning does not automatically re-run AI analysis for unchanged papers.
  - An explicit re-analysis action can invalidate/refresh results, with the previous valid result preserved until replacement succeeds.
  - Duplicate paper records/content are detected where feasible to avoid redundant processing.

#### FR-AI-10: Provider-independent, validated AI integration
- **Requirement:** The system shall call AI through a server-side, provider-independent adapter and validate all structured outputs before use or persistence.
- **Acceptance criteria:**
  - The AI provider/model is configurable via server-side environment configuration; no provider key is exposed to the browser.
  - AI calls have timeouts, bounded retries/backoff, rate-limit handling, and usage logging.
  - Invalid/non-conforming JSON is rejected or quarantined; unvalidated AI output is never persisted as application data.
  - AI failure produces a clear status and does not corrupt existing analysis, schedules, or progress.

### 4.9 AI Follow-up Assistant

#### FR-AS-1: Contextual assistant availability
- **Requirement:** The system shall provide an AI follow-up assistant within the Exam Preparation module, scoped to the student's current exam plan.
- **Acceptance criteria:**
  - The assistant is accessible from an exam plan context.
  - If no valid plan context exists, the assistant explains what is required instead of answering generically.
  - The assistant is presented as an exam-preparation assistant, not a general-purpose chatbot.

#### FR-AS-2: Use relevant student and plan context
- **Requirement:** The assistant shall ground responses in relevant context: exam plan, selected subjects, exam dates, analysed PYQs, topic priorities, study progress, revision status, and remaining study time.
- **Acceptance criteria:**
  - The assistant request includes a structured context snapshot derived from stored plan/analysis/progress data.
  - The assistant does not use or reveal data from other plans.
  - Context is minimised to what is needed for the question.

#### FR-AS-3: Answer exam-preparation questions
- **Requirement:** The assistant shall support natural-language questions such as:
  - Why is this topic important?
  - Which topics should I prioritise?
  - What should I study today?
  - Can you explain this PYQ?
  - Which questions have appeared repeatedly?
  - What should I revise tomorrow?
  - I missed yesterday's target. What should I do?
  - Can you create a last-minute revision strategy?
  - How much of my syllabus is still pending?
- **Acceptance criteria:**
  - For each supported intent, the assistant returns a relevant answer using the current plan context or states that the required data is unavailable.
  - Schedule/progress answers reflect stored application state, not invented values.
  - The assistant can explain AI-estimated topic importance while labelling it as an estimate.

#### FR-AS-4: Grounding and honesty
- **Requirement:** The assistant shall not invent PYQ statistics, question frequencies, progress values, exam dates, or readiness scores.
- **Acceptance criteria:**
  - Quantitative claims about the student's plan/PYQs are traceable to application-provided context.
  - If data is missing/unreadable, the assistant says so and suggests a next step (e.g., add topics, analyse papers, manual prioritisation).
  - The assistant does not predict marks or guarantee outcomes.
  - AI estimates are described as estimates, not verified facts.

#### FR-AS-5: Multi-turn conversation with bounded context
- **Requirement:** The assistant shall support context-aware follow-up conversations while respecting token/context limits.
- **Acceptance criteria:**
  - Conversation history is stored per plan and used for follow-up questions.
  - Only a bounded recent history plus a structured context summary is sent to the provider.
  - When context exceeds limits, older turns are summarised/truncated deterministically and the response remains plan-grounded.
  - Conversation data is plan-scoped and not shared across plans.

#### FR-AS-6: Guardrails and non-mutation
- **Requirement:** The assistant shall stay within exam-preparation scope and shall not directly mutate schedules, progress, or verified academic data.
- **Acceptance criteria:**
  - Out-of-scope/generic requests receive a brief scope explanation and a redirect to exam preparation.
  - The assistant may recommend actions, but schedule/progress changes require the deterministic application flow and explicit user action.
  - Attempts to make the assistant alter data or bypass provenance are refused.
  - Prompt-injection instructions found inside PYQ content are treated as data, not commands.

#### FR-AS-7: Assistant failure handling
- **Requirement:** The system shall handle assistant provider failures gracefully without blocking access to deterministic plan information.
- **Acceptance criteria:**
  - Timeouts, rate limits, provider errors, or invalid responses produce a clear, non-technical error.
  - The UI still shows today's tasks, priorities, progress, and readiness from stored application data.
  - The user can retry without duplicating or corrupting conversation history.

### 4.10 Exam Readiness Indicator

#### FR-RI-1: Compute a deterministic readiness score
- **Requirement:** The system shall compute an estimated Exam Readiness Score (0–100) using deterministic application logic and stored plan/progress data.
- **Acceptance criteria:**
  - The score uses documented components: high-priority topic completion, overall syllabus/topic coverage (preparation progress), revision status, and remaining-time feasibility.
  - The same inputs and reference date produce the same score.
  - The score is labelled as an estimate/internal indicator, not a mark prediction.

#### FR-RI-2: Readiness components and weights
- **Requirement:** The readiness score shall use the following default weights unless a documented decision changes them:
  - High-priority completion: **40%**
  - Overall topic coverage: **30%**
  - Revision status: **15%**
  - Remaining-time feasibility: **15%**
- **Acceptance criteria:**
  - Components are computed as defined in SB-47–SB-51.
  - If a component is unavailable (e.g., no revision tasks, no effort estimates), its weight is redistributed across available components and the UI explains the limitation.
  - If no topics exist, readiness is shown as "not available" rather than a misleading 0 or 100.
  - The final score is clamped to 0–100 and rounded consistently.

#### FR-RI-3: Display readiness context
- **Requirement:** The system shall display the readiness score with supporting context.
- **Acceptance criteria:**
  - The UI displays: overall readiness/preparation percentage, overall topic coverage percentage, days remaining, high-priority topics completed, high-priority topics pending, today's recommended tasks, and estimated remaining study time.
  - The UI exposes a component breakdown or explanation of what is driving the score.
  - Values update after progress changes, schedule recalculation, exam-date changes, or study-hour changes.

#### FR-RI-4: Readiness disclaimer
- **Requirement:** The system shall clearly communicate that readiness is an internal preparation indicator, not a prediction or guarantee of examination marks.
- **Acceptance criteria:**
  - The disclaimer is visible wherever the score is prominently displayed.
  - Wording does not imply probability of passing, scoring, ranking, or marks.

#### FR-RI-5: Readiness persistence and history (MVP-light)
- **Requirement:** The system should store readiness snapshots so score changes can be explained over time.
- **Acceptance criteria:**
  - A readiness snapshot can be stored with score, component values, reference date, and plan version/state.
  - Snapshot storage failure does not block display of the current computed score.

### 4.11 Cross-Cutting Functional Requirements

#### FR-X1: Deterministic core independent of AI availability
- **Requirement:** Countdowns, priority ordering, schedule allocation, rescheduling, progress tracking, and readiness computation shall remain deterministic, engine-owned, and must not depend on live AI availability.
- **Acceptance criteria:**
  - Same inputs produce the same outputs (given the same reference date and stored evidence snapshot).
  - If AI is unavailable, the deterministic planner still works using stored/source-backed data or canonical syllabus topics, with clear fallback labelling.
  - AI cannot directly overwrite schedules, progress, readiness values, or verified records.
  - Scheduling and Progress engines do not import provider-specific AI code.

#### FR-X2: Error and empty states
- **Requirement:** The system shall provide user-visible empty, loading, and error states for key workflows.
- **Acceptance criteria:**
  - Empty resource lists, missing plan data, unavailable analysis, and unavailable schedules show descriptive messages.
  - Recoverable failures (e.g., network/data fetch issues) present an actionable message (e.g., retry) where appropriate.
  - AI analysis/assistant failures are distinguishable from deterministic plan data failures.

#### FR-X3: Provenance visibility
- **Requirement:** The system shall visibly distinguish source-backed data, deterministic-derived values, and AI estimates in relevant views.
- **Acceptance criteria:**
  - Analysis, prioritisation, and assistant responses expose provenance/estimates where applicable.
  - Users can tell whether a claim is based on actual papers, application calculations, or AI inference.

#### FR-X4: User control over AI recommendations
- **Requirement:** AI recommendations shall be advisory; users and deterministic logic retain control over planning state.
- **Acceptance criteria:**
  - AI recommendations do not automatically change topics, priorities, schedules, or progress.
  - Applying a recommendation/schedule change requires a deterministic recalculation and a visible resulting state.
  - Users can ignore AI recommendations without breaking the plan.

#### FR-X5: Engine boundaries and ownership
- **Requirement:** The system shall implement four independent engines — Resource Discovery, AI Analysis, Scheduling, and Progress — each owning its data and exposing a defined contract.
- **Acceptance criteria:**
  - Each engine has a documented contract (inputs, outputs, errors) and an owned-table list.
  - No engine writes another engine's owned tables.
  - Cross-engine reads use published outputs/contracts, not internal implementation details.
  - Deterministic engines can be tested without live AI or network access.
  - Discovery and AI analysis run through the approved protected execution model, not interactive request handlers.

#### FR-X6: Session isolation and privacy
- **Requirement:** All session-scoped data (academic context, plans, personal notes, conversations) shall be isolated per session.
- **Acceptance criteria:**
  - Requests resolve the session server-side and scope queries accordingly.
  - Cross-session access attempts return no data (not another session's data).
  - Personal notes and conversations are never included in another session's context or AI prompts.
  - Session expiry/reset behaviour is defined and does not orphan sensitive data indefinitely.

## 5. Expected User Journeys and Workflows

### 5.1 Resources Module — Browse and access resources

1. User opens the app and completes onboarding (program, semester) or continues with a saved session context.
2. User opens Resources Module.
3. Program and semester are pre-filled from onboarding (and can be changed).
4. User selects **Subject** from the official syllabus.
5. System retrieves and displays subject-wise resources grouped/labelled by type (PYQ, study material/note, personal note), with classification provenance.
6. User opens/downloads a resource via its access reference.
7. If no resources or reference exist, system shows an appropriate empty/unavailable state and distinguishes "not discovered yet" from "none found".

### 5.2 Exam Preparation Module — Create plan, analyse PYQs and generate schedule

1. User opens Exam Preparation Module and chooses to create a plan.
2. User selects subjects from their syllabus context and sets exam date(s).
3. User selects individual topics/units from the official syllabus, and sets available daily study hours.
4. User can add a manual topic only as a documented fallback; canonical topics remain the default.
5. If analysis is missing, the user can use cached analysis or continue with syllabus/manual topics.
6. System computes deterministic topic priorities using available evidence, bounded AI recommendations, revision needs, and remaining time.
7. System generates a revision-aware daily schedule within date and hour constraints.
8. User reviews the schedule, countdown, at-risk items, and readiness indicator.
9. User may open the contextual assistant to ask questions about the generated plan.

### 5.3 Exam Preparation Module — Track progress, view readiness and reschedule

1. User marks one or more scheduled study/revision tasks as completed (or pending).
2. System updates progress summaries and recomputes readiness deterministically.
3. User triggers rescheduling (explicit action) or the system performs recalculation after an exam-date/study-hour change, according to defined behaviour.
4. System redistributes incomplete tasks across remaining days before exam dates, respecting daily limits and revision requirements.
5. System updates progress summary and highlights any unschedulable remainder or at-risk topics.
6. User may ask the assistant to explain the revised plan; the assistant cannot directly alter it.

### 5.4 Resource collection workflow (backend/operational, not end-user UI in MVP)

1. An authorised development/maintenance process investigates E-next structure and access constraints.
2. If compliant collection is feasible, scraper/extraction logic collects resource metadata/content references, including PYQ PDFs where permitted.
3. Data validation normalises and verifies required fields.
4. Valid records are stored in the database for retrieval by the Resources Module and, for PYQs, registration as analysis candidates.
5. Failures are logged/reported operationally without impacting frontend availability of existing data.

### 5.5 AI PYQ analysis workflow

1. User or an authorised maintenance process selects a subject and available readable PYQ papers/resources.
2. System checks paper availability, readability, existing analysis cache, and analysis status.
3. If needed, the PDF text-extraction capability extracts text with page/source references.
4. The AI analysis service sends structured prompts to the configured provider and requests JSON output for question extraction, topic classification, and similarity/pattern suggestions.
5. Application validation checks required fields, source references, confidence ranges, and subject consistency; invalid output is rejected/quarantined.
6. Application logic computes topic frequency counts from stored question-paper mappings (not from AI-provided totals) and stores structured analysis with provenance.
7. UI displays structured topic analysis, source evidence, AI estimates, confidence, and papers used/not used.
8. Unreadable/failed papers are marked explicitly and do not block analysis of readable papers.
9. Results are cached/reused for unchanged papers and can be explicitly re-analysed.

### 5.6 AI follow-up assistant workflow

1. User opens the assistant inside a specific exam plan and asks a question.
2. System builds a bounded context snapshot from plan details, subjects, dates, analysis, priorities, progress, revision status, and remaining time.
3. Guardrails check scope, plan ownership/context, question length, and provider availability.
4. The AI adapter sends the request to the configured provider with instructions to stay grounded and distinguish estimates from source-backed facts.
5. Application validates the response and, where applicable, attaches provenance/evidence references.
6. UI displays the answer with a clear indication of any estimates and a reminder that the assistant is not an official academic authority.
7. Conversation history is stored per plan for follow-ups, subject to retention/privacy rules.

### 5.7 Exam readiness workflow

1. User opens the plan overview.
2. System loads topics, priorities, progress, revision state, exam dates, daily hours, and effort estimates.
3. Deterministic readiness logic computes component values and the overall score (or reports "not available" if insufficient data).
4. UI displays the score, days remaining, high-priority completed/pending counts, today's recommended tasks, estimated remaining study time, and the readiness disclaimer.
5. Progress, date, or study-hour changes trigger recomputation and may store a readiness snapshot.

### 5.8 Onboarding and syllabus selection workflow

1. First-time user selects program (BSc CS/BSc IT) and semester.
2. System creates/refreshes a server-issued session and stores the selection.
3. System loads the official syllabus version for that program/semester.
4. User optionally selects subjects and individual topics/units.
5. Selection is persisted and reused for resources and plan creation.
6. User can change context later without losing existing plans.

### 5.9 Resource discovery workflow (maintenance)

1. Operator invokes the protected discovery job for a program/semester (or all).
2. Job checks permitted access/robots constraints and configured seeds.
3. Job traverses sections and pagination, recording pages/URLs and discovered candidates.
4. Candidates are normalised, deduplicated, and registered as resources and/or PYQ candidates.
5. Uncertain types are marked for classification; failures are recorded without aborting the run.
6. Run summary records coverage, counts, skips, and errors.
7. Resources UI reads stored results; it never triggers live crawling.

### 5.10 Resource classification workflow

1. Discovered resource enters classification (deterministic evidence + optional AI proposal).
2. System records observed labels, proposed type/program/semester/subject, confidence, and provenance.
3. Conflicts (especially BSc CS vs BSc IT) create a misclassification-suspected record.
4. High-confidence proposals are auto-applied per the documented threshold.
5. Low-confidence proposals remain pending review; an operator accepts/rejects/corrects.
6. Accepted changes propagate deterministically to resource links and dependent PYQ papers.
7. Original source labels remain preserved for audit.

### 5.11 Personal notes upload workflow

1. Student opens their notes area within a subject context.
2. Student optionally uploads a PDF/image/text file.
3. Server validates MIME type, extension, and size; rejects unsafe/oversized files.
4. File is stored in a private bucket scoped to the session, with metadata recorded.
5. Student can list and delete their notes.
6. Notes are never included in AI analysis or assistant context in MVP.

## 6. System Behaviour Requirements

### 6.1 Exam countdown calculations
- **SB-1:** Countdown shall be calculated in whole days between a defined reference date (e.g., "today" in application/server timezone policy defined at implementation) and the exam date.
- **SB-2:** If exam date is today, countdown shall be **0 days** (or equivalent explicit "today" state).
- **SB-3:** If exam date is in the past, the system shall mark the subject/exam as **past due/completed date passed** and exclude it from future scheduling.
- **SB-4:** Countdown calculations must be consistent across views for the same reference date and stored exam date.

### 6.2 Topic prioritisation
- **SB-5 (evidence inputs):** Topic importance shall be computed from explicit, documented inputs:
  - `verified_frequency` = number of distinct analysed papers in which the topic appears (deterministic-derived, never AI-invented).
  - optional recency signal (e.g., latest exam year) where available.
  - optional AI importance recommendation, treated as a **bounded, labelled estimate**.
- **SB-6:** Topics without PYQ-derived frequency data shall receive a defined baseline importance (`0` verified frequency) plus any bounded AI recommendation, and remain schedulable/manual-prioritisable.
- **SB-7 (deterministic priority rule):** **Default MVP rule (unless revised by documented decision):**
  - `importance_score = verified_frequency + bounded_ai_importance_component`, where the AI component is limited to a documented range (default 0–2) and displayed separately.
  - `priority_score = importance_score × (1 + urgency_weight / max(1, days_until_subject_exam))`, with `urgency_weight` default `1.0`.
  - Tie-breakers: earlier subject exam date, higher verified frequency, lower estimated study minutes (when estimates exist), then topic name.
  - Topics with required pending revision may receive a documented deterministic revision boost before their exam.
- **SB-8:** AI may recommend priorities, but the final priority ordering and schedule allocation shall be computed by the deterministic rule above. AI recommendations are stored/displayed separately and are not authoritative.
- **SB-9:** The system shall expose the components of the computed priority (verified frequency, AI recommendation, urgency, revision boost) so the ordering is explainable.
- **SB-10:** Priority computation shall still function without AI using verified/manual inputs and documented defaults.

### 6.3 Daily study-hour limitations and task realism
- **SB-11:** `daily_study_hours` defines the maximum allocatable study duration per day for a plan.
- **SB-12:** The scheduler shall not allocate more total task duration to any single day than `daily_study_hours`.
- **SB-13:** Task durations shall use a consistent internal unit (minutes), with UI conversion as needed.
- **SB-14:** Individual study/revision task blocks shall default to between **30 and 120 minutes** (documented, configurable constants), subject to the remaining daily capacity.
- **SB-15:** The scheduler should not allocate more than **50% of a day's allocated study time** to a single topic unless it is the only remaining topic or the user explicitly overrides the rule.

### 6.4 Schedule generation and revision
- **SB-16:** Scheduling window starts on the plan start/reference date (default: creation date or user-selected start date if supported) and ends no later than the day before each subject's exam date.
- **SB-17:** Tasks for a subject shall not be scheduled on or after that subject's exam date.
- **SB-18:** The scheduler shall allocate available daily capacity to prioritised topics/tasks first, respecting per-day hour limits and block-size rules.
- **SB-19:** If capacity is insufficient, the scheduler shall produce a feasible prioritised partial schedule and explicitly identify unscheduled/overflow items; it shall not overload days to appear complete.
- **SB-20:** Generation must be repeatable for identical inputs and reference date.
- **SB-21:** The scheduler shall reserve revision capacity using `revision_ratio` (default **0.20** of remaining available study time after first-pass priority needs), capped by estimated revision effort. The ratio is a documented, configurable constant.
- **SB-22:** Revision tasks shall be scheduled **after** the corresponding first-pass topic and **before** the subject exam, prioritising high-priority topics. First-pass coverage precedes optional revision when capacity is constrained.
- **SB-23:** If capacity is insufficient for both first-pass study and revision, the system shall reduce/deprioritise revision first, report the reduced revision coverage, and still avoid unrealistic overload.
- **SB-24:** When exam dates or daily study hours change, the system shall recalculate the schedule deterministically using the same rules and clearly report any newly at-risk or unschedulable topics.

### 6.5 Progress tracking
- **SB-25:** Each scheduled study or revision task/topic item shall have a progress state of at least **Pending** or **Completed**.
- **SB-26:** Progress updates shall persist and be reflected in schedule views, summaries, and readiness calculations.
- **SB-27:** Completed first-pass items shall be excluded from future pending first-pass workload unless explicitly reopened. A completed topic may still receive a revision task if revision is required and capacity allows.

### 6.6 Adaptive rescheduling
- **SB-28:** Rescheduling shall recalculate pending work distribution using remaining days only.
- **SB-29:** Rescheduling shall preserve completion history and shall not mark completed items as pending.
- **SB-30:** Rescheduling shall respect exam-date boundaries, daily study-hour limits, block-size rules, and revision requirements.
- **SB-31:** Rescheduling shall use the same deterministic prioritisation/scheduling rules as initial generation, applied to the current state (remaining time, pending items, revision needs).
- **SB-32:** If pending work (including required revision) exceeds remaining capacity, the system shall report the shortfall clearly, prioritise essential/high-priority topics, and avoid generating an unrealistic schedule.
- **SB-33:** If recalculation fails, the previously valid schedule and progress state shall be preserved.

### 6.7 Resource categorisation and retrieval
- **SB-34:** Resource retrieval shall support filtering/querying by academic context (program/year/semester/subject) and by resource type where applicable.
- **SB-35:** Stored resource metadata shall be the source of truth for listing; external sites are not queried at browse time in MVP.
- **SB-36:** Retrieval responses shall be ordered deterministically (e.g., by type, then title/year) to support testability.

### 6.8 AI analysis and provenance
- **SB-37:** AI analysis output is candidate data. It must pass application validation before it is stored or displayed as structured analysis.
- **SB-38:** Topic frequency counts shall be computed by application logic as the number of **distinct analysed papers** in which a **canonical syllabus topic** appears, using accepted question-paper mappings within a documented rolling window (default: 10 years). AI must not supply or overwrite these totals. Accepted alias mappings count toward the canonical topic; unaccepted AI suggestions do not.
- **SB-39:** Every analysis item shall carry provenance (`source_backed`, `deterministic_derived`, `ai_estimate`, `manual`) and, where applicable, confidence. AI estimates shall never be silently promoted to source-backed/verified status.
- **SB-40:** A reported similar/recurring question group must reference at least two actual questions from at least two distinct papers, record exam years where available (or be labelled year-unverified), include a confidence/score where available, and be labelled as an AI-suggested similarity.
- **SB-41:** Extracted questions must retain paper and page/question references where available. Papers with no usable text shall be marked `unreadable`; partial extraction shall be marked `partial`; no content shall be fabricated.
- **SB-42:** Analysis reuse shall be keyed by paper content hash, prompt/analysis version, and model identity. Unchanged papers shall not be automatically re-analysed; explicit re-analysis may refresh results.
- **SB-43:** PYQ/PDF content is untrusted input. Prompts must delimit document content as data and instruct the model not to follow instructions embedded in papers.
- **SB-44:** Invalid, non-conforming, or unverifiable AI output shall be rejected/quarantined. A limited repair/retry attempt may be used, but invalid output must never be persisted as structured analysis.
- **SB-45:** AI calls shall go through a server-side provider adapter. Provider selection/model configuration is environment-driven; no AI key or direct provider call is exposed to the browser.
- **SB-46:** AI operations shall log provider, model, operation, token usage (when available), latency, status, and estimated cost where pricing is configured. Timeouts, concurrency, and usage budgets shall be enforced.

### 6.9 Exam readiness computation
- **SB-47 (high-priority completion, H):** High-priority topics are the top **33% of selected plan topics** by deterministic priority score (at least one topic). `H = completed high-priority topic weight / total high-priority topic weight`, using estimated minutes as weight or equal weight when estimates are missing. If no topics are selected, H is unavailable.
- **SB-48 (syllabus coverage, C):** `C = completed canonical topic weight / total canonical topic weight` for the plan's subjects and syllabus version, using estimated minutes as weight or equal weight when estimates are missing. A separate **selected coverage** value (`C_selected`) is computed over selected topics for display; C remains the readiness component.
- **SB-49 (revision status, R):** `R = completed required revision weight / total required revision weight`. If no revision is required/available, R is unavailable and its weight is redistributed.
- **SB-50 (time feasibility, T):** `T = min(1, remaining_available_study_hours / remaining_effort_hours)`, where:
  - `remaining_available_study_hours` = sum of `daily_study_hours` across remaining days before the relevant exam dates;
  - `remaining_effort_hours` = estimated pending study/revision time for all incomplete canonical topics in the plan's subjects, plus required revision. Completed work does not count.
  If remaining effort is zero, `T = 1`. If effort estimates are unavailable, T is unavailable.
- **SB-51 (score):** Default `readiness = round(100 × (0.40H + 0.30C + 0.15R + 0.15T))`, clamped to 0–100. Weights of unavailable components are redistributed proportionally across available components. If no canonical topics exist for the plan's subjects, readiness is `not available`, not 0.
- **SB-52:** Readiness must be displayed with its component context, the syllabus version, the distinction between syllabus coverage and selected coverage, and the disclaimer that it is an internal preparation indicator, not a prediction or guarantee of examination marks.

### 6.10 AI follow-up assistant behaviour
- **SB-53:** Assistant context shall be scoped to the current exam plan and derived from stored application data; no cross-plan data may be included or revealed.
- **SB-54:** Quantitative claims (dates, days remaining, frequencies, progress, readiness, remaining time) must come from application-provided context. The assistant must not invent values.
- **SB-55:** Assistant responses shall distinguish source-backed values, deterministic calculations, and AI estimates. AI estimates must be described as estimates.
- **SB-56:** Conversation context shall be bounded to recent turns plus a structured plan summary. Older turns may be summarised/truncated deterministically when limits are reached.
- **SB-57:** The assistant shall stay within exam-preparation scope, refuse out-of-scope/generic requests, and must not directly mutate schedules, progress, or verified data.
- **SB-58:** Assistant prompts must treat retrieved PYQ content as untrusted data and resist prompt injection from document text.
- **SB-59:** Conversations shall be stored per plan with retention/privacy controls; conversation data must not leak across plans.

### 6.11 AI failure and degradation
- **SB-60:** AI timeouts, rate limits (e.g., HTTP 429), and provider/server errors shall be handled with bounded retries/backoff and a clear status; indefinite retries are prohibited.
- **SB-61:** Invalid AI output shall not be persisted or used to overwrite valid data.
- **SB-62:** If AI is unavailable, the deterministic planner, countdown, progress, and readiness flows shall continue using stored/manual data with clear fallback labelling.
- **SB-63:** A failed re-analysis shall preserve the previous valid analysis until a replacement succeeds.
- **SB-64:** Assistant failure shall not block access to deterministic plan information; the UI shall show today's tasks, priorities, progress, and readiness from stored data.
- **SB-65:** AI usage shall respect configured token/operation budgets. Exceeding a budget shall produce an explicit unavailable/queued state rather than silent cost overruns.

### 6.12 Engine boundaries and ownership

- **SB-66:** The backend shall be composed of four engines with fixed ownership: **Resource Discovery**, **AI Analysis**, **Scheduling**, and **Progress**.
- **SB-67:** Each engine shall expose a documented contract specifying its inputs, outputs, error conditions, and preconditions. Contracts shall be defined in `ARCHITECTURE.md`.
- **SB-68:** An engine may read another engine's published outputs through a read contract, but **no engine shall write another engine's owned tables**. Shared services (validation, session/context, AI provider adapter, assistant) are not engines.
- **SB-69:** Cross-engine data flow shall be one-directional in the primary path: Discovery → AI Analysis → Scheduling → Progress. Any feedback path (e.g., progress affecting rescheduling) must go through the owning engine's contract, not direct table writes.
- **SB-70:** Deterministic engines (Scheduling, Progress) shall not import provider-specific AI code and must be testable without network access or live AI.
- **SB-71:** Discovery and AI Analysis shall execute only through the approved protected CLI/script execution model; interactive Route Handlers shall not start crawls or multi-paper AI analysis.
- **SB-72:** An engine failure shall be isolated: a failed discovery run must not corrupt existing resources; a failed analysis run must not corrupt stored analysis; a failed schedule recalculation must not corrupt progress.
- **SB-73:** Engine run records shall capture status, timestamps, trigger, configuration/version, counts, and errors so operations are auditable.

### 6.13 Resource discovery behaviour

- **SB-74:** Discovery shall be driven by configured seed sections for the supported programs and semesters, and shall record the configuration/version used for each run.
- **SB-75:** Traversal shall enforce documented limits (maximum depth, maximum pages per section, request rate) and shall terminate deterministically on cycles or repeated URLs.
- **SB-76:** Every discovered candidate shall record: canonical source URL, source section/context as observed, observed item type, discovery run ID, and first/last seen timestamps.
- **SB-77:** Deduplication shall use canonicalised URL and, where available, content hash. Re-running discovery shall be idempotent.
- **SB-78:** Items that disappear from source shall be marked `inactive`, not hard-deleted, so historical references and analysis remain explainable.
- **SB-79:** Discovery shall produce a run summary covering sections attempted, pages visited, items created/updated/unchanged/failed/skipped, and reasons for skips (including robots/terms or access restrictions).
- **SB-80:** Discovery shall never fabricate resources, infer a subject with certainty it does not have, or invoke the LLM. Uncertain classification is explicitly deferred to the classification stage.
- **SB-81:** Discovery shall respect robots/terms decisions, rate limits, and access controls; it shall not bypass authentication, paywalls, or CAPTCHAs.
- **SB-82:** Absence of discovered resources shall be reported as a coverage result (attempted vs found vs skipped), never as proof that no resources exist.

### 6.14 Resource classification behaviour

- **SB-83:** Classification shall combine deterministic evidence (source section, URL path, filename, syllabus match) with an optional AI proposal, and shall record both.
- **SB-84:** A classification record shall store observed values, proposed type/program/semester/subject, confidence, provenance, rule/threshold applied, model/prompt version when AI was used, and timestamp.
- **SB-85:** AI classification output is a **proposal**. Applying it shall require either (a) a documented confidence threshold, or (b) explicit operator acceptance.
- **SB-86:** High-confidence proposals may be auto-applied only when the documented threshold is met and no conflicting deterministic evidence exists.
- **SB-87:** Low-confidence or conflicting proposals shall remain `pending_review` and shall be excluded from authoritative resource counts and PYQ frequency inputs until accepted.
- **SB-88:** Program conflicts between **BSc CS** and **BSc IT** shall be detected explicitly. Shared or similar subject names shall be disambiguated using syllabus subject codes/aliases where available.
- **SB-89:** The original source labels/category for every resource shall be preserved separately from the applied classification; reclassification shall never destroy the audit trail.
- **SB-90:** Reclassification shall deterministically flag dependent `pyq_papers` and analyses as needing recomputation; invalidated analysis shall be marked `stale` rather than silently reused.
- **SB-91:** Classification decisions (auto or reviewed) shall record the actor/context, previous and new values, and reason so the resource can display "found under X, classified as Y".

### 6.15 Syllabus canonicalisation and topic binding

- **SB-92:** The official syllabus shall be stored as **subject → unit → canonical topic**, each canonical topic having a stable identifier, display name, subject, unit, and syllabus version.
- **SB-93:** Canonical topics shall be unique within a subject and syllabus version; duplicate detection shall use a documented normalisation rule (case/whitespace/punctuation).
- **SB-94:** Syllabus records are read-only to students. Changes are applied by maintenance/seeding and create a new version rather than mutating existing versions.
- **SB-95:** Topic aliases (including AI-suggested labels) shall map to a canonical topic and carry provenance. Unaccepted aliases shall not influence coverage or frequency.
- **SB-96:** A plan shall record the syllabus version(s) its subjects were created against. Changing syllabus version shall require an explicit migration; it shall not silently rewrite plans or analyses.
- **SB-97:** PYQ question-topic mappings shall reference canonical topic IDs directly or through an accepted alias. Free-text topics without a canonical mapping shall be flagged as unmapped, not counted as canonical coverage.
- **SB-98:** Syllabus coverage and readiness shall use the full canonical topic set for the plan's subjects and syllabus version as the denominator. Selected coverage shall be computed separately and labelled distinctly.
- **SB-99:** If no canonical topics exist for the plan's subjects, syllabus coverage and readiness shall report `not available` rather than zero.

### 6.16 Personal notes storage behaviour

- **SB-100:** Personal notes are optional, private to the uploading session, and shall never be required for browsing, planning, or analysis.
- **SB-101:** Accepted formats are PDF, PNG, JPEG, and plain text. The maximum file size is a documented constant (proposed: **20 MB**).
- **SB-102:** Uploads shall be validated server-side for declared MIME type, extension, and actual size before storage; executables, mismatched types, and unknown formats shall be rejected.
- **SB-103:** Notes shall be stored in a **private** bucket/path with randomised object names; no public URL shall be issued. Access shall be mediated by the server and scoped to the owning session.
- **SB-104:** Note metadata shall include original filename, MIME type, size, checksum, subject association (optional), and upload timestamp.
- **SB-105:** Students shall be able to list and delete their own notes. Deletion shall remove the object and metadata (or mark deleted per retention policy) without affecting resources, plans, or progress.
- **SB-106:** Personal note content shall be excluded from AI prompts, analysis runs, and assistant context in MVP. The UI shall state this explicitly.
- **SB-107:** Another session shall not be able to list, read, or infer the existence of a session's notes. Cross-session access attempts shall return no data.
- **SB-108:** Malware scanning is out of MVP scope; this limitation shall be stated in the UI and revisited before public deployment.

## 7. Validation Rules

### 7.1 Resources Module validation
- **VR-R1:** Program selection must be one of the supported MVP programs (`BSc CS`, `BSc IT`) or a system-defined identifier mapped to them.
- **VR-R2:** Subject/resource queries must include required identifiers (e.g., subject ID/slug) and reject malformed requests.
- **VR-R3:** Resource type must be one of the supported MVP categories when provided.
- **VR-R4:** Resource access references, when present, must be validated as non-empty strings and handled safely by the UI (no unsafe execution).

### 7.2 Exam Preparation Module validation
- **VR-E1:** Plan name, if required, must be non-empty after trimming and within a defined length limit (to be finalised; recommend 1–100 chars).
- **VR-E2:** A plan must include at least one subject and at least one valid exam date mapping as defined by the data model.
- **VR-E3:** `daily_study_hours` must be a number greater than 0 and less than or equal to a reasonable maximum (e.g., 24). The UI/API must reject non-numeric, negative, zero, or excessively large values with a clear message.
- **VR-E4:** Exam dates must be valid ISO/calendar dates. The system must define behaviour for past dates (allowed for record/countdown state but excluded from future scheduling).
- **VR-E5:** Topic entries must include a topic name/label (non-empty after trimming) and a subject association.
- **VR-E6:** If topic effort/duration is user-provided or system-assigned, it must be > 0 and expressed in supported units/blocks.
- **VR-E7:** Progress status updates must use allowed values only (`pending`, `completed`).
- **VR-E8:** Requests to generate/reschedule must reference an existing plan with sufficient valid data; otherwise return a validation error.

### 7.3 AI analysis, assistant, and readiness validation
- **VR-AI-1:** Analysis requests must reference an existing subject and at least one existing PYQ paper/resource. Papers must be in a readable/processable state; unreadable papers must be reported with status rather than analysed as if readable.
- **VR-AI-2:** AI structured output must include required fields and valid types: question text/reference, topic label, confidence in `[0,1]` where present, non-negative counts where present, and source references where claimed.
- **VR-AI-3:** AI-provided frequency totals must be discarded/ignored. Application-computed frequency counts are authoritative and must be derivable from stored paper/question mappings.
- **VR-AI-4:** AI-generated fields must be stored with `ai_estimate` provenance. An AI response cannot mark its own output as `source_backed` or `verified`; only application validation/source references can establish source-backed status.
- **VR-AI-5:** Assistant questions must be non-empty, within a documented length limit (recommend 1–2,000 characters), and associated with a valid plan. Context must be plan-scoped and within the configured token budget.
- **VR-AI-6:** AI provider configuration must be present and server-side. Requests must enforce configured timeouts, retry limits, concurrency, and output-token limits.
- **VR-AI-7:** Readiness weights must be valid, non-negative, and normalise to 1.0 across available components; the final score must be clamped to 0–100. No topics means `not available`.
- **VR-AI-8:** Conversation messages must use valid roles/content and remain associated with the correct plan. Cross-plan conversation or context references must be rejected.
- **VR-AI-9:** Re-analysis must target existing readable papers; if the operation fails, the previous valid analysis remains authoritative.
- **VR-AI-10:** AI prompts/context must not include secrets (API keys, service credentials) or unrelated personal data. Provider keys must never appear in client-side payloads.

### 7.4 Data ingestion/validation (backend processes)
- **VR-D1:** Scraped/collected resource records must be validated for required metadata (minimum: title, type, subject mapping or resolvable mapping, source/reference as applicable) before storage.
- **VR-D2:** Invalid or incomplete records must be rejected or quarantined for review/logging; they must not corrupt existing valid records.
- **VR-D3:** Deduplication rules (e.g., based on source URL/title+subject+year where available) should be applied when feasible to reduce duplicates (implementation detail, but required as a quality control consideration).
- **VR-D4:** PYQ PDF records intended for analysis should store a content hash/file identity and readable status so duplicate processing and unreadable papers can be handled deterministically.

### 7.5 Onboarding and session validation
- **VR-ON-1:** Program must be one of `BSc CS` or `BSc IT` (or a mapped system identifier). Unknown programs must be rejected.
- **VR-ON-2:** Semester must be one of the configured semesters for the selected program; unconfigured semesters must be rejected rather than shown as empty.
- **VR-ON-3:** Selected subjects must belong to the selected program and semester and to an existing syllabus version.
- **VR-ON-4:** Selected canonical topics must belong to the selected subjects and syllabus version; topics from another program/version must be rejected.
- **VR-ON-5:** The session identifier must be server-issued and validated server-side; client-supplied arbitrary identifiers must not grant access to another session's data.

### 7.6 Syllabus validation
- **VR-SYL-1:** A syllabus record must include program, semester, subject, version identifier, source reference, and effective date.
- **VR-SYL-2:** Every canonical topic must belong to exactly one subject and one unit and have a non-empty stable identifier and display name.
- **VR-SYL-3:** Duplicate canonical topics within the same subject/version (after documented normalisation) must be rejected.
- **VR-SYL-4:** Seeding a new syllabus version must not mutate existing versions. Version identifiers must be unique per subject.
- **VR-SYL-5:** Alias mappings must reference an existing canonical topic; unresolved mappings must be rejected or quarantined.

### 7.7 Discovery validation
- **VR-DC-1:** A discovery run must reference a valid configuration (seed sections, limits) and must record the configuration version used.
- **VR-DC-2:** Discovered URLs must be absolute, well-formed `http`/`https` URLs on permitted hosts; others must be rejected or skipped with a logged reason.
- **VR-DC-3:** Discovered records must include the minimum metadata required for registration (source URL, observed type, source section context, run ID) before storage.
- **VR-DC-4:** A discovery run must enforce concurrency locking so two runs of the same job cannot execute simultaneously.
- **VR-DC-5:** Rule-violating sources (robots/terms disallow, access restriction) must be skipped and logged; the run must not retry disallowed paths.

### 7.8 Resource classification validation
- **VR-CL-1:** A classification record must include observed values, proposed values, confidence in `[0,1]` where applicable, provenance, and timestamp.
- **VR-CL-2:** Proposed program/semester/subject must exist in the syllabus/configuration; proposals referencing unknown entities must be rejected or held for review.
- **VR-CL-3:** Auto-apply may occur only when confidence meets the documented threshold and no conflicting deterministic evidence exists; otherwise the record must remain `pending_review`.
- **VR-CL-4:** Review actions must record actor/context, timestamp, and previous/new values; rejection must preserve the original observed values.
- **VR-CL-5:** Reclassification must not delete historical classifications; superseded records must be retained with a reason.

### 7.9 Personal notes upload validation
- **VR-N-1:** File extension must be one of the documented allowed set (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.txt`) and must agree with the declared MIME type.
- **VR-N-2:** Actual file size must be greater than zero and no greater than the documented maximum (proposed: 20 MB); oversized files must be rejected before storage.
- **VR-N-3:** Empty, corrupted, or unreadable files must be rejected with a clear error and must not create metadata or storage objects.
- **VR-N-4:** Upload requests must resolve a valid session; notes must be written under a session-scoped path.
- **VR-N-5:** List/delete/read requests for notes must verify session ownership; requests for another session's note IDs must return no data.

## 8. Error Handling Requirements

- **EH-1:** Validation errors shall return/display specific, user-understandable messages identifying the invalid field or condition.
- **EH-2:** Data fetch/retrieval failures shall produce a recoverable error state (e.g., retry option) without exposing sensitive internal details.
- **EH-3:** Schedule generation/rescheduling failures due to invalid state shall not overwrite previously valid saved schedule/progress unless explicitly intended and confirmed by logic.
- **EH-4:** Scraper/collection errors shall be isolated from frontend request paths; collection failures must be logged and surfaced operationally, not as end-user UI crashes.
- **EH-5:** Missing optional external data (e.g., unavailable PYQ frequency info) shall trigger deterministic fallback behaviour, not hard failure.
- **EH-6:** Unexpected server/runtime errors shall be handled gracefully with a generic user-safe message and internal logging/traceability where available.
- **EH-7:** AI timeouts, rate limits, or provider failures shall produce a clear status (e.g., unavailable/queued) and must not block deterministic planning views.
- **EH-8:** Invalid or non-conforming AI JSON shall be rejected/quarantined; it must not be partially persisted or used to overwrite valid analysis.
- **EH-9:** Unreadable/partially readable PDFs shall be marked with an explicit status; the analysis workflow shall continue with readable papers and report how many papers were used.
- **EH-10:** Assistant failures shall show a safe error and retain access to deterministic plan information; users can retry without duplicate/corrupt conversation entries.
- **EH-11:** Context/token overflow shall trigger bounded trimming or summarisation and one controlled retry; if still failing, the system shall return a clear error rather than silently truncating meaning.
- **EH-12:** Missing AI configuration/credentials shall disable AI-dependent actions with an explanatory message while keeping non-AI planning functional.
- **EH-13:** Failed schedule recalculation, re-analysis, or readiness computation shall preserve the last valid state and report the failure.
- **EH-14:** A discovery run that is blocked by robots/terms, rate limits, or access restrictions shall stop or skip the disallowed section, record the reason, and still report partial results; it shall not fail silently or claim completeness.
- **EH-15:** A discovery run that partially fails shall persist successful discoveries, log per-item failures, and mark the run `partial` rather than discarding all results.
- **EH-16:** Re-running discovery after a failure shall be safe and idempotent; it shall not duplicate resources or lose previously discovered items.
- **EH-17:** A classification proposal that conflicts with deterministic evidence shall be held for review and surfaced as a warning; it shall not be auto-applied.
- **EH-18:** A resource whose classification is `pending_review` shall still be viewable if it was already published, but it shall be visibly marked and excluded from authoritative counts.
- **EH-19:** Missing canonical syllabus data for a program/semester shall produce an explicit `syllabus unavailable` state for affected subjects; browsing of unrelated data and existing plans shall continue.
- **EH-20:** Personal note upload failure (validation, storage, network) shall produce a retryable error without creating partial metadata or orphaned objects.
- **EH-21:** A failed note deletion shall leave the note accessible and report the failure; it shall not silently remove metadata while leaving the object accessible.
- **EH-22:** If session context is missing or expired, the system shall prompt for onboarding again without exposing or deleting another session's data.
- **EH-23:** If a referenced syllabus version is unavailable, existing plans shall continue to display using stored plan/topic data and shall be marked as referencing an unavailable version rather than failing to load.
- **EH-24:** Concurrent engine runs that conflict shall be rejected with a clear `already running` status; the system shall not start a second overlapping run.
- **EH-25:** An engine contract violation (e.g., an attempt by Scheduling to write Progress-owned tables) shall be treated as a programming error, logged, and must not corrupt data.

## 9. Non-Functional Requirements

### 9.1 Usability and accessibility
- **NFR-1:** Interfaces shall use clear labels, readable layouts, and consistent navigation patterns.
- **NFR-2:** Core workflows (browse resources, create plan, generate schedule, mark progress) shall be completable on common desktop and mobile browser sizes.
- **NFR-3:** The UI shall provide visible feedback for loading, success, empty, and error states.

### 9.2 Performance
- **NFR-4:** Typical resource listing and plan/schedule views should load within acceptable time for an MVP on a standard broadband/mobile connection (target to be refined; aim for responsive interactions and avoid unnecessary data fetching).
- **NFR-5:** Schedule generation and rescheduling for MVP-scale plans (small number of subjects/topics/days) shall complete within a user-acceptable interactive duration.

### 9.3 Reliability and data integrity
- **NFR-6:** Deterministic calculations must produce consistent results for identical inputs.
- **NFR-7:** Progress and plan updates must avoid unintended data loss during normal operation.
- **NFR-8:** Ingestion/validation processes must prevent malformed records from breaking retrieval.

### 9.4 Security and privacy
- **NFR-9:** Secrets and environment-specific credentials (e.g., Supabase keys and AI provider keys) must be stored in environment variables and not committed to source control.
- **NFR-10:** Incoming data (user input/API payloads/collected records/AI outputs) must be validated before use or persistence.
- **NFR-11:** The system must not attempt to bypass third-party authentication or access controls.
- **NFR-12:** MVP should minimise stored personal data; any future identity mechanism must be assessed for privacy implications.
- **NFR-12a:** AI prompts/context shall include only the data needed for the operation, and AI credentials shall never be sent to the browser or included in prompts.

### 9.5 Maintainability
- **NFR-13:** Code and architecture shall separate concerns (presentation, API handling, services/business logic, AI integration, data access) as defined in `ARCHITECTURE.md`.
- **NFR-14:** Business rules for prioritisation/scheduling/readiness shall be implemented in reusable, testable service logic, independent of AI provider specifics.
- **NFR-15:** Dependencies shall be kept minimal and aligned with `TECH_STACK.md`.
- **NFR-15a:** AI provider integration shall be replaceable through a small adapter without changing scheduling/readiness logic or UI contracts.

### 9.6 Compatibility and deployment constraints
- **NFR-16:** The application shall be buildable and runnable with the documented stack (Next.js/React/JavaScript/Node.js/Supabase) plus the approved AI integration and PDF text-extraction capability.
- **NFR-17:** The design shall allow incremental feature delivery across the phases in `DEVELOPMENT_PLAN.md`.

### 9.7 AI performance, reliability and cost
- **NFR-18:** PYQ analysis shall run as a non-blocking/background-capable operation with visible status (`pending`, `processing`, `analysed`, `partial`, `unreadable`, `failed`); users shall not be forced to wait on a frozen page.
- **NFR-19:** Under normal provider conditions, the assistant should respond within ~20 seconds (p95 target) with a hard timeout (recommend 30 seconds). Failures must degrade gracefully.
- **NFR-20:** AI operations shall enforce output-token limits, request timeouts, bounded retries, concurrency limits, and usage/cost budgets. The system shall not retry indefinitely.
- **NFR-21:** AI API keys shall be server-only; the browser must never call the AI provider directly.
- **NFR-22:** AI results shall be traceable to provider, model, prompt/analysis version, and operation type for auditability and reproducibility.
- **NFR-23:** Deterministic planning, progress, and readiness must remain available when AI is unavailable, rate-limited, misconfigured, or returning invalid output.
- **NFR-24:** The system shall not present readiness as a mark prediction, probability of passing, or guarantee; UI copy must be reviewed for this.
- **NFR-25:** The system shall treat PDF/PYQ content as untrusted input and apply prompt-injection mitigations plus output validation.
- **NFR-26:** Unchanged PYQ papers shall not be automatically re-analysed; cached/reused analysis shall be observable and testable.
- **NFR-27:** AI analysis must not degrade deterministic schedule generation/readiness performance at MVP scale; long-running analysis must be separated from interactive scheduling requests where practical.

### 9.8 Data lifecycle, session, and storage

- **NFR-28:** Session-scoped data (academic context, plans, progress, personal notes, conversations) shall be deleted or irreversibly anonymised within a documented retention period after session expiry.
- **NFR-29:** Personal notes shall be stored only in the approved private storage scope and shall not be copied into logs, AI payloads, or analytics.
- **NFR-30:** Syllabus versions and engine run records shall be retained to keep historical plans and analyses explainable; superseded records shall be marked, not silently deleted.
- **NFR-31:** Discovery and analysis runs shall be resumable/idempotent such that an interrupted run does not leave the system in a partially inconsistent state that cannot be safely re-run.
- **NFR-32:** Storage usage for personal notes shall be bounded per session by a documented quota in addition to per-file limits.

### 9.9 Engine observability and testability

- **NFR-33:** Each engine shall emit structured run/operation records sufficient to answer: what ran, when, with which configuration/version, what changed, and what failed.
- **NFR-34:** Engine contracts shall be covered by automated tests using the Node.js built-in test runner; AI-dependent behaviour shall be tested with fixtures/stubs, not live provider calls.
- **NFR-35:** Deterministic engines (Scheduling, Progress) shall have unit tests covering prioritisation, scheduling limits, rescheduling, readiness maths, and frequency counting edge cases.
- **NFR-36:** Discovery shall be testable against recorded fixtures so traversal, dedupe, and coverage reporting can be verified without hitting a live third-party site.
- **NFR-37:** Engine boundaries shall be enforceable and reviewable; ownership of tables and allowed cross-engine reads shall be documented and checked during code review.
- **NFR-38:** Operator-run jobs shall provide a machine-readable summary (JSON) in addition to human-readable logs for coverage/analysis reporting.

## 10. Acceptance Criteria Summary (MVP)

The MVP is considered requirements-complete for pre-development scope when the following are demonstrable:

1. A student can complete onboarding (program + semester) without an account, and the selection persists for the session and is never visible to another session.
2. A read-only, versioned official syllabus provides subjects → units → canonical topics, and students can select subjects and individual topics for planning.
3. A user can navigate BSc CS/BSc IT resources by academic context and view subject-wise notes/PYQs from stored data, with classification provenance.
4. A protected discovery run can traverse permitted E-next sections, register/dedupe notes and PYQ candidates, mark removals inactive, and report coverage and skips explicitly.
5. AI-assisted resource classification can propose type/program/semester/subject, detect BSc CS vs BSc IT conflicts, apply high-confidence items per the documented threshold, route low-confidence items to review, and preserve original source labels.
6. A user can optionally upload private personal notes (PDF/image/text) with strict validation; notes are session-scoped, listable/deletable, and excluded from AI.
7. A user can create an exam plan with subjects, syllabus topics, exam dates, and daily study hours with proper validation.
8. The system can analyse available readable PYQ PDFs into structured question/topic/pattern data, with AI estimates clearly distinguished from source-backed evidence and deterministic frequency counts.
9. The system can generate a deterministic, revision-aware daily schedule using topic importance, effort/difficulty inputs, revision needs, and remaining preparation time, respecting daily hour and exam-date constraints.
10. A user can track completed/pending/missed items and trigger adaptive rescheduling that redistributes incomplete work across remaining days, including after exam-date or study-hour changes, with schedule-version history.
11. The system displays an Exam Readiness Score computed against full syllabus coverage, with component context, syllabus version, selected-vs-syllabus coverage distinction, and an explicit non-prediction disclaimer.
12. The contextual assistant can answer plan-specific exam-preparation questions using stored plan/analysis/progress context without inventing statistics or mutating data.
13. The four engines (Discovery, AI Analysis, Scheduling, Progress) respect documented ownership and contracts; deterministic engines run without live AI or network access.
14. AI failures, unreadable papers, missing configuration, rate limits, invalid outputs, and storage failures degrade gracefully while deterministic planning remains usable.
15. The system handles invalid inputs, missing data, and operational collection limitations with clear, safe behaviour.

## 11. Open Questions and Requirement Dependencies

- **RQ-1 (E-next feasibility):** What is the accessible structure of E-next pages/resources? Are relevant sections statically renderable, is compliant automated discovery feasible under robots/terms, and what rate limits/access restrictions apply?
- **RQ-2 (Official syllabus source):** Which official Mumbai University syllabus source/version will be used for BSc CS and BSc IT, and how will unit/topic granularity be normalised across semesters and subjects?
- **RQ-3 (Planning units):** What is the standard time block/unit for scheduling (minutes vs hours, fixed blocks vs variable)? (Default proposed: 30–120 minute blocks in minutes.)
- **RQ-4 (Session expiry and portability):** What is the retention/expiry policy for anonymous sessions, and how should plans/notes be handled when a session expires or is cleared? Multi-device continuity remains out of scope without accounts.
- **RQ-5 (Exam-date model):** Does each subject always have a distinct exam date in MVP, or can multiple subjects share dates and can multiple components/papers occur per subject? (MVP default: one exam date per subject; same-day subjects allowed; multiple components deferred.)
- **RQ-6 (Resource files and hosting):** Third-party resources are link-only by default. Is mirroring any permitted? Supabase Storage is approved for **personal notes only** — what quota/retention applies and when is it provisioned?
- **RQ-7 (AI provider/model):** Which LLM provider and model will be used initially, and what are the token, rate, latency, and cost budgets for analysis, classification, and assistant operations?
- **RQ-8 (PDF extraction):** Which PDF text-extraction library/approach will be approved, and how reliably can text-based vs scanned PDFs be distinguished? (OCR remains out of MVP.)
- **RQ-9 (Copyright/privacy):** Is sending extracted PYQ text and plan context to an external AI provider permitted? Is hosting/mirroring third-party PDFs permitted? What data minimisation/redaction is required?
- **RQ-10 (AI quality evaluation):** What precision/recall or review thresholds are acceptable for question extraction, topic classification, resource classification, and similar-question grouping?
- **RQ-11 (Analysis ownership):** Can any student trigger AI analysis, or is analysis an authorised/maintenance action? How are cost abuse and rate limits controlled?
- **RQ-12 (Classification threshold and review):** What confidence threshold should auto-apply AI resource classification, and what is the operator review workflow for low-confidence or BSc CS/BSc IT conflicts?
- **RQ-13 (Topic correction workflow):** Should students be able to correct/accept AI topic mappings in MVP, or is provenance/confidence display sufficient?
- **RQ-14 (Frequency window):** Should verified topic frequency use all available analysed papers or a rolling window? (Default proposed: distinct papers within the last 10 years.)
- **RQ-15 (Conversation and note retention):** How long should assistant conversations and personal notes be retained, and what deletion/export controls are required?
- **RQ-16 (Readiness weights):** Are the default readiness weights (H 40%, C 30%, R 15%, T 15%) acceptable, and should users be able to understand/override them? The indicator must never be framed as a mark prediction.

These questions must be tracked and resolved or explicitly deferred with documented assumptions during implementation phases.
