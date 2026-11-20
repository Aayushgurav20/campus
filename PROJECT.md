# PROJECT.md

## 1. Project Identity

- **Project name:** Campus
- **Project type:** Web application (academic support platform)
- **Initial academic focus:** Mumbai University
- **Initial target programs:** BSc Computer Science (BSc CS) and BSc IT
- **Architecture model:** Four independent backend engines — **Resource Discovery**, **AI Analysis**, **Scheduling**, and **Progress**
- **Document status:** Pre-development definition (decisions, scope, assumptions, and open questions)

## 2. Purpose

Campus is intended to help Mumbai University students access organised academic resources and prepare for examinations in a structured, time-aware and intelligent manner. The project combines:

1. A **Resources Module** for discovering and accessing subject-wise academic materials.
2. An **Exam Preparation Module** for creating exam plans, analysing available Previous Year Question Papers (PYQs) with AI assistance, prioritising topics, and generating/adapting daily study schedules based on available time.
3. A **supporting AI integration layer** within Exam Preparation that provides PYQ analysis, study recommendations, contextual follow-up answers, and an estimated readiness indicator — without taking over deterministic scheduling, progress, or data-consistency responsibilities.

These capabilities are delivered by **four independent engines**: **Resource Discovery** (find and register permitted notes/PYQs), **AI Analysis** (understand papers and classify resources), **Scheduling** (allocate study and revision), and **Progress** (track completion and compute readiness). Engines communicate through defined contracts and owned data; they do not reach into each other's internals.

The initial goal is a focused Minimum Viable Product (MVP) that delivers practical value without unnecessary complexity. AI is used where understanding unstructured academic content is genuinely useful; deterministic application logic remains responsible for calculations, scheduling, progress, and data integrity.

## 3. Vision

To become a reliable, student-friendly academic companion for Mumbai University students by making syllabus-aligned resources easier to find and exam preparation more organised, explainable, intelligent, and adaptable.

**Near-term vision (MVP):** provide a clear resource browsing experience and an AI-assisted, deterministically scheduled exam-preparation workflow for BSc CS and BSc IT students. Students should be able to understand what matters in their PYQs, get a realistic daily plan, track progress, see an honest readiness estimate, and ask contextual questions about their own preparation.

**Long-term vision (post-MVP, subject to validation):** expand programs/subjects, improve resource coverage and analysis quality, support additional configurable AI providers, and enhance planning insights while keeping calculations transparent and AI outputs clearly labelled.

## 4. Target Audience

### Primary audience
- Mumbai University undergraduate students enrolled in **BSc Computer Science** and **BSc IT**.
- Students preparing for semester examinations who need quick access to PYQs/study materials and a practical day-by-day study plan.

### Secondary audience (future consideration, not MVP commitment)
- Students from additional Mumbai University programs.
- Contributors/maintainers curating resource metadata.

## 5. Core Problems the Project Solves

1. **Scattered resources:** students often spend time searching across multiple sources for PYQs and study materials.
2. **Poor discoverability:** materials are not consistently organised by program, year, semester, and subject.
3. **Unstructured exam preparation:** students may struggle to convert exam dates and available hours into a realistic daily plan.
4. **Unclear prioritisation:** students may not know which topics deserve more attention based on available PYQ information.
5. **Plan drift:** missed study tasks are often not redistributed, causing preparation gaps close to exams.
6. **Unreadable exam intent:** PYQ PDFs contain useful signals (repeated questions, recurring patterns, important topics), but students rarely have the time or tools to extract and compare them across years.
7. **Poor self-awareness:** students lack an honest, evidence-based view of syllabus coverage, revision status, and whether their remaining time is realistically sufficient.
8. **Mis-categorised resources:** notes and papers are frequently filed under the wrong program, semester, or subject (especially between BSc CS and BSc IT), so students cannot trust what they find.
9. **No syllabus anchor:** topics used for planning are ad-hoc and disconnected from the official syllabus, making coverage and readiness claims unreliable.

## 6. MVP Scope

