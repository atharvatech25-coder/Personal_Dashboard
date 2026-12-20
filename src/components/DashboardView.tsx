import { motion } from 'motion/react';
import {
  Bell,
  BellRing,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Flame,
  FolderGit2,
  Play,
  Plus,
  Sparkles,
  Target,
  Video,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useRoadmap } from '../hooks/useRoadmapStore';
import type { TabId } from '../types/roadmap';
import {
  addDaysISO,
  daysUntil,
  formatDateTimeReadable,
  formatDayLabel,
  getCategoryColor,
  getCountdownParts,
  getLevelFromXP,
  isWithinNextDays,
  pct,
  todayISO,
} from '../utils/helpers';
import {
  AnimatedNumber,
  Badge,
  EASE_OUT,
  FlipDigit,
  ProgressBar,
  ProgressRing,
  PulseBeacon,
  SpotlightCard,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  statusTone,
} from './MotionPrimitives';

export function DashboardView({
  onNavigate,
  onOpenNewSession,
  onOpenNewDsa,
  onOpenMobileAlerts,
}: {
  onNavigate: (tab: TabId) => void;
  onOpenNewSession: () => void;
  onOpenNewDsa: () => void;
  onOpenMobileAlerts: () => void;
}) {
  const {
    state,
    startFocusForSession,
    updateSession,
    updateWeeklyReview,
    updateProject,
  } = useRoadmap();

  const [countdown, setCountdown] = useState(() => getCountdownParts());
  const [showStartGuide, setShowStartGuide] = useState(true);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getCountdownParts()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const today = todayISO();
  const levelInfo = getLevelFromXP(state.xp);

  // Overall roadmap progress = weighted blend of Sessions Done + DSA Target + Projects
  const doneSessionsCount = state.sessions.filter((s) => s.status === 'Done').length;
  const totalSessionsCount = state.sessions.length;
  const sessionPct = pct(doneSessionsCount, totalSessionsCount);

  const solvedProblems = useMemo(
    () => state.dsaProblems.filter((p) => p.status === 'Solved'),
    [state.dsaProblems]
  );
  const totalDsaTarget = useMemo(
    () => state.months.reduce((acc, m) => acc + m.dsaTarget, 0),
    [state.months]
  );
  const dsaPct = pct(solvedProblems.length, totalDsaTarget);

  const avgProjectPct = useMemo(() => {
    if (!state.projects.length) return 0;
    return Math.round(state.projects.reduce((sum, p) => sum + p.percentComplete, 0) / state.projects.length);
  }, [state.projects]);

  const overallCompletion = Math.round(sessionPct * 0.4 + dsaPct * 0.4 + avgProjectPct * 0.2);

  // Section A: Today's Sessions
  const todaysSessions = useMemo(
    () =>
      state.sessions
        .filter((s) => s.date === today)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [state.sessions, today]
  );

  // Section B: This Week (within 7 days, grouped by Day)
  const thisWeekGrouped = useMemo(() => {
    const upcoming = state.sessions
      .filter((s) => isWithinNextDays(s.date, 7))
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
    const map = new Map<string, typeof upcoming>();
    upcoming.forEach((s) => {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    });
    return Array.from(map.entries());
  }, [state.sessions]);

  // Section C: Upcoming Reminders
  const upcomingReminders = useMemo(
    () =>
      state.sessions
        .filter((s) => s.status !== 'Done' && s.reminderDate && s.reminderDate.slice(0, 10) >= today)
        .sort((a, b) => a.reminderDate.localeCompare(b.reminderDate))
        .slice(0, 6),
    [state.sessions, today]
  );

  // Section D: DSA Difficulty & Topic Progress
  const easySolved = solvedProblems.filter((p) => p.difficulty === 'Easy').length;
  const medSolved = solvedProblems.filter((p) => p.difficulty === 'Medium').length;
  const hardSolved = solvedProblems.filter((p) => p.difficulty === 'Hard').length;

  const topicBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; solved: number }>();
    state.dsaProblems.forEach((p) => {
      const cur = map.get(p.topic) ?? { total: 0, solved: 0 };
      cur.total += 1;
      if (p.status === 'Solved') cur.solved += 1;
      map.set(p.topic, cur);
    });
    return Array.from(map.entries());
  }, [state.dsaProblems]);

  // Section F: Application Pipeline counts + follow-ups
  const appCounts = useMemo(() => {
    const statuses = ['Applied', 'OA Scheduled', 'Interview', 'Offer', 'Rejected'] as const;
    return statuses.map((st) => ({
      status: st,
      count: state.applications.filter((a) => a.status === st).length,
    }));
  }, [state.applications]);

  const followUpsThisWeek = useMemo(
    () => state.applications.filter((a) => isWithinNextDays(a.nextFollowUp, 7)),
    [state.applications]
  );

  // Section G: Unified Video Library preview
  const unifiedVideos = useMemo(() => {
    const items: { id: string; title: string; topic: string; url: string; dateWatched: string; status: string }[] =
      state.videos.map((v) => ({
        id: v.id,
        title: v.videoTitle,
        topic: v.topic,
        url: v.videoUrl,
        dateWatched: v.dateWatched,
        status: v.watched ? 'Watched' : 'To Watch',
      }));
    state.sessions.forEach((s) => {
      if (s.videoLink) {
        items.push({
          id: `sv-${s.id}`,
          title: s.sessionName,
          topic: s.topic || s.sessionType,
          url: s.videoLink,
          dateWatched: s.videoWatched ? s.date : '',
          status: s.videoWatched ? 'Watched' : 'To Watch',
        });
      }
    });
    return items.slice(0, 6);
  }, [state.videos, state.sessions]);

  // 10-week activity heatmap (70 days ending today)
  const heatmapDays = useMemo(() => {
    const activeSet = new Set(state.activityDates);
    const list: { date: string; active: boolean }[] = [];
    for (let i = 69; i >= 0; i--) {
      const d = addDaysISO(today, -i);
      list.push({ date: d, active: activeSet.has(d) });
    }
    return list;
  }, [state.activityDates, today]);

  const enableBrowserReminder = async (sessionId: string, title: string, reminderDate: string) => {
    updateSession(sessionId, { reminderSet: true });
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    toast.success(`Reminder enabled for "${title}" (${formatDateTimeReadable(reminderDate)})`);
  };

  const weeklyItems: { key: keyof typeof state.weeklyReview; label: string }[] = [
    { key: 'problemsSolved', label: 'Problems solved this week' },
    { key: 'topicsRevised', label: 'Topics revised' },
    { key: 'projectProgress', label: 'Project progress' },
    { key: 'applicationsSent', label: 'Applications sent' },
    { key: 'mockInterviewsDone', label: 'Mock interviews done' },
    { key: 'weakAreasRevisit', label: 'Weak areas to revisit' },
  ];

  const weeklyDoneCount = weeklyItems.filter((item) => Boolean(state.weeklyReview[item.key])).length;

  return (
    <div className="min-w-0 space-y-5 pb-10">
      {/* HERO: Mission + Live Countdown + Overall Progress + Gamified XP */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="glass-panel relative overflow-hidden rounded-2xl p-4 sm:p-6"
      >
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative grid gap-5 lg:grid-cols-12 lg:items-center">
          {/* Mission & Quick Actions */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">
                <Sparkles className="h-3 w-3" /> Jan–Aug 2027 Placement Engine
              </Badge>
              <Badge tone="orange">
                <Flame className="h-3 w-3" /> {state.streakDays}d Streak
              </Badge>
              <Badge tone="purple">
                <Zap className="h-3 w-3" /> Lv.{levelInfo.level} {levelInfo.title}
              </Badge>
            </div>

            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl lg:text-[28px]">
              🚀 8-Month Coding Roadmap Dashboard
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300">
              Become interview-ready for SWE internships &amp; full-time roles by{' '}
              <span className="font-semibold text-white">August 31, 2027</span> — mastering{' '}
              <span className="text-purple-300">Java</span>, <span className="text-purple-300">Python</span>,{' '}
              <span className="text-purple-300">JavaScript</span>, <span className="text-purple-300">React</span>,{' '}
              <span className="text-purple-300">SQL</span>, and <span className="text-blue-300">DSA</span>.
            </p>

            {/* XP Progress */}
            <div className="max-w-md space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  XP: <span className="font-mono-num font-semibold text-purple-300">{state.xp}</span>
                </span>
                <span className="font-mono-num text-slate-400">
                  {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} to Lv.{levelInfo.level + 1}
                </span>
              </div>
              <ProgressBar percent={levelInfo.progress} color="purple" height="h-1.5" showShimmer />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenNewSession}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" /> New Session
              </button>
              <button
                type="button"
                onClick={onOpenNewDsa}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border border-blue-400/30 bg-blue-500/15 px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-500/25"
              >
                <Plus className="h-3.5 w-3.5" /> Log DSA Problem
              </button>
              <button
                type="button"
                onClick={() => onNavigate('months')}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700/80"
              >
                8-Month Plan <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Countdown + Overall Completion Ring */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-2xl border border-slate-700/50 bg-slate-900/65 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-2 font-medium text-blue-300">
                  <PulseBeacon color="bg-blue-400" /> Countdown to Aug 31, 2027
                </span>
                <Target className="h-4 w-4 text-blue-400" />
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Days', val: countdown.days },
                  { label: 'Hrs', val: countdown.hours },
                  { label: 'Min', val: countdown.minutes },
                  { label: 'Sec', val: countdown.seconds },
                ].map((unit) => (
                  <div key={unit.label} className="rounded-xl border border-slate-800 bg-slate-950/70 py-2">
                    <FlipDigit value={unit.val} />
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">{unit.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-700/50 bg-slate-900/65 p-4">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-emerald-300">Overall Roadmap</span>
                <div className="text-2xl font-bold text-white">
                  <AnimatedNumber value={overallCompletion} suffix="%" />
                </div>
                <p className="text-xs text-slate-400">
                  {doneSessionsCount}/{totalSessionsCount} sessions · {solvedProblems.length} DSA
                </p>
                <ProgressBar percent={overallCompletion} color="green" height="h-1.5" showShimmer />
              </div>
              <ProgressRing percent={overallCompletion} size={76} stroke={7} color="#10b981" />
            </div>
          </div>
        </div>
      </motion.section>

      {/* Start Here Banner (Dismissible) */}
      {showStartGuide && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
          className="glass-panel flex flex-col justify-between gap-3 rounded-2xl border-l-4 border-l-blue-500 p-4 sm:flex-row sm:items-center"
        >
          <div className="text-xs leading-relaxed text-slate-300 sm:text-sm">
            <span className="font-semibold text-white">📌 Start Here:</span> Click{' '}
            <span className="font-medium text-blue-300">Focus</span> on any session below to run a Pomodoro timer, check
            off DSA problems for XP &amp; confetti, and keep your daily streak glowing.
          </div>
          <button
            type="button"
            onClick={() => setShowStartGuide(false)}
            className="btn-tactile shrink-0 self-start rounded-lg border border-slate-700/60 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-400 hover:text-white sm:self-center"
          >
            Got it
          </button>
        </motion.div>
      )}

      {/* Quick Database Links Bar */}
      <motion.div
        variants={STAGGER_CONTAINER}
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8"
      >
        {[
          { id: 'months' as TabId, label: 'Monthly Plan', sub: `${state.months.length} mos`, color: 'border-purple-500/30 hover:border-purple-400/60 text-purple-300' },
          { id: 'sessions' as TabId, label: 'Sessions', sub: `${state.sessions.length} items`, color: 'border-purple-500/30 hover:border-purple-400/60 text-purple-300' },
          { id: 'dsa' as TabId, label: 'DSA Problems', sub: `${solvedProblems.length}/${totalDsaTarget}`, color: 'border-blue-500/30 hover:border-blue-400/60 text-blue-300' },
          { id: 'projects' as TabId, label: 'Projects', sub: `${state.projects.length} builds`, color: 'border-emerald-500/30 hover:border-emerald-400/60 text-emerald-300' },
          { id: 'applications' as TabId, label: 'Applications', sub: `${state.applications.length} apps`, color: 'border-orange-500/30 hover:border-orange-400/60 text-orange-300' },
          { id: 'cs' as TabId, label: 'CS Basics', sub: `${state.csTopics.length} topics`, color: 'border-blue-500/30 hover:border-blue-400/60 text-blue-300' },
          { id: 'mocks' as TabId, label: 'Mock Log', sub: `${state.mockInterviews.length} mocks`, color: 'border-orange-500/30 hover:border-orange-400/60 text-orange-300' },
          { id: 'videos' as TabId, label: 'Videos', sub: `${unifiedVideos.length}+ clips`, color: 'border-emerald-500/30 hover:border-emerald-400/60 text-emerald-300' },
        ].map((q) => (
          <motion.button
            key={q.id}
            variants={STAGGER_ITEM}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onNavigate(q.id)}
            className={`card-hover glass-panel rounded-xl border p-2.5 text-left ${q.color}`}
          >
            <div className="truncate text-xs font-semibold text-white">{q.label}</div>
            <div className="mt-0.5 font-mono-num text-[11px] opacity-85">{q.sub}</div>
          </motion.button>
        ))}
      </motion.div>

      {/* ROW 1: Today's Sessions + Upcoming Reminders */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* A. Today's Sessions */}
        <SpotlightCard glowColor="rgba(59, 130, 246, 0.14)" className="min-w-0 rounded-2xl p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <span>📅</span> Today&apos;s Sessions
              </h2>
              <p className="text-xs text-slate-400">Sorted by start time · launch timer or mark done</p>
            </div>
            <button
              type="button"
              onClick={onOpenNewSession}
              className="btn-tactile rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              + Add
            </button>
          </div>

          {todaysSessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700/70 p-6 text-center text-sm text-slate-400">
              No sessions scheduled for today yet.{' '}
              <button type="button" onClick={onOpenNewSession} className="text-blue-400 underline">
                Schedule one now
              </button>
              .
            </div>
          ) : (
            <div className="space-y-2.5">
              {todaysSessions.map((s) => (
                  <div
                    key={s.id}
                    className="card-hover flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/65 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-xs font-semibold text-blue-300">{s.startTime}</span>
                        <span className="truncate text-sm font-semibold text-white">{s.sessionName}</span>
                        <Badge tone={getCategoryColor(s.sessionType)}>{s.sessionType}</Badge>
                        <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span>{s.topic}</span>
                        <span>• {s.duration}</span>
                        {s.videoLink && (
                          <a
                            href={s.videoLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                          >
                            <Video className="h-3 w-3" /> Watch
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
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
                            className="btn-tactile inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Done
                          </button>
                        </>
                      )}
                    </div>
                  </div>
              ))}
            </div>
          )}
        </SpotlightCard>

        {/* C. Upcoming Reminders */}
        <SpotlightCard glowColor="rgba(249, 115, 22, 0.12)" className="min-w-0 rounded-2xl p-4 sm:p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <span>⏰</span> Upcoming Reminders
              </h2>
              <p className="text-xs text-slate-400">15 min before start time · Status ≠ Done</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenMobileAlerts}
                className="btn-tactile rounded-lg border border-blue-500/30 bg-blue-500/15 px-2 py-1 text-[11px] font-medium text-blue-200 hover:bg-blue-500/25"
              >
                📱 Mobile Alerts
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sessions')}
                className="text-xs text-blue-400 hover:underline"
              >
                All →
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {upcomingReminders.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-900/60 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{s.sessionName}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Clock className="h-3 w-3 text-amber-400" />
                    {formatDateTimeReadable(s.reminderDate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    s.reminderSet
                      ? updateSession(s.id, { reminderSet: false })
                      : enableBrowserReminder(s.id, s.sessionName, s.reminderDate)
                  }
                  className={`btn-tactile inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                    s.reminderSet
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-500/30 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  }`}
                >
                  {s.reminderSet ? <BellRing className="h-3 w-3" /> : <Bell className="h-3 w-3" />}
                  {s.reminderSet ? 'Set' : 'Remind'}
                </button>
              </div>
            ))}
          </div>
        </SpotlightCard>
      </div>

      {/* ROW 2: This Week + Consistency Heatmap */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* B. This Week */}
        <SpotlightCard glowColor="rgba(168, 85, 247, 0.12)" className="min-w-0 rounded-2xl p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <span>📆</span> This Week
              </h2>
              <p className="text-xs text-slate-400">Next 7 days grouped by day</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sessions')}
              className="text-xs text-blue-400 hover:underline"
            >
              Open Calendar →
            </button>
          </div>

          {thisWeekGrouped.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700/70 p-5 text-center text-xs text-slate-400">
              No sessions within the next 7 days. Week 1 Jan 2027 sessions are ready in Session Tracker!
            </div>
          ) : (
            <div className="space-y-3">
              {thisWeekGrouped.map(([day, list]) => (
                <div key={day} className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-3">
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-300">
                    <Calendar className="h-3.5 w-3.5 text-blue-400" />
                    {formatDayLabel(day)}
                  </div>
                  <div className="space-y-1.5">
                    {list.map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-slate-400">{s.startTime}</span>
                          <span className="font-medium text-white">{s.sessionName}</span>
                          <Badge tone={getCategoryColor(s.sessionType)}>
                            {s.sessionType}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                          <span className="text-[11px] text-slate-400">
                            {s.reminderSet ? '🔔 Reminder on' : '🔕 No alert'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SpotlightCard>

        {/* Consistency Heatmap */}
        <SpotlightCard glowColor="rgba(16, 185, 129, 0.13)" className="min-w-0 rounded-2xl p-4 sm:p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <span>🔥</span> 10-Week Consistency
              </h2>
              <p className="text-xs text-slate-400">Every completed session or solved problem lights a day</p>
            </div>
            <Badge tone="orange">{state.streakDays} day streak</Badge>
          </div>

          <div className="grid grid-cols-10 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            {heatmapDays.map((cell, idx) => (
              <motion.div
                key={cell.date}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: Math.min(idx * 0.004, 0.28), duration: 0.2, ease: EASE_OUT }}
                whileHover={{ scale: 1.25 }}
                title={`${cell.date}${cell.active ? ' — Active!' : ''}`}
                className={`aspect-square rounded-[4px] transition-colors ${
                  cell.active
                    ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50'
                    : cell.date === today
                    ? 'border border-blue-400/60 bg-slate-800'
                    : 'bg-slate-800/70'
                }`}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>70 days ago</span>
            <span>Today ({today})</span>
          </div>
        </SpotlightCard>
      </div>

      {/* ROW 3: DSA Progress + Project Progress */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* D. DSA Progress */}
        <SpotlightCard glowColor="rgba(59, 130, 246, 0.14)" className="min-w-0 rounded-2xl p-4 sm:p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <span>🧩</span> DSA Progress
              </h2>
              <p className="text-xs text-slate-400">Solved vs 8-month target ({totalDsaTarget} problems)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dsa')}
              className="text-xs text-blue-400 hover:underline"
            >
              Problem Tracker →
            </button>
          </div>

          <div className="mb-4 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-300">Problems Solved vs Target</span>
              <span className="font-mono-num text-sm font-bold text-blue-300">
                {solvedProblems.length} / {totalDsaTarget} ({dsaPct}%)
              </span>
            </div>
            <ProgressBar percent={dsaPct} color="blue" height="h-2.5" showShimmer />

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-emerald-500/10 py-2">
                <div className="font-mono-num text-base font-bold text-emerald-300">{easySolved}</div>
                <div className="text-[11px] text-slate-400">Easy</div>
              </div>
              <div className="rounded-lg bg-amber-500/10 py-2">
                <div className="font-mono-num text-base font-bold text-amber-300">{medSolved}</div>
                <div className="text-[11px] text-slate-400">Medium</div>
              </div>
              <div className="rounded-lg bg-rose-500/10 py-2">
                <div className="font-mono-num text-base font-bold text-rose-300">{hardSolved}</div>
                <div className="text-[11px] text-slate-400">Hard</div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Topic-Wise Progress</div>
            {topicBreakdown.map(([topic, stats]) => (
              <div key={topic} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-200">{topic}</span>
                  <span className="font-mono-num text-slate-400">
                    {stats.solved}/{stats.total}
                  </span>
                </div>
                <ProgressBar percent={pct(stats.solved, stats.total)} color="blue" height="h-1.5" />
              </div>
            ))}
          </div>
        </SpotlightCard>

        {/* E. Project Progress */}
        <SpotlightCard glowColor="rgba(16, 185, 129, 0.14)" className="min-w-0 rounded-2xl p-4 sm:p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <span>🛠️</span> Project Progress
              </h2>
              <p className="text-xs text-slate-400">Grouped by status with deadline countdowns</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs text-emerald-400 hover:underline"
            >
              Project Board →
            </button>
          </div>

          <div className="space-y-3">
            {state.projects.map((proj) => (
              <div
                key={proj.id}
                className="card-hover rounded-xl border border-slate-800 bg-slate-900/70 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <FolderGit2 className="h-4 w-4 text-emerald-400" />
                      <h3 className="text-sm font-semibold text-white">{proj.projectName}</h3>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {proj.stack.map((tech) => (
                        <Badge key={tech} tone="purple">
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <Badge tone={statusTone(proj.status)}>{proj.status}</Badge>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Deadline: {proj.deadline} ({daysUntil(proj.deadline)}d left)
                    </span>
                    <span className="font-mono-num font-semibold text-emerald-300">{proj.percentComplete}%</span>
                  </div>
                  <ProgressBar percent={proj.percentComplete} color="green" height="h-2" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={proj.percentComplete}
                    aria-label={`${proj.projectName} completion`}
                    onChange={(e) => updateProject(proj.id, { percentComplete: Number(e.target.value) })}
                    className="mt-1 h-1.5 w-full cursor-pointer accent-emerald-400"
                  />
                </div>

                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                  {proj.githubRepo && (
                    <a
                      href={proj.githubRepo}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                    >
                      Repo <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {proj.liveDemo && (
                    <a
                      href={proj.liveDemo}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                    >
                      Live Demo <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </SpotlightCard>
      </div>

      {/* ROW 4: Application Pipeline + Video Library */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* F. Application Pipeline */}
        <SpotlightCard glowColor="rgba(249, 115, 22, 0.14)" className="min-w-0 rounded-2xl p-4 sm:p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <span>💼</span> Application Pipeline
              </h2>
              <p className="text-xs text-slate-400">Applied → OA → Interview → Offer → Rejected</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="text-xs text-orange-400 hover:underline"
            >
              Pipeline Board →
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-center sm:gap-2">
            {appCounts.map((c) => (
              <div key={c.status} className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="font-mono-num text-lg font-bold text-white">{c.count}</div>
                <div className="truncate text-[10px] text-slate-400">{c.status}</div>
              </div>
            ))}
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-orange-300">
              <span className="flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5" /> Follow Up This Week ({followUpsThisWeek.length})
              </span>
            </div>
            {followUpsThisWeek.length === 0 ? (
              <p className="text-xs text-slate-400">No follow-ups due this week.</p>
            ) : (
              followUpsThisWeek.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">{app.company}</span>{' '}
                    <span className="text-slate-400">— {app.role}</span>
                  </div>
                  <Badge tone="orange">Follow-up {formatDayLabel(app.nextFollowUp)}</Badge>
                </div>
              ))
            )}
          </div>
        </SpotlightCard>

        {/* G. Video Library */}
        <SpotlightCard glowColor="rgba(168, 85, 247, 0.14)" className="min-w-0 rounded-2xl p-4 sm:p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <span>🎥</span> Video Library
              </h2>
              <p className="text-xs text-slate-400">Cards aggregated across Video Library &amp; Video Links</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('videos')}
              className="text-xs text-emerald-400 hover:underline"
            >
              Open Gallery →
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {unifiedVideos.map((v) => (
              <a
                key={v.id}
                href={v.url}
                target="_blank"
                rel="noreferrer"
                className="card-hover block rounded-xl border border-slate-800 bg-slate-900/70 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-1 text-xs font-semibold text-white">{v.title}</p>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-slate-400">{v.topic}</span>
                  <Badge tone={v.status === 'Watched' ? 'green' : 'gray'}>{v.status}</Badge>
                </div>
              </a>
            ))}
          </div>
        </SpotlightCard>
      </div>

      {/* H. Weekly Review */}
      <SpotlightCard glowColor="rgba(59, 130, 246, 0.12)" className="rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <span>📝</span> Weekly Sunday Review
            </h2>
            <p className="text-xs text-slate-400">Complete every Sunday to lock in +80 XP</p>
          </div>
          <Badge tone={weeklyDoneCount === 6 ? 'green' : 'blue'}>
            {weeklyDoneCount}/6 Checked
          </Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-blue-500/25 bg-blue-500/10 p-4">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-blue-300">
              🎯 Weekly Goals
            </h3>
            <div className="space-y-2 text-xs text-slate-200">
              {[
                { key: 'weeklyGoal1' as const, label: 'Hit this week’s target DSA problem count' },
                { key: 'weeklyGoal2' as const, label: 'Complete all scheduled study & revision sessions' },
                { key: 'weeklyGoal3' as const, label: 'Ship one meaningful project commit or milestone' },
              ].map((g) => (
                <label key={g.key} className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(state.weeklyReview[g.key])}
                    onChange={(e) => updateWeeklyReview({ [g.key]: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-blue-500"
                  />
                  <span className={state.weeklyReview[g.key] ? 'text-slate-400 line-through' : ''}>{g.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-slate-900/65 p-4 sm:grid-cols-2">
            {weeklyItems.map((item) => {
              const checked = Boolean(state.weeklyReview[item.key]);
              return (
                <label key={item.key} className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => updateWeeklyReview({ [item.key]: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-emerald-500"
                  />
                  <span className={checked ? 'text-emerald-300 line-through' : ''}>{item.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
}
