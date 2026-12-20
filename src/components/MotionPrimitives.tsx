import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useScroll, useSpring } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 10, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.28, ease: EASE_OUT },
  },
};

export function ScrollProgressRibbon() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-[2px] origin-left bg-gradient-to-r from-blue-500 via-purple-500 to-emerald-400"
      style={{ scaleX }}
    />
  );
}

export function FlipDigit({ value }: { value: number }) {
  const text = String(value).padStart(2, '0');
  return (
    <div className="relative flex h-7 items-center justify-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text}
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -10, opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="font-mono-num inline-block text-lg font-bold text-white sm:text-xl"
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

export function SpotlightCard({
  children,
  className = '',
  glowColor = 'rgba(59, 130, 246, 0.14)',
}: {
  children: ReactNode;
  className?: string;
  glowColor?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mouseX = useMotionValue(-400);
  const mouseY = useMotionValue(-400);
  const smoothX = useSpring(mouseX, { stiffness: 320, damping: 30 });
  const smoothY = useSpring(mouseY, { stiffness: 320, damping: 30 });
  const spotlightBg = useMotionTemplate`radial-gradient(280px circle at ${smoothX}px ${smoothY}px, ${glowColor}, transparent 75%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handleMouseLeave = () => {
    mouseX.set(-400);
    mouseY.set(-400);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
      className={`glass-panel card-hover relative overflow-hidden ${className}`}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-200 hover:opacity-100 [@media(hover:hover)]:group-hover:opacity-100"
        style={{ background: spotlightBg, opacity: 1 }}
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

export function PulseBeacon({ color = 'bg-emerald-400' }: { color?: string }) {
  return (
    <span className="relative flex h-2 w-2">
      <motion.span
        animate={{ scale: [1, 2.1, 1], opacity: [0.75, 0, 0.75] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
        className={`absolute inline-flex h-full w-full rounded-full ${color}`}
      />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${color}`} />
    </span>
  );
}

export function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const spring = useSpring(value, { stiffness: 180, damping: 24, mass: 0.6 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  useEffect(() => {
    const unsub = spring.on('change', (v) => setDisplay(Math.round(v)));
    return () => unsub();
  }, [spring]);

  return (
    <span className="font-mono-num">
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

export function ProgressBar({
  percent,
  color = 'blue',
  height = 'h-2',
  showShimmer = false,
}: {
  percent: number;
  color?: 'blue' | 'green' | 'orange' | 'purple';
  height?: string;
  showShimmer?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const colorMap = {
    blue: 'from-blue-500 to-cyan-400 shadow-blue-500/30',
    green: 'from-emerald-500 to-teal-400 shadow-emerald-500/30',
    orange: 'from-orange-500 to-amber-400 shadow-orange-500/30',
    purple: 'from-purple-500 to-fuchsia-400 shadow-purple-500/30',
  };

  return (
    <div className={`relative w-full overflow-hidden rounded-full bg-slate-800/80 ${height}`}>
      <motion.div
        className={`relative h-full w-full origin-left rounded-full bg-gradient-to-r shadow-sm ${colorMap[color]}`}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: 0.55, ease: EASE_OUT }}
        style={{ transformOrigin: 'left center' }}
      >
        {showShimmer && clamped > 0 && (
          <div className="progress-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
        )}
      </motion.div>
    </div>
  );
}

export function ProgressRing({
  percent,
  size = 84,
  stroke = 7,
  color = '#3b82f6',
  label,
  sublabel,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: ReactNode;
  sublabel?: string;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.7, ease: EASE_OUT }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono-num text-sm font-bold text-white">{label ?? `${clamped}%`}</span>
        {sublabel && <span className="text-[10px] text-slate-400">{sublabel}</span>}
      </div>
    </div>
  );
}

type BadgeTone = 'blue' | 'green' | 'orange' | 'purple' | 'red' | 'yellow' | 'gray';

const TONE_CLASSES: Record<BadgeTone, string> = {
  blue: 'bg-blue-500/15 text-blue-300 border-blue-400/25',
  green: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
  orange: 'bg-orange-500/15 text-orange-300 border-orange-400/25',
  purple: 'bg-purple-500/15 text-purple-300 border-purple-400/25',
  red: 'bg-rose-500/15 text-rose-300 border-rose-400/25',
  yellow: 'bg-amber-500/15 text-amber-300 border-amber-400/25',
  gray: 'bg-slate-700/50 text-slate-300 border-slate-600/40',
};

export function Badge({ children, tone = 'gray' }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'Done':
    case 'Complete':
    case 'Solved':
    case 'Deployed':
    case 'Offer':
    case 'Confident':
    case 'Completed':
    case 'Easy':
    case 'Low':
      return 'green';
    case 'In Progress':
    case 'Interview':
    case 'Revised':
    case 'Scheduled':
    case 'DSA':
      return 'blue';
    case 'Applied':
    case 'Medium':
    case 'Learning':
    case 'Attempted':
      return 'yellow';
    case 'Missed':
    case 'Needs Revision':
    case 'Blocked':
    case 'Rejected':
    case 'Hard':
    case 'High':
      return 'red';
    case 'OA Scheduled':
      return 'orange';
    default:
      return 'gray';
  }
}

export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className="glass-panel-strong relative z-10 max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl p-5 sm:max-w-xl sm:rounded-2xl sm:p-6"
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">{title}</h3>
                {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="btn-tactile rounded-lg border border-slate-700/60 bg-slate-800/70 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
