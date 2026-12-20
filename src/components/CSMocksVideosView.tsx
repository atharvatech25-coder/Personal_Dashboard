import { motion } from 'motion/react';
import { CheckCircle2, ExternalLink, Plus, Trash2, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useRoadmap } from '../hooks/useRoadmapStore';
import type {
  CSSubject,
  CSStatus,
  ConfidenceLevel,
  CSTopic,
  MockInterview,
  MockStatus,
  MockType,
  MockWeakArea,
  VideoItem,
} from '../types/roadmap';
import { todayISO } from '../utils/helpers';
import { Badge, EASE_OUT, ModalShell, statusTone } from './MotionPrimitives';

const CS_SUBJECTS: CSSubject[] = ['DBMS', 'Operating Systems', 'Computer Networks', 'OOP', 'System Design'];
const CS_STATUSES: CSStatus[] = ['Not Started', 'Learning', 'Revised', 'Confident'];
const CONF_LEVELS: ConfidenceLevel[] = ['Low', 'Medium', 'High'];

export function CSFundamentalsView() {
  const { state, addCsTopic, updateCsTopic, deleteCsTopic } = useRoadmap();
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<Omit<CSTopic, 'id'>>({
    topic: '',
    subject: 'DBMS',
    status: 'Not Started',
    confidence: 'Low',
    resourceLink: '',
    videoLink: '',
    lastRevised: '',
    nextRevision: '',
    notes: '',
  });

  const filtered = useMemo(
    () => state.csTopics.filter((c) => subjectFilter === 'All' || c.subject === subjectFilter),
    [state.csTopics, subjectFilter]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.topic.trim()) return;
    addCsTopic(form);
    setModalOpen(false);
    setForm({ ...form, topic: '', notes: '', resourceLink: '', videoLink: '' });
  };

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">🧠 CS Fundamentals Tracker</h2>
          <p className="text-xs text-slate-400">DBMS, OS, Computer Networks, OOP &amp; System Design revision loop.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add CS Topic
        </button>
      </div>

      <div className="glass-panel flex flex-wrap gap-1.5 rounded-2xl p-3">
        {['All', ...CS_SUBJECTS].map((sub) => (
          <button
            key={sub}
            type="button"
            onClick={() => setSubjectFilter(sub)}
            className={`btn-tactile relative rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
              subjectFilter === sub ? 'text-white' : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {subjectFilter === sub && (
              <motion.div
                layoutId="cs-subject-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-blue-600 shadow-sm shadow-blue-600/30"
              />
            )}
            <span className="relative z-10">{sub}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((c) => (
          <motion.div
            layout
            key={c.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="glass-panel card-hover rounded-2xl p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="purple">{c.subject}</Badge>
                  <Badge tone={statusTone(c.confidence)}>Confidence: {c.confidence}</Badge>
                </div>
                <h3 className="mt-2 text-sm font-bold text-white">{c.topic}</h3>
              </div>
              <button
                type="button"
                onClick={() => deleteCsTopic(c.id)}
                className="text-slate-500 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {c.notes && <p className="mt-2 text-xs text-slate-300">{c.notes}</p>}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-2">
                <select
                  value={c.status}
                  onChange={(e) => updateCsTopic(c.id, { status: e.target.value as CSStatus, lastRevised: todayISO() })}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  {CS_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={c.confidence}
                  onChange={(e) => updateCsTopic(c.id, { confidence: e.target.value as ConfidenceLevel })}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  {CONF_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 text-xs">
                {c.resourceLink && (
                  <a href={c.resourceLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-300 hover:underline">
                    Notes <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {c.videoLink && (
                  <a href={c.videoLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-300 hover:underline">
                    <Video className="h-3 w-3" /> Video
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <ModalShell open={modalOpen} onClose={() => setModalOpen(false)} title="Add CS Fundamentals Topic">
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Topic *</label>
            <input
              required
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-300">Subject</label>
              <select
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value as CSSubject })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                {CS_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Video Link</label>
              <input
                value={form.videoLink}
                onChange={(e) => setForm({ ...form, videoLink: e.target.value })}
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
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300">
              Cancel
            </button>
            <button type="submit" className="btn-tactile rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white">
              Save Topic
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}

const MOCK_TYPES: MockType[] = ['DSA', 'System Design', 'Behavioral', 'Full Loop'];
const WEAK_AREAS: MockWeakArea[] = ['Arrays', 'Graphs', 'DP', 'Communication', 'Speed', 'SQL', 'OOP'];
const MOCK_STATUSES: MockStatus[] = ['Scheduled', 'Completed', 'Cancelled'];

export function MockInterviewsView() {
  const { state, addMockInterview, updateMockInterview, deleteMockInterview } = useRoadmap();
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<Omit<MockInterview, 'id'>>({
    mockName: '',
    date: todayISO(),
    type: 'DSA',
    platform: 'Pramp',
    interviewer: '',
    problemsAsked: '',
    feedback: '',
    weakAreas: ['Communication'],
    actionItems: '',
    status: 'Scheduled',
  });

  const toggleWeak = (area: MockWeakArea) => {
    setForm((prev) => ({
      ...prev,
      weakAreas: prev.weakAreas.includes(area) ? prev.weakAreas.filter((a) => a !== area) : [...prev.weakAreas, area],
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.mockName.trim()) return;
    addMockInterview(form);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">🎙️ Mock Interview Tracker</h2>
          <p className="text-xs text-slate-400">Log problems asked, feedback, weak areas, and concrete action items.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Log Mock
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {state.mockInterviews.map((mk) => (
          <motion.div layout key={mk.id} className="glass-panel card-hover rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="blue">{mk.type}</Badge>
                  <Badge tone={statusTone(mk.status)}>{mk.status}</Badge>
                  <span className="font-mono-num text-xs text-slate-400">{mk.date}</span>
                </div>
                <h3 className="mt-2 text-sm font-bold text-white">{mk.mockName}</h3>
                <p className="text-xs text-slate-400">
                  {mk.platform} {mk.interviewer ? `· ${mk.interviewer}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => deleteMockInterview(mk.id)} className="text-slate-500 hover:text-rose-300">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {mk.problemsAsked && (
              <p className="mt-2 text-xs text-slate-200">
                <span className="font-semibold text-blue-300">Problems:</span> {mk.problemsAsked}
              </p>
            )}
            {mk.feedback && (
              <p className="mt-1 text-xs text-slate-300">
                <span className="font-semibold text-orange-300">Feedback:</span> {mk.feedback}
              </p>
            )}
            {mk.actionItems && (
              <p className="mt-1 text-xs text-emerald-300">
                <span className="font-semibold">Action Items:</span> {mk.actionItems}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <div className="flex flex-wrap gap-1">
                {mk.weakAreas.map((w) => (
                  <Badge key={w} tone="red">
                    {w}
                  </Badge>
                ))}
              </div>
              <select
                value={mk.status}
                onChange={(e) => updateMockInterview(mk.id, { status: e.target.value as MockStatus })}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
              >
                {MOCK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </motion.div>
        ))}
      </div>

      <ModalShell open={modalOpen} onClose={() => setModalOpen(false)} title="Log Mock Interview">
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Mock Name *</label>
            <input
              required
              value={form.mockName}
              onChange={(e) => setForm({ ...form, mockName: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-slate-300">Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as MockType })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              >
                {MOCK_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Platform</label>
              <input
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Weak Areas</label>
            <div className="flex flex-wrap gap-1.5">
              {WEAK_AREAS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => toggleWeak(w)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] ${
                    form.weakAreas.includes(w)
                      ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Problems Asked</label>
            <input
              value={form.problemsAsked}
              onChange={(e) => setForm({ ...form, problemsAsked: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Action Items</label>
            <textarea
              rows={2}
              value={form.actionItems}
              onChange={(e) => setForm({ ...form, actionItems: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300">
              Cancel
            </button>
            <button type="submit" className="btn-tactile rounded-xl bg-orange-600 px-4 py-2 font-semibold text-white">
              Save Mock
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}

export function VideoLibraryView() {
  const { state, addVideo, updateVideo, deleteVideo, updateSession } = useRoadmap();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<VideoItem, 'id'>>({
    videoTitle: '',
    topic: '',
    videoUrl: '',
    channel: '',
    duration: 20,
    watched: false,
    dateWatched: '',
    keyTakeaways: '',
    timestampNotes: '',
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.videoTitle.trim()) return;
    addVideo(form);
    setModalOpen(false);
    setForm({
      videoTitle: '',
      topic: '',
      videoUrl: '',
      channel: '',
      duration: 20,
      watched: false,
      dateWatched: '',
      keyTakeaways: '',
      timestampNotes: '',
    });
  };

  const sessionVideos = state.sessions.filter((s) => Boolean(s.videoLink));
  const dsaVideos = state.dsaProblems.filter((d) => Boolean(d.videoLink));
  const csVideos = state.csTopics.filter((c) => Boolean(c.videoLink));

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">🎥 Video Library</h2>
          <p className="text-xs text-slate-400">
            Unified gallery aggregating Video Library + every Video Link from Sessions, DSA, and CS Fundamentals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add Video
        </button>
      </div>

      {/* Dedicated Video Library Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {state.videos.map((v) => (
          <motion.div layout key={v.id} className="glass-panel card-hover flex flex-col justify-between rounded-2xl p-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <Badge tone={v.watched ? 'green' : 'gray'}>{v.watched ? 'Watched' : 'To Watch'}</Badge>
                <button type="button" onClick={() => deleteVideo(v.id)} className="text-slate-500 hover:text-rose-300">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <h3 className="mt-2.5 text-sm font-bold text-white">{v.videoTitle}</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {v.topic} · {v.channel || 'YouTube'} · {v.duration}m
              </p>
              {v.keyTakeaways && <p className="mt-2 text-xs text-slate-300">{v.keyTakeaways}</p>}
              {v.timestampNotes && <p className="mt-1.5 font-mono-num text-[11px] text-blue-300">{v.timestampNotes}</p>}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
              <button
                type="button"
                onClick={() => updateVideo(v.id, { watched: !v.watched })}
                className={`btn-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                  v.watched ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> {v.watched ? `Watched ${v.dateWatched || ''}` : 'Mark Watched'}
              </button>
              {v.videoUrl && (
                <a href={v.videoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-300 hover:underline">
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Auto-aggregated Video Links from other trackers */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5">
        <h3 className="mb-3 text-sm font-bold text-white">🔗 Linked Videos Across Other Trackers</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sessionVideos.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-800 bg-slate-900/65 p-3 text-xs">
              <div className="flex items-center justify-between">
                <Badge tone="purple">Session</Badge>
                <button
                  type="button"
                  onClick={() => updateSession(s.id, { videoWatched: !s.videoWatched })}
                  className="text-[11px] text-emerald-300 hover:underline"
                >
                  {s.videoWatched ? '✓ Watched' : 'Mark Watched'}
                </button>
              </div>
              <p className="mt-1.5 font-semibold text-white">{s.sessionName}</p>
              <a href={s.videoLink} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-blue-300 hover:underline">
                Watch Video <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))}
          {dsaVideos.map((d) => (
            <div key={d.id} className="rounded-xl border border-slate-800 bg-slate-900/65 p-3 text-xs">
              <Badge tone="blue">DSA · {d.topic}</Badge>
              <p className="mt-1.5 font-semibold text-white">{d.problemName}</p>
              <a href={d.videoLink} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-blue-300 hover:underline">
                Watch Explanation <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))}
          {csVideos.map((c) => (
            <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-900/65 p-3 text-xs">
              <Badge tone="orange">CS · {c.subject}</Badge>
              <p className="mt-1.5 font-semibold text-white">{c.topic}</p>
              <a href={c.videoLink} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-blue-300 hover:underline">
                Watch Lecture <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))}
        </div>
      </div>

      <ModalShell open={modalOpen} onClose={() => setModalOpen(false)} title="Add Video to Library">
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Video Title *</label>
            <input
              required
              value={form.videoTitle}
              onChange={(e) => setForm({ ...form, videoTitle: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-300">Topic</label>
              <input
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Channel</label>
              <input
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-slate-300">Video URL</label>
              <input
                value={form.videoUrl}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Duration (m)</label>
              <input
                type="number"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Key Takeaways</label>
            <textarea
              rows={2}
              value={form.keyTakeaways}
              onChange={(e) => setForm({ ...form, keyTakeaways: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300">
              Cancel
            </button>
            <button type="submit" className="btn-tactile rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white">
              Save Video
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
