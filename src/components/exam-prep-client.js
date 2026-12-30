"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Card, ProgressBar } from "@/components/ui";

const SEMESTERS = [1, 2, 3, 4, 5, 6];

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fmtDate(d) {
  if (!d) return "—";
  try {
    return new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(d).slice(0, 10);
  }
}

function percent(n) {
  if (n == null || Number.isNaN(Number(n))) return "—";
  const num = Number(n);
  // readiness components are ratios 0..1 in many cases; accept both
  const pct = num <= 1 ? num * 100 : num;
  return `${Math.round(pct)}%`;
}

function statusTone(status) {
  if (status === "completed") return "green";
  if (status === "missed") return "amber";
  return "gray";
}

function statusLabel(status) {
  if (status === "completed") return "Completed";
  if (status === "missed") return "Missed";
  return "Pending";
}

function taskTypeLabel(type) {
  const t = String(type || "").toLowerCase();
  if (t === "learn" || t === "study") return "Learn";
  if (t === "practice") return "Practice";
  if (t === "revise" || t === "revision") return "Revise";
  return "Task";
}

function taskTypeTone(type) {
  const t = String(type || "").toLowerCase();
  if (t === "revise" || t === "revision") return "blue";
  if (t === "practice") return "amber";
  return "teal";
}

function priorityBadgeTone(band) {
  if (band === "P1") return "red";
  if (band === "P2") return "amber";
  if (band === "P3") return "gray";
  return "gray";
}

function planStatusOf(plan) {
  const meta = plan?.syllabus_version_refs?.meta;
  return meta && typeof meta === "object" ? meta.plan_status || "active" : "active";
}

async function api(path, options = {}) {
  const res = await fetch(path, { cache: "no-store", ...options });
  const json = await res.json().catch(() => ({ ok: false, error: { message: "Invalid server response." } }));
  if (!json.ok) {
    const err = new Error(json.error?.message || "Request failed.");
    err.code = json.error?.code;
    err.status = res.status;
    throw err;
  }
  return json.data;
}

