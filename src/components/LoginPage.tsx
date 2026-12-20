import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { isSupabaseConfigured, recordUserLogin, supabase } from '../lib/supabase';
import {
  evaluatePasswordStrength,
  getAuthLockoutRemaining,
  loginLocalAccount,
  registerLocalAccount,
  setActiveSession,
  type AuthSession,
} from '../utils/security';
import { sound } from '../utils/sound';
import { Badge, EASE_OUT } from './MotionPrimitives';

type AuthMode = 'signin' | 'signup' | 'magic';

export function LoginPage({ onAuthenticated }: { onAuthenticated: (session: AuthSession) => void }) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockoutSec, setLockoutSec] = useState(() => getAuthLockoutRemaining());

  useEffect(() => {
    if (lockoutSec <= 0) return;
    const id = window.setInterval(() => setLockoutSec(getAuthLockoutRemaining()), 1000);
    return () => window.clearInterval(id);
  }, [lockoutSec]);

  const pwStrength = evaluatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    sound.playClick();

    if (mode === 'magic') {
      if (!isSupabaseConfigured || !supabase) {
        setError('Magic Link requires Supabase configuration (.env.local). Use Sign In or Create Account in Local Mode.');
        return;
      }
      setBusy(true);
      try {
        const { error: magicErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: window.location.origin },
        });
        if (magicErr) setError(magicErr.message);
        else toast.success('Magic login link sent to your inbox!');
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      if (isSupabaseConfigured && supabase) {
        if (mode === 'signup') {
          if (password.length < 8) {
            setError('Password must be at least 8 characters.');
            return;
          }
          const { data, error: signUpErr } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { full_name: fullName.trim() } },
          });
          if (signUpErr) {
            setError(signUpErr.message);
            return;
          }
          if (data.session && data.user) {
            await recordUserLogin('signup');
            const session: AuthSession = {
              mode: 'supabase',
              email: data.user.email ?? email.trim(),
              fullName: fullName.trim() || data.user.email?.split('@')[0] || 'Coder',
              loggedInAt: new Date().toISOString(),
            };
            setActiveSession(session);
            sound.playSuccess();
            toast.success('Account created & signed in!');
            onAuthenticated(session);
          } else {
            toast.success('Account created! Check your email to confirm, then sign in.');
            setMode('signin');
          }
        } else {
          const { data, error: signInErr } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (signInErr) {
            setError(signInErr.message);
            return;
          }
          if (data.user) {
            await recordUserLogin('email_password');
            const session: AuthSession = {
              mode: 'supabase',
              email: data.user.email ?? email.trim(),
              fullName:
                (data.user.user_metadata?.full_name as string | undefined) ||
                data.user.email?.split('@')[0] ||
                'Coder',
              loggedInAt: new Date().toISOString(),
            };
            setActiveSession(session);
            sound.playSuccess();
            toast.success(`Welcome back, ${session.fullName}!`);
            onAuthenticated(session);
          }
        }
      } else {
        // Local PBKDF2-SHA256 Auth
        const res =
          mode === 'signup'
            ? await registerLocalAccount(fullName, email, password)
            : await loginLocalAccount(email, password);
        if (!res.ok || !res.session) {
          setError(res.error ?? 'Authentication failed.');
          setLockoutSec(getAuthLockoutRemaining());
          return;
        }
        sound.playSuccess();
        toast.success(mode === 'signup' ? `Welcome, ${res.session.fullName}!` : `Welcome back, ${res.session.fullName}!`);
        onAuthenticated(res.session);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGuestMode = () => {
    sound.playClick();
    const session: AuthSession = {
      mode: 'guest',
      email: 'guest@roadmap2027.local',
      fullName: 'Atharva (Local Mode)',
      loggedInAt: new Date().toISOString(),
    };
    setActiveSession(session);
    toast.info('Entered Local Workspace Mode');
    onAuthenticated(session);
  };

  return (
    <div className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="glass-panel-strong relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-700/60 p-6 sm:p-8"
      >
        {/* Ambient Glow */}
        <div className="pointer-events-none -top-24 -right-24 absolute h-48 w-48 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none -bottom-24 -left-24 absolute h-48 w-48 rounded-full bg-purple-500/20 blur-3xl" />

        <div className="relative space-y-5">
          {/* Header */}
          <div className="space-y-2 text-center">
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 text-2xl shadow-lg shadow-blue-600/30"
            >
              🚀
            </motion.div>
            <div className="flex items-center justify-center gap-2">
              <Badge tone={isSupabaseConfigured ? 'green' : 'blue'}>
                <ShieldCheck className="h-3 w-3" />
                {isSupabaseConfigured ? 'Supabase PKCE + RLS' : 'PBKDF2-SHA256 Secured'}
              </Badge>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Roadmap 2027 Access
            </h1>
            <p className="text-xs text-slate-400">
              Sign in to your 8-Month Coding &amp; Placement Command Center
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-800 bg-slate-950/70 p-1">
            {(
              [
                ['signin', 'Sign In'],
                ['signup', 'Create Account'],
                ['magic', 'Magic Link'],
              ] as [AuthMode, string][]
            ).map(([id, label]) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setMode(id);
                    setError('');
                  }}
                  className={`relative rounded-xl py-2 text-xs font-medium transition-colors ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="login-mode-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl border border-blue-400/30 bg-blue-600/30"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <AnimatePresence mode="popLayout">
              {mode === 'signup' && (
                <motion.div
                  key="name-field"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                >
                  <label className="mb-1 block font-medium text-slate-300">Full Name</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Atharva Deshmukh"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pr-3 pl-9 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label className="mb-1 block font-medium text-slate-300">Email Address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pr-3 pl-9 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {mode !== 'magic' && (
              <div>
                <label className="mb-1 block font-medium text-slate-300">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pr-10 pl-9 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-white"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {mode === 'signup' && password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-colors ${
                            pwStrength.score >= step
                              ? pwStrength.score >= 3
                                ? 'bg-emerald-400'
                                : 'bg-amber-400'
                              : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>Strength: {pwStrength.label}</span>
                      <span>Min 8 chars + mixed case + number</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <motion.div
                key={error}
                initial={{ x: -6, opacity: 0 }}
                animate={{ x: [0, -6, 6, -4, 4, 0], opacity: 1 }}
                transition={{ duration: 0.35, ease: EASE_OUT }}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                {error}
              </motion.div>
            )}

            {lockoutSec > 0 && (
              <div className="font-mono-num text-center text-xs text-amber-300">
                Rate-limited: wait {lockoutSec}s
              </div>
            )}

            <button
              type="submit"
              disabled={busy || lockoutSec > 0}
              className="btn-tactile flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:from-blue-500 hover:to-purple-500 disabled:opacity-50"
            >
              {busy ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <span>
                    {mode === 'signin'
                      ? 'Sign In to Dashboard'
                      : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Magic Link'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-800" />
            <span className="mx-3 shrink text-[11px] text-slate-500">or</span>
            <div className="flex-grow border-t border-slate-800" />
          </div>

          <button
            type="button"
            onClick={handleGuestMode}
            className="btn-tactile flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-400" />
            Continue in Local Workspace Mode
          </button>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <KeyRound className="h-3 w-3 text-emerald-400" /> 100k PBKDF2
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-blue-400" /> Force-RLS SQL Ready
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
