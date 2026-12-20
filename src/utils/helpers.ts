import type { SessionType } from '../types/roadmap';

export const TARGET_DATE_ISO = '2027-08-31T23:59:59';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysUntil(dateStr: string): number {
  if (!dateStr) return 0;
  const target = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T23:59:59`).getTime();
  const now = Date.now();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export function getCountdownParts(targetIso: string = TARGET_DATE_ISO) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

export function isOverdue(dateStr: string, status: string): boolean {
  if (!dateStr || status === 'Done') return false;
  return dateStr < todayISO();
}

export function isWithinNextDays(dateStr: string, days: number): boolean {
  if (!dateStr) return false;
  const t = todayISO();
  const end = addDaysISO(t, days);
  return dateStr >= t && dateStr <= end;
}

export function computeReminderFromStart(dateStr: string, startTime: string): string {
  if (!dateStr) return '';
  const time = startTime || '09:00';
  const [hh, mm] = time.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(hh) || Number.isNaN(mm)) return `${dateStr}T08:45`;
  const totalMins = hh * 60 + mm - 15;
  if (totalMins >= 0) {
    const rH = String(Math.floor(totalMins / 60)).padStart(2, '0');
    const rM = String(totalMins % 60).padStart(2, '0');
    return `${dateStr}T${rH}:${rM}`;
  }
  const prevDay = addDaysISO(dateStr, -1);
  const wrapped = 24 * 60 + totalMins;
  const rH = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const rM = String(wrapped % 60).padStart(2, '0');
  return `${prevDay}T${rH}:${rM}`;
}

export function pct(done: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}

export function formatDayLabel(dateStr: string): string {
  if (!dateStr) return 'Unscheduled';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatDateTimeReadable(dtStr: string): string {
  if (!dtStr) return '—';
  const d = new Date(dtStr);
  if (Number.isNaN(d.getTime())) return dtStr;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getLevelFromXP(xp: number) {
  const level = Math.floor(xp / 250) + 1;
  const currentLevelXp = xp % 250;
  const progress = Math.round((currentLevelXp / 250) * 100);
  const titles = [
    'Syntax Apprentice',
    'Complexity Scout',
    'Algorithm Builder',
    'Pattern Hunter',
    'System Architect',
    'Full-Stack Crafter',
    'Interview Contender',
    'Offer Magnet',
  ];
  const title = titles[Math.min(titles.length - 1, level - 1)];
  return { level, currentLevelXp, nextLevelXp: 250, progress, title };
}

export function getCategoryColor(type: SessionType | string): 'blue' | 'green' | 'orange' | 'purple' | 'gray' {
  if (['DSA', 'Contest', 'Revision'].includes(type)) return 'blue';
  if (['Project'].includes(type)) return 'green';
  if (['Application', 'Mock Interview'].includes(type)) return 'orange';
  if (['Java', 'Python', 'JavaScript', 'React', 'SQL'].includes(type)) return 'purple';
  return 'gray';
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
