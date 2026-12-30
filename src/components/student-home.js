"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui";

const SEMESTERS = [1, 2, 3, 4, 5, 6];

function programLabel(code) {
  if (code === "BSC_CS") return "BSc Computer Science";
  if (code === "BSC_IT") return "BSc Information Technology";
  return code || "Program";
}

export function StudentHome() {
  const [programs, setPrograms] = useState([]);
  const [programsLoading, setProgramsLoading] = useState(true);
  const [programsError, setProgramsError] = useState("");

  const [selectedProgram, setSelectedProgram] = useState("");
  const [selectedSemester, setSelectedSemester] = useState(1);
  const [subjects, setSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);
  const [subjectsError, setSubjectsError] = useState("");

  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [topics, setTopics] = useState([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [topicsError, setTopicsError] = useState("");
  const [materials, setMaterials] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [pyqs, setPyqs] = useState([]);
  const [pyqsLoading, setPyqsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadPrograms() {
      try {
        setProgramsLoading(true);
        setProgramsError("");
        const res = await fetch("/api/catalog/programs", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json?.error?.message || "Could not load programs.");
        if (!cancelled) setPrograms(Array.isArray(json.data) ? json.data : []);
      } catch (e) {
        if (!cancelled) setProgramsError(e.message || "Could not load programs.");
      } finally {
        if (!cancelled) setProgramsLoading(false);
      }
    }
    loadPrograms();
    return () => {
      cancelled = true;
    };
  }, []);

  function selectProgram(code) {
    if (code === selectedProgram) return;
    setSelectedProgram(code);
    setSubjects([]);
    setSelectedSubjectId("");
    setTopics([]);
    setMaterials([]);
    setPyqs([]);
    setSubjectsError("");
    setTopicsError("");
  }

  function selectSemester(sem) {
    if (sem === selectedSemester) return;
    setSelectedSemester(sem);
    setSubjects([]);
    setSelectedSubjectId("");
    setTopics([]);
    setMaterials([]);
    setPyqs([]);
    setSubjectsError("");
    setTopicsError("");
  }

  function selectSubject(id) {
    setSelectedSubjectId(id);
    setTopics([]);
    setMaterials([]);
    setPyqs([]);
    setTopicsError("");
  }

  useEffect(() => {
    if (!selectedProgram) return undefined;
    let cancelled = false;
    async function loadSubjects() {
      try {
        setSubjectsLoading(true);
        setSubjectsError("");
        const res = await fetch(
          `/api/catalog/subjects?program=${encodeURIComponent(selectedProgram)}&semester=${encodeURIComponent(String(selectedSemester))}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json?.error?.message || "Could not load subjects.");
        if (!cancelled) setSubjects(Array.isArray(json.data) ? json.data : []);
      } catch (e) {
        if (!cancelled) setSubjectsError(e.message || "Could not load subjects.");
      } finally {
        if (!cancelled) setSubjectsLoading(false);
      }
    }
    loadSubjects();
    return () => {
      cancelled = true;
    };
  }, [selectedProgram, selectedSemester]);

  useEffect(() => {
    if (!selectedSubjectId) return undefined;
    let cancelled = false;
    async function loadTopicsAndMaterials() {
      try {
        setTopicsLoading(true);
        setTopicsError("");
        setMaterialsLoading(true);
        setPyqsLoading(true);
        const [topicsRes, materialsRes, pyqsRes] = await Promise.all([
          fetch(`/api/catalog/topics?subjectId=${encodeURIComponent(selectedSubjectId)}`, { cache: "no-store" }),
          fetch(`/api/materials?subjectId=${encodeURIComponent(selectedSubjectId)}&appliedType=STUDY_MATERIAL`, { cache: "no-store" }),
          fetch(`/api/materials?subjectId=${encodeURIComponent(selectedSubjectId)}&appliedType=PYQ`, { cache: "no-store" }),
        ]);
        const topicsJson = await topicsRes.json();
        const materialsJson = await materialsRes.json();
        const pyqsJson = await pyqsRes.json();
        if (!topicsRes.ok || !topicsJson.ok) throw new Error(topicsJson?.error?.message || "Could not load topics.");
        if (!cancelled) {
          setTopics(Array.isArray(topicsJson.data) ? topicsJson.data : []);
          setMaterials(materialsRes.ok && materialsJson.ok && Array.isArray(materialsJson.data) ? materialsJson.data : []);
          setPyqs(pyqsRes.ok && pyqsJson.ok && Array.isArray(pyqsJson.data) ? pyqsJson.data : []);
        }
      } catch (e) {
        if (!cancelled) setTopicsError(e.message || "Could not load topics.");
      } finally {
        if (!cancelled) {
          setTopicsLoading(false);
          setMaterialsLoading(false);
          setPyqsLoading(false);
        }
      }
    }
    loadTopicsAndMaterials();
    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId]);

  const selectedSubject = useMemo(() => subjects.find((s) => s.id === selectedSubjectId) || null, [subjects, selectedSubjectId]);

  const topicsByUnit = useMemo(() => {
    const map = new Map();
    for (const t of topics) {
      const unitTitle = t?.syllabus_units?.title || (t?.syllabus_units?.unit_no ? `Unit ${t.syllabus_units.unit_no}` : "Topics");
      const unitNo = t?.syllabus_units?.unit_no ?? 999;
      const key = `${unitNo}::${unitTitle}`;
      if (!map.has(key)) map.set(key, { unitNo, unitTitle, items: [] });
      map.get(key).items.push(t);
    }
    return Array.from(map.values()).sort((a, b) => a.unitNo - b.unitNo);
  }, [topics]);

  const availablePrograms = programs.filter((p) => p.code === "BSC_CS" || p.code === "BSC_IT");
  const unitCount = topicsByUnit.length;

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl border-[3px] border-[var(--border)] bg-[var(--surface)] p-5 shadow-[6px_6px_0_var(--border)] sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[1.4fr,1fr] lg:items-end">
          <div>
            <p className="font-pixel inline-flex items-center rounded-md border-2 border-[var(--border)] bg-[var(--coin)] px-3 py-1.5 text-[10px] uppercase tracking-wide text-[var(--foreground)] shadow-[2px_2px_0_var(--border)]">
              Mumbai University · BSc CS &amp; IT
            </p>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-4xl">
              Browse your syllabus and plan smarter for exams
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)] sm:text-base font-medium">
              Explore subjects and topics for Semesters 1–6 (2024 NEP and 2016 schemes where available), then create a study plan and keep your notes in one place.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border-[3px] border-[var(--border)] bg-[var(--accent-soft)] p-4 shadow-[3px_3px_0_var(--border)]">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--foreground)]">Semesters</p>
              <p className="font-pixel mt-1 text-xl text-[var(--foreground)]">1–6</p>
              <p className="mt-1 text-xs font-semibold text-[var(--muted)]">CS &amp; IT coverage (where available)</p>
            </div>
            <div className="rounded-2xl border-[3px] border-[var(--border)] bg-[var(--coin-soft)] p-4 shadow-[3px_3px_0_var(--border)]">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--foreground)]">What you can do</p>
              <p className="mt-1 text-sm font-extrabold text-[var(--foreground)]">Syllabus · Plans · Notes</p>
              <p className="mt-1 text-xs font-semibold text-[var(--muted)]">Session-based MVP, no account needed</p>
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-5 border-t-[3px] border-dashed border-[var(--border-soft)] pt-5">
          <div>
            <p className="text-sm font-extrabold text-[var(--foreground)]">1. Choose your course</p>
            {programsLoading ? (
              <p className="mt-2 text-sm font-semibold text-[var(--muted)]">Loading courses…</p>
            ) : programsError ? (
              <p className="mt-2 rounded-xl border-[3px] border-[var(--border)] bg-[var(--brand-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">{programsError}</p>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {availablePrograms.map((p) => {
                  const active = selectedProgram === p.code;
                  return (
                    <button
                      key={p.id || p.code}
                      type="button"
                      onClick={() => selectProgram(p.code)}
                      className={`retro-btn rounded-2xl p-4 text-left ${
                        active
                          ? "bg-[var(--brand)] text-white"
                          : "bg-[var(--surface-muted)] text-[var(--foreground)] hover:bg-white"
                      }`}
                    >
                      <p className={`text-base font-extrabold ${active ? "text-white" : "text-[var(--foreground)]"}`}>{programLabel(p.code)}</p>
                      <p className={`mt-1 text-sm font-semibold ${active ? "text-white/90" : "text-[var(--muted)]"}`}>View subjects and topics across semesters</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {selectedProgram ? (
            <div>
              <p className="text-sm font-extrabold text-[var(--foreground)]">2. Choose semester</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SEMESTERS.map((sem) => {
                  const active = selectedSemester === sem;
                  return (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => selectSemester(sem)}
                      className={`retro-btn rounded-xl px-3.5 py-1.5 text-sm font-extrabold ${
                        active
                          ? "bg-[var(--pipe)] text-white"
                          : "bg-[var(--surface-muted)] text-[var(--foreground)] hover:bg-white"
                      }`}
                    >
                      Sem {sem}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs font-semibold text-[var(--muted)]">Some semesters or schemes may not be available yet from the current source.</p>
            </div>
          ) : null}
        </div>
      </section>

      {selectedProgram ? (
        <section className="grid gap-4 lg:grid-cols-[1fr,1.25fr]">
          <div className="rounded-2xl border-[3px] border-[var(--border)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--border)] sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-[var(--foreground)]">3. Pick a subject</p>
                <p className="mt-1 text-sm font-semibold text-[var(--muted)]">
                  {programLabel(selectedProgram)} · Semester {selectedSemester}
                </p>
              </div>
              {!subjectsLoading && !subjectsError ? <Badge tone="teal">{subjects.length} subjects</Badge> : null}
            </div>

            {subjectsLoading ? (
              <p className="mt-4 text-sm font-semibold text-[var(--muted)]">Loading subjects…</p>
            ) : subjectsError ? (
              <p className="mt-4 rounded-xl border-[3px] border-[var(--border)] bg-[var(--brand-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">{subjectsError}</p>
            ) : subjects.length === 0 ? (
              <p className="mt-4 rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-4 text-sm font-semibold text-[var(--muted)]">
                No subjects found yet for Semester {selectedSemester}. This semester/scheme may not be available from the current source.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {subjects.map((s) => {
                  const active = s.id === selectedSubjectId;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => selectSubject(s.id)}
                        className={`retro-btn w-full rounded-xl px-3 py-2.5 text-left text-sm ${
                          active
                            ? "bg-[var(--accent)] text-white"
                            : "bg-[var(--surface-muted)] text-[var(--foreground)] hover:bg-white"
                        }`}
                      >
                        <span className={`font-extrabold ${active ? "text-white" : "text-[var(--foreground)]"}`}>{s.name}</span>
                        {s.code ? <span className={`ml-2 text-xs font-semibold ${active ? "text-white/80" : "text-[var(--muted)]"}`}>{s.code}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border-[3px] border-[var(--border)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--border)] sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-[var(--foreground)]">4. Syllabus, materials &amp; PYQs</p>
                <p className="mt-1 text-sm font-semibold text-[var(--muted)]">
                  {selectedSubject ? selectedSubject.name : "Select a subject to view its units, topics, study materials, and question papers"}
                </p>
              </div>
              {selectedSubjectId && !topicsLoading && !topicsError ? (
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="gray">{unitCount} units</Badge>
                  <Badge tone="teal">{topics.length} topics</Badge>
                  <Badge tone="blue">{materials.length} materials</Badge>
                  <Badge tone="amber">{pyqs.length} PYQs</Badge>
                </div>
              ) : null}
            </div>

            {!selectedSubjectId ? (
              <p className="mt-4 rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-4 text-sm font-semibold text-[var(--muted)]">
                Pick a subject on the left to see its syllabus breakdown, study materials, and previous year question papers.
              </p>
            ) : topicsLoading ? (
              <p className="mt-4 text-sm font-semibold text-[var(--muted)]">Loading subject details…</p>
            ) : topicsError ? (
              <p className="mt-4 rounded-xl border-[3px] border-[var(--border)] bg-[var(--brand-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">{topicsError}</p>
            ) : topics.length === 0 ? (
              <p className="mt-4 text-sm font-semibold text-[var(--muted)]">No topics found for this subject yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--surface-muted)] p-3 shadow-[2px_2px_0_var(--border)]">
                  <h2 className="text-base font-extrabold text-[var(--foreground)]">{selectedSubject?.name}</h2>
                  <p className="text-sm font-semibold text-[var(--muted)]">
                    {programLabel(selectedProgram)} · Semester {selectedSemester}
                  </p>
                </div>

                <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--pipe-soft)] p-3.5 shadow-[3px_3px_0_var(--border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-[var(--foreground)]">e-next study materials &amp; practicals</p>
                    <Badge tone="teal">{materialsLoading ? "…" : materials.length}</Badge>
                  </div>
                  {materialsLoading ? (
                    <p className="mt-2 text-sm font-semibold text-[var(--foreground)]/80">Loading materials…</p>
                  ) : materials.length === 0 ? (
                    <p className="mt-2 text-sm font-semibold text-[var(--foreground)]/80">No e-next study materials ingested for this subject yet (or not available from the source).</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {materials.slice(0, 5).map((m) => {
                        const viewHref = `/materials/view?src=${encodeURIComponent(m.source_url || "")}&title=${encodeURIComponent(m.title || "Study material")}`;
                        const downloadHref = `/api/materials/download?src=${encodeURIComponent(m.source_url || "")}&title=${encodeURIComponent(m.title || "Study material")}`;
                        return (
                          <li key={m.id} className="flex flex-col gap-2 rounded-lg border-2 border-[var(--border-soft)] bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-[var(--foreground)]">{m.title || "Material"}</p>
                              <p className="text-xs font-semibold text-[var(--muted)]">{m.observed_labels?.section || "Material"} · {m.source_name || "e-next.in"}</p>
                            </div>
                            <div className="flex shrink-0 flex-wrap gap-1.5">
                              <a href={viewHref} className="retro-btn inline-flex items-center rounded-lg bg-[var(--pipe)] px-2.5 py-1 text-xs font-extrabold text-white">View</a>
                              <a href={downloadHref} className="retro-btn inline-flex items-center rounded-lg bg-[var(--surface)] px-2.5 py-1 text-xs font-extrabold text-[var(--foreground)]">Download</a>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {!materialsLoading && materials.length > 5 ? (
                    <a href="/resources" className="mt-3 inline-flex text-sm font-extrabold text-[var(--foreground)] underline decoration-2 underline-offset-2">View all materials in Notes →</a>
                  ) : null}
                </div>

                <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--coin-soft)] p-3.5 shadow-[3px_3px_0_var(--border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-[var(--foreground)]">Previous year question papers (PYQs)</p>
                    <Badge tone="amber">{pyqsLoading ? "…" : pyqs.length}</Badge>
                  </div>
                  {pyqsLoading ? (
                    <p className="mt-2 text-sm font-semibold text-[var(--foreground)]/80">Loading question papers…</p>
                  ) : pyqs.length === 0 ? (
                    <p className="mt-2 text-sm font-semibold text-[var(--foreground)]/80">No e-next PYQs ingested for this subject yet (or not available from the source).</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {pyqs.slice(0, 5).map((m) => {
                        const viewHref = `/materials/view?src=${encodeURIComponent(m.source_url || "")}&title=${encodeURIComponent(m.title || "Question paper")}`;
                        const downloadHref = `/api/materials/download?src=${encodeURIComponent(m.source_url || "")}&title=${encodeURIComponent(m.title || "Question paper")}`;
                        return (
                          <li key={m.id} className="flex flex-col gap-2 rounded-lg border-2 border-[var(--border-soft)] bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-[var(--foreground)]">{m.title || "Question paper"}</p>
                              <p className="text-xs font-semibold text-[var(--muted)]">{m.observed_labels?.section || "Question Paper"} · {m.source_name || "e-next.in"}</p>
                            </div>
                            <div className="flex shrink-0 flex-wrap gap-1.5">
                              <a href={viewHref} className="retro-btn inline-flex items-center rounded-lg bg-[var(--brand)] px-2.5 py-1 text-xs font-extrabold text-white">View</a>
                              <a href={downloadHref} className="retro-btn inline-flex items-center rounded-lg bg-[var(--surface)] px-2.5 py-1 text-xs font-extrabold text-[var(--foreground)]">Download</a>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {!pyqsLoading && pyqs.length > 5 ? (
                    <a href="/pyqs" className="mt-3 inline-flex text-sm font-extrabold text-[var(--foreground)] underline decoration-2 underline-offset-2">View all PYQs →</a>
                  ) : null}
                </div>

                <div className="space-y-3">
                  {topicsByUnit.map((unit) => (
                    <div key={`${unit.unitNo}-${unit.unitTitle}`} className="rounded-xl border-[3px] border-[var(--border)] bg-white p-3.5 shadow-[3px_3px_0_var(--border)]">
                      <h3 className="text-sm font-extrabold text-[var(--foreground)]">
                        {unit.unitNo < 999 ? `Unit ${unit.unitNo}: ` : ""}
                        {unit.unitTitle}
                      </h3>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 font-medium text-[var(--foreground)]">
                        {unit.items.map((t) => (
                          <li key={t.id}>{t.name}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <a href="/exam-prep" className="retro-btn group rounded-2xl bg-[var(--surface)] p-4">
          <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[var(--border)] bg-[var(--pipe-soft)] text-[var(--foreground)] shadow-[2px_2px_0_var(--border)]">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M6 2a1 1 0 0 0-1 1v1H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1V3a1 1 0 1 0-2 0v1H7V3a1 1 0 0 0-1-1Zm0 6h8a1 1 0 1 1 0 2H6a1 1 0 1 1 0-2Z" /></svg>
          </div>
          <p className="text-sm font-extrabold text-[var(--foreground)]">Plan your exam prep</p>
          <p className="mt-1 text-sm leading-6 font-medium text-[var(--muted)]">Create a study plan, generate a schedule, and track readiness.</p>
        </a>
        <a href="/resources" className="retro-btn group rounded-2xl bg-[var(--surface)] p-4">
          <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[var(--border)] bg-[var(--accent-soft)] text-[var(--foreground)] shadow-[2px_2px_0_var(--border)]">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M4 3a2 2 0 0 0-2 2v9.5A1.5 1.5 0 0 0 3.5 16H9V5a2 2 0 0 0-2-2H4Zm7 2v11h5.5a1.5 1.5 0 0 0 1.5-1.5V5a2 2 0 0 0-2-2h-5Z" /></svg>
          </div>
          <p className="text-sm font-extrabold text-[var(--foreground)]">Study materials &amp; notes</p>
          <p className="mt-1 text-sm leading-6 font-medium text-[var(--muted)]">Browse e-next study materials and manage your private session notes.</p>
        </a>
        <a href="/pyqs" className="retro-btn group rounded-2xl bg-[var(--surface)] p-4">
          <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[var(--border)] bg-[var(--coin-soft)] text-[var(--foreground)] shadow-[2px_2px_0_var(--border)]">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3h9A1.5 1.5 0 0 1 16 4.5v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 4 15.5v-11Zm3 2a.75.75 0 0 0 0 1.5h6a.75.75 0 0 0 0-1.5H7Zm0 3A.75.75 0 0 0 7 11h6a.75.75 0 0 0 0-1.5H7Zm0 3a.75.75 0 0 0 0 1.5h4a.75.75 0 0 0 0-1.5H7Z" /></svg>
          </div>
          <p className="text-sm font-extrabold text-[var(--foreground)]">Previous year papers</p>
          <p className="mt-1 text-sm leading-6 font-medium text-[var(--muted)]">Browse e-next PYQs by subject and view or download them in-site.</p>
        </a>
        <a href="/status" className="retro-btn group rounded-2xl bg-[var(--surface)] p-4">
          <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[var(--border)] bg-[var(--brick-soft)] text-[var(--brick-dark)] shadow-[2px_2px_0_var(--border)]">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-11.5a.75.75 0 0 0-1.5 0v4.25c0 .2.08.39.22.53l2.5 2.5a.75.75 0 1 0 1.06-1.06l-2.28-2.28V6.5Z" clipRule="evenodd" /></svg>
          </div>
          <p className="text-sm font-extrabold text-[var(--foreground)]">App status</p>
          <p className="mt-1 text-sm leading-6 font-medium text-[var(--muted)]">Technical details and setup information for this MVP.</p>
        </a>
      </section>
    </div>
  );
}
