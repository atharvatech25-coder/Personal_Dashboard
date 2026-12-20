import confetti from 'canvas-confetti';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { createInitialState } from '../data/seed';
import type {
  AppState,
  ApplicationItem,
  CSTopic,
  DSAProblem,
  MockInterview,
  MonthPlan,
  ProjectItem,
  StudySession,
  VideoItem,
  WeeklyReviewChecklist,
} from '../types/roadmap';
import { addDaysISO, computeReminderFromStart, todayISO, uid } from '../utils/helpers';
import {
  dispatchLocalMobileNotification,
  loadNotificationPrefs,
  registerServiceWorker,
  saveNotificationPrefs,
  sendNtfyMobilePush,
} from '../utils/mobileNotifications';
import { computeSha256, sanitizeText, sanitizeUrl, validateAndSanitizeBackup } from '../utils/security';
import { sound } from '../utils/sound';

const STORAGE_KEY = 'roadmap_2027_workspace_v1';
const SIG_KEY = 'roadmap_2027_sig_v1';

interface FocusSessionState {
  sessionId: string | null;
  secondsLeft: number;
  totalSeconds: number;
  running: boolean;
}

interface RoadmapContextValue {
  state: AppState;
  focusTimer: FocusSessionState;
  startFocusForSession: (sessionId: string, minutes?: number) => void;
  toggleFocusRunning: () => void;
  addFocusMinutes: (minutes: number) => void;
  stopFocusTimer: () => void;
  updateMonth: (id: string, patch: Partial<MonthPlan>) => void;
  addSession: (session: Omit<StudySession, 'id'>) => void;
  updateSession: (id: string, patch: Partial<StudySession>) => void;
  deleteSession: (id: string) => void;
  addDsaProblem: (problem: Omit<DSAProblem, 'id'>) => void;
  updateDsaProblem: (id: string, patch: Partial<DSAProblem>) => void;
  deleteDsaProblem: (id: string) => void;
  addProject: (project: Omit<ProjectItem, 'id'>) => void;
  updateProject: (id: string, patch: Partial<ProjectItem>) => void;
  deleteProject: (id: string) => void;
  addApplication: (app: Omit<ApplicationItem, 'id'>) => void;
  updateApplication: (id: string, patch: Partial<ApplicationItem>) => void;
  deleteApplication: (id: string) => void;
  addCsTopic: (topic: Omit<CSTopic, 'id'>) => void;
  updateCsTopic: (id: string, patch: Partial<CSTopic>) => void;
  deleteCsTopic: (id: string) => void;
  addMockInterview: (mock: Omit<MockInterview, 'id'>) => void;
  updateMockInterview: (id: string, patch: Partial<MockInterview>) => void;
  deleteMockInterview: (id: string) => void;
  addVideo: (video: Omit<VideoItem, 'id'>) => void;
  updateVideo: (id: string, patch: Partial<VideoItem>) => void;
  deleteVideo: (id: string) => void;
  updateWeeklyReview: (patch: Partial<WeeklyReviewChecklist>) => void;
  toggleSound: () => void;
  exportData: () => void;
  importData: (jsonText: string) => void;
  resetData: () => void;
}

const RoadmapContext = createContext<RoadmapContextValue | null>(null);

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const validated = validateAndSanitizeBackup(raw);
    return validated ?? createInitialState();
  } catch {
    return createInitialState();
  }
}

function celebrate(intensity: 'small' | 'big' = 'small') {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  confetti({
    particleCount: intensity === 'big' ? 85 : 38,
    spread: intensity === 'big' ? 75 : 55,
    origin: { y: 0.72 },
    colors: ['#3b82f6', '#a855f7', '#10b981', '#f97316', '#38bdf8'],
  });
}

function recordActivityAndXp(prev: AppState, deltaXp: number): Pick<AppState, 'xp' | 'activityDates' | 'streakDays'> {
  const today = todayISO();
  const hasToday = prev.activityDates.includes(today);
  const activityDates = hasToday ? prev.activityDates : [...prev.activityDates, today];

  const set = new Set(activityDates);
  let streak = 0;
  let cursor = today;
  while (set.has(cursor)) {
    streak++;
    cursor = addDaysISO(cursor, -1);
  }
  return {
    xp: Math.max(0, prev.xp + deltaXp),
    activityDates,
    streakDays: Math.max(1, streak),
  };
}

