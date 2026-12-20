import { Bell, BellRing, CalendarPlus, CheckCircle2, Download, Send, Smartphone, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useRoadmap } from '../hooks/useRoadmapStore';
import { todayISO } from '../utils/helpers';
import {
  dispatchLocalMobileNotification,
  downloadRemindersIcs,
  loadNotificationPrefs,
  requestMobileNotificationPermission,
  saveNotificationPrefs,
  sendNtfyMobilePush,
  type MobileNotificationPrefs,
} from '../utils/mobileNotifications';
import { Badge, ModalShell } from './MotionPrimitives';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function MobileAlertsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useRoadmap();
  const [prefs, setPrefs] = useState<MobileNotificationPrefs>(() => loadNotificationPrefs());
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sendingPush, setSendingPush] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const updatePrefs = (patch: Partial<MobileNotificationPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveNotificationPrefs(next);
      return next;
    });
  };

  const handleEnableBrowser = async () => {
    const perm = await requestMobileNotificationPermission();
    setPermission(perm);
    if (perm === 'granted') {
      updatePrefs({ browserEnabled: true });
      await dispatchLocalMobileNotification(
        '🚀 Mobile Alerts Enabled!',
        'You will now receive 15-min session reminders & daily target alerts.',
        'test-enable'
      );
      toast.success('Mobile & browser notifications enabled!');
    } else {
      toast.error('Notification permission denied in browser settings.');
    }
  };

  const handleGenerateTopic = () => {
    const rand = Math.random().toString(36).slice(2, 8);
    const topic = `roadmap2027-atharva-${rand}`;
    updatePrefs({ ntfyTopic: topic });
    toast.success('Generated private mobile push topic!');
  };

  const buildDailyTargetSummary = () => {
    const today = todayISO();
    const todayPending = state.sessions.filter((s) => s.date === today && s.status !== 'Done').length;
    const todayDone = state.sessions.filter((s) => s.date === today && s.status === 'Done').length;
    const activeMonth = state.months.find((m) => m.status === 'In Progress') ?? state.months[0];
    const monthSolved = state.dsaProblems.filter(
      (d) => d.monthId === activeMonth?.id && d.status === 'Solved'
    ).length;
    return `Today: ${todayDone} done, ${todayPending} pending. ${activeMonth?.month}: ${monthSolved}/${activeMonth?.dsaTarget ?? 45} DSA solved. Keep your ${state.streakDays}d streak alive!`;
  };

  const handleSendTest = async () => {
    const summary = buildDailyTargetSummary();
    const localOk = await dispatchLocalMobileNotification('🎯 Daily Session & DSA Target', summary, 'manual-test');
    if (prefs.ntfyTopic) {
      setSendingPush(true);
      const res = await sendNtfyMobilePush(prefs.ntfyTopic, '🎯 Roadmap 2027: Daily Target', summary, 'high');
      setSendingPush(false);
      if (res.ok) {
        toast.success('Sent live push to your phone via ntfy!');
        return;
      }
      toast.error(res.error ?? 'Failed to send ntfy push');
    } else if (localOk) {
      toast.success('Sent test mobile/PWA notification!');
    } else {
      toast.info('Enable browser notifications or set an ntfy topic first.');
    }
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      toast.success('Roadmap 2027 installed to your device!');
      setInstallPrompt(null);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="📱 Mobile Notifications & Session Alerts"
      subtitle="Get notified on your phone for 15-min session reminders, daily targets & job follow-ups"
    >
      <div className="space-y-4 text-xs">
        {/* 1. PWA Install + Native Browser/Mobile Push */}
        <div className="rounded-xl border border-blue-500/25 bg-blue-500/10 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <Smartphone className="h-4 w-4 text-blue-300" /> Step 1: Mobile App &amp; Browser Alerts
            </span>
            <Badge tone={permission === 'granted' ? 'green' : 'yellow'}>
              {permission === 'granted' ? 'Allowed' : permission === 'denied' ? 'Blocked' : 'Not Set'}
            </Badge>
          </div>
          <p className="mb-3 text-[11px] leading-relaxed text-slate-300">
            Install on Android Chrome (<b>Install App</b>) or iOS Safari (<b>Share → Add to Home Screen</b>) to get
            standalone mobile notifications &amp; vibration alerts.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleEnableBrowser}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 font-semibold text-white"
            >
              <BellRing className="h-3.5 w-3.5" />
              {permission === 'granted' ? 'Notifications Active' : 'Enable Mobile Notifications'}
            </button>
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-200"
              >
                <Download className="h-3.5 w-3.5" /> Install Mobile App
              </button>
            )}
          </div>
        </div>

        {/* 2. Alert Triggers */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-2.5">
          <div className="font-semibold text-white flex items-center gap-1.5">
            <Bell className="h-4 w-4 text-purple-300" /> Step 2: What to Notify
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="text-slate-300">Session reminders (15 min before Start Time)</span>
            <input
              type="checkbox"
              checked={prefs.sessionRemindersEnabled}
              onChange={(e) => updatePrefs({ sessionRemindersEnabled: e.target.checked })}
              className="h-4 w-4 accent-blue-500"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={prefs.dailyTargetEnabled}
                onChange={(e) => updatePrefs({ dailyTargetEnabled: e.target.checked })}
                className="h-4 w-4 accent-purple-500"
              />
              <span className="text-slate-300">Daily Session &amp; DSA Target reminder at</span>
            </label>
            <input
              type="time"
              value={prefs.dailyTargetHour}
              onChange={(e) => updatePrefs({ dailyTargetHour: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-white"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="text-slate-300">Application follow-up reminders (+7 days)</span>
            <input
              type="checkbox"
              checked={prefs.appFollowUpEnabled}
              onChange={(e) => updatePrefs({ appFollowUpEnabled: e.target.checked })}
              className="h-4 w-4 accent-orange-500"
            />
          </label>
        </div>

        {/* 3. Background Phone Push (ntfy.sh) */}
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <Sparkles className="h-4 w-4" /> Step 3: Background Phone Push (Even When Closed)
            </span>
            <Badge tone={prefs.ntfyTopic ? 'green' : 'gray'}>{prefs.ntfyTopic ? 'Linked' : 'Optional'}</Badge>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-300">
            Install the free <b>ntfy</b> app on Android/iOS, subscribe to your private topic below, and receive instant
            push notifications for your sessions &amp; daily DSA target even when the browser is closed.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              value={prefs.ntfyTopic}
              onChange={(e) => updatePrefs({ ntfyTopic: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '') })}
              placeholder="e.g. roadmap2027-atharva-9x2k"
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono-num text-white outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleGenerateTopic}
              className="btn-tactile rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200"
            >
              Generate
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={sendingPush}
              onClick={handleSendTest}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingPush ? 'Sending...' : 'Send Test & Daily Target Now'}
            </button>
          </div>
        </div>

        {/* 4. Native Phone Calendar Alarms (.ics) */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div>
            <div className="flex items-center gap-1.5 font-semibold text-white">
              <CheckCircle2 className="h-4 w-4 text-orange-400" /> Phone Calendar Alarms (.ics)
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Export all sessions &amp; follow-ups with 15-min phone alarms into Google/Apple Calendar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadRemindersIcs(state.sessions, state.applications);
              toast.success('Downloaded roadmap-2027-mobile-reminders.ics!');
            }}
            className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border border-orange-500/30 bg-orange-500/20 px-3 py-1.5 font-semibold text-orange-200"
          >
            <CalendarPlus className="h-3.5 w-3.5" /> Export .ics
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
