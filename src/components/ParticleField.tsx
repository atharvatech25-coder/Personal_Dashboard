import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  z: number;
  color: string;
  alpha: number;
  pulsePhase: number;
  pulseSpeed: number;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ClickRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

const PALETTE = [
  '96, 165, 250',
  '192, 132, 252',
  '52, 211, 153',
  '251, 146, 60',
  '226, 232, 240',
];

export function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const mouse = { x: -9999, y: -9999, active: false };
    let rafId = 0;
    let lastTime = performance.now();
    let auroraPhase = 0;
    let meteorCooldown = 1400;

    const meteors: Meteor[] = [];
    const ripples: ClickRipple[] = [];

    const makeParticles = (): Particle[] => {
      const count = width < 640 ? 48 : width < 1024 ? 76 : 112;
      const list: Particle[] = [];
      for (let i = 0; i < count; i++) {
        const z = 0.35 + Math.random() * 0.65;
        const speedBase = (0.014 + Math.random() * 0.026) * z;
        const angle = Math.random() * Math.PI * 2;
        const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
        list.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: Math.cos(angle) * speedBase,
          vy: Math.sin(angle) * speedBase,
          radius: (0.95 + Math.random() * 2.0) * z,
          z,
          color,
          alpha: 0.28 + Math.random() * 0.56,
          pulsePhase: Math.random() * Math.PI * 2,
          pulseSpeed: 0.0014 + Math.random() * 0.0022,
        });
      }
      return list;
    };

    let particles = makeParticles();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = makeParticles();
    };

    resize();

    const onMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const onMouseLeave = () => {
      mouse.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reducedMotion) return;
      const color = PALETTE[Math.floor(Math.random() * 4)];
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: 150,
        alpha: 0.42,
        color,
      });
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = p.x - e.clientX;
        const dy = p.y - e.clientY;
        const dSq = dx * dx + dy * dy;
        if (dSq < 25000 && dSq > 1) {
          const d = Math.sqrt(dSq);
          p.x += (dx / d) * 8 * p.z;
          p.y += (dy / d) * 8 * p.z;
        }
      }
    };

    const spawnMeteor = () => {
      const fromTop = Math.random() > 0.35;
      const startX = fromTop ? Math.random() * width * 0.85 : -40;
      const startY = fromTop ? -30 : Math.random() * height * 0.45;
      const speed = 0.42 + Math.random() * 0.32;
      const angle = Math.PI * (0.16 + Math.random() * 0.14);
      meteors.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 70 + Math.random() * 70,
        life: 0,
        maxLife: 900 + Math.random() * 600,
        color: PALETTE[Math.floor(Math.random() * 3)],
      });
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(now - lastTime, 32);
      lastTime = now;
      auroraPhase += dt * 0.00045;

      ctx.clearRect(0, 0, width, height);

      const shiftX = Math.sin(auroraPhase) * width * 0.05;
      const shiftY = Math.cos(auroraPhase * 0.8) * height * 0.04;

      const g1 = ctx.createRadialGradient(
        width * 0.15 + shiftX,
        height * 0.16 + shiftY,
        0,
        width * 0.15 + shiftX,
        height * 0.16 + shiftY,
        Math.max(width, height) * 0.48
      );
      g1.addColorStop(0, 'rgba(59, 130, 246, 0.105)');
      g1.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(
        width * 0.84 - shiftX,
        height * 0.78 - shiftY,
        0,
        width * 0.84 - shiftX,
        height * 0.78 - shiftY,
        Math.max(width, height) * 0.48
      );
      g2.addColorStop(0, 'rgba(168, 85, 247, 0.095)');
      g2.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      if (isFinePointer && mouse.active && !reducedMotion) {
        const gm = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 170);
        gm.addColorStop(0, 'rgba(96, 165, 250, 0.075)');
        gm.addColorStop(1, 'rgba(96, 165, 250, 0)');
        ctx.fillStyle = gm;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 170, 0, Math.PI * 2);
        ctx.fill();
      }

      const maxDist = width < 640 ? 98 : 140;
      const maxDistSq = maxDist * maxDist;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!reducedMotion) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.pulsePhase += p.pulseSpeed * dt;

          if (isFinePointer && mouse.active) {
            const dx = p.x - mouse.x;
            const dy = p.y - mouse.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 21000 && distSq > 1) {
              const dist = Math.sqrt(distSq);
              const force = ((145 - dist) / 145) * 0.018 * dt * p.z;
              p.x += (dx / dist) * force;
              p.y += (dy / dist) * force;
            }
          }

          if (p.x < -20) p.x = width + 20;
          else if (p.x > width + 20) p.x = -20;
          if (p.y < -20) p.y = height + 20;
          else if (p.y > height + 20) p.y = -20;
        }

        const pulseAlpha = p.alpha * (0.76 + 0.24 * Math.sin(p.pulsePhase));

        if (p.radius > 1.65) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 3.4, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.color}, ${pulseAlpha * 0.16})`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${pulseAlpha})`;
        ctx.fill();
      }

      ctx.lineWidth = 0.75;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxDistSq) {
            const alpha = (1 - dSq / maxDistSq) * 0.16;
            ctx.strokeStyle = `rgba(148, 163, 184, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      if (!reducedMotion) {
        meteorCooldown -= dt;
        if (meteorCooldown <= 0) {
          spawnMeteor();
          meteorCooldown = 2600 + Math.random() * 2800;
        }

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.life += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.life >= m.maxLife || m.x > width + 180 || m.y > height + 180) {
            meteors.splice(i, 1);
            continue;
          }
          const progress = m.life / m.maxLife;
          const fade = Math.sin(progress * Math.PI);
          const mag = Math.hypot(m.vx, m.vy) || 1;
          const tailX = m.x - (m.vx / mag) * m.length;
          const tailY = m.y - (m.vy / mag) * m.length;

          const grad = ctx.createLinearGradient(tailX, tailY, m.x, m.y);
          grad.addColorStop(0, `rgba(${m.color}, 0)`);
          grad.addColorStop(1, `rgba(${m.color}, ${0.65 * fade})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(m.x, m.y, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * fade})`;
          ctx.fill();
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.radius += dt * 0.24;
          r.alpha *= Math.pow(0.992, dt);
          if (r.radius >= r.maxRadius || r.alpha < 0.01) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${r.color}, ${r.alpha})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else if (!reducedMotion) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    if (isFinePointer) {
      window.addEventListener('mousemove', onMouseMove, { passive: true });
      window.addEventListener('mouseleave', onMouseLeave);
    }

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      if (isFinePointer) {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseleave', onMouseLeave);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
      style={{ transform: 'translate3d(0, 0, 0)' }}
    />
  );
}