### In scope (MVP)
- **Session-scoped onboarding:** student selects program/course (BSc CS or BSc IT), semester, and optionally subjects; the selection is persisted for the session without requiring a full account.
- Academic navigation for **BSc CS and BSc IT** using a hierarchy of **Program → Semester → Subject** anchored to the official syllabus.
- **Official syllabus as the read-only master topic reference**, versioned per program/semester and stored with units and canonical topics.
- **Automatic discovery** of permitted E-next notes and PYQs across relevant program/semester/subject sections, with coverage reporting and deduplication.
- **AI-assisted resource classification**, including detection and correction of resources filed under the wrong program/semester/subject (notably BSc CS vs BSc IT), with confidence, provenance, and preserved original labels.
- Subject-wise listing of resources with categorisation (notes/study material, PYQ, other approved types).
- **Optional personal notes upload** (PDF/image/text) scoped privately to the session, with strict type/size validation.
- Storage and retrieval of resource metadata and links/references to downloadable materials (link-only by default; mirrored hosting requires approval).
- A Resources Module experience that can function with curated/seeded records even if live discovery is unavailable.
- Exam plan creation with:
  - Plan name/identifier (basic),
  - One or more subjects selected from the syllabus context,
  - Individual topic selection from the official syllabus,
  - Exam date per subject (or per plan where applicable),
  - Daily available study hours.
- **AI-powered PYQ analysis** of available, readable PYQ PDFs to extract questions, identify subjects/topics, categorise questions against canonical syllabus topics, detect repeated topics and similar/recurring question patterns, and produce structured topic analysis.
- **Evidence-aware prioritisation:** AI may recommend priorities, but final priority ordering and schedule allocation are computed by deterministic application logic using verified/derived evidence and clearly labelled estimates.
- **Revision-aware deterministic daily schedule generation** within daily study-hour limits and exam-date constraints.
- **Exam Readiness Indicator** based on high-priority completion, syllabus coverage, revision status, progress, and remaining preparation time, with an explicit disclaimer that it is not a mark prediction.
- **Contextual AI follow-up assistant** restricted to the student's exam plan, analysed PYQs, priorities, progress, and remaining time.
- Progress tracking for planned study items/topics (completed/pending, including missed/overdue handling).
- Adaptive rescheduling that redistributes incomplete items across remaining days before relevant exam dates, including changes to exam dates or available study hours.
- Clear provenance labelling that distinguishes verified/source-backed data, deterministic calculations, and AI-generated estimates.
- Basic validation, user-facing error states, and empty/loading states.

### Out of scope (initial MVP)
- Full user accounts, profiles, roles, multi-user collaboration, or social features (anonymous, session-scoped use is in scope).
- Syllabus authoring/editing workflows (the official syllabus is a read-only, versioned master reference seeded by maintenance processes).
- Guaranteed complete discovery/ingestion of every E-next item if access, structure, or policy constraints prevent compliant collection (best-effort discovery with explicit coverage reporting is in scope).
- Mirroring or re-hosting third-party PDFs by default (link-only references are the default; mirrored storage requires separate approval).
- Training, fine-tuning, or hosting a custom AI/ML model.
- Multi-provider AI routing/fallback orchestration or provider comparison features (architecture must allow later expansion, but the initial implementation supports one configurable provider).
- OCR for scanned/handwritten PYQ PDFs in the initial MVP (unreadable papers are detected and reported; OCR may be evaluated later).
- AI-generated content presented as verified academic fact, and AI autonomously changing schedules or progress without deterministic validation and user-visible state.
- AI reading or analysing **personal notes** in the initial MVP (notes are stored privately and excluded from AI context).
- General-purpose chatbot behaviour, open-ended tutoring unrelated to the student's exam plan, essay writing, or homework answering outside exam preparation.
- Prediction or guarantee of examination marks, ranks, or results.
- Bypassing authentication, paywalls, CAPTCHAs, rate limits, or other access controls on third-party sites.
- Queue/worker infrastructure (a protected CLI/script job with an optional scheduled hook is the approved MVP execution model).
- Real-time collaboration, chat, forums, or social features.
- Native mobile apps (iOS/Android) and offline-first functionality.
- Notifications/reminders (email, push, SMS).
- Advanced analytics dashboards beyond the readiness indicator and basic plan/progress views.
- Attendance tracking, grading, or institutional integrations.
- Payment, subscriptions, or marketplace features.
- Support for programs outside BSc CS and BSc IT (beyond preparatory data structures where low-effort).
- Automated content correctness verification of third-party materials.

