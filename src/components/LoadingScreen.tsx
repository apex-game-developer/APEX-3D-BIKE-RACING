import React, { useEffect, useRef, useState } from 'react';
import type { LoadingStageEvent } from '../types/game';

interface LoadingScreenProps {
  stage: LoadingStageEvent;
  visible: boolean;
  paused?: boolean;
  onSpoolCue?: () => void;
  onImpactCue?: () => void;
  onDissolveStart?: () => void;
  onComplete?: () => void;
}

interface SpeedStreak {
  x: number;
  y: number;
  length: number;
  speed: number;
  thickness: number;
  color: 'cyan' | 'crimson' | 'white';
  laneSign: 1 | -1;
  alpha: number;
}

interface ImpactEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: 'cyan' | 'crimson' | 'gold';
}

const TOTAL_DURATION_SEC = 5.0;
const IMPACT_TIME_SEC = 1.2;
const TELEMETRY_TIME_SEC = 3.2;
const DISSOLVE_TIME_SEC = 4.4;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  stage,
  visible,
  paused = false,
  onSpoolCue,
  onImpactCue,
  onDissolveStart,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const stageReadyRef = useRef(stage.ready);
  stageReadyRef.current = stage.ready;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const callbacksRef = useRef({
    onSpoolCue,
    onImpactCue,
    onDissolveStart,
    onComplete,
  });
  callbacksRef.current = {
    onSpoolCue,
    onImpactCue,
    onDissolveStart,
    onComplete,
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (!visible) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      if (!canvas) return;
      width = Math.max(1, window.innerWidth || 1280);
      height = Math.max(1, window.innerHeight || 720);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });

    // Initialize high-velocity electric-blue & crimson light streaks
    const streaks: SpeedStreak[] = Array.from({ length: 44 }, (_, i) => {
      const fromLeft = i % 2 === 0;
      return {
        x: Math.random() * width,
        y: height * (0.1 + Math.random() * 0.8),
        length: 90 + Math.random() * 240,
        speed: 950 + Math.random() * 1900,
        thickness: 1 + Math.random() * 2.2,
        color: i % 5 === 0 ? 'white' : i % 2 === 0 ? 'cyan' : 'crimson',
        laneSign: fromLeft ? 1 : -1,
        alpha: 0.28 + Math.random() * 0.65,
      };
    });

    // Particle embers spawned on the 1.2s logo slam impact
    const embers: ImpactEmber[] = [];
    let embersSpawned = false;
    let spoolFired = false;
    let impactFired = false;
    let dissolveFired = false;
    let completeFired = false;

    const spawnEmberBurst = () => {
      const cx = width * 0.5;
      const cy = height * 0.46;
      for (let i = 0; i < 64; i += 1) {
        const angle = (Math.PI * 2 * i) / 64 + (Math.random() - 0.5) * 0.22;
        const speed = 110 + Math.random() * 440;
        embers.push({
          x: cx + (Math.random() - 0.5) * Math.min(220, width * 0.25),
          y: cy + (Math.random() - 0.5) * 34,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.65 - 24,
          radius: 1.1 + Math.random() * 2.4,
          life: 0,
          maxLife: 1.2 + Math.random() * 1.9,
          color: i % 5 === 0 ? 'gold' : i % 2 === 0 ? 'crimson' : 'cyan',
        });
      }
    };

    let simTimeSec = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const drawFrame = (t: number, dt: number) => {
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.46;
      const minDim = Math.min(width, height);

      // 1. Subtle perspective asphalt speed horizon (fades in gently)
      const gridAlpha =
        t < IMPACT_TIME_SEC
          ? 0.08 * clamp01(t / IMPACT_TIME_SEC)
          : 0.14 * (1 - clamp01((t - DISSOLVE_TIME_SEC) / 0.55));
      if (gridAlpha > 0.005) {
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${gridAlpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        const horizonY = height * 0.72;
        for (let r = -6; r <= 6; r += 1) {
          ctx.beginPath();
          ctx.moveTo(cx + r * 26, horizonY);
          ctx.lineTo(cx + r * (width * 0.22), height + 10);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Electric-blue & crimson-red neon speed streaks
      const isSurge = t < IMPACT_TIME_SEC;
      const isDissolve = t >= DISSOLVE_TIME_SEC;
      const streakEnergy = isSurge
        ? 0.45 + 0.95 * clamp01(t / IMPACT_TIME_SEC)
        : isDissolve
          ? 1.5
          : 0.36;
      const speedMult = isSurge ? 1.45 : isDissolve ? 2.4 : 0.65;

      if (!reducedMotion) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of streaks) {
          s.x += s.speed * s.laneSign * speedMult * dt;
          if (s.laneSign === 1 && s.x - s.length > width) {
            s.x = -s.length;
            s.y = height * (0.08 + Math.random() * 0.84);
          } else if (s.laneSign === -1 && s.x + s.length < 0) {
            s.x = width + s.length;
            s.y = height * (0.08 + Math.random() * 0.84);
          }

          // Pull streaks vertically toward center horizon during Phase 1 ignition surge
          const convergence = isSurge ? clamp01(t / IMPACT_TIME_SEC) * 0.35 : 0;
          const drawY = s.y + (cy - s.y) * convergence;
          const xStart = s.x;
          const xEnd = s.x - s.length * s.laneSign * (isSurge ? 1.25 : 0.85);

          const grad = ctx.createLinearGradient(xStart, drawY, xEnd, drawY);
          const a = Math.min(0.95, s.alpha * streakEnergy);
          if (s.color === 'cyan') {
            grad.addColorStop(0, `rgba(56, 189, 248, ${a.toFixed(3)})`);
            grad.addColorStop(0.4, `rgba(6, 182, 212, ${(a * 0.55).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
          } else if (s.color === 'crimson') {
            grad.addColorStop(0, `rgba(244, 63, 94, ${a.toFixed(3)})`);
            grad.addColorStop(0.4, `rgba(225, 29, 72, ${(a * 0.55).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
          } else {
            grad.addColorStop(0, `rgba(248, 250, 252, ${(a * 0.85).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          }

          ctx.strokeStyle = grad;
          ctx.lineWidth = s.thickness;
          ctx.beginPath();
          ctx.moveTo(xStart, drawY);
          ctx.lineTo(xEnd, drawY);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Phase 1 converging energy core & anamorphic lens flare (0.0s -> 1.45s)
      if (t < 1.65) {
        const charge =
          t < IMPACT_TIME_SEC
            ? easeInOutCubic(clamp01(t / IMPACT_TIME_SEC))
            : 1 - clamp01((t - IMPACT_TIME_SEC) / 0.45);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Core radial energy bloom
        const coreR = minDim * (0.08 + charge * 0.28);
        const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
        coreGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.88 * charge).toFixed(3)})`);
        coreGrad.addColorStop(0.22, `rgba(56, 189, 248, ${(0.58 * charge).toFixed(3)})`);
        coreGrad.addColorStop(0.55, `rgba(225, 29, 72, ${(0.28 * charge).toFixed(3)})`);
        coreGrad.addColorStop(1, 'rgba(5, 7, 12, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fill();

        // Anamorphic horizontal lens flare blade
        const flareW = width * (0.28 + charge * 0.68);
        const flareGrad = ctx.createLinearGradient(
          cx - flareW * 0.5,
          cy,
          cx + flareW * 0.5,
          cy,
        );
        flareGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        flareGrad.addColorStop(0.32, `rgba(56, 189, 248, ${(0.45 * charge).toFixed(3)})`);
        flareGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.92 * charge).toFixed(3)})`);
        flareGrad.addColorStop(0.68, `rgba(244, 63, 94, ${(0.45 * charge).toFixed(3)})`);
        flareGrad.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = flareGrad;
        ctx.fillRect(cx - flareW * 0.5, cy - 2.2, flareW, 4.4);
        ctx.restore();
      }

      // 4. Phase 2 Impact shockwave rings (1.20s -> 2.15s)
      if (t >= IMPACT_TIME_SEC && t < 2.25 && !reducedMotion) {
        const waveP = clamp01((t - IMPACT_TIME_SEC) / 0.95);
        const eased = easeOutExpo(waveP);
        const maxR = Math.hypot(width, height) * 0.52;
        const r1 = 22 + eased * maxR;
        const r2 = 10 + eased * maxR * 0.74;
        const alpha = (1 - waveP) * 0.62;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 3.5 * (1 - waveP));
        ctx.beginPath();
        ctx.arc(cx, cy, r1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(225, 29, 72, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 2.4 * (1 - waveP));
        ctx.beginPath();
        ctx.arc(cx, cy, r2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Particle sparks & glowing embers (1.20s -> 5.0s)
      if (embers.length > 0 && !reducedMotion) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const e of embers) {
          e.life += dt;
          if (e.life > e.maxLife) continue;
          const drag = Math.pow(0.982, dt * 60);
          e.vx *= drag;
          e.vy = e.vy * drag - 12 * dt; // subtle upward thermal float
          e.x += e.vx * dt;
          e.y += e.vy * dt;

          const lifeNorm = 1 - e.life / e.maxLife;
          const flicker = 0.7 + 0.3 * Math.sin(t * 28 + e.x * 0.1);
          const a = lifeNorm * flicker * 0.9;

          ctx.fillStyle =
            e.color === 'crimson'
              ? `rgba(244, 63, 94, ${a.toFixed(3)})`
              : e.color === 'gold'
                ? `rgba(251, 191, 36, ${a.toFixed(3)})`
                : `rgba(56, 189, 248, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius * (0.5 + 0.5 * lifeNorm), 0, Math.PI * 2);
          ctx.fill();

          // Short spark tail
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = e.radius * 0.65;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x - e.vx * 0.025, e.y - e.vy * 0.025);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (!pausedRef.current) {
        const nextT = simTimeSec + rawDt;
        // If 3D scene is still initializing on slow hardware, hold smoothly right before dissolve
        if (nextT >= DISSOLVE_TIME_SEC && !stageReadyRef.current) {
          simTimeSec = Math.min(nextT, DISSOLVE_TIME_SEC - 0.04);
        } else {
          simTimeSec = Math.min(TOTAL_DURATION_SEC, nextT);
        }

        if (!spoolFired && simTimeSec >= 0.05) {
          spoolFired = true;
          callbacksRef.current.onSpoolCue?.();
        }

        if (!impactFired && simTimeSec >= IMPACT_TIME_SEC) {
          impactFired = true;
          callbacksRef.current.onImpactCue?.();
        }

        if (!embersSpawned && simTimeSec >= IMPACT_TIME_SEC) {
          embersSpawned = true;
          spawnEmberBurst();
        }

        if (!dissolveFired && simTimeSec >= DISSOLVE_TIME_SEC && stageReadyRef.current) {
          dissolveFired = true;
          callbacksRef.current.onDissolveStart?.();
        }

        if (!completeFired && simTimeSec >= TOTAL_DURATION_SEC && stageReadyRef.current) {
          completeFired = true;
          callbacksRef.current.onComplete?.();
        }

        setElapsedSec(simTimeSec);
        drawFrame(simTimeSec, rawDt);
      }

      if (!completeFired) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [visible, reducedMotion]);

  if (!visible) return null;

  // Derived phase values (0.0s -> 5.0s)
  const impactProgress = clamp01((elapsedSec - IMPACT_TIME_SEC) / 0.42);
  const impactEase = easeOutExpo(impactProgress);
  const logoVisible = elapsedSec >= IMPACT_TIME_SEC - 0.04;

  // Brief impact micro-recoil shake & RGB chromatic aberration flash (1.20s -> 1.48s)
  const flashAge = elapsedSec - IMPACT_TIME_SEC;
  const chromaticStrength =
    !reducedMotion && flashAge >= 0 && flashAge < 0.3
      ? Math.sin((1 - flashAge / 0.3) * Math.PI * 0.5)
      : 0;
  const microShakeX =
    !reducedMotion && flashAge >= 0 && flashAge < 0.2
      ? Math.sin(flashAge * 95) * (1 - flashAge / 0.2) * 3.5
      : 0;
  const microShakeY =
    !reducedMotion && flashAge >= 0 && flashAge < 0.2
      ? Math.cos(flashAge * 110) * (1 - flashAge / 0.2) * 2.4
      : 0;

  // Subtitle / SUPERBIKE LEGENDS wing-bar reveal (1.52s -> 2.05s)
  const subtitleEase = easeOutExpo(clamp01((elapsedSec - 1.52) / 0.55));
  const specularActive = elapsedSec >= 1.55;

  // Phase 3 telemetry ring & readout sweep (3.20s -> 4.35s)
  const telemetryReveal = easeOutExpo(
    clamp01((elapsedSec - TELEMETRY_TIME_SEC) / 0.55),
  );
  const telemetryArcProgress = clamp01(
    Math.min(stage.progress / 100, elapsedSec / (DISSOLVE_TIME_SEC - 0.15)),
  );
  const displayPercent = Math.round(
    stage.ready
      ? Math.min(100, Math.max(stage.progress, (elapsedSec / 4.2) * 100))
      : Math.min(96, stage.progress),
  );

  // Phase 4 cinematic zoom-through & motion-blur dissolve (4.40s -> 5.00s)
  const dissolveProgress = easeInOutCubic(
    clamp01((elapsedSec - DISSOLVE_TIME_SEC) / (TOTAL_DURATION_SEC - DISSOLVE_TIME_SEC)),
  );
  const containerOpacity = 1 - dissolveProgress;
  const containerScale = reducedMotion ? 1 : 1 + dissolveProgress * 0.18;
  const containerBlurPx = reducedMotion ? 0 : dissolveProgress * 10;

  // Emblem + wordmark 3D slam transform
  const logoScale = reducedMotion
    ? 1
    : logoVisible
      ? 1.58 - 0.58 * impactEase
      : 1.72;
  const logoTiltX = reducedMotion
    ? 0
    : logoVisible
      ? (1 - impactEase) * 18
      : 22;
  const logoOpacity = logoVisible ? clamp01(impactProgress * 2.6) : 0;

  // Telemetry circular arc math (SVG circumference)
  const ringRadius = 114;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - telemetryArcProgress);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Apex Velocity 3D startup sequence"
      className="fixed inset-0 z-[60] overflow-hidden apex-intro-carbon hud-safe-inset flex flex-col items-center justify-center select-none"
      style={{
        opacity: containerOpacity,
        transform: `scale(${containerScale.toFixed(4)})`,
        filter: containerBlurPx > 0.1 ? `blur(${containerBlurPx.toFixed(2)}px)` : 'none',
        willChange: 'transform, opacity, filter',
        pointerEvents: dissolveProgress > 0.45 ? 'none' : 'auto',
      }}
    >
      {/* Radial ambient neon aura (breathing gently in Phase 3) */}
      <div
        className={`pointer-events-none absolute inset-0 ${
          elapsedSec >= TELEMETRY_TIME_SEC && !reducedMotion
            ? 'animate-apex-breathe'
            : ''
        }`}
        style={{
          background:
            'radial-gradient(ellipse 56% 44% at 50% 46%, rgba(56, 189, 248, 0.15), transparent 68%), radial-gradient(ellipse 46% 36% at 50% 54%, rgba(225, 29, 72, 0.16), transparent 70%)',
          opacity: logoVisible ? 1 : 0.35,
          transition: 'opacity 320ms ease-out',
        }}
      />

      {/* High-FPS Canvas VFX Layer: Neon Speed Streaks, Lens Flare, Shockwave & Sparks */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Center Stage: 3D-Perspective Emblem, Chrome Typography & Telemetry Ring */}
      <div
        className="relative z-10 flex w-full max-w-4xl flex-col items-center justify-center px-3 text-center"
        style={{
          transform: `translate3d(${microShakeX.toFixed(2)}px, ${microShakeY.toFixed(2)}px, 0)`,
        }}
      >
        {/* Circular Telemetry Arc Pulse framing the emblem (Phase 3 highlight) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{
            width: 'clamp(200px, min(42vw, 66dvh), 340px)',
            height: 'clamp(200px, min(42vw, 66dvh), 340px)',
            opacity: logoVisible ? 0.25 + telemetryReveal * 0.72 : 0,
            transform: `translate(-50%, -50%) scale(${(0.9 + telemetryReveal * 0.1).toFixed(3)})`,
            transition: 'opacity 350ms ease-out',
          }}
        >
          <svg
            viewBox="0 0 260 260"
            className="h-full w-full overflow-visible"
            fill="none"
          >
            {/* Outer segmented reference track */}
            <circle
              cx="130"
              cy="130"
              r={ringRadius + 10}
              stroke="rgba(148, 163, 184, 0.14)"
              strokeWidth="1"
              strokeDasharray="4 8"
              className={!reducedMotion ? 'animate-apex-telemetry-spin' : ''}
              style={{ transformOrigin: '130px 130px' }}
            />
            {/* Inner telemetry sweep track */}
            <circle
              cx="130"
              cy="130"
              r={ringRadius}
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="1.75"
            />
            <defs>
              <linearGradient
                id="apexTelemetryArcGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="55%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#E11D48" />
              </linearGradient>
            </defs>
            <circle
              cx="130"
              cy="130"
              r={ringRadius}
              stroke="url(#apexTelemetryArcGrad)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              transform="rotate(-90 130 130)"
              style={{
                filter: 'drop-shadow(0 0 8px rgba(56, 189, 248, 0.55))',
              }}
            />
          </svg>
        </div>

        {/* 3D Perspective Kinetic Emblem + Wordmark Lockup */}
        <div
          className="relative flex flex-col items-center"
          style={{
            opacity: logoOpacity,
            transform: `perspective(1100px) rotateX(${logoTiltX.toFixed(2)}deg) scale(${logoScale.toFixed(4)})`,
            willChange: 'transform, opacity',
          }}
        >
          {/* Custom Precision Angular Superbike-Aerofoil Vector Emblem */}
          <div
            className="relative mb-[clamp(4px,1.5dvh,14px)]"
            style={{
              width: 'clamp(96px, min(20vw, 28dvh), 168px)',
              filter:
                'drop-shadow(0 0 18px rgba(56, 189, 248, 0.42)) drop-shadow(0 0 28px rgba(225, 29, 72, 0.32))',
            }}
          >
            <svg
              viewBox="0 0 200 84"
              className="h-auto w-full"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="apexChromeWing"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="38%" stopColor="#CBD5E1" />
                  <stop offset="72%" stopColor="#64748B" />
                  <stop offset="100%" stopColor="#F8FAFC" />
                </linearGradient>
                <linearGradient
                  id="apexCrimsonCore"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#FB7185" />
                  <stop offset="50%" stopColor="#E11D48" />
                  <stop offset="100%" stopColor="#9F1239" />
                </linearGradient>
                <linearGradient
                  id="apexCyanEdge"
                  x1="0%"
                  y1="50%"
                  x2="100%"
                  y2="50%"
                >
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="100%" stopColor="#0284C7" />
                </linearGradient>
              </defs>

              {/* Left aerodynamic speed-wing */}
              <path
                d="M12 52 L66 18 L84 26 L44 52 L72 56 L58 66 L12 52 Z"
                fill="url(#apexChromeWing)"
              />
              <path
                d="M12 52 L66 18 L70 21 L22 51 Z"
                fill="url(#apexCyanEdge)"
              />

              {/* Right aerodynamic speed-wing */}
              <path
                d="M188 52 L134 18 L116 26 L156 52 L128 56 L142 66 L188 52 Z"
                fill="url(#apexChromeWing)"
              />
              <path
                d="M188 52 L134 18 L130 21 L178 51 Z"
                fill="url(#apexCrimsonCore)"
              />

              {/* Central Apex V-Blade Superbike Nose Crest */}
              <path
                d="M100 6 L126 62 L109 62 L100 39 L91 62 L74 62 L100 6 Z"
                fill="url(#apexChromeWing)"
              />
              <path
                d="M100 18 L113 54 L100 76 L87 54 L100 18 Z"
                fill="url(#apexCrimsonCore)"
              />
              {/* Specular spine ridge */}
              <path
                d="M100 18 L104 52 L100 72 L96 52 Z"
                fill="rgba(255, 255, 255, 0.45)"
              />
            </svg>
          </div>

          {/* Metallic Chrome & Neon Typography with Chromatic Flash + Specular Glare Sweep */}
          <div className="relative inline-block overflow-hidden px-2 py-0.5">
            {/* Subtle RGB Chromatic Aberration Impact Ghost Layers */}
            {chromaticStrength > 0.02 && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center font-display font-black tracking-[0.06em] uppercase whitespace-nowrap text-[#38BDF8]"
                  style={{
                    fontSize: 'clamp(1.65rem, min(5.8vw, 11.2dvh), 4.25rem)',
                    lineHeight: 1.05,
                    opacity: chromaticStrength * 0.72,
                    transform: `translateX(${(-chromaticStrength * 7).toFixed(2)}px)`,
                    mixBlendMode: 'screen',
                  }}
                >
                  APEX VELOCITY 3D
                </span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center font-display font-black tracking-[0.06em] uppercase whitespace-nowrap text-[#F43F5E]"
                  style={{
                    fontSize: 'clamp(1.65rem, min(5.8vw, 11.2dvh), 4.25rem)',
                    lineHeight: 1.05,
                    opacity: chromaticStrength * 0.72,
                    transform: `translateX(${(chromaticStrength * 7).toFixed(2)}px)`,
                    mixBlendMode: 'screen',
                  }}
                >
                  APEX VELOCITY 3D
                </span>
              </>
            )}

            {/* Primary Metallic Chrome Wordmark */}
            <h1
              className="relative font-display font-black tracking-[0.06em] uppercase whitespace-nowrap"
              style={{
                fontSize: 'clamp(1.65rem, min(5.8vw, 11.2dvh), 4.25rem)',
                lineHeight: 1.05,
              }}
            >
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    'linear-gradient(180deg, #FFFFFF 0%, #E2E8F0 42%, #94A3B8 54%, #F8FAFC 78%, #CBD5E1 100%)',
                  filter: 'drop-shadow(0 4px 18px rgba(56, 189, 248, 0.25))',
                }}
              >
                APEX VELOCITY{' '}
              </span>
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    'linear-gradient(180deg, #FFF1F2 0%, #FB7185 36%, #E11D48 68%, #9F1239 100%)',
                  filter: 'drop-shadow(0 0 18px rgba(225, 29, 72, 0.65))',
                }}
              >
                3D
              </span>
            </h1>

            {/* Animated Specular Light-Sweep Glare across letters */}
            {specularActive && !reducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-apex-specular"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 25%, rgba(255,255,255,0.78) 50%, rgba(56,189,248,0.28) 75%, transparent 100%)',
                  mixBlendMode: 'overlay',
                }}
              />
            )}
          </div>

          {/* Glowing SUPERBIKE LEGENDS Precision Motorsport Wing-Bar */}
          <div
            className="mt-[clamp(6px,1.8dvh,16px)] flex items-center justify-center gap-3 sm:gap-4"
            style={{
              opacity: subtitleEase,
              transform: `translateY(${((1 - subtitleEase) * 10).toFixed(2)}px)`,
            }}
          >
            <span
              aria-hidden="true"
              className="h-[2px] w-[clamp(26px,6vw,76px)]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, #38BDF8 100%)',
                boxShadow: '0 0 10px rgba(56, 189, 248, 0.7)',
              }}
            />
            <p
              className="font-display font-bold tracking-[0.3em] uppercase text-[#E0F2FE] whitespace-nowrap"
              style={{
                fontSize: 'clamp(0.68rem, min(1.8vw, 3.2dvh), 1.05rem)',
                textShadow:
                  '0 0 14px rgba(56, 189, 248, 0.65), 0 0 26px rgba(225, 29, 72, 0.35)',
              }}
            >
              SUPERBIKE LEGENDS
            </p>
            <span
              aria-hidden="true"
              className="h-[2px] w-[clamp(26px,6vw,76px)]"
              style={{
                background:
                  'linear-gradient(90deg, #E11D48 0%, transparent 100%)',
                boxShadow: '0 0 10px rgba(225, 29, 72, 0.7)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Phase 3 Bottom Telemetry Bar: RELEASE v1.0 · THREE.JS WEBGL & Linear Pulse */}
      <div
        className="relative z-10 mt-[clamp(14px,4.5dvh,42px)] w-full max-w-md px-4"
        style={{
          opacity: 0.35 + telemetryReveal * 0.65,
          transform: `translateY(${((1 - telemetryReveal) * 8).toFixed(2)}px)`,
          transition: 'opacity 320ms ease-out',
        }}
      >
        <div className="mb-1.5 flex items-center justify-between gap-3 text-[clamp(10px,1.5dvh,12px)]">
          <span className="font-mono-tabular tracking-[0.16em] text-slate-300 uppercase whitespace-nowrap">
            RELEASE v1.0 · THREE.JS WEBGL
          </span>
          <span className="font-mono-tabular font-semibold text-[#38BDF8] whitespace-nowrap">
            {displayPercent}%
          </span>
        </div>

        {/* Precision Linear Telemetry Track */}
        <div className="relative h-[3px] w-full overflow-hidden bg-white/10">
          <div
            className="h-full"
            style={{
              width: `${Math.max(4, displayPercent)}%`,
              background:
                'linear-gradient(90deg, #38BDF8 0%, #F8FAFC 55%, #E11D48 100%)',
              boxShadow: '0 0 12px rgba(56, 189, 248, 0.75)',
              transition: 'width 120ms linear',
            }}
          />
        </div>

        <p className="mt-1.5 text-center font-mono-tabular text-[clamp(9px,1.35dvh,11px)] tracking-[0.08em] text-slate-400 truncate">
          {stage.ready ? 'LIVE 3D EXPRESSWAY READY' : stage.stageLabel.toUpperCase()}
        </p>
      </div>
    </div>
  );
};
