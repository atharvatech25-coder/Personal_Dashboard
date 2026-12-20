import { motion } from 'motion/react';
import {
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  KeyRound,
  Lock,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useRoadmap } from '../hooks/useRoadmapStore';
import { isSupabaseConfigured, logAuditEvent, pushStateToCloud, supabase } from '../lib/supabase';
import {
  clearWorkspacePin,
  getLockoutRemainingSec,
  getStoredPinHash,
  recordFailedPinAttempt,
  resetPinAttempts,
  setWorkspacePin,
  verifyPinPBKDF2,
} from '../utils/security';
import { Badge, EASE_OUT, ModalShell } from './MotionPrimitives';

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [lockoutSec, setLockoutSec] = useState(() => getLockoutRemainingSec());

  useEffect(() => {
    if (lockoutSec <= 0) return;
    const id = window.setInterval(() => setLockoutSec(getLockoutRemainingSec()), 1000);
    return () => window.clearInterval(id);
  }, [lockoutSec]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const rem = getLockoutRemainingSec();
    if (rem > 0) {
      setLockoutSec(rem);
      return;
    }
    const stored = getStoredPinHash();
    if (!stored) {
      onUnlock();
      return;
    }
    const ok = await verifyPinPBKDF2(pin, stored);
    if (ok) {
      resetPinAttempts();
      setPin('');
      setError('');
      onUnlock();
    } else {
      const res = recordFailedPinAttempt();
      setPin('');
      if (res.lockedSeconds > 0) {
        setLockoutSec(res.lockedSeconds);
        setError(`Too many failed attempts. Locked for ${res.lockedSeconds}s.`);
      } else {
        setError(`Incorrect PIN. ${res.attemptsLeft} attempt(s) remaining.`);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060811]/90 p-4 backdrop-blur-2xl">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
        className="glass-panel-strong w-full max-w-sm rounded-2xl border border-blue-400/25 p-6 text-center"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-300">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-white">Workspace Locked</h2>
        <p className="mt-1 text-xs text-slate-400">Protected with PBKDF2-SHA256 (100,000 iterations)</p>

        <form onSubmit={handleUnlock} className="mt-5 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            maxLength={12}
            disabled={lockoutSec > 0}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter workspace PIN"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-center font-mono-num text-base tracking-[0.35em] text-white outline-none focus:border-blue-500"
          />
          {error && <p className="text-xs text-rose-400">{error}</p>}
          {lockoutSec > 0 && <p className="font-mono-num text-xs text-amber-300">Cooldown: {lockoutSec}s</p>}
          <button
            type="submit"
            disabled={lockoutSec > 0 || !pin}
            className="btn-tactile flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Unlock className="h-4 w-4" /> Unlock Workspace
          </button>
        </form>
      </motion.div>
    </div>
  );
}

