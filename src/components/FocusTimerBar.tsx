import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Pause, Play, Plus, Square, Timer } from 'lucide-react';
import { useRoadmap } from '../hooks/useRoadmapStore';
import { EASE_OUT, ProgressRing, PulseBeacon } from './MotionPrimitives';

export function FocusTimerBar() {
  const { state, focusTimer, toggleFocusRunning, addFocusMinutes, stopFocusTimer, updateSession } = useRoadmap();
  const activeSession = state.sessions.find((s) => s.id === focusTimer.sessionId);

  const mins = Math.floor(focusTimer.secondsLeft / 60);
  const secs = focusTimer.secondsLeft % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const pctDone =
    focusTimer.totalSeconds > 0
      ? Math.round(((focusTimer.totalSeconds - focusTimer.secondsLeft) / focusTimer.totalSeconds) * 100)
      : 0;

  return (
    <AnimatePresence>
      {focusTimer.sessionId && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
          className="glass-panel-strong fixed right-3 bottom-20 left-3 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-blue-400/30 p-3 shadow-2xl shadow-blue-950/60 lg:right-6 lg:bottom-6 lg:left-auto lg:w-[420px]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <ProgressRing
              percent={pctDone}
              size={52}
              stroke={5}
              color="#3b82f6"
              label={<span className="text-[11px]">{formatted}</span>}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-blue-300">
                {focusTimer.running ? <PulseBeacon color="bg-blue-400" /> : <Timer className="h-3.5 w-3.5" />}
                <span>Deep Focus Mode</span>
              </div>
              <p className="truncate text-sm font-semibold text-white">
                {activeSession?.sessionName ?? 'Study Session'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleFocusRunning}
              title={focusTimer.running ? 'Pause' : 'Resume'}
              className="btn-tactile rounded-xl bg-blue-500/20 p-2 text-blue-200 hover:bg-blue-500/30"
            >
              {focusTimer.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => addFocusMinutes(5)}
              title="Add 5 minutes"
              className="btn-tactile flex items-center gap-0.5 rounded-xl bg-slate-800/80 px-2 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />5m
            </button>
            {activeSession && activeSession.status !== 'Done' && (
              <button
                type="button"
                onClick={() => {
                  updateSession(activeSession.id, { status: 'Done' });
                  stopFocusTimer();
                }}
                title="Complete Session"
                className="btn-tactile rounded-xl bg-emerald-500/20 p-2 text-emerald-300 hover:bg-emerald-500/30"
              >
                <CheckCircle2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={stopFocusTimer}
              title="Close Timer"
              className="btn-tactile rounded-xl bg-slate-800/80 p-2 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
            >
              <Square className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