export function RoadmapProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [focusTimer, setFocusTimer] = useState<FocusSessionState>({
    sessionId: null,
    secondsLeft: 25 * 60,
    totalSeconds: 25 * 60,
    running: false,
  });

  useEffect(() => {
    sound.enabled = state.soundEnabled;
    try {
      const serialized = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, serialized);
      computeSha256(serialized).then((sig) => {
        try {
          localStorage.setItem(SIG_KEY, sig);
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    registerServiceWorker();
    const raw = localStorage.getItem(STORAGE_KEY);
    const savedSig = localStorage.getItem(SIG_KEY);
    if (!raw || !savedSig) return;
    computeSha256(raw).then((actual) => {
      if (actual !== savedSig) {
        toast.warning('Local storage checksum mismatch detected — sanitized state loaded.');
      }
    });
  }, []);

  useEffect(() => {
    const checkRemindersAndTargets = async () => {
      const prefs = loadNotificationPrefs();
      const now = new Date();
      const today = todayISO();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const fired = new Set(prefs.firedIds);
      let changed = false;

      if (prefs.sessionRemindersEnabled) {
        for (const s of state.sessions) {
          if (s.status === 'Done' || !s.reminderDate) continue;
          const remMs = new Date(s.reminderDate).getTime();
          if (Number.isNaN(remMs)) continue;
          const diff = now.getTime() - remMs;
          const key = `session:${s.id}:${s.reminderDate}`;
          if (diff >= 0 && diff <= 15 * 60 * 1000 && !fired.has(key)) {
            fired.add(key);
            changed = true;
            const title = `⏰ Session in 15m: ${s.sessionName}`;
            const body = `${s.sessionType} · ${s.topic || 'Study'} (${s.duration})`;
            toast.info(title);
            await dispatchLocalMobileNotification(title, body, key);
            if (prefs.ntfyTopic) await sendNtfyMobilePush(prefs.ntfyTopic, title, body, 'high');
          }
        }
      }

      if (prefs.dailyTargetEnabled && hhmm >= prefs.dailyTargetHour) {
        const targetKey = `daily-target:${today}`;
        if (!fired.has(targetKey)) {
          fired.add(targetKey);
          changed = true;
          const pendingToday = state.sessions.filter((s) => s.date === today && s.status !== 'Done').length;
          const activeMonth = state.months.find((m) => m.status === 'In Progress') ?? state.months[0];
          const monthSolved = state.dsaProblems.filter(
            (d) => d.monthId === activeMonth?.id && d.status === 'Solved'
          ).length;
          const title = '🎯 Daily Session & DSA Target Check-In';
          const body = `${pendingToday} session(s) left today · ${activeMonth?.month}: ${monthSolved}/${activeMonth?.dsaTarget ?? 45} DSA solved.`;
          toast.info(body);
          await dispatchLocalMobileNotification(title, body, targetKey);
          if (prefs.ntfyTopic) await sendNtfyMobilePush(prefs.ntfyTopic, title, body);
        }
      }

      if (prefs.appFollowUpEnabled) {
        for (const app of state.applications) {
          if (app.status === 'Rejected' || app.status === 'Offer') continue;
          const due = app.reminderDate || app.nextFollowUp;
          if (due === today && hhmm >= '10:00') {
            const key = `app:${app.id}:${today}`;
            if (!fired.has(key)) {
              fired.add(key);
              changed = true;
              const title = `💼 Follow-up due: ${app.company}`;
              const body = `${app.role} (${app.status})`;
              await dispatchLocalMobileNotification(title, body, key);
              if (prefs.ntfyTopic) await sendNtfyMobilePush(prefs.ntfyTopic, title, body);
            }
          }
        }
      }

      if (changed) {
        saveNotificationPrefs({ ...prefs, firedIds: Array.from(fired).slice(-200) });
      }
    };

    checkRemindersAndTargets();
    const id = window.setInterval(checkRemindersAndTargets, 30_000);
    return () => window.clearInterval(id);
  }, [state.sessions, state.dsaProblems, state.months, state.applications]);

  useEffect(() => {
    if (!focusTimer.running) return;
    const id = window.setInterval(() => {
      setFocusTimer((prev) => {
        if (!prev.running) return prev;
        if (prev.secondsLeft <= 1) {
          sound.playTimerBell();
          celebrate('big');
          toast.success('Focus block complete! +60 XP earned — mark your session Done or take a 5m break.');
          dispatchLocalMobileNotification(
            '⏱️ Focus Block Complete!',
            'Great work! +60 XP earned — mark your session Done or take a 5m break.',
            'focus-complete'
          );
          const prefs = loadNotificationPrefs();
          if (prefs.ntfyTopic) {
            sendNtfyMobilePush(prefs.ntfyTopic, '⏱️ Focus Block Complete!', '+60 XP earned in Roadmap 2027!');
          }
          setState((s) => ({ ...s, ...recordActivityAndXp(s, 60) }));
          return { ...prev, secondsLeft: 0, running: false };
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusTimer.running]);

  const startFocusForSession = useCallback((sessionId: string, minutes = 25) => {
    sound.playClick();
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId && s.status === 'Not Started' ? { ...s, status: 'In Progress' } : s
      ),
    }));
    setFocusTimer({
      sessionId,
      secondsLeft: minutes * 60,
      totalSeconds: minutes * 60,
      running: true,
    });
    toast.info(`Focus Timer started (${minutes} min)`);
  }, []);

  const toggleFocusRunning = useCallback(() => {
    sound.playClick();
    setFocusTimer((prev) => ({ ...prev, running: !prev.running }));
  }, []);

  const addFocusMinutes = useCallback((minutes: number) => {
    sound.playClick();
    setFocusTimer((prev) => ({
      ...prev,
      secondsLeft: prev.secondsLeft + minutes * 60,
      totalSeconds: prev.totalSeconds + minutes * 60,
    }));
  }, []);

  const stopFocusTimer = useCallback(() => {
    sound.playClick();
    setFocusTimer({ sessionId: null, secondsLeft: 25 * 60, totalSeconds: 25 * 60, running: false });
  }, []);

  const updateMonth = useCallback((id: string, patch: Partial<MonthPlan>) => {
    sound.playClick();
    setState((prev) => {
      const target = prev.months.find((m) => m.id === id);
      const completedNow = patch.status === 'Complete' && target?.status !== 'Complete';
      if (completedNow) {
        sound.playSuccess();
        celebrate('big');
        toast.success(`Milestone unlocked: ${target?.month} complete! +150 XP`);
      }
      return {
        ...prev,
        ...(completedNow ? recordActivityAndXp(prev, 150) : {}),
        months: prev.months.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      };
    });
  }, []);

  const addSession = useCallback((session: Omit<StudySession, 'id'>) => {
    sound.playClick();
    const clean: Omit<StudySession, 'id'> = {
      ...session,
      sessionName: sanitizeText(session.sessionName, 200),
      topic: sanitizeText(session.topic, 160),
      subtopic: sanitizeText(session.subtopic, 240),
      notes: sanitizeText(session.notes, 4000),
      reflection: sanitizeText(session.reflection, 4000),
      resourceLink: sanitizeUrl(session.resourceLink),
      videoLink: sanitizeUrl(session.videoLink),
      reminderDate: session.reminderDate || computeReminderFromStart(session.date, session.startTime),
    };
    setState((prev) => ({
      ...prev,
      ...recordActivityAndXp(prev, 10),
      sessions: [{ ...clean, id: uid('s') }, ...prev.sessions],
    }));
    toast.success(`Session "${clean.sessionName}" scheduled (+10 XP)`);
  }, []);

  const updateSession = useCallback((id: string, patch: Partial<StudySession>) => {
    setState((prev) => {
      const existing = prev.sessions.find((s) => s.id === id);
      if (!existing) return prev;
      const merged = { ...existing, ...patch };
      if ((patch.date !== undefined || patch.startTime !== undefined) && !patch.reminderDate) {
        merged.reminderDate = computeReminderFromStart(merged.date, merged.startTime);
      }
      const justDone = patch.status === 'Done' && existing.status !== 'Done';
      if (justDone) {
        sound.playSuccess();
        celebrate('small');
        toast.success(`Completed "${existing.sessionName}"! +50 XP`);
      } else {
        sound.playClick();
      }
      return {
        ...prev,
        ...(justDone ? recordActivityAndXp(prev, 50) : recordActivityAndXp(prev, 0)),
        sessions: prev.sessions.map((s) => (s.id === id ? merged : s)),
      };
    });
  }, []);

  const deleteSession = useCallback((id: string) => {
    sound.playClick();
    setState((prev) => ({ ...prev, sessions: prev.sessions.filter((s) => s.id !== id) }));
    toast.info('Session removed');
  }, []);

  const addDsaProblem = useCallback((problem: Omit<DSAProblem, 'id'>) => {
    const isSolved = problem.status === 'Solved';
    if (isSolved) {
      sound.playSuccess();
      celebrate('small');
    } else {
      sound.playClick();
    }
    const clean: Omit<DSAProblem, 'id'> = {
      ...problem,
      problemName: sanitizeText(problem.problemName, 200),
      keyInsight: sanitizeText(problem.keyInsight, 2000),
      solutionLink: sanitizeUrl(problem.solutionLink),
      videoLink: sanitizeUrl(problem.videoLink),
    };
    const xpGain = isSolved ? (clean.difficulty === 'Hard' ? 60 : clean.difficulty === 'Medium' ? 40 : 25) : 10;
    setState((prev) => ({
      ...prev,
      ...recordActivityAndXp(prev, xpGain),
      dsaProblems: [{ ...clean, id: uid('d') }, ...prev.dsaProblems],
    }));
    toast.success(`Added "${clean.problemName}" (+${xpGain} XP)`);
  }, []);

  const updateDsaProblem = useCallback((id: string, patch: Partial<DSAProblem>) => {
    setState((prev) => {
      const existing = prev.dsaProblems.find((d) => d.id === id);
      if (!existing) return prev;
      const justSolved = patch.status === 'Solved' && existing.status !== 'Solved';
      const xpGain = justSolved ? (existing.difficulty === 'Hard' ? 60 : existing.difficulty === 'Medium' ? 40 : 25) : 0;
      const merged: DSAProblem = {
        ...existing,
        ...patch,
        dateSolved: justSolved && !patch.dateSolved ? todayISO() : patch.dateSolved ?? existing.dateSolved,
      };
      if (justSolved) {
        sound.playSuccess();
        celebrate('small');
        toast.success(`Solved "${existing.problemName}"! +${xpGain} XP`);
      } else {
        sound.playClick();
      }
      return {
        ...prev,
        ...(justSolved ? recordActivityAndXp(prev, xpGain) : {}),
        dsaProblems: prev.dsaProblems.map((d) => (d.id === id ? merged : d)),
      };
    });
  }, []);

  const deleteDsaProblem = useCallback((id: string) => {
    sound.playClick();
    setState((prev) => ({ ...prev, dsaProblems: prev.dsaProblems.filter((d) => d.id !== id) }));
    toast.info('Problem removed');
  }, []);

  const addProject = useCallback((project: Omit<ProjectItem, 'id'>) => {
    sound.playClick();
    setState((prev) => ({
      ...prev,
      ...recordActivityAndXp(prev, 20),
      projects: [{ ...project, id: uid('p') }, ...prev.projects],
    }));
    toast.success(`Project "${project.projectName}" added`);
  }, []);

  const updateProject = useCallback((id: string, patch: Partial<ProjectItem>) => {
    setState((prev) => {
      const existing = prev.projects.find((p) => p.id === id);
      const justDeployed = patch.status === 'Deployed' && existing?.status !== 'Deployed';
      if (justDeployed) {
        sound.playSuccess();
        celebrate('big');
        toast.success(`🚀 Deployed "${existing?.projectName}"! +120 XP`);
      }
      return {
        ...prev,
        ...(justDeployed ? recordActivityAndXp(prev, 120) : {}),
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      };
    });
  }, []);

  const deleteProject = useCallback((id: string) => {
    sound.playClick();
    setState((prev) => ({ ...prev, projects: prev.projects.filter((p) => p.id !== id) }));
    toast.info('Project deleted');
  }, []);

  const addApplication = useCallback((app: Omit<ApplicationItem, 'id'>) => {
    sound.playClick();
    const reminderDate = app.reminderDate || addDaysISO(app.dateApplied || todayISO(), 7);
    const nextFollowUp = app.nextFollowUp || reminderDate;
    setState((prev) => ({
      ...prev,
      ...recordActivityAndXp(prev, 20),
      applications: [{ ...app, id: uid('a'), reminderDate, nextFollowUp }, ...prev.applications],
    }));
    toast.success(`Application to ${app.company} logged! (+20 XP)`);
  }, []);

  const updateApplication = useCallback((id: string, patch: Partial<ApplicationItem>) => {
    setState((prev) => {
      const existing = prev.applications.find((a) => a.id === id);
      const gotOffer = patch.status === 'Offer' && existing?.status !== 'Offer';
      if (gotOffer) {
        sound.playSuccess();
        celebrate('big');
        toast.success(`🎉 Offer at ${existing?.company}! +250 XP`);
      } else {
        sound.playClick();
      }
      return {
        ...prev,
        ...(gotOffer ? recordActivityAndXp(prev, 250) : {}),
        applications: prev.applications.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      };
    });
  }, []);

  const deleteApplication = useCallback((id: string) => {
    sound.playClick();
    setState((prev) => ({ ...prev, applications: prev.applications.filter((a) => a.id !== id) }));
    toast.info('Application removed');
  }, []);

  const addCsTopic = useCallback((topic: Omit<CSTopic, 'id'>) => {
    sound.playClick();
    setState((prev) => ({
      ...prev,
      ...recordActivityAndXp(prev, 15),
      csTopics: [{ ...topic, id: uid('c') }, ...prev.csTopics],
    }));
    toast.success(`CS Topic "${topic.topic}" added`);
  }, []);

  const updateCsTopic = useCallback((id: string, patch: Partial<CSTopic>) => {
    setState((prev) => {
      const existing = prev.csTopics.find((c) => c.id === id);
      const confident = patch.status === 'Confident' && existing?.status !== 'Confident';
      if (confident) {
        sound.playSuccess();
        celebrate('small');
        toast.success(`Mastered "${existing?.topic}"! +35 XP`);
      } else {
        sound.playClick();
      }
      return {
        ...prev,
        ...(confident ? recordActivityAndXp(prev, 35) : {}),
        csTopics: prev.csTopics.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      };
    });
  }, []);

  const deleteCsTopic = useCallback((id: string) => {
    sound.playClick();
    setState((prev) => ({ ...prev, csTopics: prev.csTopics.filter((c) => c.id !== id) }));
  }, []);

  const addMockInterview = useCallback((mock: Omit<MockInterview, 'id'>) => {
    sound.playClick();
    setState((prev) => ({
      ...prev,
      ...recordActivityAndXp(prev, 30),
      mockInterviews: [{ ...mock, id: uid('mk') }, ...prev.mockInterviews],
    }));
    toast.success(`Mock "${mock.mockName}" logged (+30 XP)`);
  }, []);

  const updateMockInterview = useCallback((id: string, patch: Partial<MockInterview>) => {
    setState((prev) => {
      const existing = prev.mockInterviews.find((m) => m.id === id);
      const done = patch.status === 'Completed' && existing?.status !== 'Completed';
      if (done) {
        sound.playSuccess();
        celebrate('small');
        toast.success(`Mock interview completed! +75 XP`);
      } else {
        sound.playClick();
      }
      return {
        ...prev,
        ...(done ? recordActivityAndXp(prev, 75) : {}),
        mockInterviews: prev.mockInterviews.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      };
    });
  }, []);

  const deleteMockInterview = useCallback((id: string) => {
    sound.playClick();
    setState((prev) => ({ ...prev, mockInterviews: prev.mockInterviews.filter((m) => m.id !== id) }));
  }, []);

  const addVideo = useCallback((video: Omit<VideoItem, 'id'>) => {
    sound.playClick();
    setState((prev) => ({
      ...prev,
      ...recordActivityAndXp(prev, 10),
      videos: [{ ...video, id: uid('v') }, ...prev.videos],
    }));
    toast.success(`Video "${video.videoTitle}" saved to library`);
  }, []);

  const updateVideo = useCallback((id: string, patch: Partial<VideoItem>) => {
    setState((prev) => {
      const existing = prev.videos.find((v) => v.id === id);
      const watchedNow = patch.watched === true && !existing?.watched;
      if (watchedNow) {
        sound.playSuccess();
        toast.success(`Watched "${existing?.videoTitle}" (+20 XP)`);
      } else {
        sound.playClick();
      }
      return {
        ...prev,
        ...(watchedNow ? recordActivityAndXp(prev, 20) : {}),
        videos: prev.videos.map((v) =>
          v.id === id
            ? { ...v, ...patch, dateWatched: watchedNow && !patch.dateWatched ? todayISO() : patch.dateWatched ?? v.dateWatched }
            : v
        ),
      };
    });
  }, []);

  const deleteVideo = useCallback((id: string) => {
    sound.playClick();
    setState((prev) => ({ ...prev, videos: prev.videos.filter((v) => v.id !== id) }));
  }, []);

  const updateWeeklyReview = useCallback((patch: Partial<WeeklyReviewChecklist>) => {
    setState((prev) => {
      const next = { ...prev.weeklyReview, ...patch };
      const allSix =
        next.problemsSolved &&
        next.topicsRevised &&
        next.projectProgress &&
        next.applicationsSent &&
        next.mockInterviewsDone &&
        next.weakAreasRevisit;
      const wasAllSix =
        prev.weeklyReview.problemsSolved &&
        prev.weeklyReview.topicsRevised &&
        prev.weeklyReview.projectProgress &&
        prev.weeklyReview.applicationsSent &&
        prev.weeklyReview.mockInterviewsDone &&
        prev.weeklyReview.weakAreasRevisit;
      if (allSix && !wasAllSix) {
        sound.playSuccess();
        celebrate('big');
        toast.success('Sunday Weekly Review 100% complete! +80 XP');
      } else {
        sound.playClick();
      }
      return {
        ...prev,
        ...(allSix && !wasAllSix ? recordActivityAndXp(prev, 80) : {}),
        weeklyReview: next,
      };
    });
  }, []);

  const toggleSound = useCallback(() => {
    setState((prev) => {
      const next = !prev.soundEnabled;
      sound.enabled = next;
      if (next) sound.playClick();
      return { ...prev, soundEnabled: next };
    });
  }, []);

  const exportData = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roadmap-2027-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Workspace backup exported!');
  }, [state]);

  const importData = useCallback((jsonText: string) => {
    const validated = validateAndSanitizeBackup(jsonText);
    if (!validated) {
      toast.error('Backup rejected: invalid schema, unsafe payload, or file exceeds 2MB.');
      return;
    }
    setState(validated);
    celebrate('small');
    toast.success('Workspace securely validated & restored from backup!');
  }, []);

  const resetData = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    toast.info('Workspace reset to Jan–Aug 2027 template');
  }, []);

  const value = useMemo<RoadmapContextValue>(
    () => ({
      state,
      focusTimer,
      startFocusForSession,
      toggleFocusRunning,
      addFocusMinutes,
      stopFocusTimer,
      updateMonth,
      addSession,
      updateSession,
      deleteSession,
      addDsaProblem,
      updateDsaProblem,
      deleteDsaProblem,
      addProject,
      updateProject,
      deleteProject,
      addApplication,
      updateApplication,
      deleteApplication,
      addCsTopic,
      updateCsTopic,
      deleteCsTopic,
      addMockInterview,
      updateMockInterview,
      deleteMockInterview,
      addVideo,
      updateVideo,
      deleteVideo,
      updateWeeklyReview,
      toggleSound,
      exportData,
      importData,
      resetData,
    }),
    [
      state,
      focusTimer,
      startFocusForSession,
      toggleFocusRunning,
      addFocusMinutes,
      stopFocusTimer,
      updateMonth,
      addSession,
      updateSession,
      deleteSession,
      addDsaProblem,
      updateDsaProblem,
      deleteDsaProblem,
      addProject,
      updateProject,
      deleteProject,
      addApplication,
      updateApplication,
      deleteApplication,
      addCsTopic,
      updateCsTopic,
      deleteCsTopic,
      addMockInterview,
      updateMockInterview,
      deleteMockInterview,
      addVideo,
      updateVideo,
      deleteVideo,
      updateWeeklyReview,
      toggleSound,
      exportData,
      importData,
      resetData,
    ]
  );

  return <RoadmapContext.Provider value={value}>{children}</RoadmapContext.Provider>;
}

export function useRoadmap() {
  const ctx = useContext(RoadmapContext);
  if (!ctx) throw new Error('useRoadmap must be used inside RoadmapProvider');
  return ctx;
}