export function SecurityModal({
  open,
  onClose,
  onLockNow,
}: {
  open: boolean;
  onClose: () => void;
  onLockNow: () => void;
}) {
  const { state, exportData, importData } = useRoadmap();
  const [hasPin, setHasPin] = useState(() => Boolean(getStoredPinHash()));
  const [newPin, setNewPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      setAuthUserEmail(data.user?.email ?? null);
    });
  }, [open]);

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      toast.error('Use at least 4 characters/digits for your PIN.');
      return;
    }
    await setWorkspacePin(newPin.trim());
    setHasPin(true);
    setNewPin('');
    toast.success('PBKDF2-SHA256 Workspace PIN enabled!');
  };

  const handleRemovePin = () => {
    clearWorkspacePin();
    setHasPin(false);
    toast.info('Workspace PIN lock removed.');
  };

  const handleAuth = async (mode: 'signin' | 'signup') => {
    if (!supabase) return;
    setBusy(true);
    try {
      const res =
        mode === 'signin'
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password });
      if (res.error) {
        toast.error(res.error.message);
      } else {
        setAuthUserEmail(res.data.user?.email ?? email);
        await logAuditEvent(mode === 'signin' ? 'auth_signin' : 'auth_signup');
        toast.success(mode === 'signin' ? 'Signed in securely!' : 'Account created — check email if confirmation is on.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await logAuditEvent('auth_signout');
    await supabase.auth.signOut();
    setAuthUserEmail(null);
    toast.info('Signed out.');
  };

  const handleCloudSync = async () => {
    setBusy(true);
    try {
      const res = await pushStateToCloud(state);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Backup file exceeds 2MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importData(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="🛡️ Security, Privacy & Supabase Cloud"
      subtitle="Defense-in-depth protections + PostgreSQL Row-Level Security"
    >
      <div className="space-y-4 text-xs">
        {/* Active Defenses */}
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
          <div className="mb-2 flex items-center gap-2 font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4" /> Active Security Controls
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {[
              'HTTP(S)-only URL XSS Sanitizer',
              'Prototype-Pollution JSON Guard',
              'SHA-256 Local Integrity Checksum',
              'Strict CSP & Frame-Deny Headers',
              'PBKDF2-SHA256 PIN (100k rounds)',
              'Supabase Force-RLS SQL Schema',
            ].map((item) => (
              <div key={item} className="flex items-center gap-1.5 text-slate-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Workspace PIN Lock */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <KeyRound className="h-4 w-4 text-blue-400" /> Workspace PIN Lock
            </span>
            <Badge tone={hasPin ? 'green' : 'gray'}>{hasPin ? 'Protected' : 'Off'}</Badge>
          </div>
          <form onSubmit={handleSetPin} className="flex flex-wrap gap-2">
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder={hasPin ? 'New PIN (4+ chars)' : 'Set PIN (4+ chars)'}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-white outline-none focus:border-blue-500"
            />
            <button type="submit" className="btn-tactile rounded-xl bg-blue-600 px-3 py-1.5 font-semibold text-white">
              {hasPin ? 'Update PIN' : 'Enable PIN'}
            </button>
            {hasPin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLockNow();
                  }}
                  className="btn-tactile rounded-xl border border-blue-400/30 bg-blue-500/20 px-3 py-1.5 font-semibold text-blue-200"
                >
                  Lock Now
                </button>
                <button
                  type="button"
                  onClick={handleRemovePin}
                  className="btn-tactile rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-1.5 text-rose-300"
                >
                  Remove
                </button>
              </>
            )}
          </form>
        </div>

        {/* Supabase Auth & Cloud Sync */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <Cloud className="h-4 w-4 text-purple-400" /> Supabase Cloud Sync (PKCE + RLS)
            </span>
            <Badge tone={isSupabaseConfigured ? 'green' : 'yellow'}>
              {isSupabaseConfigured ? 'Connected' : 'Local Mode'}
            </Badge>
          </div>

          {!isSupabaseConfigured ? (
            <div className="space-y-2 text-slate-300">
              <div className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-200">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <p className="min-w-0 break-words">
                  Run <code className="rounded bg-slate-800 px-1 py-0.5">supabase/schema.sql</code> in your Supabase SQL
                  Editor, then add <code className="rounded bg-slate-800 px-1 py-0.5">VITE_SUPABASE_URL</code> and{' '}
                  <code className="rounded bg-slate-800 px-1 py-0.5">VITE_SUPABASE_ANON_KEY</code> to{' '}
                  <code className="rounded bg-slate-800 px-1 py-0.5">.env.local</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(
                    'VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co\nVITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY'
                  );
                  toast.success('.env.local template copied!');
                }}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200"
              >
                <Copy className="h-3 w-3" /> Copy .env.local Template
              </button>
            </div>
          ) : authUserEmail ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-emerald-300">Signed in as {authUserEmail}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCloudSync}
                  className="btn-tactile rounded-xl bg-purple-600 px-3 py-1.5 font-semibold text-white"
                >
                  Sync to Cloud
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="btn-tactile inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-300"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 8 chars)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAuth('signin')}
                  className="btn-tactile rounded-xl bg-purple-600 px-3 py-1.5 font-semibold text-white"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAuth('signup')}
                  className="btn-tactile rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200"
                >
                  Create Account
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Validated Backup Export / Import */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <span className="font-semibold text-white">Validated JSON Backup</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={exportData}
              className="btn-tactile inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-tactile inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200"
            >
              <Upload className="h-3.5 w-3.5" /> Import
            </button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleFileUpload} />
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
