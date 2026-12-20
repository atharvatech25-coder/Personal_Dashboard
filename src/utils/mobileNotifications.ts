import type { ApplicationItem, StudySession } from '../types/roadmap';
import { sanitizeText } from './security';

export interface MobileNotificationPrefs {
  browserEnabled: boolean;
  sessionRemindersEnabled: boolean;
  dailyTargetEnabled: boolean;
  dailyTargetHour: string; // HH:mm
  appFollowUpEnabled: boolean;
  ntfyTopic: string; // Optional https://ntfy.sh/<topic> for background mobile push
  firedIds: string[]; // Dedupe keys like "s1:2027-01-04T17:45" or "target:2027-01-04"
}

const PREFS_KEY = 'roadmap_2027_notif_prefs_v1';

export function loadNotificationPrefs(): MobileNotificationPrefs {
  const defaults: MobileNotificationPrefs = {
    browserEnabled: false,
    sessionRemindersEnabled: true,
    dailyTargetEnabled: true,
    dailyTargetHour: '20:00',
    appFollowUpEnabled: true,
    ntfyTopic: '',
    firedIds: [],
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<MobileNotificationPrefs>;
    return {
      ...defaults,
      ...parsed,
      ntfyTopic: sanitizeText(parsed.ntfyTopic ?? '', 80).replace(/[^a-zA-Z0-9_-]/g, ''),
      firedIds: Array.isArray(parsed.firedIds) ? parsed.firedIds.slice(-200) : [],
    };
  } catch {
    return defaults;
  }
}

export function saveNotificationPrefs(prefs: MobileNotificationPrefs): void {
  try {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ ...prefs, firedIds: prefs.firedIds.slice(-200) })
    );
  } catch {
    // ignore
  }
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function requestMobileNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'denied';
  if (Notification.permission === 'granted') return 'granted';
  return await Notification.requestPermission();
}

export async function dispatchLocalMobileNotification(
  title: string,
  body: string,
  tag = 'roadmap-2027'
): Promise<boolean> {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([120, 60, 120]);
    } catch {
      // ignore
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return false;
  }

  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(title, {
        body,
        icon: '/icon.svg',
        badge: '/icon.svg',
        tag,
        requireInteraction: false,
      });
      return true;
    }
    new Notification(title, { body, icon: '/icon.svg', tag });
    return true;
  } catch {
    return false;
  }
}

/**
 * Send background mobile push notification via ntfy.sh (free iOS & Android app).
 * Works even when browser/laptop is closed once user subscribes to their private topic.
 *
 * Uses JSON payload (never non-ASCII HTTP headers, avoiding browser ISO-8859-1 Fetch errors)
 * and routes through same-origin /api/notify when available to avoid ntfy.sh Origin blocks.
 */
export async function sendNtfyMobilePush(
  topic: string,
  title: string,
  message: string,
  priority: 'default' | 'high' = 'default'
): Promise<{ ok: boolean; error?: string }> {
  const cleanTopic = topic.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanTopic || cleanTopic.length < 6) {
    return { ok: false, error: 'Topic must be at least 6 alphanumeric/dash characters.' };
  }

  const safeTitle = sanitizeText(title, 140) || 'Roadmap 2027 Alert';
  const safeMessage = sanitizeText(message, 1000) || 'Study session update';
  const jsonBody = JSON.stringify({
    topic: cleanTopic,
    title: safeTitle,
    message: safeMessage,
    priority: priority === 'high' ? 4 : 3,
    tags: ['rocket', 'bell'],
  });

  try {
    // 1. Prefer same-origin /api/notify relay (Vite dev/preview middleware or Vercel Function)
    //    so ntfy.sh does not reject the browser Origin header and UTF-8 emojis work cleanly.
    const relayRes = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: jsonBody,
    });

    if (relayRes.status !== 404 && relayRes.status !== 405) {
      const data = (await relayRes.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (relayRes.ok && data?.ok !== false) return { ok: true };
      return { ok: false, error: data?.error ?? `Push relay returned HTTP ${relayRes.status}` };
    }

    // 2. Fallback to root JSON endpoint (still zero non-ISO-8859-1 headers)
    const directRes = await fetch('https://ntfy.sh/', {
      method: 'POST',
      body: jsonBody,
    });
    if (!directRes.ok) {
      return { ok: false, error: `Push server returned HTTP ${directRes.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

/**
 * Generate an RFC-5545 .ics calendar file with 15-min VALARM mobile alerts
 * for all upcoming Study Sessions and Application Follow-Ups.
 */
function toIcsUtcStamp(dateStr: string, timeStr = '09:00'): string {
  const dt = new Date(`${dateStr}T${timeStr}:00`);
  if (Number.isNaN(dt.getTime())) return '20270104T090000Z';
  return dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function durationToMinutes(dur: string): number {
  if (dur === '30 min') return 30;
  if (dur === '1 hr') return 60;
  if (dur === '1.5 hr') return 90;
  if (dur === '2 hr') return 120;
  if (dur === '3 hr') return 180;
  return 60;
}

export function downloadRemindersIcs(sessions: StudySession[], applications: ApplicationItem[]) {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Roadmap2027//MobileReminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  sessions
    .filter((s) => s.status !== 'Done' && s.date)
    .forEach((s) => {
      const startDt = new Date(`${s.date}T${s.startTime || '18:00'}:00`);
      const endDt = new Date(startDt.getTime() + durationToMinutes(s.duration) * 60000);
      const dtStart = Number.isNaN(startDt.getTime())
        ? toIcsUtcStamp(s.date, s.startTime)
        : startDt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
      const dtEnd = Number.isNaN(endDt.getTime())
        ? dtStart
        : endDt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

      lines.push(
        'BEGIN:VEVENT',
        `UID:${s.id}@roadmap2027.app`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:🚀 ${s.sessionName} (${s.sessionType})`,
        `DESCRIPTION:Topic: ${s.topic} | Duration: ${s.duration}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT15M',
        'ACTION:DISPLAY',
        `DESCRIPTION:Session starts in 15 min: ${s.sessionName}`,
        'END:VALARM',
        'END:VEVENT'
      );
    });

  applications
    .filter((a) => a.status !== 'Rejected' && a.status !== 'Offer' && (a.reminderDate || a.nextFollowUp))
    .forEach((a) => {
      const d = a.reminderDate || a.nextFollowUp;
      const dtStart = toIcsUtcStamp(d, '10:00');
      lines.push(
        'BEGIN:VEVENT',
        `UID:${a.id}-followup@roadmap2027.app`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}`,
        `DTSTART:${dtStart}`,
        `DTEND:${toIcsUtcStamp(d, '10:30')}`,
        `SUMMARY:💼 Follow up: ${a.company} (${a.role})`,
        `DESCRIPTION:Application status: ${a.status}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT0M',
        'ACTION:DISPLAY',
        `DESCRIPTION:Follow up with ${a.company} today`,
        'END:VALARM',
        'END:VEVENT'
      );
    });

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'roadmap-2027-mobile-reminders.ics';
  a.click();
  URL.revokeObjectURL(url);
}
