"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Card } from "@/components/ui";

const SEMESTERS = [1, 2, 3, 4, 5, 6];

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function NotesClient() {
  const [programs, setPrograms] = useState([]);
  const [program, setProgram] = useState("");
  const [semester, setSemester] = useState("1");
  const [subjects, setSubjects] = useState([]);
  const [notes, setNotes] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");

  const subjectMap = useMemo(() => {
    const m = new Map();
    for (const s of subjects) m.set(s.id, s);
    return m;
  }, [subjects]);

  const allSubjectNameMap = useMemo(() => {
    const m = new Map(subjectMap);
    // fallback: keep ids as-is; names from current semester subjects only
    return m;
  }, [subjectMap]);

  const taggedSubjectIds = useMemo(() => {
    const ids = new Set();
    for (const n of notes) if (n.subject_id) ids.add(n.subject_id);
    return Array.from(ids);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (subjectFilter === "untagged" && n.subject_id) return false;
      if (subjectFilter !== "all" && subjectFilter !== "untagged" && n.subject_id !== subjectFilter) return false;
      if (!q) return true;
      const name = String(n.original_filename || "").toLowerCase();
      const subj = n.subject_id ? allSubjectNameMap.get(n.subject_id)?.name || "" : "general";
      return name.includes(q) || String(subj).toLowerCase().includes(q);
    });
  }, [notes, search, subjectFilter, allSubjectNameMap]);

  async function loadPrograms() {
    const res = await fetch("/api/catalog/programs", { cache: "no-store" });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error?.message || "Could not load courses.");
    return json.data || [];
  }

  async function loadSubjects(p, sem) {
    if (!p || !sem) return [];
    const res = await fetch(`/api/catalog/subjects?program=${encodeURIComponent(p)}&semester=${encodeURIComponent(sem)}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (!json.ok) return [];
    return json.data || [];
  }

  async function loadNotes() {
    const res = await fetch("/api/notes", { cache: "no-store" });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error?.message || "Could not load notes.");
    return json.data || [];
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError("");
        const [progs, existingNotes] = await Promise.all([loadPrograms(), loadNotes()]);
        if (cancelled) return;
        setPrograms(progs);
        setNotes(existingNotes);
        const defaultProgram = progs[0]?.code || progs[0]?.id || "";
        setProgram((prev) => prev || defaultProgram);
      } catch (e) {
        if (!cancelled) setError(e.message || "Something went wrong.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!program) return;
      const subs = await loadSubjects(program, semester);
      if (cancelled) return;
      setSubjects(subs);
      setSubjectId("");
    })();
    return () => {
      cancelled = true;
    };
  }, [program, semester]);

  async function onUpload(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!file) {
      setError("Choose a file to upload.");
      return;
    }
    try {
      setUploading(true);
      const form = new FormData();
      form.append("file", file);
      if (subjectId) form.append("subjectId", subjectId);
      const res = await fetch("/api/notes", { method: "POST", body: form });
      const json = await res.json();
      if (!json.ok) {
        const code = json.error?.code;
        const msg = json.error?.message || "Upload failed.";
        const storageNote = json.error?.details?.storage?.message || "";
        if (code === "NOTE_STORAGE_FAILED" && storageNote) {
          throw new Error(`${msg} (${storageNote})`);
        }
        throw new Error(msg);
      }
      const storage = json.data?.storage_mode || json.data?.metadata_only ? "metadata-only" : null;
      setMessage(storage ? `Note uploaded (metadata-only; Supabase Notes storage disabled or limited).` : "Note uploaded.");
      setFile(null);
      e.target.reset();
      setNotes(await loadNotes());
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function onDelete(noteId) {
    setError("");
    setMessage("");
    try {
      setDeletingId(noteId);
      const res = await fetch(`/api/notes?id=${encodeURIComponent(noteId)}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error?.message || "Could not delete note.");
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      setMessage("Note removed.");
    } catch (err) {
      setError(err.message || "Could not delete note.");
    } finally {
      setDeletingId("");
    }
  }

  return (
    <div className="space-y-6">
      {error ? <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--brand-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">{error}</div> : null}
      {message ? <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--pipe-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">{message}</div> : null}

      <Card
        title="Upload a note"
        description="PDF, images, docs, or text files (up to 200 MB). Tag a note with a subject to keep things organized. Notes are private to this session."
      >
        <form onSubmit={onUpload} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-bold text-[var(--foreground)]">Course</span>
              <select
                className="retro-input w-full px-3 py-2 text-[var(--foreground)] font-semibold focus:border-[var(--accent)]"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                disabled={loading || programs.length === 0}
              >
                {programs.length === 0 ? <option value="">No courses available</option> : null}
                {programs.map((p) => (
                  <option key={p.id} value={p.code || p.id}>
                    {p.name || p.code}
                  </option>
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
                {SEMESTERS.map((s) => (
                  <option key={s} value={String(s)}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-bold text-[var(--foreground)]">Subject tag (optional)</span>
              <select
                className="retro-input w-full px-3 py-2 text-[var(--foreground)] font-semibold focus:border-[var(--accent)]"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">No subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code ? `${s.code} — ` : ""}
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {subjects.length === 0 && !loading ? (
            <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-3 text-sm font-semibold text-[var(--muted)]">
              No subjects found for this semester yet. You can still upload a note without a subject tag.
            </p>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/markdown,text/csv,application/json,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm font-semibold text-[var(--foreground)] file:mr-3 file:rounded-xl file:border-[3px] file:border-[var(--border)] file:bg-[var(--coin)] file:px-4 file:py-2 file:text-sm file:font-extrabold file:text-[var(--foreground)] hover:file:brightness-105 file:shadow-[2px_2px_0_var(--border)]"
            />
            <button
              type="submit"
              disabled={uploading || !file}
              className="retro-btn inline-flex items-center justify-center rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload note"}
            </button>
          </div>
        </form>
      </Card>

      <Card
        title="Your notes"
        description="Only you can access notes in this session."
        actions={<Badge tone="teal">{notes.length} total</Badge>}
      >
        {!loading && notes.length > 0 ? (
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr,220px]">
            <label className="space-y-1 text-sm">
              <span className="font-bold text-[var(--foreground)]">Search notes</span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by file name or subject..."
                className="retro-input w-full px-3 py-2 text-[var(--foreground)] font-semibold placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)]"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-bold text-[var(--foreground)]">Filter</span>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="retro-input w-full px-3 py-2 text-[var(--foreground)] font-semibold focus:border-[var(--accent)]"
              >
                <option value="all">All notes</option>
                <option value="untagged">Untagged only</option>
                {taggedSubjectIds.map((id) => {
                  const name = subjectMap.get(id)?.name || "Tagged subject";
                  return (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>
        ) : null}

        {loading ? <p className="text-sm font-semibold text-[var(--muted)]">Loading notes...</p> : null}
        {!loading && notes.length === 0 ? (
          <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-4 text-sm font-semibold text-[var(--muted)]">
            No notes uploaded yet. Upload your first note above.
          </p>
        ) : null}
        {!loading && notes.length > 0 && filteredNotes.length === 0 ? (
          <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-4 text-sm font-semibold text-[var(--muted)]">
            No notes match your search/filter.
          </p>
        ) : null}
        {!loading && filteredNotes.length > 0 ? (
          <ul className="divide-y-2 divide-[var(--border-soft)]/30">
            {filteredNotes.map((note) => {
              const subj = note.subject_id ? subjectMap.get(note.subject_id) : null;
              const isDeleting = deletingId === note.id;
              return (
                <li key={note.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[var(--foreground)]">{note.original_filename}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--muted)]">
                      <span className="rounded-md border-2 border-[var(--border-soft)] bg-[var(--surface-strong)] px-2 py-0.5 font-bold text-[var(--foreground)]">{formatBytes(note.size_bytes)}</span>
                      {note.uploaded_at ? <span>Uploaded {new Date(note.uploaded_at).toLocaleString()}</span> : null}
                      {note.subject_id ? <Badge tone="blue">{subj ? subj.name : "Subject tagged"}</Badge> : <Badge>General</Badge>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDelete(note.id)}
                    disabled={isDeleting}
                    className="retro-btn inline-flex w-fit items-center rounded-xl bg-[var(--brand-soft)] px-3 py-1.5 text-sm font-extrabold text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isDeleting ? "Deleting..." : "Delete"}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </Card>
    </div>
  );
}