## 7. Core Modules

### 7.1 Resources Module

**Purpose:** enable students to find and access academic resources in an organised way.

**Core capabilities (MVP):**
- Onboarding context: select program (BSc CS/BSc IT) and semester before browsing, with the choice persisted for the session.
- Navigate by program, semester, and subject, anchored to the official syllabus.
- **Automatic discovery** of permitted E-next notes and PYQs across relevant course sections, with coverage reporting and deduplication.
- **AI-assisted classification** of discovered resources (type, program, semester, subject), including surfacing and correcting mis-categorised BSc CS/BSc IT items while preserving original source labels.
- View subject-wise resource listings, grouped by type (notes/study material, PYQ, other approved types).
- Access resource categories including **Previous Year Question Papers (PYQs)** and **study materials/downloadable PDFs**.
- **Optional personal notes upload** (PDF/image/text), private to the session and excluded from AI analysis in MVP.
- Display resource metadata (title, subject mapping, type, academic year/session if available, source/reference, classification provenance).
- Retrieve resources from application data storage; support resources collected from E-next when compliant discovery is feasible and data is available.

### 7.2 Exam Preparation Module

**Purpose:** help students convert exam timelines and study availability into a practical, prioritised, and adaptable study schedule.

**Core capabilities (MVP):**
- Create and manage examination plans.
- Enter examination dates and select subjects included in the plan.
- Select individual topics from the official syllabus (with manual additions where permitted).
- Set available daily study hours (global per day for the plan or equivalent simple rule defined in requirements).
- Analyse available PYQ PDFs to extract questions, identify topics, detect repeated topics and similar/recurring question patterns, and generate structured topic analysis.
- Identify important topics using a combination of verified/derived PYQ evidence and clearly labelled AI recommendations.
- Generate daily study recommendations using deterministic scheduling logic.
- Prioritise topics according to importance, difficulty/effort estimates, revision needs, and remaining preparation time.
- Include revision time in schedules rather than treating revision as an afterthought.
- Track completed and pending topics/study tasks, including missed/overdue handling.
- Automatically redistribute incomplete topics/tasks across remaining days while respecting constraints.
- Display an estimated Exam Readiness Score with clear limitations and component-level context.
- Provide a contextual AI follow-up assistant grounded in the student's plan and analysed data.

### 7.3 Supporting AI Integration Layer (within Exam Preparation)

**Purpose:** provide AI capabilities as controlled, replaceable services that improve understanding and recommendations without becoming the system of record or the scheduling authority.

**Core capabilities (MVP):**
- Provider-independent AI client/adapter with one configurable LLM provider initially.
- Structured, validated JSON outputs for PYQ analysis and topic insights.
- Secure server-side API key management; no AI credentials exposed to the browser.
- Rate-limit, timeout, token-usage, and error handling with graceful degradation.
- Persistent storage/caching of analysis results to avoid unnecessary repeated AI processing.
- Context construction for the follow-up assistant from plan, subjects, dates, PYQ analysis, priorities, progress, and remaining time.
- Provenance and confidence metadata so AI estimates are never silently presented as verified academic information.

**Separation principle:** **AI handles understanding and recommendations. Application logic handles calculations, scheduling, progress, and data consistency.**

### 7.4 Four Independent Engines

The backend is organised into four independent engines. "Independent" means each engine owns its data and exposes a narrow contract; it does not mean the engines share no data flow (discovery feeds analysis, analysis feeds scheduling, scheduling feeds progress).

