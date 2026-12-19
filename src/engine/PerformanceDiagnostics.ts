import type * as THREE from 'three';

export interface PerfActionSample {
  id: number;
  label: string;
  durationMs: number;
  programsBefore: number;
  programsAfter: number;
  programsDelta: number;
  geometriesAfter: number;
  texturesAfter: number;
  drawCallsAfter: number;
  heapUsedMb: number | null;
  timestampMs: number;
}

export interface LongTaskSample {
  startTimeMs: number;
  durationMs: number;
}

export interface ActivePerfToken {
  id: number;
  label: string;
  startMs: number;
  programsBefore: number;
}

const MAX_EVENT_SAMPLES = 40;
const MAX_LONGTASK_SAMPLES = 30;

/**
 * Lightweight, zero-spam performance instrumentation for diagnosing UI transitions,
 * WebGL shader program compilation spikes, geometry/texture counts, and main-thread long tasks.
 */
export class PerformanceDiagnostics {
  private events: PerfActionSample[] = [];
  private longTasks: LongTaskSample[] = [];
  private observer: PerformanceObserver | null = null;
  private nextId = 1;
  private lastFrameMs = 16.7;
  private peakFrameAfterActionMs = 16.7;
  private measureNextFrameAfterAction = false;

  constructor() {
    this.installLongTaskObserver();
    this.exposeGlobalHandle();
  }

  private installLongTaskObserver(): void {
    if (
      typeof PerformanceObserver === 'undefined' ||
      typeof PerformanceObserver.supportedEntryTypes === 'undefined'
    ) {
      return;
    }
    if (!PerformanceObserver.supportedEntryTypes.includes('longtask')) {
      return;
    }
    try {
      this.observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        for (let i = 0; i < entries.length; i += 1) {
          const entry = entries[i];
          if (entry.duration >= 45) {
            if (this.longTasks.length >= MAX_LONGTASK_SAMPLES) {
              this.longTasks.shift();
            }
            this.longTasks.push({
              startTimeMs: Number(entry.startTime.toFixed(1)),
              durationMs: Number(entry.duration.toFixed(1)),
            });
          }
        }
      });
      this.observer.observe({ entryTypes: ['longtask'] });
    } catch {
      this.observer = null;
    }
  }

  private exposeGlobalHandle(): void {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      __APEX_PERF_DIAG__?: {
        getEvents: () => PerfActionSample[];
        getLongTasks: () => LongTaskSample[];
        getSummary: () => Record<string, unknown>;
        reset: () => void;
      };
    };
    win.__APEX_PERF_DIAG__ = {
      getEvents: () => [...this.events],
      getLongTasks: () => [...this.longTasks],
      getSummary: () => this.getSummary(),
      reset: () => this.reset(),
    };
  }

  public recordFrameDeltaMs(rawDtSec: number): void {
    const ms = rawDtSec * 1000;
    this.lastFrameMs = ms;
    if (this.measureNextFrameAfterAction) {
      this.peakFrameAfterActionMs = ms;
      this.measureNextFrameAfterAction = false;
    }
  }

  public markActionStart(
    label: string,
    renderer?: THREE.WebGLRenderer | null,
  ): ActivePerfToken {
    const programsBefore = renderer?.info.programs?.length ?? 0;
    return {
      id: this.nextId++,
      label,
      startMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      programsBefore,
    };
  }

  public markActionEnd(
    token: ActivePerfToken,
    renderer?: THREE.WebGLRenderer | null,
  ): PerfActionSample {
    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const programsAfter = renderer?.info.programs?.length ?? 0;
    const perfWithMem =
      typeof performance !== 'undefined'
        ? (performance as Performance & {
            memory?: { usedJSHeapSize: number };
          })
        : undefined;
    const heapUsedMb = perfWithMem?.memory
      ? Number((perfWithMem.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1))
      : null;

    const sample: PerfActionSample = {
      id: token.id,
      label: token.label,
      durationMs: Number((endMs - token.startMs).toFixed(2)),
      programsBefore: token.programsBefore,
      programsAfter,
      programsDelta: Math.max(0, programsAfter - token.programsBefore),
      geometriesAfter: renderer?.info.memory.geometries ?? 0,
      texturesAfter: renderer?.info.memory.textures ?? 0,
      drawCallsAfter: renderer?.info.render.calls ?? 0,
      heapUsedMb,
      timestampMs: Number(endMs.toFixed(1)),
    };

    if (this.events.length >= MAX_EVENT_SAMPLES) {
      this.events.shift();
    }
    this.events.push(sample);
    this.measureNextFrameAfterAction = true;
    return sample;
  }

  public getSummary(): Record<string, unknown> {
    const worstAction = this.events.reduce<PerfActionSample | null>(
      (best, cur) => (!best || cur.durationMs > best.durationMs ? cur : best),
      null,
    );
    const totalShaderCompiles = this.events.reduce(
      (sum, e) => sum + e.programsDelta,
      0,
    );
    return {
      recordedActions: this.events.length,
      longTaskCount: this.longTasks.length,
      totalPostWarmupShaderCompiles: totalShaderCompiles,
      lastFrameMs: Number(this.lastFrameMs.toFixed(2)),
      lastPostActionFrameMs: Number(this.peakFrameAfterActionMs.toFixed(2)),
      worstAction,
      recentEvents: this.events.slice(-10),
    };
  }

  public reset(): void {
    this.events.length = 0;
    this.longTasks.length = 0;
  }

  public dispose(): void {
    try {
      this.observer?.disconnect();
    } catch {
      // Ignore disconnect failures
    }
    this.observer = null;
  }
}
