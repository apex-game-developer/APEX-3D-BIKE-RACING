import { useEffect, useState } from 'react';

export interface ViewportOrientationState {
  width: number;
  height: number;
  aspectRatio: number;
  isPortrait: boolean;
  isTouchDevice: boolean;
  isCompactLandscape: boolean;
  shouldPromptLandscape: boolean;
}

export function computeViewportOrientation(
  width: number,
  height: number,
  isTouchDevice: boolean,
): ViewportOrientationState {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const aspectRatio = safeW / safeH;
  const isPortrait = safeH > safeW;
  // Compact landscape covers phones & small tablets in landscape (or short viewports)
  const isCompactLandscape = !isPortrait && (safeH <= 560 || (isTouchDevice && safeW <= 1180));
  // Prompt rotation whenever a touch device OR a narrow mobile/tablet window is held in portrait
  const shouldPromptLandscape = isPortrait && (isTouchDevice || safeW <= 900);

  return {
    width: safeW,
    height: safeH,
    aspectRatio,
    isPortrait,
    isTouchDevice,
    isCompactLandscape,
    shouldPromptLandscape,
  };
}

function readViewportMetrics(): ViewportOrientationState {
  if (typeof window === 'undefined') {
    return computeViewportOrientation(1280, 720, false);
  }
  const vv = window.visualViewport;
  const width = vv?.width ?? window.innerWidth;
  const height = vv?.height ?? window.innerHeight;
  const isTouchDevice =
    window.matchMedia?.('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  return computeViewportOrientation(width, height, Boolean(isTouchDevice));
}

/**
 * Tracks viewport dimensions, touch capability, and portrait vs landscape state
 * across window resizes, device orientation changes, fullscreen transitions,
 * and mobile visualViewport bar animations.
 */
export function useViewportOrientation(): ViewportOrientationState {
  const [state, setState] = useState<ViewportOrientationState>(() =>
    readViewportMetrics(),
  );

  useEffect(() => {
    let settleTimer: number | null = null;

    const update = () => {
      const next = readViewportMetrics();
      setState((prev) => {
        if (
          prev.width === next.width &&
          prev.height === next.height &&
          prev.isPortrait === next.isPortrait &&
          prev.isTouchDevice === next.isTouchDevice &&
          prev.isCompactLandscape === next.isCompactLandscape &&
          prev.shouldPromptLandscape === next.shouldPromptLandscape
        ) {
          return prev;
        }
        return next;
      });
    };

    const handleOrientation = () => {
      update();
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(update, 160);
    };

    window.addEventListener('resize', update, { passive: true });
    window.addEventListener('orientationchange', handleOrientation, {
      passive: true,
    });
    document.addEventListener('fullscreenchange', handleOrientation);
    window.visualViewport?.addEventListener('resize', update, {
      passive: true,
    });

    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', handleOrientation);
      document.removeEventListener('fullscreenchange', handleOrientation);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);

  return state;
}

/**
 * Best-effort landscape orientation lock for mobile browsers that support the Screen Orientation API
 * (gracefully ignored on iOS Safari / desktop browsers without throwing).
 */
export function tryLockLandscapeOrientation(): void {
  if (typeof window === 'undefined') return;
  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      void orientation.lock('landscape').catch(() => {
        // Browsers require fullscreen or disallow programmatic lock; fallback overlay handles it cleanly
      });
    }
  } catch {
    // Ignore unsupported environments
  }
}