| Engine | Responsibility | Owns (writes) | Must not |
| --- | --- | --- | --- |
| **Resource Discovery Engine** | Traverse permitted E-next sections; discover notes/PYQs; register candidates; dedupe; report coverage | `crawl_runs`, `crawl_urls`, discovered `resources`, `pyq_papers` candidates | Invoke the LLM, modify plans, compute readiness |
| **AI Analysis Engine** | Extract/classify PYQ questions; classify resources; propose topic mappings and estimates; cache validated analysis | `pyq_analysis_runs`, `pyq_questions`, `pyq_question_topics`, similarity groups, `topic_ai_insights`, `resource_classifications` | Allocate schedules, mark progress, promote estimates to verified facts |
| **Scheduling Engine** | Deterministic prioritisation, study/revision allocation, recalculation, overflow reporting | `study_tasks`, `schedule_versions` | Call AI providers, mark tasks complete, compute readiness |
| **Progress Engine** | Record completion/missed state; compute coverage and readiness; preserve history | `study_task_events`, `readiness_snapshots` | Generate schedules, call AI, alter verified analysis |

**Shared services (not engines):** validation, session/context management, the AI provider adapter, and the contextual assistant (which reads engine outputs but writes only conversation/usage records).

**Orchestration rule:** Route Handlers invoke engine contracts. An engine may read another engine's published outputs through a read contract, but may not write another engine's owned tables. The assistant and UI are read-only with respect to engine-owned state.

## 8. High-Level Features (MVP Summary)

| Area | Feature | MVP intent |
| --- | --- | --- |
| Onboarding | Program + semester selection | Persist academic context for the session without an account |
| Resources | Academic hierarchy navigation | Browse BSc CS/BSc IT by semester and subject, anchored to the syllabus |
| Resources | Automatic E-next discovery | Discover permitted notes/PYQs across relevant sections with coverage reporting |
| Resources | AI resource classification | Classify type/program/semester/subject; flag and correct mis-categorised items |
| Resources | Subject-wise resource listing | View available notes/PYQs/study materials per subject |
| Resources | Resource metadata & access | Show key details, classification provenance, and file/link access where available |
| Resources | Personal notes upload (optional) | Upload private notes with strict validation; excluded from AI in MVP |
| Syllabus | Official master topic reference | Read-only, versioned units/topics that anchor selection, analysis, and coverage |
| Exam Prep | Plan creation | Define plan, subjects, syllabus topics, exam dates, daily study hours |
| Exam Prep | AI PYQ analysis | Extract questions/topics/patterns from readable PYQ PDFs with provenance |
| Exam Prep | Topic identification/prioritisation | AI recommendations + deterministic priority ordering with fallbacks |
| Exam Prep | Revision-aware schedule generation | Produce day-wise study and revision recommendations within constraints |
| Exam Prep | Progress tracking | Mark and view completed, pending, and missed items |
| Exam Prep | Adaptive rescheduling | Reallocate incomplete work across remaining days |
| Exam Prep | Exam Readiness Indicator | Estimated preparation score with visible components and disclaimer |
| Exam Prep | AI follow-up assistant | Contextual answers about the student's own exam preparation |

## 9. Decisions, Assumptions, and Unresolved Questions

