import React, { useEffect, useRef, useState } from 'react';
import type { LoadingStageEvent } from '../types/game';

interface LoadingScreenProps {
  stage: LoadingStageEvent;
  visible: boolean;
  paused?: boolean;
  onSpoolCue?: () => void;
  onImpactCue?: () => void;
  onWarmupStart?: () => void;
  onDissolveStart?: () => void;
  onComplete?: () => void;
}

// Lightweight capped CSS-composited neon streaks (8 nodes total)
const SPEED_STREAKS: ReadonlyArray<{
  top: string;
  width: string;
  height: string;
  dir: 'left' | 'right';
  color: 'cyan' | 'crimson';
  delay: string;
  dur: string;
}> = [
  { top: '18%', width: '34vw', height: '2px', dir: 'right', color: 'cyan', delay: '0.02s', dur: '0.78s' },
  { top: '28%', width: '28vw', height: '1.5px', dir: 'left', color: 'crimson', delay: '0.12s', dur: '0.72s' },
  { top: '39%', width: '42vw', height: '2.5px', dir: 'right', color: 'cyan', delay: '0.08s', dur: '0.68s' },
  { top: '48%', width: '38vw', height: '2px', dir: 'left', color: 'crimson', delay: '0.04s', dur: '0.64s' },
  { top: '57%', width: '44vw', height: '2.5px', dir: 'right', color: 'crimson', delay: '0.16s', dur: '0.7s' },
  { top: '67%', width: '30vw', height: '1.5px', dir: 'left', color: 'cyan', delay: '0.1s', dur: '0.76s' },
  { top: '76%', width: '36vw', height: '2px', dir: 'right', color: 'cyan', delay: '0.2s', dur: '0.82s' },
  { top: '84%', width: '26vw', height: '1.5px', dir: 'left', color: 'crimson', delay: '0.18s', dur: '0.8s' },
];

// Lightweight capped CSS-composited impact sparks/embers (6 nodes total -> 14 total VFX nodes)
const IMPACT_EMBERS: ReadonlyArray<{
  ex: string;
  ey: string;
  size: string;
  color: string;
  delay: string;
  dur: string;
}> = [
  { ex: '-160px', ey: '-74px', size: '5px', color: '#38BDF8', delay: '1.2s', dur: '1.5s' },
  { ex: '175px', ey: '-68px', size: '5px', color: '#F43F5E', delay: '1.22s', dur: '1.55s' },
  { ex: '-210px', ey: '32px', size: '4px', color: '#F43F5E', delay: '1.21s', dur: '1.45s' },
  { ex: '205px', ey: '38px', size: '4px', color: '#38BDF8', delay: '1.23s', dur: '1.48s' },
  { ex: '-96px', ey: '-108px', size: '3.5px', color: '#FBBF24', delay: '1.24s', dur: '1.65s' },
  { ex: '108px', ey: '-102px', size: '3.5px', color: '#FBBF24', delay: '1.22s', dur: '1.6s' },
];

