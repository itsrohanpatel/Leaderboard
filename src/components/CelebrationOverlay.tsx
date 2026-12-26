import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Sparkles, TrendingUp } from 'lucide-react';
import { CelebrationEvent } from '../utils/engagement';

interface CelebrationOverlayProps {
  event: CelebrationEvent | null;
  onComplete: (id: string) => void;
}

const CONFETTI_COLORS = ['#0F2942', '#059669', '#D97706', '#C81E1E', '#163A5F', '#F59E0B'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  opacity: number;
  shape: 'rect' | 'dot';
}

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({
  event,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!event) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const timeoutMs = event.confetti ? 2300 : 1550;
    const clearTimer = window.setTimeout(() => {
      onComplete(event.id);
    }, timeoutMs);

    if (!event.confetti || prefersReduced) {
      return () => window.clearTimeout(clearTimer);
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return () => window.clearTimeout(clearTimer);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return () => window.clearTimeout(clearTimer);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Subtle, restrained burst from upper-center so office dashboards feel clean
    const originX = width * 0.5;
    const originY = Math.min(height * 0.28, 220);
    const particleCount = 58;
    const particles: Particle[] = Array.from({ length: particleCount }, (_, i) => {
      const spread = (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = 3.2 + Math.random() * 5.2;
      return {
        x: originX + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 14,
        vx: Math.sin(spread) * speed * 1.25,
        vy: -Math.cos(spread) * speed * 0.85 - 1.2,
        size: 4 + Math.random() * 4.5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.2,
        opacity: 1,
        shape: i % 3 === 0 ? 'dot' : 'rect',
      };
    });

    let rafId = 0;
    const startTime = performance.now();
    const duration = 1750;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy += 0.16; // gentle gravity
        p.rotation += p.vr;
        p.opacity = progress > 0.62 ? Math.max(0, 1 - (progress - 0.62) / 0.38) : 1;

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.32, p.size * 1.2, p.size * 0.64);
        }
        ctx.restore();
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.clearTimeout(clearTimer);
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [event, onComplete]);

  const isMajor = event?.kind === 'major';
  const Icon = event && isMajor
    ? event.sublabel.toLowerCase().includes('rank up')
      ? TrendingUp
      : event.sublabel.toLowerCase().includes('milestone')
        ? Award
        : Sparkles
    : Sparkles;

  return (
    <div
      aria-live="polite"
      className="fixed inset-0 z-[70] pointer-events-none flex items-start justify-center pt-20 sm:pt-24 px-4"
    >
      {event?.confetti && (
        <canvas
          ref={canvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none"
        />
      )}

      <AnimatePresence>
        {event && !event.confettiOnly && (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: 14, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={`relative overflow-hidden pointer-events-none flex items-center gap-3 rounded-2xl border px-4 py-2.5 ${
              isMajor
                ? 'bg-[var(--color-ea-navy)] border-amber-400/40 text-white ea-shadow-podium-gold'
                : 'bg-white border-emerald-200 text-slate-900 ea-shadow-float'
            }`}
          >
            {isMajor && (
              <div aria-hidden="true" className="rk-sheen-overlay">
                <div className="rk-sheen-beam" />
              </div>
            )}
            <span
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                isMajor
                  ? 'bg-amber-400/15 border border-amber-400/30 text-amber-300'
                  : 'bg-[var(--color-ea-emerald-soft)] border border-emerald-200 text-[var(--color-ea-emerald)]'
              }`}
            >
              <Icon className="w-4 h-4" />
            </span>
            <span
              className={`relative text-base font-bold font-mono tabular-nums ${
                isMajor ? 'text-emerald-300' : 'text-[var(--color-ea-emerald)]'
              }`}
            >
              {event.headline}
            </span>
            {event.sublabel && (
              <span
                className={`relative text-xs font-medium ${
                  isMajor ? 'text-slate-200' : 'text-slate-600'
                }`}
              >
                {event.sublabel}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
