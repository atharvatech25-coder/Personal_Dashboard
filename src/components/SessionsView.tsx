import { motion } from 'motion/react';
import { Bell, BellRing, Calendar as CalIcon, CheckCircle2, Play, Plus, Search, Trash2, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useRoadmap } from '../hooks/useRoadmapStore';
import type { Priority, SessionDuration, SessionStatus, SessionType, StudySession } from '../types/roadmap';
import { computeReminderFromStart, formatDateTimeReadable, formatDayLabel, getCategoryColor, isOverdue, todayISO } from '../utils/helpers';
import { Badge, EASE_OUT, ModalShell, statusTone } from './MotionPrimitives';

type SessionViewMode = 'table' | 'board' | 'month' | 'calendar' | 'today' | 'overdue';

const DURATIONS: SessionDuration[] = ['30 min', '1 hr', '1.5 hr', '2 hr', '3 hr'];
const TYPES: SessionType[] = [
  'DSA',
  'Java',
  'Python',
  'JavaScript',
  'React',
  'SQL',
  'CS Fundamentals',
  'Project',
  'Revision',
  'Mock Interview',
  'Application',
  'Contest',
];
const STATUSES: SessionStatus[] = ['Not Started', 'In Progress', 'Done', 'Missed'];

export function SessionsView({
  externalOpenNew,
  onExternalClose,
}: {
  externalOpenNew?: boolean;
  onExternalClose?: () => void;
}) {
  const { state, addSession, updateSession, deleteSession, startFocusForSession } = useRoadmap();
  const [view, setView] = useState<SessionViewMode>('table');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudySession | null>(null);

  const isModalVisible = modalOpen || Boolean(externalOpenNew);

  const [form, setForm] = useState<Omit<StudySession, 'id'>>({
    sessionName: '',
    date: todayISO(),
    startTime: '18:00',
    duration: '1.5 hr',
    sessionType: 'DSA',
    topic: '',
    subtopic: '',
    monthId: 'm1',
    projectId: '',
    status: 'Not Started',
    priority: 'High',
    resourceLink: '',
    videoLink: '',
    videoWatched: false,
    reminderDate: computeReminderFromStart(todayISO(), '18:00'),
    reminderSet: false,
    notes: '',
    reflection: '',
    revisitDate: '',
    revisitDone: false,
  });

  const openNew = () => {
    setEditing(null);
    const t = todayISO();
    setForm({
      sessionName: '',
      date: t,
      startTime: '18:00',
      duration: '1.5 hr',
      sessionType: 'DSA',
      topic: '',
      subtopic: '',
      monthId: 'm1',
      projectId: '',
      status: 'Not Started',
      priority: 'High',
      resourceLink: '',
      videoLink: '',
      videoWatched: false,
      reminderDate: computeReminderFromStart(t, '18:00'),
      reminderSet: false,
      notes: '',
      reflection: '',
      revisitDate: '',
      revisitDone: false,
    });
    setModalOpen(true);
  };

  const openEdit = (s: StudySession) => {
    setEditing(s);
    const { id: _id, ...rest } = s;
    setForm(rest);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    onExternalClose?.();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.sessionName.trim()) return;
    const reminderDate = computeReminderFromStart(form.date, form.startTime);
    if (editing) {
      updateSession(editing.id, { ...form, reminderDate });
    } else {
      addSession({ ...form, reminderDate });
    }
    closeModal();
  };

  const filtered = useMemo(() => {
    const today = todayISO();
    const q = search.trim().toLowerCase();
    return state.sessions
      .filter((s) => {
        if (view === 'today' && s.date !== today) return false;
        if (view === 'overdue' && !isOverdue(s.date, s.status)) return false;
        if (!q) return true;
        return (
          s.sessionName.toLowerCase().includes(q) ||
          s.topic.toLowerCase().includes(q) ||
          s.sessionType.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  }, [state.sessions, view, search]);

  const monthMap = useMemo(() => new Map(state.months.map((m) => [m.id, m.month])), [state.months]);

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">⏱️ Session Tracker</h2>
          <p className="text-xs text-slate-400">
            Reminder Date auto-calculates 15 min before Start Time. Launch Focus Timer on any session.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" /> Add Session
        </button>
      </div>

      {/* View Tabs & Search */}
      <div className="glass-panel flex flex-col justify-between gap-3 rounded-2xl p-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['table', 'All Table'],
              ['board', 'By Status'],
              ['month', 'By Month'],
              ['calendar', 'Calendar'],
              ['today', 'Today'],
              ['overdue', 'Overdue'],
            ] as [SessionViewMode, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`btn-tactile relative rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                view === id ? 'text-white' : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {view === id && (
                <motion.div
                  layoutId="sessions-view-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-blue-600 shadow-sm shadow-blue-600/30"
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search session, topic..."
            className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 py-1.5 pr-3 pl-8 text-xs text-white placeholder-slate-500 outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* BOARD VIEW */}
      {view === 'board' && (
        <div className="grid gap-3 overflow-x-auto md:grid-cols-4">
          {STATUSES.map((st) => {
            const list = filtered.filter((s) => s.status === st);
            return (
              <div key={st} className="glass-panel min-w-[240px] rounded-2xl p-3">
                <div className="mb-3 flex items-center justify-between">
                  <Badge tone={statusTone(st)}>{st}</Badge>
                  <span className="font-mono-num text-xs text-slate-400">{list.length}</span>
                </div>
                <div className="space-y-2.5">
                  {list.map((s) => (
                    <motion.div
                      layout
                      key={s.id}
                      className="card-hover cursor-pointer rounded-xl border border-slate-800 bg-slate-900/75 p-3"
                      onClick={() => openEdit(s)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-white">{s.sessionName}</p>
                        <Badge tone={statusTone(s.priority)}>{s.priority}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {s.date} · {s.startTime} · {s.duration}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-1">
                        <Badge tone={getCategoryColor(s.sessionType)}>
                          {s.sessionType}
                        </Badge>
                        {s.status !== 'Done' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              startFocusForSession(s.id, 25);
                            }}
                            className="btn-tactile rounded-lg bg-blue-500/20 px-2 py-1 text-[11px] text-blue-200"
                          >
                            Focus
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MONTH OR CALENDAR GROUPED VIEW */}
      {(view === 'month' || view === 'calendar') && (
        <div className="space-y-4">
          {Array.from(
            filtered.reduce((map, s) => {
              const key = view === 'month' ? monthMap.get(s.monthId) ?? 'Unassigned' : formatDayLabel(s.date);
              const arr = map.get(key) ?? [];
              arr.push(s);
              map.set(key, arr);
              return map;
            }, new Map<string, StudySession[]>())
          ).map(([group, list]) => (
            <div key={group} className="glass-panel rounded-2xl p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                  <CalIcon className="h-4 w-4 text-blue-400" /> {group}
                </h3>
                <span className="font-mono-num text-xs text-slate-400">{list.length} sessions</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((s) => (
                  <div
                    key={s.id}
                    onClick={() => openEdit(s)}
                    className="card-hover cursor-pointer rounded-xl border border-slate-800 bg-slate-900/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] text-blue-300">
                        {s.date} · {s.startTime}
                      </span>
                      <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-white">{s.sessionName}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {s.topic} · {s.duration}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TABLE / TODAY / OVERDUE VIEW */}
      {(view === 'table' || view === 'today' || view === 'overdue') && (
        <div className="glass-panel overflow-hidden rounded-2xl">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">No matching sessions in this view.</div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {filtered.map((s) => {
                const overdue = isOverdue(s.date, s.status);
                return (
                  <motion.div
                    layout
                    key={s.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                    className="flex flex-col justify-between gap-3 p-4 hover:bg-slate-900/45 lg:flex-row lg:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="text-left text-sm font-semibold text-white hover:text-blue-300"
                        >
                          {s.sessionName}
                        </button>
                        <Badge tone={getCategoryColor(s.sessionType)}>
                          {s.sessionType}
                        </Badge>
                        <Badge tone={statusTone(s.priority)}>{s.priority}</Badge>
                        {overdue && <Badge tone="red">Overdue</Badge>}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                        <span className="font-mono-num">
                          {s.date} @ {s.startTime} ({s.duration})
                        </span>
                        <span>• {s.topic || 'General'}</span>
                        <span>• {monthMap.get(s.monthId)}</span>
                        <span className="text-amber-300/90">• Remind: {formatDateTimeReadable(s.reminderDate)}</span>
                        {s.videoLink && (
                          <a
                            href={s.videoLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                          >
                            <Video className="h-3 w-3" /> Video
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={s.status}
                        aria-label={`${s.sessionName} status`}
                        onChange={(e) => updateSession(s.id, { status: e.target.value as SessionStatus })}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => updateSession(s.id, { reminderSet: !s.reminderSet })}
                        title="Toggle Reminder Set"
                        className={`btn-tactile rounded-lg border p-1.5 ${
                          s.reminderSet
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-700 bg-slate-800 text-slate-400'
                        }`}
                      >
                        {s.reminderSet ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
                      </button>

                      {s.status !== 'Done' && (
                        <>
                          <button
                            type="button"
                            onClick={() => startFocusForSession(s.id, 25)}
                            className="btn-tactile inline-flex items-center gap-1 rounded-lg bg-blue-500/20 px-2.5 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-500/30"
                          >
                            <Play className="h-3 w-3" /> Focus
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSession(s.id, { status: 'Done' })}
                            className="btn-tactile rounded-lg bg-emerald-500/20 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                            title="Mark Done"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => deleteSession(s.id)}
                        className="btn-tactile rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      <ModalShell
        open={isModalVisible}
        onClose={closeModal}
        title={editing ? 'Edit Session' : 'Schedule Study Session'}
        subtitle="Reminder Date is automatically set 15 minutes before Start Time"
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Session Name *</label>
            <input
              required
              value={form.sessionName}
              onChange={(e) => setForm({ ...form, sessionName: e.target.value })}
              placeholder="e.g., Sliding window medium problems"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-slate-300">Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Start Time</label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Duration</label>
              <select
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value as SessionDuration })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                {DURATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-slate-300">Type</label>
              <select
                value={form.sessionType}
                onChange={(e) => setForm({ ...form, sessionType: e.target.value as SessionType })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Month</label>
              <select
                value={form.monthId}
                onChange={(e) => setForm({ ...form, monthId: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                {state.months.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.month}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-300">Topic</label>
              <input
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                placeholder="Arrays, Java OOP..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Video Link (URL)</label>
              <input
                value={form.videoLink}
                onChange={(e) => setForm({ ...form, videoLink: e.target.value })}
                placeholder="https://youtube.com/..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-slate-300">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-slate-300">Reflection (What did I learn or struggle with?)</label>
            <textarea
              rows={2}
              value={form.reflection}
              onChange={(e) => setForm({ ...form, reflection: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="btn-tactile rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-tactile rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500"
            >
              {editing ? 'Save Changes' : 'Create Session'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
