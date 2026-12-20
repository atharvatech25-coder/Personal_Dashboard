import { AnimatePresence, motion } from 'motion/react';
import {
  Brain,
  Briefcase,
  CalendarDays,
  Clock,
  Code2,
  Download,
  Flame,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Video,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { CSFundamentalsView, MockInterviewsView, VideoLibraryView } from './components/CSMocksVideosView';
import { DashboardView } from './components/DashboardView';
import { DSAView } from './components/DSAView';
import { FocusTimerBar } from './components/FocusTimerBar';
import { LoginPage } from './components/LoginPage';
import { MonthlyPlanView } from './components/MonthlyPlanView';
import { EASE_OUT, ScrollProgressRibbon } from './components/MotionPrimitives';
import { ParticleField } from './components/ParticleField';
import { ApplicationsView, ProjectsView } from './components/ProjectsAndAppsView';
import { LockScreen, SecurityModal } from './components/SecurityModal';
import { MobileAlertsModal } from './components/MobileAlertsModal';
import { SessionsView } from './components/SessionsView';
import { RoadmapProvider, useRoadmap } from './hooks/useRoadmapStore';
import { logAuditEvent, supabase } from './lib/supabase';
import type { TabId } from './types/roadmap';
import { getLevelFromXP } from './utils/helpers';
import {
  clearActiveSession,
  getActiveSession,
  getStoredPinHash,
  setActiveSession,
  type AuthSession,
} from './utils/security';
import { sound } from './utils/sound';

const NAV_ITEMS: { id: TabId; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'months', label: 'Monthly Plan', shortLabel: 'Plan', icon: CalendarDays },
  { id: 'sessions', label: 'Sessions', shortLabel: 'Sessions', icon: Clock },
  { id: 'dsa', label: 'DSA Tracker', shortLabel: 'DSA', icon: Code2 },
  { id: 'projects', label: 'Projects', shortLabel: 'Projects', icon: FolderGit2 },
  { id: 'applications', label: 'Applications', shortLabel: 'Apps', icon: Briefcase },
  { id: 'cs', label: 'CS Basics', shortLabel: 'CS', icon: Brain },
  { id: 'mocks', label: 'Mock Log', shortLabel: 'Mocks', icon: Mic },
  { id: 'videos', label: 'Video Library', shortLabel: 'Videos', icon: Video },
];

