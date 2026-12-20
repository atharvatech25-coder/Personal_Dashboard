import { motion } from 'motion/react';
import { Calendar, Copy, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useRoadmap } from '../hooks/useRoadmapStore';
import type {
  ApplicationItem,
  ApplicationSource,
  ApplicationStatus,
  ProjectItem,
  ProjectStack,
  ProjectStatus,
} from '../types/roadmap';
import { addDaysISO, daysUntil, formatDayLabel, isWithinNextDays, todayISO } from '../utils/helpers';
import { Badge, EASE_OUT, ModalShell, ProgressBar, statusTone } from './MotionPrimitives';

const PROJECT_STACKS: ProjectStack[] = [
  'Java',
  'Spring Boot',
  'Python',
  'FastAPI',
  'JavaScript',
  'React',
  'TypeScript',
  'SQL',
  'PostgreSQL',
];
const PROJECT_STATUSES: ProjectStatus[] = ['Idea', 'In Progress', 'Blocked', 'Deployed', 'Abandoned'];

export function ProjectsView() {
  const { state, addProject, updateProject, deleteProject } = useRoadmap();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<ProjectItem, 'id'>>({
    projectName: '',
    stack: ['Java', 'Spring Boot', 'React'],
    description: '',
    status: 'Idea',
    percentComplete: 0,
    startDate: todayISO(),
    deadline: addDaysISO(todayISO(), 45),
    githubRepo: '',
    liveDemo: '',
    videoWalkthrough: '',
    keyFeatures: '',
    whatILearned: '',
    resumeBullet: '',
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.projectName.trim()) return;
    addProject(form);
    setModalOpen(false);
  };

  const toggleStack = (tech: ProjectStack) => {
    setForm((prev) => ({
      ...prev,
      stack: prev.stack.includes(tech) ? prev.stack.filter((t) => t !== tech) : [...prev.stack, tech],
    }));
  };

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">🛠️ Project Tracker</h2>
          <p className="text-xs text-slate-400">Ship portfolio-grade projects with live demos and resume bullets.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" /> New Project
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {state.projects.map((p) => (
          <motion.div
            layout
            key={p.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="glass-panel card-hover rounded-2xl p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">{p.projectName}</h3>
                <p className="mt-1 text-xs text-slate-300">{p.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={p.status}
                  aria-label={`${p.projectName} status`}
                  onChange={(e) => updateProject(p.id, { status: e.target.value as ProjectStatus })}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                >
                  {PROJECT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => deleteProject(p.id)}
                  className="btn-tactile rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.stack.map((tech) => (
                <Badge key={tech} tone="purple">
                  {tech}
                </Badge>
              ))}
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-800 bg-slate-900/65 p-3">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">
                  {p.startDate} → {p.deadline} ({daysUntil(p.deadline)} days left)
                </span>
                <span className="font-mono-num font-bold text-emerald-300">{p.percentComplete}%</span>
              </div>
              <ProgressBar percent={p.percentComplete} color="green" height="h-2" showShimmer />
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={p.percentComplete}
                onChange={(e) => updateProject(p.id, { percentComplete: Number(e.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-emerald-400"
              />
            </div>

            {p.keyFeatures && (
              <p className="mt-3 text-xs text-slate-300">
                <span className="font-semibold text-emerald-300">Features:</span> {p.keyFeatures}
              </p>
            )}

            {p.resumeBullet && (
              <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-300">
                <div>
                  <span className="font-semibold text-white">Resume Bullet: </span>
                  {p.resumeBullet}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(p.resumeBullet);
                    toast.success('Resume bullet copied!');
                  }}
                  className="btn-tactile shrink-0 rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
                  title="Copy resume bullet"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-3 text-xs">
              {p.githubRepo && (
                <a href={p.githubRepo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-300 hover:underline">
                  GitHub Repo <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {p.liveDemo && (
                <a href={p.liveDemo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-300 hover:underline">
                  Live Demo <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {p.videoWalkthrough && (
                <a href={p.videoWalkthrough} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-purple-300 hover:underline">
                  Walkthrough <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      <ModalShell open={modalOpen} onClose={() => setModalOpen(false)} title="Add Portfolio Project">
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Project Name *</label>
            <input
              required
              value={form.projectName}
              onChange={(e) => setForm({ ...form, projectName: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Stack</label>
            <div className="flex flex-wrap gap-1.5">
              {PROJECT_STACKS.map((tech) => {
                const active = form.stack.includes(tech);
                return (
                  <button
                    key={tech}
                    type="button"
                    onClick={() => toggleStack(tech)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] ${
                      active ? 'border-purple-400 bg-purple-500/25 text-purple-200' : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {tech}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-300">Start Date</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Deadline</label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Resume Bullet</label>
            <input
              value={form.resumeBullet}
              onChange={(e) => setForm({ ...form, resumeBullet: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300">
              Cancel
            </button>
            <button type="submit" className="btn-tactile rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white">
              Add Project
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}

const APP_SOURCES: ApplicationSource[] = ['LinkedIn', 'Wellfound', 'Internshala', 'Referral', 'Company Site', 'Other'];
const APP_STATUSES: ApplicationStatus[] = ['Applied', 'OA Scheduled', 'Interview', 'Offer', 'Rejected', 'Ghosted'];

export function ApplicationsView() {
  const { state, addApplication, updateApplication, deleteApplication } = useRoadmap();
  const [view, setView] = useState<'board' | 'calendar' | 'followup'>('board');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<Omit<ApplicationItem, 'id'>>({
    company: '',
    role: 'Software Engineer Intern',
    location: 'Remote',
    source: 'Wellfound',
    dateApplied: todayISO(),
    status: 'Applied',
    nextFollowUp: addDaysISO(todayISO(), 7),
    jobLink: '',
    resumeVersion: 'SWE-Java-React-v1.pdf',
    contactPerson: '',
    notes: '',
    reminderDate: addDaysISO(todayISO(), 7),
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company.trim()) return;
    addApplication(form);
    setModalOpen(false);
    setForm({ ...form, company: '', jobLink: '', contactPerson: '', notes: '' });
  };

  const list = useMemo(() => {
    if (view === 'followup') return state.applications.filter((a) => isWithinNextDays(a.nextFollowUp, 7));
    return [...state.applications].sort((a, b) => a.nextFollowUp.localeCompare(b.nextFollowUp));
  }, [state.applications, view]);

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">💼 Application Tracker</h2>
          <p className="text-xs text-slate-400">
            Reminder Date is automatically set 7 days after Date Applied for timely follow-ups.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-orange-600/25 hover:bg-orange-500"
        >
          <Plus className="h-4 w-4" /> Log Application
        </button>
      </div>

      <div className="glass-panel flex flex-wrap gap-1.5 rounded-2xl p-3">
        {(
          [
            ['board', 'Pipeline Board'],
            ['calendar', 'By Next Follow-Up'],
            ['followup', 'Follow Up This Week'],
          ] as ['board' | 'calendar' | 'followup', string][]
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
                layoutId="apps-view-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-orange-600 shadow-sm shadow-orange-600/30"
              />
            )}
            <span className="relative z-10">{label}</span>
          </button>
        ))}
      </div>

      {view === 'board' ? (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {APP_STATUSES.map((st) => {
            const col = state.applications.filter((a) => a.status === st);
            return (
              <div key={st} className="glass-panel min-w-[235px] flex-1 rounded-2xl p-3">
                <div className="mb-3 flex items-center justify-between">
                  <Badge tone={statusTone(st)}>{st}</Badge>
                  <span className="font-mono-num text-xs text-slate-400">{col.length}</span>
                </div>
                <div className="space-y-2.5">
                  {col.map((app) => (
                    <motion.div layout key={app.id} className="card-hover rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white">{app.company}</div>
                          <div className="text-[11px] text-slate-300">{app.role}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteApplication(app.id)}
                          className="text-slate-500 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 space-y-1 text-[11px] text-slate-400">
                        <div>Applied: {app.dateApplied}</div>
                        <div className="text-orange-300">Follow-up: {app.nextFollowUp}</div>
                      </div>
                      <select
                        value={app.status}
                        aria-label={`${app.company} status`}
                        onChange={(e) => updateApplication(app.id, { status: e.target.value as ApplicationStatus })}
                        className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-white"
                      >
                        {APP_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel divide-y divide-slate-800/80 rounded-2xl">
          {list.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">No applications in this view.</div>
          ) : (
            list.map((app) => (
              <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{app.company}</span>
                    <Badge tone={statusTone(app.status)}>{app.status}</Badge>
                    <Badge tone="gray">{app.source}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {app.role} · {app.location}
                  </p>
                  <p className="mt-0.5 flex items-center gap-2 text-[11px] text-orange-300">
                    <Calendar className="h-3 w-3" /> Next Follow-Up: {formatDayLabel(app.nextFollowUp)} · Reminder: {app.reminderDate}
                  </p>
                </div>
                <select
                  value={app.status}
                  onChange={(e) => updateApplication(app.id, { status: e.target.value as ApplicationStatus })}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                >
                  {APP_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
      )}

      <ModalShell open={modalOpen} onClose={() => setModalOpen(false)} title="Log Job / Internship Application">
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-300">Company *</label>
              <input
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Role</label>
              <input
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-slate-300">Source</label>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value as ApplicationSource })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              >
                {APP_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Date Applied</label>
              <input
                type="date"
                value={form.dateApplied}
                onChange={(e) => {
                  const next = addDaysISO(e.target.value, 7);
                  setForm({ ...form, dateApplied: e.target.value, nextFollowUp: next, reminderDate: next });
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Next Follow-Up</label>
              <input
                type="date"
                value={form.nextFollowUp}
                onChange={(e) => setForm({ ...form, nextFollowUp: e.target.value, reminderDate: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-300">Job Link</label>
              <input
                value={form.jobLink}
                onChange={(e) => setForm({ ...form, jobLink: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Resume Version</label>
              <input
                value={form.resumeVersion}
                onChange={(e) => setForm({ ...form, resumeVersion: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300">
              Cancel
            </button>
            <button type="submit" className="btn-tactile rounded-xl bg-orange-600 px-4 py-2 font-semibold text-white">
              Save Application
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
