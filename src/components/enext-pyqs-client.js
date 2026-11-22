"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Card } from "@/components/ui";

const SEMESTERS = [1, 2, 3, 4, 5, 6];

function programLabel(code) {
  if (code === "BSC_CS") return "BSc Computer Science";
  if (code === "BSC_IT") return "BSc Information Technology";
  return code || "Program";
}

function groupMaterials(materials) {
  const groups = new Map();
  for (const m of materials) {
    const section = m?.observed_labels?.section || m?.observed_section?.section || "Question Papers";
    if (!groups.has(section)) groups.set(section, []);
    groups.get(section).push(m);
  }
  return Array.from(groups.entries()).map(([section, items]) => ({ section, items }));
}

export function EnextPyqsClient() {
  const [programs, setPrograms] = useState([]);
  const [program, setProgram] = useState("");
  const [semester, setSemester] = useState("1");
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [materials, setMaterials] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [error, setError] = useState("");

  async function api(path) {
    const res = await fetch(path, { cache: "no-store" });
    const json = await res.json().catch(() => ({ ok: false, error: { message: "Invalid server response." } }));
    if (!json.ok) throw new Error(json.error?.message || "Request failed.");
    return json.data;
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoadingInit(true);
        setError("");
        const progs = await api("/api/catalog/programs");
        if (cancelled) return;
        const list = Array.isArray(progs) ? progs.filter((p) => p.code === "BSC_CS" || p.code === "BSC_IT") : [];
        setPrograms(list);
        setProgram(list[0]?.code || "");
      } catch (e) {
        if (!cancelled) setError(e.message || "Could not load courses.");
      } finally {
        if (!cancelled) setLoadingInit(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!program) return;
      try {
        setLoadingSubjects(true);
        setError("");
        const data = await api(`/api/catalog/subjects?program=${encodeURIComponent(program)}&semester=${encodeURIComponent(semester)}`);
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setSubjects(list);
        setSubjectId("");
        setMaterials([]);
      } catch (e) {
        if (!cancelled) {
          setSubjects([]);
          setError(e.message || "Could not load subjects.");
        }
      } finally {
        if (!cancelled) setLoadingSubjects(false);
      }
    })();
    return () => { cancelled = true; };
  }, [program, semester]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!subjectId) {
        setMaterials([]);
        return;
      }
      try {
        setLoadingMaterials(true);
        setError("");
        const data = await api(`/api/materials?subjectId=${encodeURIComponent(subjectId)}&appliedType=PYQ`);
        if (cancelled) return;
        setMaterials(Array.isArray(data) ? data : []);
      } catch (e) {
        if (!cancelled) {
          setMaterials([]);
          setError(e.message || "Could not load e-next question papers.");
        }
      } finally {
        if (!cancelled) setLoadingMaterials(false);
      }
    })();
    return () => { cancelled = true; };
  }, [subjectId]);

  const selectedSubject = useMemo(() => subjects.find((s) => s.id === subjectId) || null, [subjects, subjectId]);
  const grouped = useMemo(() => groupMaterials(materials), [materials]);

  return (
    <Card
      title="e-next previous year question papers (PYQs)"
      description="Browse previous year question papers from e-next for seeded 2016 semesters/schemes. View papers inside Campus or download/open from the source. (Analysis/topic-frequency insights not included yet.)"
      actions={<Badge tone="blue">Source-linked</Badge>}
    >
      <div className="space-y-4">
        {error ? <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--brand-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">{error}</div> : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1 text-sm">
            <span className="font-bold text-[var(--foreground)]">Course</span>
            <select
              className="retro-input w-full px-3 py-2 text-[var(--foreground)] font-semibold focus:border-[var(--accent)]"
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              disabled={loadingInit || programs.length === 0}
            >
              {programs.length === 0 ? <option value="">No courses available</option> : null}
              {programs.map((p) => (
                <option key={p.id} value={p.code || p.id}>{p.name || programLabel(p.code)}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-bold text-[var(--foreground)]">Semester</span>
            <select
              className="retro-input w-full px-3 py-2 text-[var(--foreground)] font-semibold focus:border-[var(--accent)]"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
            >
              {SEMESTERS.map((s) => <option key={s} value={String(s)}>Semester {s}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-bold text-[var(--foreground)]">Subject</span>
            <select
              className="retro-input w-full px-3 py-2 text-[var(--foreground)] font-semibold focus:border-[var(--accent)]"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              disabled={loadingSubjects || subjects.length === 0}
            >
              <option value="">Select a subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.code ? `${s.code} — ` : ""}{s.name}</option>
              ))}
            </select>
          </label>
        </div>

        {loadingSubjects ? <p className="text-sm font-semibold text-[var(--muted)]">Loading subjects…</p> : null}
        {!loadingSubjects && subjects.length === 0 && program ? (
          <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-3 text-sm font-semibold text-[var(--muted)]">
            No subjects found for this selection yet.
          </p>
        ) : null}

        {subjectId ? (
          <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--surface-muted)] p-3.5 shadow-[2px_2px_0_var(--border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-[var(--foreground)]">{selectedSubject?.name || "Selected subject"}</p>
                <p className="text-xs font-semibold text-[var(--muted)]">{programLabel(program)} · Semester {semester}</p>
              </div>
              {!loadingMaterials ? <Badge tone="teal">{materials.length} paper{materials.length === 1 ? "" : "s"}</Badge> : null}
            </div>
          </div>
        ) : null}

        {loadingMaterials ? <p className="text-sm font-semibold text-[var(--muted)]">Loading question papers…</p> : null}

        {subjectId && !loadingMaterials && materials.length === 0 ? (
          <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-4 text-sm font-semibold text-[var(--muted)]">
            No e-next question papers found for this subject yet. Availability depends on the source (e-next) and what has been ingested for this semester/scheme.
          </p>
        ) : null}

        {subjectId && !loadingMaterials && materials.length > 0 ? (
          <div className="space-y-4">
            {grouped.map((group) => (
              <div key={group.section} className="overflow-hidden rounded-xl border-[3px] border-[var(--border)] bg-white shadow-[3px_3px_0_var(--border)]">
                <div className="flex items-center justify-between gap-2 border-b-[3px] border-[var(--border)] bg-[var(--surface-strong)] px-4 py-2.5">
                  <p className="text-sm font-extrabold text-[var(--foreground)]">{group.section}</p>
                  <span className="text-xs font-semibold text-[var(--muted)]">{group.items.length}</span>
                </div>
                <ul className="divide-y-2 divide-[var(--border-soft)]/30">
                  {group.items.map((m) => {
                    const viewHref = `/materials/view?src=${encodeURIComponent(m.source_url || "")}&title=${encodeURIComponent(m.title || "Question paper")}`;
                    const downloadHref = `/api/materials/download?src=${encodeURIComponent(m.source_url || "")}&title=${encodeURIComponent(m.title || "Question paper")}`;
                    return (
                      <li key={m.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-[var(--foreground)]">{m.title || "Untitled question paper"}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--muted)]">
                            <Badge tone="gray">{m.source_name || "e-next.in"}</Badge>
                            <Badge tone="blue">PYQ</Badge>
                            {m.academic_year ? <span>Scheme {m.academic_year}</span> : null}
                            {m.observed_labels?.folder ? <span>Folder: {m.observed_labels.folder}</span> : null}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={viewHref}
                            className="retro-btn inline-flex items-center rounded-xl bg-[var(--pipe)] px-3 py-1.5 text-sm font-extrabold text-white"
                          >
                            View in site
                          </a>
                          <a
                            href={downloadHref}
                            className="retro-btn inline-flex items-center rounded-xl bg-[var(--surface)] px-3 py-1.5 text-sm font-extrabold text-[var(--foreground)] hover:bg-white"
                          >
                            Download
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <p className="text-xs leading-5 font-semibold text-[var(--muted)]">
              Question papers open inside Campus via the in-site viewer. &quot;Download&quot; attempts to save the file through Campus (same-origin) when available. Papers are source-backed links (no AI-extracted frequency/topic mapping yet).
            </p>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