const SPOOL_CUE_MS = 50;
const IMPACT_CUE_MS = 1200;
const WARMUP_START_MS = 3500;
const DISSOLVE_START_MS = 4400;
const DISSOLVE_DURATION_MS = 600;

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  stage,
  visible,
  paused = false,
  onSpoolCue,
  onImpactCue,
  onWarmupStart,
  onDissolveStart,
  onComplete,
}) => {
  const [dissolving, setDissolving] = useState(false);

  const stageReadyRef = useRef(stage.ready);
  stageReadyRef.current = stage.ready;

  const elapsedMsRef = useRef(0);
  const firedRef = useRef({
    spool: false,
    impact: false,
    warmup: false,
    dissolveWindowReached: false,
    dissolve: false,
    complete: false,
  });

  const callbacksRef = useRef({
    onSpoolCue,
    onImpactCue,
    onWarmupStart,
    onDissolveStart,
    onComplete,
  });
  callbacksRef.current = {
    onSpoolCue,
    onImpactCue,
    onWarmupStart,
    onDissolveStart,
    onComplete,
  };

  // Lightweight milestone scheduler (zero 60 Hz React re-renders or canvas loops)
  useEffect(() => {
    if (!visible || paused) return;

    const fired = firedRef.current;
    const timers: number[] = [];
    const startedAt = performance.now();
    const baseElapsed = elapsedMsRef.current;

    const scheduleAt = (targetMs: number, fn: () => void) => {
      const remaining = Math.max(0, targetMs - baseElapsed);
      const id = window.setTimeout(fn, remaining);
      timers.push(id);
    };

    const beginDissolve = () => {
      if (fired.dissolve) return;
      fired.dissolve = true;
      setDissolving(true);
      callbacksRef.current.onDissolveStart?.();
      const finishId = window.setTimeout(() => {
        if (!fired.complete) {
          fired.complete = true;
          callbacksRef.current.onComplete?.();
        }
      }, DISSOLVE_DURATION_MS);
      timers.push(finishId);
    };

    if (!fired.spool) {
      scheduleAt(SPOOL_CUE_MS, () => {
        if (!fired.spool) {
          fired.spool = true;
          callbacksRef.current.onSpoolCue?.();
        }
      });
    }

    if (!fired.impact) {
      scheduleAt(IMPACT_CUE_MS, () => {
        if (!fired.impact) {
          fired.impact = true;
          callbacksRef.current.onImpactCue?.();
        }
      });
    }

    if (!fired.warmup) {
      scheduleAt(WARMUP_START_MS, () => {
        if (!fired.warmup) {
          fired.warmup = true;
          callbacksRef.current.onWarmupStart?.();
        }
      });
    }

    if (!fired.dissolve) {
      scheduleAt(DISSOLVE_START_MS, () => {
        fired.dissolveWindowReached = true;
        if (stageReadyRef.current) {
          beginDissolve();
        }
      });
    } else if (!fired.complete) {
      const finishId = window.setTimeout(() => {
        if (!fired.complete) {
          fired.complete = true;
          callbacksRef.current.onComplete?.();
        }
      }, DISSOLVE_DURATION_MS);
      timers.push(finishId);
    }

    return () => {
      elapsedMsRef.current = baseElapsed + (performance.now() - startedAt);
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [visible, paused]);

  // If 3D warmup finishes slightly after 4.4s on slower GPUs, dissolve immediately once ready
  useEffect(() => {
    if (!visible || paused || !stage.ready) return;
    const fired = firedRef.current;
    if (!fired.dissolve && fired.dissolveWindowReached) {
      fired.dissolve = true;
      setDissolving(true);
      callbacksRef.current.onDissolveStart?.();
      const finishId = window.setTimeout(() => {
        if (!fired.complete) {
          fired.complete = true;
          callbacksRef.current.onComplete?.();
        }
      }, DISSOLVE_DURATION_MS);
      return () => window.clearTimeout(finishId);
    }
    return undefined;
  }, [visible, paused, stage.ready]);

  // Complete DOM unmount once the 5.0-second intro completes — frees all GPU compositor layers
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Apex Velocity 3D startup sequence"
      className={`fixed inset-0 z-[60] overflow-hidden apex-intro-carbon hud-safe-inset flex flex-col items-center justify-center select-none ${
        paused ? 'apex-intro-paused' : ''
      } ${dissolving ? 'apex-anim-dissolve pointer-events-none' : 'pointer-events-auto'}`}
      style={{
        willChange: dissolving ? 'transform, opacity' : 'auto',
      }}
    >
      {/* Pre-rendered Radial Ambient Neon Aura (compositor-only opacity + scale3d) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 apex-anim-breathe"
        style={{
          background:
            'radial-gradient(ellipse 56% 44% at 50% 46%, rgba(56, 189, 248, 0.16), transparent 68%), radial-gradient(ellipse 46% 36% at 50% 54%, rgba(225, 29, 72, 0.16), transparent 70%)',
          willChange: 'transform, opacity',
        }}
      />

      {/* Phase 1 (0.0s–1.2s): 8 Lightweight GPU-Composited Electric-Blue & Crimson Speed Streaks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {SPEED_STREAKS.map((s, idx) => (
          <div
            key={idx}
            className={`absolute left-0 ${
              s.dir === 'right'
                ? 'apex-anim-streak-right'
                : 'apex-anim-streak-left'
            }`}
            style={
              {
                top: s.top,
                width: s.width,
                height: s.height,
                background:
                  s.color === 'cyan'
                    ? s.dir === 'right'
                      ? 'linear-gradient(90deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.88) 80%, rgba(248,250,252,0.95) 100%)'
                      : 'linear-gradient(270deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.88) 80%, rgba(248,250,252,0.95) 100%)'
                    : s.dir === 'right'
                      ? 'linear-gradient(90deg, rgba(225,29,72,0) 0%, rgba(244,63,94,0.88) 80%, rgba(255,241,242,0.95) 100%)'
                      : 'linear-gradient(270deg, rgba(225,29,72,0) 0%, rgba(244,63,94,0.88) 80%, rgba(255,241,242,0.95) 100%)',
                '--delay': s.delay,
                '--dur': s.dur,
                willChange: 'transform, opacity',
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Phase 1 Converging Energy Core & Anamorphic Lens Flare (pure transform + opacity) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[46%] apex-anim-flare-core"
        style={{
          width: 'clamp(220px, min(48vw, 68dvh), 440px)',
          height: 'clamp(220px, min(48vw, 68dvh), 440px)',
          background:
            'radial-gradient(circle, rgba(255,255,255,0.88) 0%, rgba(56,189,248,0.52) 24%, rgba(225,29,72,0.26) 54%, rgba(5,7,12,0) 74%)',
          willChange: 'transform, opacity',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[46%] h-[3px] apex-anim-flare-blade"
        style={{
          width: 'clamp(260px, 76vw, 860px)',
          background:
            'linear-gradient(90deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.6) 32%, rgba(255,255,255,0.98) 50%, rgba(244,63,94,0.6) 68%, rgba(225,29,72,0) 100%)',
          willChange: 'transform, opacity',
        }}
      />

      {/* Phase 2 Impact Shockwave Ring (1.2s, pure transform + opacity) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[46%] rounded-full border-2 border-[#38BDF8]/70 apex-anim-shockwave"
        style={{
          width: 'clamp(180px, min(38vw, 56dvh), 320px)',
          height: 'clamp(180px, min(38vw, 56dvh), 320px)',
          willChange: 'transform, opacity',
        }}
      />

      {/* Center Stage: Telemetry Ring, 6 Embers, 3D Emblem & Chrome Typography */}
      <div className="relative z-10 flex w-full max-w-4xl flex-col items-center justify-center px-3 text-center">
        {/* Phase 2: 6 Lightweight GPU-Composited Impact Embers */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2"
        >
          {IMPACT_EMBERS.map((e, idx) => (
            <span
              key={idx}
              className="absolute block rounded-full apex-anim-ember"
              style={
                {
                  width: e.size,
                  height: e.size,
                  backgroundColor: e.color,
                  '--ex': e.ex,
                  '--ey': e.ey,
                  '--delay': e.delay,
                  '--dur': e.dur,
                  willChange: 'transform, opacity',
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Phase 3 Circular Telemetry Arc Frame (pure rotate + opacity, zero shadow filters) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 apex-anim-telemetry-reveal"
          style={{
            width: 'clamp(196px, min(40vw, 64dvh), 324px)',
            height: 'clamp(196px, min(40vw, 64dvh), 324px)',
          }}
        >
          <svg
            viewBox="0 0 260 260"
            className="h-full w-full overflow-visible"
            fill="none"
          >
            <defs>
              <linearGradient
                id="apexTelemetryArcGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="52%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#E11D48" />
              </linearGradient>
            </defs>
            <g
              className="apex-anim-telemetry-spin"
              style={{ transformOrigin: '130px 130px', willChange: 'transform' }}
            >
              <circle
                cx="130"
                cy="130"
                r="122"
                stroke="rgba(148, 163, 184, 0.16)"
                strokeWidth="1"
                strokeDasharray="4 8"
              />
              <circle
                cx="130"
                cy="130"
                r="112"
                stroke="url(#apexTelemetryArcGrad)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray="210 140 160 194"
              />
            </g>
            <circle
              cx="130"
              cy="130"
              r="112"
              stroke="rgba(255, 255, 255, 0.07)"
              strokeWidth="1.2"
            />
          </svg>
        </div>

        {/* Phase 2 (1.2s–3.2s): 3D-Perspective Emblem & Metallic Chrome Typography Slam */}
        <div
          className="relative flex flex-col items-center apex-anim-logo-slam"
          style={{ willChange: 'transform, opacity' }}
        >
          {/* Custom Precision Angular Superbike-Aerofoil Vector Emblem */}
          <div
            className="relative mb-[clamp(4px,1.5dvh,14px)]"
            style={{
              width: 'clamp(96px, min(20vw, 28dvh), 168px)',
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

              <path
                d="M12 52 L66 18 L84 26 L44 52 L72 56 L58 66 L12 52 Z"
                fill="url(#apexChromeWing)"
              />
              <path
                d="M12 52 L66 18 L70 21 L22 51 Z"
                fill="url(#apexCyanEdge)"
              />

              <path
                d="M188 52 L134 18 L116 26 L156 52 L128 56 L142 66 L188 52 Z"
                fill="url(#apexChromeWing)"
              />
              <path
                d="M188 52 L134 18 L130 21 L178 51 Z"
                fill="url(#apexCrimsonCore)"
              />

              <path
                d="M100 6 L126 62 L109 62 L100 39 L91 62 L74 62 L100 6 Z"
                fill="url(#apexChromeWing)"
              />
              <path
                d="M100 18 L113 54 L100 76 L87 54 L100 18 Z"
                fill="url(#apexCrimsonCore)"
              />
              <path
                d="M100 18 L104 52 L100 72 L96 52 Z"
                fill="rgba(255, 255, 255, 0.45)"
              />
            </svg>
          </div>

          {/* Metallic Chrome & Neon Wordmark with Chromatic Impact Flash + Specular Glare */}
          <div className="relative inline-block overflow-hidden px-2 py-0.5">
            {/* Subtle RGB Chromatic Aberration Impact Ghosts (pure translate3d + opacity) */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center font-display font-black tracking-[0.06em] uppercase whitespace-nowrap text-[#38BDF8] apex-anim-chroma-left"
              style={{
                fontSize: 'clamp(1.65rem, min(5.8vw, 11.2dvh), 4.25rem)',
                lineHeight: 1.05,
                willChange: 'transform, opacity',
              }}
            >
              APEX VELOCITY 3D
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center font-display font-black tracking-[0.06em] uppercase whitespace-nowrap text-[#F43F5E] apex-anim-chroma-right"
              style={{
                fontSize: 'clamp(1.65rem, min(5.8vw, 11.2dvh), 4.25rem)',
                lineHeight: 1.05,
                willChange: 'transform, opacity',
              }}
            >
              APEX VELOCITY 3D
            </span>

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
                }}
              >
                APEX VELOCITY{' '}
              </span>
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    'linear-gradient(180deg, #FFF1F2 0%, #FB7185 36%, #E11D48 68%, #9F1239 100%)',
                }}
              >
                3D
              </span>
            </h1>

            {/* Animated Specular Light-Sweep Glare across letters (pure translate3d + opacity) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 apex-anim-specular"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.12) 28%, rgba(255,255,255,0.55) 50%, rgba(56,189,248,0.22) 72%, rgba(255,255,255,0) 100%)',
                willChange: 'transform, opacity',
              }}
            />
          </div>

          {/* Glowing SUPERBIKE LEGENDS Motorsport Wing-Bar Reveal */}
          <div
            className="mt-[clamp(6px,1.8dvh,16px)] flex items-center justify-center gap-3 sm:gap-4 apex-anim-badge"
            style={{ willChange: 'transform, opacity' }}
          >
            <span
              aria-hidden="true"
              className="h-[2px] w-[clamp(26px,6vw,76px)]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(56,189,248,0) 0%, #38BDF8 100%)',
              }}
            />
            <p
              className="font-display font-bold tracking-[0.3em] uppercase text-[#E0F2FE] whitespace-nowrap"
              style={{
                fontSize: 'clamp(0.68rem, min(1.8vw, 3.2dvh), 1.05rem)',
              }}
            >
              SUPERBIKE LEGENDS
            </p>
            <span
              aria-hidden="true"
              className="h-[2px] w-[clamp(26px,6vw,76px)]"
              style={{
                background:
                  'linear-gradient(90deg, #E11D48 0%, rgba(225,29,72,0) 100%)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Phase 3 Bottom Telemetry Bar: RELEASE v1.0 · THREE.JS WEBGL (pure scaleX progress) */}
      <div
        className="relative z-10 mt-[clamp(14px,4.5dvh,42px)] w-full max-w-md px-4 apex-anim-telemetry-reveal"
        style={{ willChange: 'transform, opacity' }}
      >
        <div className="mb-1.5 flex items-center justify-between gap-3 text-[clamp(10px,1.5dvh,12px)]">
          <span className="font-mono-tabular tracking-[0.16em] text-slate-300 uppercase whitespace-nowrap">
            RELEASE v1.0 · THREE.JS WEBGL
          </span>
          <span className="font-mono-tabular font-semibold text-[#38BDF8] whitespace-nowrap">
            {stage.ready ? 'READY' : 'SYNCING'}
          </span>
        </div>

        {/* GPU-composited linear telemetry bar (transform: scale3d only) */}
        <div className="relative h-[3px] w-full overflow-hidden bg-white/10">
          <div
            className="h-full w-full origin-left apex-anim-progress"
            style={{
              background:
                'linear-gradient(90deg, #38BDF8 0%, #F8FAFC 55%, #E11D48 100%)',
              willChange: 'transform',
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