### Documented decisions
- The project will start as a **focused MVP** for **Mumbai University BSc CS and BSc IT** only.
- The solution will include two primary user-facing modules — **Resources** and **Exam Preparation** — supported by **four independent backend engines**: Resource Discovery, AI Analysis, Scheduling, and Progress.
- **AI handles understanding and recommendations; deterministic application logic handles calculations, scheduling, progress, and data consistency.**
- MVP identity is an **anonymous, server-issued session** (no accounts); session-scoped data must never leak across sessions.
- "Course" means **program** (BSc CS or BSc IT); a "subject" is a syllabus paper within a semester.
- The **official syllabus** is a read-only, versioned master topic reference. It anchors subject/topic selection, PYQ topic mapping, and coverage/readiness calculation.
- **Automatic discovery** of permitted E-next notes/PYQs is in scope, executed by a protected maintenance job with coverage reporting. Scheduling hook support is documented but a queue/worker is out of scope.
- **Link-only** resource references are the default; mirroring third-party PDFs requires separate approval.
- Resource classification is **AI-assisted but not AI-authoritative**: AI proposes, deterministic rules apply a documented confidence threshold, low-confidence items are flagged for review, and original source labels are preserved.
- **Personal notes are optional, private to the session, and excluded from AI analysis in MVP.**
- Readiness coverage is computed against the **official syllabus topic set**; a separate selected-topic coverage value may also be shown.
- The initial AI implementation supports **one configurable API-based LLM provider** via a provider-independent adapter; additional providers may be added later.
- Topic frequency statistics must be computed from **actual analysed papers**, not invented by AI. AI may extract/classify content and provide labelled estimates; the application computes counts from stored evidence using distinct-paper counting over a documented rolling window.
- AI-generated estimates must be **visibly distinguished** from verified/source-backed data and deterministic calculations.
- Resource access in the application must not depend on the frontend directly invoking discovery/scraping logic; collection concerns are separate from presentation.
- The application will use the predefined technology stack documented in `TECH_STACK.md`, plus the approved AI integration, PDF text-extraction capability, storage, upload validation, and execution model documented there.

### Assumptions
- A curated, accurate official syllabus for BSc CS and BSc IT can be supplied and versioned; without it, canonical topics and syllabus coverage cannot be guaranteed.
- Sufficient initial resource metadata (and/or links) can be seeded to demonstrate the Resources Module even if live discovery is limited.
- PYQ PDFs are available in a readable, text-extractable form for at least a meaningful subset of subjects; unreadable/scanned papers can be detected and excluded with clear status reporting.
- E-next exposes at least some publicly reachable, statically renderable sections that permit compliant discovery; where it does not, curated/link-list fallback is acceptable for MVP.
- A session cookie or equivalent server-issued session identifier is an acceptable MVP identity mechanism.
- Supabase Storage (or equivalent approved storage) can be enabled for personal notes under the approved scope.
- AI provider access (API key, quota, acceptable cost) is available for development and MVP usage.
- Sending PYQ text to a configured third-party LLM provider is acceptable under project/legal review; hosting/mirroring third-party PDFs is not assumed.
- A protected CLI/script job is sufficient to run discovery and AI analysis within MVP operational constraints.

### Unresolved questions
- **E-next feasibility:** actual website structure, dynamic rendering requirements, robots/terms constraints, and how much of the site is compliantly discoverable.
- **Syllabus source:** which official source/version will be used, and how unit/topic granularity will be normalised across semesters.
- **PDF extraction:** which PDF text-extraction library/approach will be approved, and how reliably text-based vs scanned papers can be distinguished.
- **AI provider and cost model:** provider selection, model choice, token/cost budget, rate limits, and evaluation criteria for analysis/classification quality.
- **Copyright/privacy:** whether sending extracted PYQ text to an external LLM is permitted, what hosting/redistribution is allowed, and what data minimisation is required.
- **Classification thresholds:** the confidence threshold for auto-applying AI resource classification and the review workflow for low-confidence items.
- **Frequency window:** whether "all available papers" or a rolling window (default proposed: 10 years) should drive verified frequency.
- **Exam model:** whether multiple papers/components per subject or same-day exams occur in MVP scope.
- **Storage approval:** timing and scope of Supabase Storage approval for personal notes.
- **Readiness weighting:** initial component weights are a documented default and may need validation with students; the indicator must never be framed as a mark prediction.

## 10. Related Documents

- `REQUIREMENTS.md` — functional/non-functional requirements, workflows, validation, and acceptance criteria.
- `TECH_STACK.md` — selected technologies, rationale, and technical conventions.
- `ARCHITECTURE.md` — system architecture, data flows, entities, and integration boundaries.
- `DEVELOPMENT_PLAN.md` — phased, incremental delivery roadmap and completion criteria.
