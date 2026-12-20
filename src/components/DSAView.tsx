import { motion } from 'motion/react';
import { CheckCircle2, ExternalLink, Plus, Search, Trash2, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useRoadmap } from '../hooks/useRoadmapStore';
import type { DSADifficulty, DSAPlatform, DSAProblem, DSAStatus, DSATopic } from '../types/roadmap';
import { todayISO } from '../utils/helpers';
import { Badge, EASE_OUT, ModalShell, statusTone } from './MotionPrimitives';

type DsaViewMode = 'difficulty' | 'topic' | 'revision' | 'revisitToday';

const PLATFORMS: DSAPlatform[] = ['LeetCode', 'GeeksforGeeks', 'Codeforces', 'HackerRank', 'Other'];
const TOPICS: DSATopic[] = [
  'Arrays',
  'Strings',
  'Hashing',
  'Two Pointers',
  'Sliding Window',
  'Binary Search',
  'Linked List',
  'Stack',
  'Queue',
  'Trees',
  'Graphs',
  'Recursion',
  'Backtracking',
  'DP',
  'Greedy',
  'Heap',
];
const DIFFS: DSADifficulty[] = ['Easy', 'Medium', 'Hard'];
const STATUSES: DSAStatus[] = ['Not Started', 'Attempted', 'Solved', 'Needs Revision'];

