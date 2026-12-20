import type { AppState } from '../types/roadmap';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Strictly allow only http:// and https:// URLs to prevent javascript:/data:/vbscript: XSS.
 */
export function sanitizeUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Strip ASCII control characters (preserving newlines/tabs) and enforce a max length.
 */
export function sanitizeText(raw: string | undefined | null, maxLen = 2000): string {
  if (!raw) return '';
  // eslint-disable-next-line no-control-regex
  const cleaned = raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
  return cleaned.slice(0, maxLen);
}

/**
 * Safe JSON parser immune to prototype pollution (__proto__, constructor, prototype).
 */
export function safeJsonParse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw, (key, value) => {
      if (DANGEROUS_KEYS.has(key)) return undefined;
      return value;
    }) as T;
  } catch {
    return null;
  }
}

/**
 * Validate and sanitize an imported JSON backup payload before hydrating app state.
 */
export function validateAndSanitizeBackup(rawText: string): AppState | null {
  if (!rawText || rawText.length > 2 * 1024 * 1024) return null; // 2MB max
  const parsed = safeJsonParse<AppState>(rawText);
  if (!parsed || typeof parsed !== 'object') return null;

  const requiredArrays: (keyof AppState)[] = [
    'months',
    'sessions',
    'dsaProblems',
    'projects',
    'applications',
    'csTopics',
    'mockInterviews',
    'videos',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(parsed[key])) return null;
  }

  return {
    ...parsed,
    xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.min(10_000_000, parsed.xp)) : 0,
    streakDays:
      typeof parsed.streakDays === 'number' && Number.isFinite(parsed.streakDays)
        ? Math.max(0, Math.min(3650, parsed.streakDays))
        : 1,
    activityDates: Array.isArray(parsed.activityDates)
      ? parsed.activityDates.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
      : [],
    soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    sessions: parsed.sessions.map((s) => ({
      ...s,
      sessionName: sanitizeText(s.sessionName, 200),
      topic: sanitizeText(s.topic, 160),
      subtopic: sanitizeText(s.subtopic, 240),
      notes: sanitizeText(s.notes, 4000),
      reflection: sanitizeText(s.reflection, 4000),
      resourceLink: sanitizeUrl(s.resourceLink),
      videoLink: sanitizeUrl(s.videoLink),
    })),
    dsaProblems: parsed.dsaProblems.map((d) => ({
      ...d,
      problemName: sanitizeText(d.problemName, 200),
      keyInsight: sanitizeText(d.keyInsight, 2000),
      solutionLink: sanitizeUrl(d.solutionLink),
      videoLink: sanitizeUrl(d.videoLink),
    })),
    projects: parsed.projects.map((p) => ({
      ...p,
      projectName: sanitizeText(p.projectName, 160),
      description: sanitizeText(p.description, 2000),
      githubRepo: sanitizeUrl(p.githubRepo),
      liveDemo: sanitizeUrl(p.liveDemo),
      videoWalkthrough: sanitizeUrl(p.videoWalkthrough),
      percentComplete: Math.max(0, Math.min(100, Number(p.percentComplete) || 0)),
    })),
    applications: parsed.applications.map((a) => ({
      ...a,
      company: sanitizeText(a.company, 160),
      role: sanitizeText(a.role, 160),
      jobLink: sanitizeUrl(a.jobLink),
      notes: sanitizeText(a.notes, 4000),
    })),
    csTopics: parsed.csTopics.map((c) => ({
      ...c,
      topic: sanitizeText(c.topic, 200),
      resourceLink: sanitizeUrl(c.resourceLink),
      videoLink: sanitizeUrl(c.videoLink),
      notes: sanitizeText(c.notes, 4000),
    })),
    videos: parsed.videos.map((v) => ({
      ...v,
      videoTitle: sanitizeText(v.videoTitle, 220),
      topic: sanitizeText(v.topic, 160),
      videoUrl: sanitizeUrl(v.videoUrl),
      keyTakeaways: sanitizeText(v.keyTakeaways, 4000),
      timestampNotes: sanitizeText(v.timestampNotes, 4000),
    })),
  };
}

// ============================================================================
// Web Crypto PBKDF2-SHA256 Workspace PIN Lock & State Integrity Checksum
// ============================================================================

const PIN_STORAGE_KEY = 'roadmap_2027_pin_v1';
const LOCK_OUT_KEY = 'roadmap_2027_lockout_v1';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPinPBKDF2(pin: string, existingSaltHex?: string): Promise<string> {
  const salt = existingSaltHex ? fromHex(existingSaltHex) : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const hashHex = toHex(new Uint8Array(derivedBits));
  return `${toHex(salt)}:${hashHex}`;
}

export async function verifyPinPBKDF2(pin: string, stored: string): Promise<boolean> {
  const [saltHex, expectedHash] = stored.split(':');
  if (!saltHex || !expectedHash) return false;
  const computed = await hashPinPBKDF2(pin, saltHex);
  const [, actualHash] = computed.split(':');
  return constantTimeEqual(actualHash, expectedHash);
}