export function ExamPrepClient() {
  const [programs, setPrograms] = useState([]);
  const [program, setProgram] = useState("");
  const [semester, setSemester] = useState("1");
  const [subjects, setSubjects] = useState([]);
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [planDetail, setPlanDetail] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState({});
  const [examDates, setExamDates] = useState({});
  const [planName, setPlanName] = useState("My Exam Plan");
  const [dailyHours, setDailyHours] = useState("2");
  const [startDate, setStartDate] = useState("");
  const [revisionRatio, setRevisionRatio] = useState("0.2");
  const [taskFilter, setTaskFilter] = useState("all");
  const [dashboard, setDashboard] = useState(null);
  const [scheduleInfo, setScheduleInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function refreshPlans(selectId) {
    const data = await api("/api/plans");
    const list = Array.isArray(data) ? data : [];
    setPlans(list);
    if (selectId) setSelectedPlanId(selectId);
    return list;
  }

  const loadPlan = useCallback(async (planId) => {
    if (!planId) {
      setPlanDetail(null);
      setTasks([]);
      setReadiness(null);
      setDashboard(null);
      setScheduleInfo(null);
      return;
    }
    const [detail, taskData, readinessData] = await Promise.all([
      api(`/api/plans/${planId}`),
      api(`/api/plans/${planId}/tasks`),
      api(`/api/plans/${planId}/readiness`),
    ]);
    setPlanDetail(detail);
    setTasks(Array.isArray(taskData) ? taskData : []);
    setReadiness(readinessData || null);
    setDashboard(readinessData?.dashboard || null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError("");
        const [progs, existingPlans] = await Promise.all([api("/api/catalog/programs"), api("/api/plans")]);
        if (cancelled) return;
        setStartDate((prev) => prev || todayStr());
        setPrograms(progs || []);
        const list = Array.isArray(existingPlans) ? existingPlans : [];
        setPlans(list);
        const defaultProgram = (progs || [])[0]?.code || (progs || [])[0]?.id || "";
        setProgram(defaultProgram);
        if (list[0]?.id) setSelectedPlanId(list[0].id);
      } catch (e) {
        if (!cancelled) setError(e.message || "Could not load exam prep data.");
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
      try {
        const data = await api(`/api/catalog/subjects?program=${encodeURIComponent(program)}&semester=${encodeURIComponent(semester)}`);
        if (cancelled) return;
        setSubjects(Array.isArray(data) ? data : []);
        setSelectedSubjectIds({});
        setExamDates({});
      } catch {
        if (!cancelled) setSubjects([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [program, semester]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!selectedPlanId) {
        if (!cancelled) {
          setPlanDetail(null);
          setTasks([]);
          setReadiness(null);
        }
        return;
      }
      try {
        setError("");
        await loadPlan(selectedPlanId);
      } catch (e) {
        if (!cancelled) setError(e.message || "Could not load plan.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedPlanId, loadPlan]);

  const topicNameMap = useMemo(() => {
    const m = new Map();
    for (const t of planDetail?.exam_plan_topics || []) {
      const name = t.syllabus_topics?.name || t.custom_title || t.syllabus_topic_id || t.id;
      const unit = t.syllabus_topics?.syllabus_units?.unit_no;
      m.set(t.id, unit ? `Unit ${unit}: ${name}` : String(name));
    }
    return m;
  }, [planDetail]);

  const subjectNameMap = useMemo(() => {
    const m = new Map();
    for (const s of planDetail?.exam_plan_subjects || []) {
      m.set(s.id, s.subjects?.name || s.subject_id);
      m.set(`subject:${s.subject_id}`, s.subjects?.name || s.subject_id);
    }
    return m;
  }, [planDetail]);

  const taskStats = useMemo(() => {
    const total = tasks.length;
    let completed = 0;
    let missed = 0;
    let pending = 0;
    for (const t of tasks) {
      const s = t.status || "pending";
      if (s === "completed") completed += 1;
      else if (s === "missed") missed += 1;
      else pending += 1;
    }
    const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, missed, pending, progressPct };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    if (taskFilter === "all") return tasks;
    return tasks.filter((t) => (t.status || "pending") === taskFilter);
  }, [tasks, taskFilter]);

  const tasksByDate = useMemo(() => {
    const groups = new Map();
    for (const t of filteredTasks) {
      const key = String(t.scheduled_date || "").slice(0, 10) || "unknown";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(t);
    }
    return Array.from(groups.entries()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, [filteredTasks]);

  const selectedSubjects = subjects.filter((s) => selectedSubjectIds[s.id]);

  async function onCreatePlan(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (selectedSubjects.length === 0) {
      setError("Select at least one subject.");
      return;
    }
    for (const s of selectedSubjects) {
      if (!examDates[s.id]) {
        setError(`Set an exam date for ${s.name}.`);
        return;
      }
    }
    try {
      setBusy("create");
      const body = {
        name: planName || "My Exam Plan",
        dailyStudyHours: Number(dailyHours),
        startDate: startDate || undefined,
        revisionRatio: Number(revisionRatio),
        subjects: selectedSubjects.map((s) => ({ subjectId: s.id, examDate: examDates[s.id] })),
      };
      const created = await api("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      await refreshPlans(created.id);
      setSelectedPlanId(created.id);
      setMessage(`Plan created with ${created.attachedSubjectsCount || selectedSubjects.length} subject(s). Generate a schedule to see your tasks.`);
    } catch (e2) {
      setError(e2.message || "Could not create plan.");
    } finally {
      setBusy("");
    }
  }

  async function onGenerateSchedule() {
    if (!selectedPlanId) return;
    setError("");
    setMessage("");
    try {
      setBusy("schedule");
      const data = await api(`/api/plans/${selectedPlanId}/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referenceDate: todayStr(), trigger: "manual" }),
      });
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
      setScheduleInfo({ overflow: data.overflow || null, explanations: data.explanations || [], summary: data.summary || null });
      if (data.readiness) setReadiness((prev) => ({ ...(prev || {}), readiness: data.readiness, dashboard: data.dashboard || prev?.dashboard || null, source: "schedule" }));
      if (data.dashboard) setDashboard(data.dashboard);

      const count = data.summary?.generatedTasks ?? (Array.isArray(data.tasks) ? data.tasks.length : 0);
      const insufficient = data.overflow?.insufficientTime || data.overflow?.isOverflow;
      const baseMsg = `Schedule generated (${count} task${count === 1 ? "" : "s"}).`;
      if (insufficient) {
        const mins = data.overflow?.overflowMinutes ?? 0;
        setMessage(`${baseMsg} Insufficient time for ${mins} min of planned work; priorities were applied without overloading days.`);
      } else {
        setMessage(baseMsg);
      }
      await loadPlan(selectedPlanId);
    } catch (e) {
      setError(e.message || "Could not generate schedule.");
    } finally {
      setBusy("");
    }
  }

  async function onTaskEvent(taskId, eventType) {
    if (!selectedPlanId) return;
    setError("");
    setMessage("");
    try {
      setBusy(`task:${taskId}`);
      const data = await api(`/api/plans/${selectedPlanId}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, eventType, referenceDate: todayStr() }),
      });
      if (data?.readiness) setReadiness((prev) => ({ ...(prev || {}), readiness: data.readiness, dashboard: data.dashboard || prev?.dashboard || null, source: "event" }));
      if (data?.dashboard) setDashboard(data.dashboard);
      if (data?.schedule?.overflow || data?.schedule?.dashboard) {
        setScheduleInfo((prev) => ({ ...(prev || {}), overflow: data.schedule?.overflow || prev?.overflow || null }));
      }
      setTasks(await api(`/api/plans/${selectedPlanId}/tasks`));
      if (!data?.readiness) {
        const r = await api(`/api/plans/${selectedPlanId}/readiness`);
        setReadiness(r);
        if (r?.dashboard) setDashboard(r.dashboard);
      }
      if (eventType === "completed") {
        setMessage(data?.schedule ? "Task marked complete. Schedule updated for remaining work." : "Task marked complete.");
      } else if (eventType === "missed") {
        setMessage(data?.schedule ? "Task marked missed. Future tasks recalculated without overloading days." : "Task marked missed.");
      } else {
        setMessage("Task updated.");
      }
    } catch (e) {
      setError(e.message || "Could not update task.");
    } finally {
      setBusy("");
    }
  }

  async function onTogglePlanStatus(plan, e) {
    e?.stopPropagation?.();
    if (!plan?.id) return;
    const current = planStatusOf(plan);
    const next = current === "completed" ? "active" : "completed";
    setError("");
    setMessage("");
    try {
      setBusy(`plan-status:${plan.id}`);
      await api(`/api/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      await refreshPlans();
      if (selectedPlanId === plan.id) {
        await loadPlan(plan.id).catch(() => {});
      }
      setMessage(next === "completed" ? "Plan marked as completed." : "Plan marked as active.");
    } catch (err) {
      setError(err?.message || "Could not update plan status.");
    } finally {
      setBusy("");
    }
  }

  async function onDeletePlan(plan, e) {
    e?.stopPropagation?.();
    if (!plan?.id) return;
    const name = plan.name || "this plan";
    let okConfirm = true;
    if (typeof window !== "undefined" && typeof window.confirm === "function") {
      okConfirm = window.confirm(
        `Delete "${name}"? This will remove its schedule, tasks, and progress for this session. This cannot be undone.`
      );
    }
    if (!okConfirm) return;

    setError("");
    setMessage("");
    const wasSelected = selectedPlanId === plan.id;
    const id = plan.id;

    try {
      setBusy(`plan-delete:${id}`);
      await api(`/api/plans/${id}`, { method: "DELETE" });

      // Optimistically remove from UI.
      setPlans((prev) => prev.filter((x) => x.id !== id));

      if (wasSelected) {
        setSelectedPlanId("");
        setPlanDetail(null);
        setTasks([]);
        setReadiness(null);
      }

      let serverList = null;
      try {
        const fresh = await api("/api/plans");
        serverList = Array.isArray(fresh) ? fresh : [];
      } catch {
        serverList = null;
      }

      let nextList;
      if (serverList) {
        nextList = serverList.filter((x) => x.id !== id);
        setPlans(nextList);
      } else {
        // Refresh failed; keep optimistic removal based on local state.
        nextList = (Array.isArray(plans) ? plans : []).filter((x) => x.id !== id);
        setPlans(nextList);
      }

      // Ensure a valid selection after delete.
      const currentSelected = wasSelected ? "" : selectedPlanId;
      if (!currentSelected || !nextList.some((x) => x.id === currentSelected)) {
        const nextId = nextList[0]?.id || "";
        if (nextId) {
          setSelectedPlanId(nextId);
          await loadPlan(nextId).catch(() => {});
        } else {
          setSelectedPlanId("");
          setPlanDetail(null);
          setTasks([]);
          setReadiness(null);
        }
      }

      if (serverList && serverList.some((x) => x.id === id)) {
        setMessage("Delete request succeeded, but the server still lists this plan. Removed from view; check database/session.");
      } else {
        setMessage("Plan deleted.");
      }
    } catch (err) {
      if (err?.code === "NOT_FOUND" || err?.status === 404) {
        setPlans((prev) => prev.filter((x) => x.id !== id));
        let serverList = null;
        try {
          const fresh = await api("/api/plans");
          serverList = Array.isArray(fresh) ? fresh : [];
        } catch {
          serverList = null;
        }
        const nextList = serverList
          ? serverList.filter((x) => x.id !== id)
          : (Array.isArray(plans) ? plans : []).filter((x) => x.id !== id);
        setPlans(nextList);
        if (wasSelected || selectedPlanId === id) {
          const nextId = nextList[0]?.id || "";
          setSelectedPlanId(nextId);
          setPlanDetail(null);
          setTasks([]);
          setReadiness(null);
          if (nextId) await loadPlan(nextId).catch(() => {});
        } else if (selectedPlanId && !nextList.some((x) => x.id === selectedPlanId)) {
          const nextId = nextList[0]?.id || "";
          setSelectedPlanId(nextId);
          if (nextId) await loadPlan(nextId).catch(() => {});
        }
        setMessage("Plan was already removed. List refreshed.");
      } else {
        setError(err?.message || "Could not delete plan.");
      }
    } finally {
      setBusy("");
    }
  }

  const readinessData =
    readiness?.readiness ||
    (readiness?.snapshot && typeof readiness.snapshot === "object" && (readiness.snapshot.components || readiness.snapshot.score != null)
      ? {
          score: readiness.snapshot.score,
          components: readiness.snapshot.components || null,
          available: readiness.snapshot.score != null || !!readiness.snapshot.components,
          context: null,
          disclaimer: "Exam readiness is an internal preparation indicator, not a prediction or guarantee of examination marks.",
        }
      : null);
  const readinessScore = readinessData?.score ?? null;
  const readinessComponents = readinessData?.components || null;
  const readinessAvailable = readinessData ? readinessData.available !== false : readinessScore != null;
  const dashboardView = dashboard || readiness?.dashboard || null;

  return (
    <div className="space-y-6">
      {error ? <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--brand-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">{error}</div> : null}
      {message ? <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--pipe-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">{message}</div> : null}

      <section className="grid gap-6 xl:grid-cols-2">
        <Card title="Create a study plan" description="Choose subjects, set exam dates, and tell us how much you can study each day.">
          <form onSubmit={onCreatePlan} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm sm:col-span-2">
                <span className="font-bold text-[var(--foreground)]">Plan name</span>
                <input
                  className="retro-input w-full px-3 py-2 font-semibold text-[var(--foreground)]"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-bold text-[var(--foreground)]">Course</span>
                <select
                  className="retro-input w-full bg-[#fffdf7] px-3 py-2 font-semibold text-[var(--foreground)]"
                  value={program}
                  onChange={(e) => setProgram(e.target.value)}
                >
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
                  className="retro-input w-full bg-[#fffdf7] px-3 py-2 font-semibold text-[var(--foreground)]"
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
                <span className="font-bold text-[var(--foreground)]">Daily study hours</span>
                <input
                  type="number"
                  min="0.5"
                  max="24"
                  step="0.5"
                  className="retro-input w-full px-3 py-2 font-semibold text-[var(--foreground)]"
                  value={dailyHours}
                  onChange={(e) => setDailyHours(e.target.value)}
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-bold text-[var(--foreground)]">Start date</span>
                <input
                  type="date"
                  className="retro-input w-full px-3 py-2 font-semibold text-[var(--foreground)]"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </label>
              <label className="space-y-1 text-sm sm:col-span-2">
                <span className="font-bold text-[var(--foreground)]">Revision time (0 to 0.9)</span>
                <input
                  type="number"
                  min="0"
                  max="0.9"
                  step="0.05"
                  className="retro-input w-full px-3 py-2 font-semibold text-[var(--foreground)]"
                  value={revisionRatio}
                  onChange={(e) => setRevisionRatio(e.target.value)}
                />
                <p className="text-xs font-semibold text-[var(--muted)]">Higher means more time reserved for revision tasks.</p>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[var(--foreground)]">Subjects and exam dates</p>
                {selectedSubjects.length > 0 ? <Badge tone="teal">{selectedSubjects.length} selected</Badge> : null}
              </div>
              {subjects.length === 0 ? (
                <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-3 text-sm font-semibold text-[var(--muted)]">
                  No subjects found for this course/semester yet. This semester/scheme may not be available from the current source.
                </p>
              ) : null}
              <div className="max-h-80 space-y-2 overflow-auto pr-1">
                {subjects.map((s) => {
                  const checked = !!selectedSubjectIds[s.id];
                  return (
                    <div
                      key={s.id}
                      className={`rounded-xl border-[3px] border-[var(--border)] p-3 transition shadow-[2px_2px_0_var(--border)] ${checked ? "bg-[var(--coin-soft)]" : "bg-white"}`}
                    >
                      <label className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 rounded border-2 border-[var(--border)] text-[var(--brand)] focus:ring-[var(--coin)]"
                          checked={checked}
                          onChange={(e) => setSelectedSubjectIds((prev) => ({ ...prev, [s.id]: e.target.checked }))}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-extrabold text-[var(--foreground)]">
                            {s.code ? `${s.code} — ` : ""}
                            {s.name}
                          </p>
                          {checked ? (
                            <div className="mt-2">
                              <label className="text-xs font-bold text-[var(--muted)]">Exam date</label>
                              <input
                                type="date"
                                className="retro-input mt-1 w-full px-3 py-1.5 text-sm font-semibold sm:w-auto"
                                value={examDates[s.id] || ""}
                                onChange={(e) => setExamDates((prev) => ({ ...prev, [s.id]: e.target.value }))}
                                required={checked}
                              />
                            </div>
                          ) : null}
                        </div>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy === "create" || subjects.length === 0}
              className="retro-btn inline-flex items-center rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "create" ? "Creating plan..." : "Create plan"}
            </button>
          </form>
        </Card>

        <Card title="Your plans" description="Open a plan to generate its schedule, track tasks, and view readiness. You can mark a plan complete/active or delete it if it’s no longer needed.">
          {loading ? <p className="text-sm font-semibold text-[var(--muted)]">Loading...</p> : null}
          {!loading && plans.length === 0 ? (
            <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-4 text-sm font-semibold text-[var(--muted)]">
              No plans yet. Create one to get started.
            </p>
          ) : null}
          <div className="space-y-2">
            {plans.map((p) => {
              const active = selectedPlanId === p.id;
              const planStatus = planStatusOf(p);
              const isCompleted = planStatus === "completed";
              const busyStatus = busy === `plan-status:${p.id}`;
              const busyDelete = busy === `plan-delete:${p.id}`;
              return (
                <div
                  key={p.id}
                  className={`w-full retro-btn rounded-xl p-3.5 transition ${
                    active
                      ? "bg-[var(--coin-soft)]"
                      : "bg-[var(--surface-muted)] hover:bg-white"
                  } ${isCompleted ? "opacity-90" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPlanId(p.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className={`text-sm font-extrabold ${isCompleted ? "text-[var(--muted)]" : "text-[var(--foreground)]"}`}>{p.name || "Exam Plan"}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isCompleted ? <Badge tone="green">Completed</Badge> : null}
                        {active ? <Badge tone="teal">Open</Badge> : null}
                      </div>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[var(--muted)]">
                      {p.daily_study_hours} hrs/day · revision {Math.round(Number(p.revision_ratio || 0) * 100)}%
                      {p.start_date ? ` · starts ${fmtDate(p.start_date)}` : ""}
                    </p>
                  </button>
                  <div className="mt-3 flex flex-wrap gap-2 border-t-2 border-dashed border-[var(--border-soft)] pt-3">
                    <button
                      type="button"
                      disabled={busyStatus || busyDelete}
                      onClick={(e) => onTogglePlanStatus(p, e)}
                      className={`retro-btn inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        isCompleted
                          ? "bg-[var(--surface)] text-[var(--foreground)]"
                          : "bg-[var(--pipe-soft)] text-[var(--foreground)]"
                      }`}
                    >
                      {busyStatus ? "Saving..." : isCompleted ? "Mark active" : "Mark complete"}
                    </button>
                    <button
                      type="button"
                      disabled={busyStatus || busyDelete}
                      onClick={(e) => onDeletePlan(p, e)}
                      className="retro-btn inline-flex items-center rounded-lg bg-[var(--brand-soft)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--foreground)] transition disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busyDelete ? "Deleting..." : "Delete plan"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </section>

      {planDetail ? (
        <section className="space-y-6">
          <Card
            title={planDetail.name || "Selected plan"}
            description="Generate a schedule based on your exam dates and study hours, then mark tasks as you complete them."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {planStatusOf(planDetail) === "completed" ? <Badge tone="green">Plan completed</Badge> : null}
                <button
                  type="button"
                  onClick={onGenerateSchedule}
                  disabled={busy === "schedule"}
                  className="retro-btn inline-flex items-center rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === "schedule" ? "Generating..." : "Generate schedule"}
                </button>
              </div>
            }
          >
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--surface-muted)] p-4 shadow-[2px_2px_0_var(--border)]">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">Subjects & exams</p>
                <p className="mt-1 text-2xl font-extrabold text-[var(--foreground)]">{(planDetail.exam_plan_subjects || []).length}</p>
                <div className="mt-3 space-y-1.5 text-xs font-semibold text-[var(--muted)]">
                  {(planDetail.exam_plan_subjects || []).map((s) => (
                    <p key={s.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{subjectNameMap.get(s.id)}</span>
                      <span className="shrink-0 font-bold text-[var(--foreground)]">{fmtDate(s.exam_date)}</span>
                    </p>
                  ))}
                  {(planDetail.exam_plan_subjects || []).length === 0 ? <p>No subjects attached.</p> : null}
                </div>
              </div>
              <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--surface-muted)] p-4 shadow-[2px_2px_0_var(--border)]">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">Plan coverage</p>
                <p className="mt-1 text-2xl font-extrabold text-[var(--foreground)]">{(planDetail.exam_plan_topics || []).length}</p>
                <p className="mt-1 text-sm font-semibold text-[var(--muted)]">topics in this plan</p>
                <div className="mt-3 space-y-2 text-xs font-semibold text-[var(--muted)]">
                  <p>
                    Tasks: <span className="font-extrabold text-[var(--foreground)]">{taskStats.total}</span> · Completed:{" "}
                    <span className="font-extrabold text-[var(--foreground)]">{taskStats.completed}</span> · Missed:{" "}
                    <span className="font-extrabold text-[var(--foreground)]">{taskStats.missed}</span> · Pending:{" "}
                    <span className="font-extrabold text-[var(--foreground)]">{taskStats.pending}</span>
                  </p>
                  <ProgressBar value={taskStats.progressPct} label="Task completion" />
                </div>
              </div>
              <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--pipe-soft)] p-4 shadow-[3px_3px_0_var(--border)]">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--foreground)]">Readiness & progress</p>
                <p className="mt-1 text-2xl font-extrabold text-[var(--foreground)]">
                  {readinessAvailable && readinessScore != null ? `${Math.round(Number(readinessScore))}%` : "—"}
                </p>
                {dashboardView ? (
                  <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-semibold text-[var(--foreground)]/85">
                    <p>Days left: <span className="font-extrabold">{dashboardView.daysRemaining ?? "—"}</span></p>
                    <p>Today: <span className="font-extrabold">{dashboardView.todaysTargets ?? 0}</span> tasks</p>
                    <p>Today hours: <span className="font-extrabold">{dashboardView.todaysPlannedHours ?? 0}</span></p>
                    <p>Overall prep: <span className="font-extrabold">{dashboardView.overallPreparationProgress ?? taskStats.progressPct}%</span></p>
                    <p>Pending: <span className="font-extrabold">{dashboardView.pendingTasks ?? taskStats.pending}</span></p>
                    <p>P1 remaining: <span className="font-extrabold">{dashboardView.highPriorityRemaining ?? "—"}</span></p>
                  </div>
                ) : null}
                {readinessAvailable && readinessComponents ? (
                  <div className="mt-3 space-y-1.5 text-xs font-semibold text-[var(--foreground)]/80">
                    <p>High-priority coverage (H): {percent(readinessComponents.H)}</p>
                    <p>Syllabus coverage (C): {percent(readinessComponents.C ?? readinessComponents.C_selected)}</p>
                    <p>Revision (R): {percent(readinessComponents.R)}</p>
                    <p>Time feasibility (T): {percent(readinessComponents.T)}</p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm font-semibold text-[var(--foreground)]/80">
                    {readinessData?.message || "Generate a schedule and complete tasks to see readiness."}
                  </p>
                )}
                <p className="mt-3 text-[11px] leading-4 font-semibold text-[var(--foreground)]/70">
                  Deterministic preparation indicator, not a mark prediction or guarantee.
                </p>
              </div>
            </div>
          </Card>

          <Card
            title="Schedule and tasks"
            description="Deterministic Learn / Practice / Revise tasks based on priorities, constraints, and your actual progress. Mark tasks complete or missed to adapt future work."
            actions={
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "all", label: "All" },
                  { key: "pending", label: "Pending" },
                  { key: "completed", label: "Completed" },
                  { key: "missed", label: "Missed" },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setTaskFilter(f.key)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      taskFilter === f.key
                        ? "bg-[var(--pipe)] text-white"
                        : "retro-btn bg-[var(--surface-muted)] text-[var(--foreground)] hover:bg-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            }
          >
            {scheduleInfo?.overflow?.insufficientTime || scheduleInfo?.overflow?.isOverflow ? (
              <div className="mb-4 rounded-xl border-[3px] border-[var(--border)] bg-[var(--coin-soft)] p-3 text-sm font-semibold text-[var(--foreground)] shadow-[2px_2px_0_var(--border)]">
                <p className="font-extrabold">Insufficient time for all planned work</p>
                <p className="mt-1">
                  {scheduleInfo.overflow.overflowMinutes || 0} min could not be scheduled within daily limits/exam dates. High-priority topics were scheduled first; no day was overloaded.
                </p>
                {Array.isArray(scheduleInfo.overflow.tradeOffs) && scheduleInfo.overflow.tradeOffs.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                    {scheduleInfo.overflow.tradeOffs.slice(0, 4).map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            {tasks.length === 0 ? (
              <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-4 text-sm font-semibold text-[var(--muted)]">
                No tasks yet. Click &quot;Generate schedule&quot; to create your study plan.
              </p>
            ) : tasksByDate.length === 0 ? (
              <p className="rounded-xl border-[3px] border-dashed border-[var(--border-soft)] bg-[var(--surface-muted)] p-4 text-sm font-semibold text-[var(--muted)]">
                No tasks match this filter.
              </p>
            ) : (
              <div className="space-y-4">
                {tasksByDate.map(([date, dayTasks]) => (
                  <div key={date} className="overflow-hidden rounded-xl border-[3px] border-[var(--border)] bg-white shadow-[3px_3px_0_var(--border)]">
                    <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--border)] bg-[var(--surface-strong)] px-4 py-2.5">
                      <p className="text-sm font-extrabold text-[var(--foreground)]">{fmtDate(date)}</p>
                      <p className="text-xs font-semibold text-[var(--muted)]">{dayTasks.length} task{dayTasks.length === 1 ? "" : "s"}</p>
                    </div>
                    <ul className="divide-y-2 divide-[var(--border-soft)]/30">
                      {dayTasks.map((t) => {
                        const topicLabel = topicNameMap.get(t.exam_plan_topic_id) || "Topic";
                        const subjectLabel = subjectNameMap.get(t.exam_plan_subject_id) || "";
                        const busyTask = busy === `task:${t.id}`;
                        const status = t.status || "pending";
                        const band = t.priority_snapshot?.band || t.priority_snapshot?.priorityBand || null;
                        const pScore = t.priority_snapshot?.score ?? t.priority_snapshot?.totalScore ?? null;
                        const pInsufficient = !!t.priority_snapshot?.insufficientData;
                        return (
                          <li key={t.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge tone={taskTypeTone(t.task_type)}>{taskTypeLabel(t.task_type)}</Badge>
                                {band ? <Badge tone={priorityBadgeTone(band)}>{band}{pScore != null ? ` · ${Math.round(Number(pScore))}` : ""}</Badge> : null}
                                <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>
                                <span className="text-xs font-bold text-[var(--muted)]">{t.planned_minutes} min</span>
                                {pInsufficient ? <span className="text-[11px] font-semibold text-[var(--muted)]">low-confidence priority</span> : null}
                              </div>
                              <p className="mt-1.5 text-sm font-extrabold text-[var(--foreground)]">{topicLabel}</p>
                              {subjectLabel ? <p className="text-xs font-semibold text-[var(--muted)]">{subjectLabel}</p> : null}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busyTask}
                                onClick={() => onTaskEvent(t.id, "completed")}
                                className={`retro-btn rounded-xl px-3 py-1.5 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                  status === "completed"
                                    ? "bg-[var(--pipe)] text-white"
                                    : "bg-[var(--pipe-soft)] text-[var(--foreground)]"
                                }`}
                              >
                                {busyTask ? "Saving..." : status === "completed" ? "Completed" : "Complete"}
                              </button>
                              <button
                                type="button"
                                disabled={busyTask}
                                onClick={() => onTaskEvent(t.id, "missed")}
                                className={`retro-btn rounded-xl px-3 py-1.5 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                  status === "missed"
                                    ? "bg-[var(--coin)] text-white"
                                    : "bg-[var(--coin-soft)] text-[var(--foreground)]"
                                }`}
                              >
                                {status === "missed" ? "Missed" : "Missed"}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </section>
      ) : null}
    </div>
  );
}