function AppShell() {
  const { state, toggleSound, exportData, resetData } = useRoadmap();
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openNewSessionModal, setOpenNewSessionModal] = useState(false);
  const [openNewDsaModal, setOpenNewDsaModal] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [mobileAlertsOpen, setMobileAlertsOpen] = useState(false);
  const [locked, setLocked] = useState(() => Boolean(getStoredPinHash()));
  const [session, setSession] = useState<AuthSession | null>(() => getActiveSession());

  useEffect(() => {
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, supaSession) => {
      if (supaSession?.user) {
        const next: AuthSession = {
          mode: 'supabase',
          email: supaSession.user.email ?? '',
          fullName:
            (supaSession.user.user_metadata?.full_name as string | undefined) ||
            supaSession.user.email?.split('@')[0] ||
            'Coder',
          loggedInAt: new Date().toISOString(),
        };
        setActiveSession(next);
        setSession(next);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    sound.playClick();
    if (supabase && session?.mode === 'supabase') {
      await logAuditEvent('auth_signout');
      await supabase.auth.signOut();
    }
    clearActiveSession();
    setSession(null);
    setMobileMenuOpen(false);
  };

  const levelInfo = getLevelFromXP(state.xp);

  const switchTab = (tab: TabId) => {
    sound.playClick();
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!session) {
    return (
      <div className="relative min-h-dvh text-slate-100">
        <ParticleField />
        <LoginPage onAuthenticated={(next) => setSession(next)} />
        {locked && <LockScreen onUnlock={() => setLocked(false)} />}
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh text-slate-100">
      <ScrollProgressRibbon />
      {/* Continuous 120fps Interactive Canvas Particle Background */}
      <ParticleField />

      <div className="relative z-10 flex min-h-dvh">
        {/* Desktop Sidebar */}
        <aside className="glass-panel sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between border-y-0 border-l-0 p-4 lg:flex">
          <div className="space-y-6">
            <div className="flex items-center gap-2.5 px-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 text-lg shadow-lg shadow-blue-600/30">
                🚀
              </div>
              <div>
                <div className="text-sm font-bold text-white">Roadmap 2027</div>
                <div className="text-[11px] text-slate-400">Jan–Aug Placement OS</div>
              </div>
            </div>

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchTab(item.id)}
                    className={`btn-tactile relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                      active ? 'text-white' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl border border-blue-400/30 bg-blue-500/20"
                      />
                    )}
                    <Icon className={`relative z-10 h-4 w-4 ${active ? 'text-blue-300' : ''}`} />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 border-t border-slate-800/80 pt-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-white">{session.fullName}</span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign Out"
                  className="btn-tactile shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="truncate text-[10px] text-slate-500">{session.email}</div>
              <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-2">
                <span className="font-semibold text-purple-300">Lv.{levelInfo.level} · {state.xp} XP</span>
                <span className="flex items-center gap-1 font-mono-num text-orange-300">
                  <Flame className="h-3.5 w-3.5" /> {state.streakDays}d
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMobileAlertsOpen(true)}
                title="Mobile Push & Target Alerts"
                className="btn-tactile flex-1 rounded-xl border border-blue-500/30 bg-blue-500/15 p-2 text-blue-300 hover:bg-blue-500/25"
              >
                <Smartphone className="mx-auto h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSecurityOpen(true)}
                title="Security, PIN Lock & Supabase Cloud"
                className="btn-tactile flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/15 p-2 text-emerald-300 hover:bg-emerald-500/25"
              >
                <ShieldCheck className="mx-auto h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleSound}
                title={state.soundEnabled ? 'Mute UI Sounds' : 'Enable UI Sounds'}
                className="btn-tactile flex-1 rounded-xl border border-slate-800 bg-slate-900/70 p-2 text-slate-300 hover:text-white"
              >
                {state.soundEnabled ? <Volume2 className="mx-auto h-4 w-4" /> : <VolumeX className="mx-auto h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={exportData}
                title="Export JSON Backup"
                className="btn-tactile flex-1 rounded-xl border border-slate-800 bg-slate-900/70 p-2 text-slate-300 hover:text-white"
              >
                <Download className="mx-auto h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Reset workspace to initial Jan–Aug 2027 template?')) resetData();
                }}
                title="Reset Template"
                className="btn-tactile flex-1 rounded-xl border border-slate-800 bg-slate-900/70 p-2 text-slate-300 hover:text-rose-300"
              >
                <RotateCcw className="mx-auto h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile / Tablet Top Header */}
          <header className="glass-panel sticky top-0 z-30 flex items-center justify-between border-x-0 border-t-0 px-4 py-3 lg:hidden">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="btn-tactile rounded-xl border border-slate-700/70 bg-slate-900/80 p-2 text-slate-200"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5">
                <span>🚀</span>
                <span className="text-sm font-bold text-white">Roadmap 2027</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-full border border-orange-400/30 bg-orange-500/15 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-orange-300">
                <Flame className="h-3 w-3" /> {state.streakDays}d
              </span>
              <span className="flex items-center gap-1 rounded-full border border-purple-400/30 bg-purple-500/15 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-purple-300">
                <Zap className="h-3 w-3" /> {state.xp}
              </span>
              <button
                type="button"
                onClick={() => setMobileAlertsOpen(true)}
                aria-label="Open mobile notifications settings"
                className="btn-tactile rounded-xl border border-blue-500/30 bg-blue-500/15 p-2 text-blue-300"
              >
                <Smartphone className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSecurityOpen(true)}
                aria-label="Open security and cloud settings"
                className="btn-tactile rounded-xl border border-emerald-500/30 bg-emerald-500/15 p-2 text-emerald-300"
              >
                <ShieldCheck className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleSound}
                aria-label="Toggle sound"
                className="btn-tactile rounded-xl border border-slate-700/70 bg-slate-900/80 p-2 text-slate-300"
              >
                {state.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Page Container */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 pt-4 pb-24 sm:px-6 sm:pt-6 lg:pb-12">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
              >
                {activeTab === 'dashboard' && (
                  <DashboardView
                    onNavigate={switchTab}
                    onOpenNewSession={() => {
                      switchTab('sessions');
                      setOpenNewSessionModal(true);
                    }}
                    onOpenNewDsa={() => {
                      switchTab('dsa');
                      setOpenNewDsaModal(true);
                    }}
                    onOpenMobileAlerts={() => setMobileAlertsOpen(true)}
                  />
                )}
                {activeTab === 'months' && <MonthlyPlanView />}
                {activeTab === 'sessions' && (
                  <SessionsView
                    externalOpenNew={openNewSessionModal}
                    onExternalClose={() => setOpenNewSessionModal(false)}
                  />
                )}
                {activeTab === 'dsa' && (
                  <DSAView
                    externalOpenNew={openNewDsaModal}
                    onExternalClose={() => setOpenNewDsaModal(false)}
                  />
                )}
                {activeTab === 'projects' && <ProjectsView />}
                {activeTab === 'applications' && <ApplicationsView />}
                {activeTab === 'cs' && <CSFundamentalsView />}
                {activeTab === 'mocks' && <MockInterviewsView />}
                {activeTab === 'videos' && <VideoLibraryView />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="glass-panel-strong fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-x-0 border-b-0 px-2 py-2 lg:hidden">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`btn-tactile flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-medium ${
                active ? 'text-blue-300' : 'text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            switchTab('sessions');
            setOpenNewSessionModal(true);
          }}
          aria-label="Quick add session"
          className="btn-tactile flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </nav>

      {/* Mobile Slide-Out Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
              className="glass-panel-strong relative z-10 flex h-full w-72 flex-col justify-between p-5"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-white">🚀 Roadmap 2027</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => switchTab(item.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${
                          active ? 'bg-blue-500/20 text-blue-200' : 'text-slate-300'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={exportData}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" /> Backup
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Docked Focus Pomodoro Timer */}
      <FocusTimerBar />

      {/* Security, PIN Lock & Supabase Cloud Sync Modal */}
      <SecurityModal open={securityOpen} onClose={() => setSecurityOpen(false)} onLockNow={() => setLocked(true)} />

      {/* Mobile Push & PWA Alerts Modal */}
      <MobileAlertsModal open={mobileAlertsOpen} onClose={() => setMobileAlertsOpen(false)} />

      {/* PBKDF2 Workspace Lock Screen */}
      {locked && <LockScreen onUnlock={() => setLocked(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <RoadmapProvider>
      <AppShell />
      <Toaster theme="dark" position="top-right" richColors closeButton />
    </RoadmapProvider>
  );
}
