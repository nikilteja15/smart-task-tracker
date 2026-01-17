'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

type Priority = 'Low' | 'Med' | 'High';
type Status = 'Todo' | 'In-Progress' | 'Done';

type Project = { id: number; name: string };
type Task = {
  id: number;
  title: string;
  description?: string | null;
  status: Status;
  priority: Priority;
  project_id: number;
};

const STATUSES: Status[] = ['Todo', 'In-Progress', 'Done'];
const PRIORITIES: Priority[] = ['Low', 'Med', 'High'];

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8000').replace(/\/$/, '');
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status} ${res.statusText}: ${txt}`);
  }
  return res.json() as Promise<T>;
}

function clampTitle(s: string, n = 78) {
  const t = s.trim();
  if (t.length <= n) return t;
  return t.slice(0, n - 1) + '…';
}

function priorityMeta(p: Priority) {
  // High=red, Med=orange/yellow, Low=green
  if (p === 'High') return { bg: '#FEE2E2', fg: '#991B1B', border: '#FCA5A5', dot: '#EF4444', label: 'High' };
  if (p === 'Med') return { bg: '#FFEDD5', fg: '#9A3412', border: '#FDBA74', dot: '#F97316', label: 'Med' };
  return { bg: '#DCFCE7', fg: '#166534', border: '#86EFAC', dot: '#22C55E', label: 'Low' };
}

function statusMeta(s: Status) {
  if (s === 'Todo') return { bg: '#E0F2FE', fg: '#075985', border: '#7DD3FC' };
  if (s === 'In-Progress') return { bg: '#EDE9FE', fg: '#5B21B6', border: '#C4B5FD' };
  return { bg: '#ECFDF5', fg: '#065F46', border: '#6EE7B7' };
}

function StatusPill({ value }: { value: Status }) {
  const m = statusMeta(value);
  return (
    <span className="pill" style={{ background: m.bg, color: m.fg, borderColor: m.border }}>
      {value}
    </span>
  );
}

function PriorityPill({ value }: { value: Priority }) {
  const m = priorityMeta(value);
  return (
    <span className="pill" style={{ background: m.bg, color: m.fg, borderColor: m.border }}>
      <span className="dot" style={{ background: m.dot }} />
      {m.label}
    </span>
  );
}

function StatusToggle({
  value,
  onChange,
  disabled,
}: {
  value: Status;
  onChange: (s: Status) => void;
  disabled?: boolean;
}) {
  return (
    <div className="toggleGroup" aria-label="Status toggle">
      {STATUSES.map((s) => {
        const active = s === value;
        return (
          <button
            key={s}
            type="button"
            className={`toggle ${active ? 'toggleActive' : ''}`}
            onClick={() => onChange(s)}
            disabled={disabled}
            style={
              active
                ? {
                    background: statusMeta(s).bg,
                    color: statusMeta(s).fg,
                    borderColor: statusMeta(s).border,
                  }
                : undefined
            }
          >
            {s}
          </button>
        );
      })}
    </div>
  );
}

function formatCount(n: number) {
  return n === 1 ? '1 task' : `${n} tasks`;
}

export default function Page() {
  const intakeRef = useRef<HTMLDivElement | null>(null);
  const createRef = useRef<HTMLDivElement | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [statusFilter, setStatusFilter] = useState<Status | 'All'>('All');

  // Create task form state
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('Med');

  // Smart intake
  const [intakeText, setIntakeText] = useState('');
  const [intakeSuggestion, setIntakeSuggestion] = useState<{ title: string; priority: Priority } | null>(null);

  const [loading, setLoading] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ kind: 'error' | 'success' | 'info'; msg: string } | null>(null);
  function showToast(kind: 'error' | 'success' | 'info', msg: string) {
    setToast({ kind, msg });
    window.setTimeout(() => setToast(null), 2200);
  }

  const filteredTasks = useMemo(() => {
    if (statusFilter === 'All') return tasks;
    return tasks.filter((t) => t.status === statusFilter);
  }, [tasks, statusFilter]);

  const summary = useMemo(() => {
    const byStatus = { Todo: 0, 'In-Progress': 0, Done: 0 } as Record<Status, number>;
    const byPriority = { Low: 0, Med: 0, High: 0 } as Record<Priority, number>;
    for (const t of tasks) {
      byStatus[t.status] += 1;
      byPriority[t.priority] += 1;
    }
    return { byStatus, byPriority };
  }, [tasks]);

  async function refreshProjects() {
    const data = await api<Project[]>('/api/projects');
    setProjects(data);

    if (activeProjectId == null) {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('activeProjectId') : null;
      const savedId = saved ? Number(saved) : null;
      if (savedId && data.some((p) => p.id === savedId)) setActiveProjectId(savedId);
      else if (data.length > 0) setActiveProjectId(data[0].id);
    }
  }

  async function refreshTasks(projectId: number, status?: Status) {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const data = await api<Task[]>(`/api/projects/${projectId}/tasks${qs}`);
    setTasks(data);
  }

  useEffect(() => {
    (async () => {
      try {
        await refreshProjects();
      } catch (e: any) {
        showToast('error', e.message || String(e));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeProjectId == null) return;
    window.localStorage.setItem('activeProjectId', String(activeProjectId));

    (async () => {
      try {
        if (statusFilter === 'All') await refreshTasks(activeProjectId);
        else await refreshTasks(activeProjectId, statusFilter);
      } catch (e: any) {
        showToast('error', e.message || String(e));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProjectId, statusFilter]);

  async function onCreateProject() {
    const name = prompt('Project name?');
    if (!name) return;
    try {
      setLoading(true);
      const created = await api<Project>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      await refreshProjects();
      setActiveProjectId(created.id);
      showToast('success', `Created project “${created.name}”`);
    } catch (e: any) {
      showToast('error', e.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  async function onSmartIntake() {
    const text = intakeText.trim();
    if (!text) {
      showToast('error', 'Paste some text for Smart Intake.');
      return;
    }
    try {
      setLoading(true);
      const res = await api<{ title: string; priority: Priority }>('/api/ai/intake', {
        method: 'POST',
        body: JSON.stringify({ input: text }),
      });
      setIntakeSuggestion(res);
      setTitle(res.title);
      setPriority(res.priority);
      showToast('success', 'Suggestion applied to form');
    } catch (e: any) {
      showToast('error', e.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  async function onCreateTask() {
    if (!activeProjectId) return;
    if (!title.trim()) {
      showToast('error', 'Title is required.');
      return;
    }
    try {
      setLoading(true);
      await api<Task>(`/api/projects/${activeProjectId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), priority }),
      });
      setTitle('');
      setIntakeText('');
      setIntakeSuggestion(null);
      if (statusFilter === 'All') await refreshTasks(activeProjectId);
      else await refreshTasks(activeProjectId, statusFilter);
      showToast('success', 'Task created');
    } catch (e: any) {
      showToast('error', e.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  async function onChangeTaskStatus(taskId: number, status: Status) {
    if (!activeProjectId) return;
    try {
      setLoading(true);
      await api<Task>(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (statusFilter === 'All') await refreshTasks(activeProjectId);
      else await refreshTasks(activeProjectId, statusFilter);
      showToast('info', `Moved to ${status}`);
    } catch (e: any) {
      showToast('error', e.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  function scrollTo(ref: React.RefObject<HTMLDivElement>) {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <main className="wrap">
      <style>{css}</style>
      <div className="bg" />

      <header className="header">
        <div className="brand">
          <div className="logo" aria-hidden="true">✓</div>
          <div>
            <h1 className="h1">Smart Task Tracker</h1>
            <div className="sub">
              Stakeholder-friendly • Clear priorities • Quick updates
              <span className="apiBase">API: <code>{apiBase()}</code></span>
            </div>
          </div>
        </div>

        <div className="actions">
          <button className="btn btnPrimary" onClick={onCreateProject} disabled={loading}>
            + New Project
          </button>
        </div>
      </header>

      {toast && (
        <div
          className={`toast ${
            toast.kind === 'error' ? 'toastError' : toast.kind === 'success' ? 'toastSuccess' : 'toastInfo'
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.msg}
        </div>
      )}

      {/* Project + Overview */}
      <section className="grid2">
        <div className="card">
          <div className="cardTitle">Project</div>
          <div className="row">
            <select
              className="select"
              value={activeProjectId ?? ''}
              onChange={(e) => setActiveProjectId(Number(e.target.value))}
              disabled={projects.length === 0}
              aria-label="Select project"
            >
              {projects.length === 0 ? (
                <option value="">No projects yet</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (#{p.id})
                  </option>
                ))
              )}
            </select>
            <div className="hint">Tip: Create a project once and reuse it daily.</div>
          </div>
        </div>

        <div className="card">
          <div className="cardTitle">Overview</div>
          <div className="chips">
            <span className="chipNeutral">{formatCount(tasks.length)}</span>
            <span className="chip" style={{ background: statusMeta('Todo').bg, color: statusMeta('Todo').fg, borderColor: statusMeta('Todo').border }}>
              Todo: <strong>{summary.byStatus['Todo']}</strong>
            </span>
            <span className="chip" style={{ background: statusMeta('In-Progress').bg, color: statusMeta('In-Progress').fg, borderColor: statusMeta('In-Progress').border }}>
              In-Progress: <strong>{summary.byStatus['In-Progress']}</strong>
            </span>
            <span className="chip" style={{ background: statusMeta('Done').bg, color: statusMeta('Done').fg, borderColor: statusMeta('Done').border }}>
              Done: <strong>{summary.byStatus['Done']}</strong>
            </span>
          </div>
          <div className="chips" style={{ marginTop: 10 }}>
            <span className="chip" style={{ background: priorityMeta('High').bg, color: priorityMeta('High').fg, borderColor: priorityMeta('High').border }}>
              High: <strong>{summary.byPriority['High']}</strong>
            </span>
            <span className="chip" style={{ background: priorityMeta('Med').bg, color: priorityMeta('Med').fg, borderColor: priorityMeta('Med').border }}>
              Med: <strong>{summary.byPriority['Med']}</strong>
            </span>
            <span className="chip" style={{ background: priorityMeta('Low').bg, color: priorityMeta('Low').fg, borderColor: priorityMeta('Low').border }}>
              Low: <strong>{summary.byPriority['Low']}</strong>
            </span>
          </div>
        </div>
      </section>

      {/* Intake + Create */}
      <section className="grid2">
        <div className="card" ref={intakeRef}>
          <div className="cardTitleRow">
            <div>
              <div className="cardTitle">Smart Intake</div>
              <div className="cardSub">Paste a request → get a suggested title + priority (deterministic)</div>
            </div>
            <span className="badge">Fake AI</span>
          </div>

          <textarea
            className="textarea"
            rows={5}
            placeholder="Example: Urgent: follow up with vendor about invoice and confirm delivery dates."
            value={intakeText}
            onChange={(e) => setIntakeText(e.target.value)}
          />

          <div className="rowBetween">
            <button
              className="btn btnGhost"
              onClick={() => {
                setIntakeText('');
                setIntakeSuggestion(null);
                showToast('info', 'Cleared intake');
              }}
              disabled={loading}
            >
              Clear
            </button>
            <button className="btn btnPrimary" onClick={onSmartIntake} disabled={loading}>
              Suggest & Prefill
            </button>
          </div>

          {intakeSuggestion && (
            <div className="suggestion">
              <div className="suggestionTitle">Suggestion</div>
              <div className="suggestionRow">
                <div className="suggestionMain">
                  <div className="suggestionText">{clampTitle(intakeSuggestion.title, 110)}</div>
                  <div className="suggestionMeta">
                    <PriorityPill value={intakeSuggestion.priority} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="card" ref={createRef}>
          <div className="cardTitle">Create Task</div>
          <div className="cardSub">Fast entry for daily use. Title + priority, then save.</div>

          <div className="formRow">
            <label className="label">Title</label>
            <input
              className="input"
              placeholder="What needs to happen?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="formRow">
            <label className="label">Priority</label>
            <div className="rowBetween" style={{ gap: 12 }}>
              <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`pillBtn ${p === priority ? 'pillBtnActive' : ''}`}
                    onClick={() => setPriority(p)}
                    disabled={loading}
                    style={
                      p === priority
                        ? { background: priorityMeta(p).bg, color: priorityMeta(p).fg, borderColor: priorityMeta(p).border }
                        : undefined
                    }
                  >
                    <span className="dot" style={{ background: priorityMeta(p).dot }} />
                    {p}
                  </button>
                ))}
              </div>

              <button className="btn btnPrimary" onClick={onCreateTask} disabled={loading || !activeProjectId}>
                Save Task
              </button>
            </div>
          </div>

          <div className="help">
            Priorities are color-coded:{' '}
            <span className="inline">
              <PriorityPill value="High" />
            </span>{' '}
            <span className="inline">
              <PriorityPill value="Med" />
            </span>{' '}
            <span className="inline">
              <PriorityPill value="Low" />
            </span>
          </div>
        </div>
      </section>

      {/* Tasks */}
      <section className="card">
        <div className="tasksHeader">
          <div>
            <div className="cardTitle">Tasks</div>
            <div className="cardSub">Quickly scan by priority and move work through statuses.</div>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <label className="label" style={{ margin: 0 }}>
              Filter
            </label>
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} aria-label="Filter by status">
              <option value="All">All</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="empty">
            <div className="emptyIcon">📌</div>
            <div className="emptyTitle">No tasks yet</div>
            <div className="emptySub">Use Smart Intake or Create Task above to get started.</div>
            <div className="emptyActions">
              <button className="btn btnGhost" onClick={() => scrollTo(intakeRef)} disabled={loading}>
                Go to Smart Intake
              </button>
              <button className="btn btnPrimary" onClick={() => scrollTo(createRef)} disabled={loading}>
                Go to Create Task
              </button>
            </div>
          </div>
        ) : (
          <div className="taskGrid">
            {filteredTasks.map((t) => (
              <div key={t.id} className="taskCard">
                <div className="taskTop">
                  <div className="taskTitle" title={t.title}>
                    {clampTitle(t.title)}
                  </div>
                  <div className="taskBadges">
                    <PriorityPill value={t.priority} />
                    <StatusPill value={t.status} />
                  </div>
                </div>

                <div className="taskMeta">
                  <span className="metaItem">Task #{t.id}</span>
                  <span className="metaDot">•</span>
                  <span className="metaItem">Project #{t.project_id}</span>
                </div>

                <div className="taskActions">
                  <div className="taskActionLabel">Move status</div>
                  <StatusToggle value={t.status} onChange={(s) => onChangeTaskStatus(t.id, s)} disabled={loading} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <footer className="footer">
        Built for daily use: clear colors, quick actions, minimal clicks.
      </footer>
    </main>
  );
}

const css = `
:root{
  --text:#0f172a;
  --muted:#475569;
  --border:rgba(15, 23, 42, 0.12);
  --card:rgba(255,255,255,0.82);
  --shadow:0 10px 30px rgba(2,6,23,0.10);
  --shadow2:0 8px 18px rgba(2,6,23,0.10);
}

*{ box-sizing:border-box; }
.wrap{
  min-height:100vh;
  padding:32px 18px 40px;
  position:relative;
  color:var(--text);
  font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji","Segoe UI Emoji";
}

.bg{
  position:fixed;
  inset:0;
  background:
    radial-gradient(900px 500px at 20% 0%, rgba(56, 189, 248, 0.35), transparent 60%),
    radial-gradient(800px 500px at 85% 10%, rgba(167, 139, 250, 0.35), transparent 55%),
    radial-gradient(700px 480px at 60% 100%, rgba(34, 197, 94, 0.20), transparent 55%),
    linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%);
  z-index:-1;
}

.header{
  max-width:1100px;
  margin:0 auto 18px;
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:16px;
}

.brand{ display:flex; gap:14px; align-items:center; }
.logo{
  width:44px; height:44px; border-radius:14px;
  display:grid; place-items:center;
  background: linear-gradient(135deg, #22c55e, #38bdf8);
  color:white; font-weight:900; font-size:18px;
  box-shadow: var(--shadow2);
  user-select:none;
}
.h1{ margin:0; font-size:28px; letter-spacing:-0.02em; }
.sub{
  margin-top:4px;
  color:var(--muted);
  font-size:13px;
  display:flex; gap:10px; flex-wrap:wrap;
  align-items:center;
}
.apiBase code{
  padding:2px 6px;
  background: rgba(15,23,42,0.06);
  border:1px solid var(--border);
  border-radius:8px;
}

.actions{ display:flex; gap:10px; flex-wrap:wrap; align-items:center; }

.grid2{
  max-width:1100px;
  margin:0 auto 16px;
  display:grid;
  grid-template-columns: 1fr 1fr;
  gap:16px;
}
@media (max-width: 900px){
  .grid2{ grid-template-columns:1fr; }
  .header{ flex-direction:column; align-items:stretch; }
}

.card{
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 18px;
  box-shadow: var(--shadow);
  padding: 16px;
  backdrop-filter: blur(10px);
}
.cardTitle{
  font-weight:800;
  letter-spacing:-0.01em;
  font-size:16px;
  margin-bottom:10px;
}
.cardSub{
  color:var(--muted);
  font-size:12.5px;
  margin-top:-6px;
  margin-bottom:12px;
}
.cardTitleRow{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:12px;
  margin-bottom:10px;
}

.badge{
  font-size:12px;
  padding:6px 10px;
  border-radius:999px;
  border:1px solid var(--border);
  background: rgba(255,255,255,0.6);
}

.row{ display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
.rowBetween{ display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }

.select, .input, .textarea{
  width:100%;
  border-radius:12px;
  border:1px solid var(--border);
  padding:10px 12px;
  background: rgba(255,255,255,0.95);
  outline:none;
  transition: box-shadow .15s ease, transform .05s ease, border-color .15s ease;
}
.select{ width:auto; min-width:260px; }
.textarea{ resize: vertical; }
.select:focus, .input:focus, .textarea:focus{
  border-color: rgba(56,189,248,0.7);
  box-shadow: 0 0 0 4px rgba(56,189,248,0.18);
}
.input:hover, .textarea:hover, .select:hover{ border-color: rgba(15,23,42,0.20); }

.btn{
  border-radius:12px;
  border:1px solid var(--border);
  padding:10px 12px;
  background: rgba(255,255,255,0.9);
  cursor:pointer;
  transition: transform .06s ease, box-shadow .12s ease, background .12s ease;
  font-weight:700;
}
.btn:hover{ transform: translateY(-1px); box-shadow: 0 8px 16px rgba(2,6,23,0.12); }
.btn:active{ transform: translateY(0px); }
.btn:disabled{ opacity:0.6; cursor:not-allowed; box-shadow:none; transform:none; }

.btnPrimary{
  background: linear-gradient(135deg, #38bdf8, #22c55e);
  color:#052e16;
  border-color: rgba(34,197,94,0.35);
}
.btnPrimary:hover{
  background: linear-gradient(135deg, #22c55e, #38bdf8);
}
.btnGhost{
  background: rgba(255,255,255,0.65);
}

.hint{
  color:var(--muted);
  font-size:12.5px;
}

.chips{ display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
.chip, .chipNeutral{
  font-size:12.5px;
  padding:8px 10px;
  border-radius:999px;
  border:1px solid var(--border);
  background: rgba(255,255,255,0.7);
}
.chipNeutral{
  background: rgba(15,23,42,0.06);
}

.pill{
  display:inline-flex;
  align-items:center;
  gap:8px;
  padding:6px 10px;
  border-radius:999px;
  border:1px solid var(--border);
  font-size:12px;
  font-weight:800;
}
.dot{
  width:8px; height:8px;
  border-radius:999px;
  box-shadow: 0 0 0 2px rgba(255,255,255,0.8);
}

.pillBtn{
  border-radius:999px;
  border:1px solid var(--border);
  padding:8px 12px;
  background: rgba(255,255,255,0.85);
  cursor:pointer;
  transition: transform .06s ease, box-shadow .12s ease, background .12s ease, border-color .12s ease;
  font-weight:800;
  display:inline-flex;
  align-items:center;
  gap:8px;
}
.pillBtn:hover{ transform: translateY(-1px); box-shadow: 0 8px 16px rgba(2,6,23,0.10); }
.pillBtnActive{ box-shadow: 0 8px 18px rgba(2,6,23,0.12); }

.formRow{ display:grid; gap:8px; margin-top:10px; }
.label{ font-size:12px; color:var(--muted); font-weight:800; }
.help{ margin-top:10px; color:var(--muted); font-size:12.5px; }
.inline{ display:inline-block; margin:0 4px; }

.suggestion{
  margin-top:12px;
  padding:12px;
  border-radius:16px;
  border:1px dashed rgba(15,23,42,0.18);
  background: rgba(255,255,255,0.55);
}
.suggestionTitle{ font-weight:900; margin-bottom:6px; }
.suggestionRow{ display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.suggestionMain{ display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; }
.suggestionText{ font-weight:800; }
.suggestionMeta{ display:flex; gap:10px; align-items:center; }

.tasksHeader{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:12px;
  flex-wrap:wrap;
  margin-bottom:12px;
}

.taskGrid{
  display:grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap:14px;
}
@media (max-width: 900px){
  .taskGrid{ grid-template-columns:1fr; }
}
.taskCard{
  border:1px solid rgba(15,23,42,0.10);
  background: rgba(255,255,255,0.80);
  border-radius:18px;
  padding:14px;
  transition: transform .10s ease, box-shadow .15s ease, border-color .15s ease;
}
.taskCard:hover{
  transform: translateY(-2px);
  box-shadow: 0 16px 32px rgba(2,6,23,0.12);
  border-color: rgba(56,189,248,0.30);
}
.taskTop{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:10px;
}
.taskTitle{
  font-size:15px;
  font-weight:900;
  letter-spacing:-0.01em;
}
.taskBadges{ display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end; }
.taskMeta{
  margin-top:8px;
  font-size:12px;
  color:var(--muted);
  display:flex;
  gap:8px;
  align-items:center;
  flex-wrap:wrap;
}
.metaDot{ opacity:0.7; }
.taskActions{
  margin-top:12px;
  display:grid;
  gap:8px;
}
.taskActionLabel{
  font-size:12px;
  color:var(--muted);
  font-weight:900;
}

.toggleGroup{
  display:flex;
  gap:8px;
  flex-wrap:wrap;
}
.toggle{
  border-radius:12px;
  padding:8px 10px;
  border:1px solid rgba(15,23,42,0.14);
  background: rgba(255,255,255,0.85);
  cursor:pointer;
  font-weight:900;
  font-size:12px;
  transition: transform .06s ease, box-shadow .12s ease, border-color .12s ease;
}
.toggle:hover{ transform: translateY(-1px); box-shadow: 0 10px 18px rgba(2,6,23,0.10); }
.toggleActive{ box-shadow: 0 12px 22px rgba(2,6,23,0.10); }

.empty{
  display:grid;
  place-items:center;
  padding:26px 10px;
  text-align:center;
  color:var(--muted);
  border:1px dashed rgba(15,23,42,0.18);
  border-radius:18px;
  background: rgba(255,255,255,0.55);
}
.emptyIcon{ font-size:30px; }
.emptyTitle{ font-weight:900; margin-top:6px; color: var(--text); }
.emptySub{ font-size:12.5px; margin-top:4px; }
.emptyActions{ display:flex; gap:10px; margin-top:14px; flex-wrap:wrap; justify-content:center; }

.toast{
  max-width:1100px;
  margin:0 auto 14px;
  padding:12px 14px;
  border-radius:14px;
  border:1px solid var(--border);
  box-shadow: var(--shadow2);
  font-weight:800;
}
.toastError{
  background: rgba(254, 226, 226, 0.85);
  border-color: rgba(239, 68, 68, 0.35);
  color: #7f1d1d;
}
.toastSuccess{
  background: rgba(220, 252, 231, 0.85);
  border-color: rgba(34, 197, 94, 0.35);
  color: #14532d;
}
.toastInfo{
  background: rgba(224, 242, 254, 0.85);
  border-color: rgba(56, 189, 248, 0.35);
  color: #075985;
}

.footer{
  max-width:1100px;
  margin: 18px auto 0;
  color: var(--muted);
  font-size: 12.5px;
  text-align:center;
}
`;
