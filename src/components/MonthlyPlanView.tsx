import { motion } from 'motion/react';
import { Archive, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { useRoadmap } from '../hooks/useRoadmapStore';
import type { MonthStatus } from '../types/roadmap';
import { pct } from '../utils/helpers';
import { Badge, EASE_OUT, ProgressBar, statusTone } from './MotionPrimitives';

export function MonthlyPlanView() {
  const { state, updateMonth } = useRoadmap();
  const [showArchived, setShowArchived] = useState(false);

  const activeMonths = state.months.filter((m) => m.status !== 'Complete');
  const archivedMonths = state.months.filter((m) => m.status === 'Complete');

  const renderMonthCard = (m: (typeof state.months)[number]) => {
    const monthSessions = state.sessions.filter((s) => s.monthId === m.id);
    const doneSessions = monthSessions.filter((s) => s.status === 'Done').length;
    const sessionProgress = pct(doneSessions, monthSessions.length);

    const solvedDsa = state.dsaProblems.filter((d) => d.monthId === m.id && d.status === 'Solved').length;
    const dsaProgress = pct(solvedDsa, m.dsaTarget);

    return (
      <motion.div
        key={m.id}
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: EASE_OUT }}
        className="glass-panel card-hover rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-num rounded-lg bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-300">
                M{m.monthNumber}
              </span>
              <h3 className="text-base font-bold text-white">{m.month}</h3>
              <Badge tone={statusTone(m.status)}>{m.status}</Badge>
            </div>
            <p className="mt-1.5 text-sm text-blue-200">{m.mainDsaFocus}</p>
          </div>

          <select
            value={m.status}
            aria-label={`${m.month} status`}
            onChange={(e) => updateMonth(m.id, { status: e.target.value as MonthStatus })}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white outline-none focus:border-blue-500"
          >
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="Complete">Complete</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {m.languageFocus.map((lang) => (
            <Badge key={lang} tone="purple">
              {lang}
            </Badge>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-400">Sessions Progress</span>
              <span className="font-mono-num font-semibold text-purple-300">
                {doneSessions}/{monthSessions.length} ({sessionProgress}%)
              </span>
            </div>
            <ProgressBar percent={sessionProgress} color="purple" height="h-2" />
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-400">DSA Target</span>
              <span className="font-mono-num font-semibold text-blue-300">
                {solvedDsa}/{m.dsaTarget} ({dsaProgress}%)
              </span>
            </div>
            <ProgressBar percent={dsaProgress} color="blue" height="h-2" />
          </div>
        </div>

        <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
            <div className="font-semibold text-emerald-300">Project Milestone</div>
            <p className="mt-1 text-slate-300">{m.projectMilestone}</p>
          </div>
          <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-3">
            <div className="font-semibold text-orange-300">Career Milestone</div>
            <p className="mt-1 text-slate-300">{m.careerMilestone}</p>
          </div>
        </div>

        <div className="mt-3">
          <textarea
            value={m.notes}
            onChange={(e) => updateMonth(m.id, { notes: e.target.value })}
            rows={2}
            placeholder="Month notes..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-300 placeholder-slate-500 outline-none focus:border-blue-500"
          />
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">🗓️ 8-Month Roadmap (Jan–Aug 2027)</h2>
          <p className="text-xs text-slate-400">
            Progress auto-calculates from completed sessions and solved DSA problems linked to each month.
          </p>
        </div>
        {archivedMonths.length > 0 && (
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200"
          >
            <Archive className="h-3.5 w-3.5 text-emerald-400" />
            Archived Months ({archivedMonths.length})
            {showArchived ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">{activeMonths.map(renderMonthCard)}</div>

      {showArchived && archivedMonths.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-semibold text-emerald-300">📦 Archived Completed Months</h3>
          <div className="grid gap-4 lg:grid-cols-2">{archivedMonths.map(renderMonthCard)}</div>
        </div>
      )}
    </div>
  );
}