export function DSAView({
  externalOpenNew,
  onExternalClose,
}: {
  externalOpenNew?: boolean;
  onExternalClose?: () => void;
}) {
  const { state, addDsaProblem, updateDsaProblem, deleteDsaProblem } = useRoadmap();
  const [view, setView] = useState<DsaViewMode>('topic');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DSAProblem | null>(null);

  const isModalVisible = modalOpen || Boolean(externalOpenNew);

  const [form, setForm] = useState<Omit<DSAProblem, 'id'>>({
    problemName: '',
    platform: 'LeetCode',
    topic: 'Arrays',
    difficulty: 'Easy',
    status: 'Not Started',
    attempts: 1,
    dateSolved: '',
    revisitDate: '',
    timeTaken: 20,
    solutionLink: '',
    videoLink: '',
    keyInsight: '',
    monthId: 'm1',
  });

  const openNew = () => {
    setEditing(null);
    setForm({
      problemName: '',
      platform: 'LeetCode',
      topic: 'Arrays',
      difficulty: 'Easy',
      status: 'Not Started',
      attempts: 1,
      dateSolved: '',
      revisitDate: '',
      timeTaken: 20,
      solutionLink: '',
      videoLink: '',
      keyInsight: '',
      monthId: 'm1',
    });
    setModalOpen(true);
  };

  const openEdit = (p: DSAProblem) => {
    setEditing(p);
    const { id: _id, ...rest } = p;
    setForm(rest);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    onExternalClose?.();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.problemName.trim()) return;
    if (editing) {
      updateDsaProblem(editing.id, form);
    } else {
      addDsaProblem(form);
    }
    closeModal();
  };

  const filtered = useMemo(() => {
    const today = todayISO();
    const q = search.trim().toLowerCase();
    return state.dsaProblems.filter((p) => {
      if (view === 'revision' && p.status !== 'Needs Revision') return false;
      if (view === 'revisitToday' && p.revisitDate !== today) return false;
      if (!q) return true;
      return (
        p.problemName.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q) ||
        p.keyInsight.toLowerCase().includes(q)
      );
    });
  }, [state.dsaProblems, view, search]);

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">🧩 DSA Problem Tracker</h2>
          <p className="text-xs text-slate-400">
            Track problem patterns, key insights, revisit dates, and earn +25/+40/+60 XP on Easy/Medium/Hard solves.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" /> Add Problem
        </button>
      </div>

      <div className="glass-panel flex flex-col justify-between gap-3 rounded-2xl p-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['topic', 'By Topic'],
              ['difficulty', 'By Difficulty'],
              ['revision', 'Needs Revision'],
              ['revisitToday', 'Revisit Today'],
            ] as [DsaViewMode, string][]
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
                  layoutId="dsa-view-pill"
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
            placeholder="Search problem or insight..."
            className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 py-1.5 pr-3 pl-8 text-xs text-white placeholder-slate-500 outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {view === 'difficulty' ? (
        <div className="grid gap-4 md:grid-cols-3">
          {DIFFS.map((diff) => {
            const list = filtered.filter((p) => p.difficulty === diff);
            return (
              <div key={diff} className="glass-panel rounded-2xl p-3.5">
                <div className="mb-3 flex items-center justify-between">
                  <Badge tone={statusTone(diff)}>{diff}</Badge>
                  <span className="font-mono-num text-xs text-slate-400">{list.length}</span>
                </div>
                <div className="space-y-2.5">
                  {list.map((p) => (
                    <motion.div
                      layout
                      key={p.id}
                      onClick={() => openEdit(p)}
                      className="card-hover cursor-pointer rounded-xl border border-slate-800 bg-slate-900/75 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{p.problemName}</span>
                        <Badge tone={statusTone(p.status)}>{p.status}</Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                        <span>{p.topic}</span>
                        <span>• {p.platform}</span>
                        {p.timeTaken > 0 && <span>• {p.timeTaken}m</span>}
                      </div>
                      {p.keyInsight && <p className="mt-2 line-clamp-2 text-[11px] text-slate-300">{p.keyInsight}</p>}
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel divide-y divide-slate-800/80 overflow-hidden rounded-2xl">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">No problems match this filter.</div>
          ) : (
            filtered.map((p) => (
              <motion.div
                layout
                key={p.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="flex flex-col justify-between gap-3 p-4 hover:bg-slate-900/45 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="text-left text-sm font-semibold text-white hover:text-blue-300"
                    >
                      {p.problemName}
                    </button>
                    <Badge tone="blue">{p.topic}</Badge>
                    <Badge tone={statusTone(p.difficulty)}>{p.difficulty}</Badge>
                    <Badge tone="gray">{p.platform}</Badge>
                  </div>
                  {p.keyInsight && <p className="text-xs text-slate-300">{p.keyInsight}</p>}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span>Attempts: {p.attempts}</span>
                    {p.timeTaken > 0 && <span>Time: {p.timeTaken}m</span>}
                    {p.revisitDate && <span>Revisit: {p.revisitDate}</span>}
                    {p.solutionLink && (
                      <a
                        href={p.solutionLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-300 hover:underline"
                      >
                        Problem <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {p.videoLink && (
                      <a
                        href={p.videoLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                      >
                        <Video className="h-3 w-3" /> Video
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={p.status}
                    aria-label={`${p.problemName} status`}
                    onChange={(e) => updateDsaProblem(p.id, { status: e.target.value as DSAStatus })}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {p.status !== 'Solved' && (
                    <button
                      type="button"
                      onClick={() => updateDsaProblem(p.id, { status: 'Solved', dateSolved: todayISO() })}
                      className="btn-tactile rounded-lg bg-emerald-500/20 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                      title="Mark Solved"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteDsaProblem(p.id)}
                    className="btn-tactile rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      <ModalShell
        open={isModalVisible}
        onClose={closeModal}
        title={editing ? 'Edit DSA Problem' : 'Log DSA Problem'}
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Problem Name *</label>
            <input
              required
              value={form.problemName}
              onChange={(e) => setForm({ ...form, problemName: e.target.value })}
              placeholder="e.g., Longest Substring Without Repeating Characters"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-slate-300">Platform</label>
              <select
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value as DSAPlatform })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              >
                {PLATFORMS.map((pl) => (
                  <option key={pl} value={pl}>
                    {pl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Topic</label>
              <select
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value as DSATopic })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Difficulty</label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value as DSADifficulty })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              >
                {DIFFS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as DSAStatus })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-slate-300">Month</label>
              <select
                value={form.monthId}
                onChange={(e) => setForm({ ...form, monthId: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              >
                {state.months.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.month}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Attempts</label>
              <input
                type="number"
                min={0}
                value={form.attempts}
                onChange={(e) => setForm({ ...form, attempts: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Time (min)</label>
              <input
                type="number"
                min={0}
                value={form.timeTaken}
                onChange={(e) => setForm({ ...form, timeTaken: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Revisit Date</label>
              <input
                type="date"
                value={form.revisitDate}
                onChange={(e) => setForm({ ...form, revisitDate: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-300">Solution Link</label>
              <input
                value={form.solutionLink}
                onChange={(e) => setForm({ ...form, solutionLink: e.target.value })}
                placeholder="https://leetcode.com/..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Video Link</label>
              <input
                value={form.videoLink}
                onChange={(e) => setForm({ ...form, videoLink: e.target.value })}
                placeholder="https://youtube.com/..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-slate-300">Key Insight</label>
            <textarea
              rows={2}
              value={form.keyInsight}
              onChange={(e) => setForm({ ...form, keyInsight: e.target.value })}
              placeholder="Core pattern, invariant, or edge case..."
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
              {editing ? 'Save Problem' : 'Add Problem'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