export function getStoredPinHash(): string | null {
  try {
    return localStorage.getItem(PIN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function setWorkspacePin(pin: string): Promise<void> {
  const hashed = await hashPinPBKDF2(pin);
  localStorage.setItem(PIN_STORAGE_KEY, hashed);
}

export function clearWorkspacePin(): void {
  localStorage.removeItem(PIN_STORAGE_KEY);
  localStorage.removeItem(LOCK_OUT_KEY);
}

export function getLockoutRemainingSec(): number {
  try {
    const raw = localStorage.getItem(LOCK_OUT_KEY);
    if (!raw) return 0;
    const data = JSON.parse(raw) as { until: number; attempts: number };
    const rem = Math.ceil((data.until - Date.now()) / 1000);
    return rem > 0 ? rem : 0;
  } catch {
    return 0;
  }
}

export function recordFailedPinAttempt(): { lockedSeconds: number; attemptsLeft: number } {
  try {
    const raw = localStorage.getItem(LOCK_OUT_KEY);
    const prev = raw ? (JSON.parse(raw) as { until: number; attempts: number }) : { until: 0, attempts: 0 };
    const attempts = prev.attempts + 1;
    if (attempts >= 5) {
      const until = Date.now() + 30_000;
      localStorage.setItem(LOCK_OUT_KEY, JSON.stringify({ until, attempts: 0 }));
      return { lockedSeconds: 30, attemptsLeft: 0 };
    }
    localStorage.setItem(LOCK_OUT_KEY, JSON.stringify({ until: 0, attempts }));
    return { lockedSeconds: 0, attemptsLeft: 5 - attempts };
  } catch {
    return { lockedSeconds: 0, attemptsLeft: 4 };
  }
}

export function resetPinAttempts(): void {
  try {
    localStorage.removeItem(LOCK_OUT_KEY);
  } catch {
    // ignore
  }
}

export async function computeSha256(text: string): Promise<string> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return toHex(new Uint8Array(digest));
}

// ============================================================================
// Local PBKDF2 Account Auth + Session Management (Fallback when Supabase .env unset)
// ============================================================================

export interface AuthSession {
  mode: 'supabase' | 'local' | 'guest';
  email: string;
  fullName: string;
  loggedInAt: string;
}

interface LocalAccountRecord {
  email: string;
  fullName: string;
  passwordHash: string;
  createdAt: string;
}

const ACCOUNTS_KEY = 'roadmap_2027_accounts_v1';
const SESSION_KEY = 'roadmap_2027_session_v1';
const AUTH_LOCKOUT_KEY = 'roadmap_2027_auth_lock_v1';

export function getActiveSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = safeJsonParse<AuthSession>(raw);
    if (!parsed || !parsed.mode || !parsed.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setActiveSession(session: AuthSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearActiveSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function evaluatePasswordStrength(pw: string): { score: number; label: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ['Too Short', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: labels[score] };
}

export function getAuthLockoutRemaining(): number {
  try {
    const raw = localStorage.getItem(AUTH_LOCKOUT_KEY);
    if (!raw) return 0;
    const data = JSON.parse(raw) as { until: number; attempts: number };
    const rem = Math.ceil((data.until - Date.now()) / 1000);
    return rem > 0 ? rem : 0;
  } catch {
    return 0;
  }
}

export async function registerLocalAccount(
  fullName: string,
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string; session?: AuthSession }> {
  const cleanEmail = sanitizeText(email, 254).toLowerCase();
  const cleanName = sanitizeText(fullName, 120) || cleanEmail.split('@')[0];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters.' };
  }

  const raw = localStorage.getItem(ACCOUNTS_KEY);
  const accounts = (raw ? safeJsonParse<LocalAccountRecord[]>(raw) : null) ?? [];
  if (accounts.some((a) => a.email === cleanEmail)) {
    return { ok: false, error: 'An account with this email already exists. Please sign in.' };
  }

  const passwordHash = await hashPinPBKDF2(password);
  const nextAccounts: LocalAccountRecord[] = [
    ...accounts,
    { email: cleanEmail, fullName: cleanName, passwordHash, createdAt: new Date().toISOString() },
  ];
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextAccounts));

  const session: AuthSession = {
    mode: 'local',
    email: cleanEmail,
    fullName: cleanName,
    loggedInAt: new Date().toISOString(),
  };
  setActiveSession(session);
  return { ok: true, session };
}

export async function loginLocalAccount(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string; session?: AuthSession }> {
  const rem = getAuthLockoutRemaining();
  if (rem > 0) {
    return { ok: false, error: `Too many failed attempts. Try again in ${rem}s.` };
  }

  const cleanEmail = sanitizeText(email, 254).toLowerCase();
  const raw = localStorage.getItem(ACCOUNTS_KEY);
  const accounts = (raw ? safeJsonParse<LocalAccountRecord[]>(raw) : null) ?? [];
  const account = accounts.find((a) => a.email === cleanEmail);
  const valid = account ? await verifyPinPBKDF2(password, account.passwordHash) : false;

  if (!valid || !account) {
    const lockRaw = localStorage.getItem(AUTH_LOCKOUT_KEY);
    const prev = lockRaw ? (JSON.parse(lockRaw) as { until: number; attempts: number }) : { until: 0, attempts: 0 };
    const attempts = prev.attempts + 1;
    if (attempts >= 5) {
      localStorage.setItem(AUTH_LOCKOUT_KEY, JSON.stringify({ until: Date.now() + 30_000, attempts: 0 }));
      return { ok: false, error: 'Too many failed attempts. Locked for 30s.' };
    }
    localStorage.setItem(AUTH_LOCKOUT_KEY, JSON.stringify({ until: 0, attempts }));
    return { ok: false, error: `Invalid email or password (${5 - attempts} tries left).` };
  }

  localStorage.removeItem(AUTH_LOCKOUT_KEY);
  const session: AuthSession = {
    mode: 'local',
    email: account.email,
    fullName: account.fullName,
    loggedInAt: new Date().toISOString(),
  };
  setActiveSession(session);
  return { ok: true, session };
}
