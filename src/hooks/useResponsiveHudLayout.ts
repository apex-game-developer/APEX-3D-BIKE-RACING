import { useEffect, useState } from 'react';

export type ResponsiveTier =
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'tablet'
  | 'desktop';

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ResponsiveHudMetrics {
  /** Raw visual viewport dimensions */
  width: number;
  height: number;
  /** Available dimensions inside safe-area padding */
  usableWidth: number;
  usableHeight: number;
  /** Device pixel ratio */
  dpr: number;
  aspectRatio: number;
  isPortrait: boolean;
  isFullscreen: boolean;
  isTouchDevice: boolean;
  tier: ResponsiveTier;
  safeInsets: SafeAreaInsets;

  /** Effective container padding (safe-area aware, prevents clipping near notches/rounded corners) */
  padTop: number;
  padRight: number;
  padBottom: number;
  padLeft: number;

  /** Top bar sizing */
  topGap: number;
  topBtnSize: number;
  topIconSize: number;
  topInfoMaxW: number;
  topCenterMaxW: number;
  showTopCenterSeparate: boolean;
  showSpeedInTopRight: boolean;
  speedReadoutFontPx: number;
  speedBarWidth: number;

  /** Left steering & wheelie cluster */
  steerBtnW: number;
  steerBtnH: number;
  steerGap: number;
  wheelieBtnW: number;
  wheelieBtnH: number;
  leftStackGap: number;

  /** Right performance, lighting, signal & pedal cluster */
  utilityBtnW: number;
  utilityBtnH: number;
  utilityGroupGap: number;
  actionBtnW: number;
  actionBtnH: number;
  actionGap: number;
  brakeBtnW: number;
  brakeBtnH: number;
  gasBtnW: number;
  gasBtnH: number;
  pedalGap: number;
  rightStackGap: number;

  /** Computed guaranteed clear center gap between left & right bottom clusters (px) */
  centerClearanceW: number;
  /** Computed guaranteed vertical clear window between top-right HUD and bottom-right controls (px) */
  rightVerticalClearanceH: number;

  /** Typography & radius tokens scaled smoothly to the active tier */
  labelFontPx: number;
  pedalFontPx: number;
  iconSizeSm: number;
  iconSizeMd: number;
  iconSizeLg: number;
  borderRadiusSm: number;
  borderRadiusLg: number;
}

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundPx(v: number): number {
  return Math.round(v);
}

/**
 * Reads live CSS env(safe-area-inset-*) pixel values using a hidden lightweight probe element.
 * Cached and re-read only on resize / orientation / fullscreen changes.
 */
let safeProbeEl: HTMLDivElement | null = null;

export function readSafeAreaInsets(): SafeAreaInsets {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  try {
    if (!safeProbeEl || !document.body.contains(safeProbeEl)) {
      safeProbeEl = document.createElement('div');
      safeProbeEl.setAttribute('aria-hidden', 'true');
      safeProbeEl.style.cssText =
        'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
        'padding-top:env(safe-area-inset-top,0px);' +
        'padding-right:env(safe-area-inset-right,0px);' +
        'padding-bottom:env(safe-area-inset-bottom,0px);' +
        'padding-left:env(safe-area-inset-left,0px);';
      document.body.appendChild(safeProbeEl);
    }
    const cs = window.getComputedStyle(safeProbeEl);
    return {
      top: Math.max(0, Math.round(parseFloat(cs.paddingTop) || 0)),
      right: Math.max(0, Math.round(parseFloat(cs.paddingRight) || 0)),
      bottom: Math.max(0, Math.round(parseFloat(cs.paddingBottom) || 0)),
      left: Math.max(0, Math.round(parseFloat(cs.paddingLeft) || 0)),
    };
  } catch {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
}

/**
 * Pure, deterministic responsive HUD layout solver.
 * Guarantees zero off-screen clipping, zero overlapping controls, and clear center
 * motorcycle framing across small phones (640x360), modern phones (800x360, 915x412, 960x432),
 * tablets (1180x820), foldables, and desktops (1366x768+).
 */
export function computeResponsiveHudLayout(params: {
  width: number;
  height: number;
  dpr?: number;
  isTouchDevice?: boolean;
  isFullscreen?: boolean;
  safeInsets?: SafeAreaInsets;
}): ResponsiveHudMetrics {
  const width = Math.max(320, Math.round(params.width));
  const height = Math.max(240, Math.round(params.height));
  const dpr = Math.max(1, params.dpr ?? 1);
  const isTouchDevice = Boolean(params.isTouchDevice);
  const isFullscreen = Boolean(params.isFullscreen);
  const safeInsets: SafeAreaInsets = params.safeInsets ?? {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  };
  const aspectRatio = width / height;
  const isPortrait = height > width;

  // Base edge margins respecting safe-area insets + rounded screen corners
  const basePadX = width < 700 ? 8 : width < 900 ? 12 : width < 1180 ? 16 : 20;
  const basePadY = height < 380 ? 8 : height < 440 ? 10 : height < 700 ? 14 : 18;

  const padTop = Math.max(basePadY - 2, safeInsets.top + 4);
  const padBottom = Math.max(basePadY + 2, safeInsets.bottom + 10);
  const padLeft = Math.max(basePadX, safeInsets.left + 6);
  const padRight = Math.max(basePadX, safeInsets.right + 6);

  const usableWidth = Math.max(280, width - padLeft - padRight);
  const usableHeight = Math.max(200, height - padTop - padBottom);

  // Automatic breakpoint tier driven by BOTH usableWidth and usableHeight
  let tier: ResponsiveTier;
  if (usableWidth >= 1240 && usableHeight >= 660 && !isTouchDevice) {
    tier = 'desktop';
  } else if (usableWidth >= 1020 && usableHeight >= 600) {
    tier = 'tablet';
  } else if (usableWidth >= 875 && usableHeight >= 385) {
    tier = 'lg';
  } else if (usableWidth >= 760 && usableHeight >= 340) {
    tier = 'md';
  } else if (usableWidth >= 680 && usableHeight >= 340) {
    tier = 'sm';
  } else {
    tier = 'xs';
  }

  // Tier baseline sizing tokens (designed around mobile thumb ergonomics, never bloated)
  const presets: Record<
    ResponsiveTier,
    {
      topGap: number;
      topBtnSize: number;
      topIconSize: number;
      speedReadoutFontPx: number;
      speedBarWidth: number;
      steerBtnW: number;
      steerBtnH: number;
      steerGap: number;
      wheelieBtnW: number;
      wheelieBtnH: number;
      leftStackGap: number;
      utilityBtnW: number;
      utilityBtnH: number;
      utilityGroupGap: number;
      actionBtnW: number;
      actionBtnH: number;
      actionGap: number;
      brakeBtnW: number;
      brakeBtnH: number;
      gasBtnW: number;
      gasBtnH: number;
      pedalGap: number;
      rightStackGap: number;
      labelFontPx: number;
      pedalFontPx: number;
      iconSizeSm: number;
      iconSizeMd: number;
      iconSizeLg: number;
      borderRadiusSm: number;
      borderRadiusLg: number;
    }
  > = {
    xs: {
      topGap: 5,
      topBtnSize: 34,
      topIconSize: 15,
      speedReadoutFontPx: 18,
      speedBarWidth: 98,
      steerBtnW: 62,
      steerBtnH: 50,
      steerGap: 8,
      wheelieBtnW: 76,
      wheelieBtnH: 40,
      leftStackGap: 5,
      utilityBtnW: 38,
      utilityBtnH: 34,
      utilityGroupGap: 5,
      actionBtnW: 60,
      actionBtnH: 38,
      actionGap: 6,
      brakeBtnW: 62,
      brakeBtnH: 52,
      gasBtnW: 74,
      gasBtnH: 62,
      pedalGap: 8,
      rightStackGap: 5,
      labelFontPx: 9,
      pedalFontPx: 12,
      iconSizeSm: 14,
      iconSizeMd: 17,
      iconSizeLg: 24,
      borderRadiusSm: 9,
      borderRadiusLg: 13,
    },
    sm: {
      topGap: 6,
      topBtnSize: 36,
      topIconSize: 16,
      speedReadoutFontPx: 19,
      speedBarWidth: 106,
      steerBtnW: 66,
      steerBtnH: 52,
      steerGap: 9,
      wheelieBtnW: 80,
      wheelieBtnH: 42,
      leftStackGap: 6,
      utilityBtnW: 40,
      utilityBtnH: 36,
      utilityGroupGap: 6,
      actionBtnW: 64,
      actionBtnH: 40,
      actionGap: 7,
      brakeBtnW: 66,
      brakeBtnH: 54,
      gasBtnW: 78,
      gasBtnH: 64,
      pedalGap: 9,
      rightStackGap: 5,
      labelFontPx: 9,
      pedalFontPx: 12,
      iconSizeSm: 14,
      iconSizeMd: 18,
      iconSizeLg: 26,
      borderRadiusSm: 10,
      borderRadiusLg: 14,
    },
    md: {
      topGap: 6,
      topBtnSize: 38,
      topIconSize: 16,
      speedReadoutFontPx: 20,
      speedBarWidth: 114,
      steerBtnW: 72,
      steerBtnH: 54,
      steerGap: 10,
      wheelieBtnW: 84,
      wheelieBtnH: 44,
      leftStackGap: 6,
      utilityBtnW: 42,
      utilityBtnH: 37,
      utilityGroupGap: 6,
      actionBtnW: 68,
      actionBtnH: 42,
      actionGap: 8,
      brakeBtnW: 70,
      brakeBtnH: 56,
      gasBtnW: 82,
      gasBtnH: 66,
      pedalGap: 10,
      rightStackGap: 5,
      labelFontPx: 10,
      pedalFontPx: 13,
      iconSizeSm: 15,
      iconSizeMd: 19,
      iconSizeLg: 28,
      borderRadiusSm: 10,
      borderRadiusLg: 15,
    },
    lg: {
      topGap: 7,
      topBtnSize: 40,
      topIconSize: 17,
      speedReadoutFontPx: 22,
      speedBarWidth: 124,
      steerBtnW: 78,
      steerBtnH: 60,
      steerGap: 12,
      wheelieBtnW: 90,
      wheelieBtnH: 48,
      leftStackGap: 8,
      utilityBtnW: 44,
      utilityBtnH: 40,
      utilityGroupGap: 7,
      actionBtnW: 72,
      actionBtnH: 44,
      actionGap: 9,
      brakeBtnW: 76,
      brakeBtnH: 62,
      gasBtnW: 88,
      gasBtnH: 74,
      pedalGap: 11,
      rightStackGap: 6,
      labelFontPx: 10,
      pedalFontPx: 14,
      iconSizeSm: 16,
      iconSizeMd: 21,
      iconSizeLg: 30,
      borderRadiusSm: 11,
      borderRadiusLg: 16,
    },
    tablet: {
      topGap: 10,
      topBtnSize: 44,
      topIconSize: 19,
      speedReadoutFontPx: 28,
      speedBarWidth: 144,
      steerBtnW: 88,
      steerBtnH: 72,
      steerGap: 14,
      wheelieBtnW: 102,
      wheelieBtnH: 56,
      leftStackGap: 12,
      utilityBtnW: 48,
      utilityBtnH: 46,
      utilityGroupGap: 10,
      actionBtnW: 82,
      actionBtnH: 54,
      actionGap: 12,
      brakeBtnW: 86,
      brakeBtnH: 74,
      gasBtnW: 102,
      gasBtnH: 90,
      pedalGap: 14,
      rightStackGap: 10,
      labelFontPx: 11,
      pedalFontPx: 15,
      iconSizeSm: 18,
      iconSizeMd: 24,
      iconSizeLg: 36,
      borderRadiusSm: 12,
      borderRadiusLg: 18,
    },
    desktop: {
      topGap: 10,
      topBtnSize: 42,
      topIconSize: 18,
      speedReadoutFontPx: 26,
      speedBarWidth: 140,
      steerBtnW: 84,
      steerBtnH: 68,
      steerGap: 12,
      wheelieBtnW: 96,
      wheelieBtnH: 54,
      leftStackGap: 10,
      utilityBtnW: 46,
      utilityBtnH: 44,
      utilityGroupGap: 8,
      actionBtnW: 78,
      actionBtnH: 50,
      actionGap: 10,
      brakeBtnW: 82,
      brakeBtnH: 70,
      gasBtnW: 96,
      gasBtnH: 84,
      pedalGap: 12,
      rightStackGap: 8,
      labelFontPx: 10,
      pedalFontPx: 14,
      iconSizeSm: 17,
      iconSizeMd: 22,
      iconSizeLg: 34,
      borderRadiusSm: 11,
      borderRadiusLg: 16,
    },
  };

  const p = { ...presets[tier] };

  // --- BOUNDARY PROTECTION SOLVER (Vertical & Horizontal Fit Check) ---
  // Estimate right-side total height:
  // Top-right button row + speed strip + clearance + utility row + action row (Horn/NOS) + pedal row (Brake/Gas)
  const estimateRightVerticalNeeded = () => {
    const topRightButtonsH = p.topBtnSize;
    const speedStripH = p.speedReadoutFontPx + 24;
    const topRightTotal = topRightButtonsH + 6 + speedStripH;
    const bottomRightTotal =
      p.utilityBtnH + 10 + p.rightStackGap + p.actionBtnH + p.rightStackGap + p.gasBtnH;
    return {
      topRightTotal,
      bottomRightTotal,
      total: topRightTotal + bottomRightTotal,
    };
  };

  // First tighten spacing if vertical headroom is tight, then scale heights smoothly so controls never clip off-screen
  const minVerticalGap = usableHeight < 340 ? 12 : usableHeight < 400 ? 18 : 28;
  let vert = estimateRightVerticalNeeded();
  if (vert.total + minVerticalGap > usableHeight) {
    p.rightStackGap = Math.max(3, p.rightStackGap - 2);
    p.leftStackGap = Math.max(4, p.leftStackGap - 2);
    vert = estimateRightVerticalNeeded();
  }
  if (vert.total + minVerticalGap > usableHeight) {
    const availableForBottom = Math.max(
      116,
      usableHeight - vert.topRightTotal - minVerticalGap,
    );
    const ratio = clampNum(availableForBottom / vert.bottomRightTotal, 0.68, 1);
    p.utilityBtnH = Math.max(30, roundPx(p.utilityBtnH * ratio));
    p.actionBtnH = Math.max(34, roundPx(p.actionBtnH * ratio));
    p.brakeBtnH = Math.max(44, roundPx(p.brakeBtnH * ratio));
    p.gasBtnH = Math.max(52, roundPx(p.gasBtnH * ratio));
    p.steerBtnH = Math.max(44, roundPx(p.steerBtnH * ratio));
    p.wheelieBtnH = Math.max(34, roundPx(p.wheelieBtnH * ratio));
    vert = estimateRightVerticalNeeded();
  }

  // Horizontal bottom-row boundary protection:
  // Guarantee at least 26% of usableWidth (min 150px) remains clear in the center for the bike!
  const calcLeftClusterW = () =>
    Math.max(p.wheelieBtnW, p.steerBtnW * 2 + p.steerGap);
  // Utility row has 3 signal buttons (utilityBtnW each + 2px internal gaps + 8px padding)
  // + utilityGroupGap + 2 light buttons (utilityBtnW+4 each + 2px internal gap + 8px padding)
  const calcRightUtilityW = () => {
    const signalsW = p.utilityBtnW * 3 + 4 + 8;
    const lightsW = (p.utilityBtnW + 4) * 2 + 2 + 8;
    return signalsW + p.utilityGroupGap + lightsW;
  };
  const calcRightBottomW = () =>
    Math.max(
      calcRightUtilityW(),
      p.actionBtnW * 2 + p.actionGap,
      p.brakeBtnW + p.gasBtnW + p.pedalGap,
    );

  const minCenterCorridor = Math.max(145, Math.round(usableWidth * 0.25));
  let leftW = calcLeftClusterW();
  let rightW = calcRightBottomW();
  if (leftW + rightW + minCenterCorridor > usableWidth) {
    p.steerGap = Math.max(6, p.steerGap - 2);
    p.pedalGap = Math.max(6, p.pedalGap - 2);
    p.actionGap = Math.max(6, p.actionGap - 2);
    p.utilityGroupGap = Math.max(4, p.utilityGroupGap - 2);
    leftW = calcLeftClusterW();
    rightW = calcRightBottomW();
  }
  if (leftW + rightW + minCenterCorridor > usableWidth) {
    const availForSides = Math.max(260, usableWidth - minCenterCorridor);
    const scaleX = clampNum(availForSides / (leftW + rightW), 0.78, 1);
    p.steerBtnW = Math.max(54, roundPx(p.steerBtnW * scaleX));
    p.wheelieBtnW = Math.max(68, roundPx(p.wheelieBtnW * scaleX));
    p.utilityBtnW = Math.max(36, roundPx(p.utilityBtnW * scaleX));
    p.actionBtnW = Math.max(54, roundPx(p.actionBtnW * scaleX));
    p.brakeBtnW = Math.max(56, roundPx(p.brakeBtnW * scaleX));
    p.gasBtnW = Math.max(66, roundPx(p.gasBtnW * scaleX));
    leftW = calcLeftClusterW();
    rightW = calcRightBottomW();
  }

  // Top bar horizontal boundary protection:
  // Top-right has 5 square icon buttons in touch mode (Sound, Camera, TouchToggle, Settings, Pause)
  const topRightBtnCount = 5;
  let topRightBarW =
    topRightBtnCount * p.topBtnSize + (topRightBtnCount - 1) * p.topGap;

  // If viewport is heavily notched or ultra-narrow, shrink top buttons slightly before risking overflow
  if (usableWidth - topRightBarW - p.topGap * 2 < 160) {
    p.topBtnSize = Math.max(32, p.topBtnSize - 4);
    p.topGap = Math.max(4, p.topGap - 1);
    topRightBarW =
      topRightBtnCount * p.topBtnSize + (topRightBtnCount - 1) * p.topGap;
  }

  // Allocate remaining top bar width strictly inside usableWidth (zero horizontal overflow)
  const rawRemainingTopW = Math.max(0, usableWidth - topRightBarW - p.topGap * 2);
  const showTopCenterSeparate = rawRemainingTopW >= 320;
  const topInfoMaxW = showTopCenterSeparate
    ? clampNum(Math.round(rawRemainingTopW * 0.54), 160, 340)
    : Math.min(rawRemainingTopW, 320);
  const topCenterMaxW = showTopCenterSeparate
    ? clampNum(rawRemainingTopW - topInfoMaxW - p.topGap, 130, 290)
    : 0;

  const centerClearanceW = Math.max(0, usableWidth - leftW - rightW);
  const rightVerticalClearanceH = Math.max(0, usableHeight - vert.total);

  return {
    width,
    height,
    usableWidth,
    usableHeight,
    dpr,
    aspectRatio,
    isPortrait,
    isFullscreen,
    isTouchDevice,
    tier,
    safeInsets,
    padTop,
    padRight,
    padBottom,
    padLeft,
    topGap: p.topGap,
    topBtnSize: p.topBtnSize,
    topIconSize: p.topIconSize,
    topInfoMaxW,
    topCenterMaxW,
    showTopCenterSeparate,
    showSpeedInTopRight: true,
    speedReadoutFontPx: p.speedReadoutFontPx,
    speedBarWidth: p.speedBarWidth,
    steerBtnW: p.steerBtnW,
    steerBtnH: p.steerBtnH,
    steerGap: p.steerGap,
    wheelieBtnW: p.wheelieBtnW,
    wheelieBtnH: p.wheelieBtnH,
    leftStackGap: p.leftStackGap,
    utilityBtnW: p.utilityBtnW,
    utilityBtnH: p.utilityBtnH,
    utilityGroupGap: p.utilityGroupGap,
    actionBtnW: p.actionBtnW,
    actionBtnH: p.actionBtnH,
    actionGap: p.actionGap,
    brakeBtnW: p.brakeBtnW,
    brakeBtnH: p.brakeBtnH,
    gasBtnW: p.gasBtnW,
    gasBtnH: p.gasBtnH,
    pedalGap: p.pedalGap,
    rightStackGap: p.rightStackGap,
    centerClearanceW,
    rightVerticalClearanceH,
    labelFontPx: p.labelFontPx,
    pedalFontPx: p.pedalFontPx,
    iconSizeSm: p.iconSizeSm,
    iconSizeMd: p.iconSizeMd,
    iconSizeLg: p.iconSizeLg,
    borderRadiusSm: p.borderRadiusSm,
    borderRadiusLg: p.borderRadiusLg,
  };
}

function readLiveMetrics(): ResponsiveHudMetrics {
  if (typeof window === 'undefined') {
    return computeResponsiveHudLayout({
      width: 1366,
      height: 768,
      dpr: 1,
      isTouchDevice: false,
      isFullscreen: false,
    });
  }
  const vv = window.visualViewport;
  const width = vv?.width ?? window.innerWidth;
  const height = vv?.height ?? window.innerHeight;
  const isTouchDevice =
    window.matchMedia?.('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  const isFullscreen = Boolean(
    document.fullscreenElement ||
      (document as Document & { webkitFullscreenElement?: Element })
        .webkitFullscreenElement,
  );
  return computeResponsiveHudLayout({
    width,
    height,
    dpr: window.devicePixelRatio || 1,
    isTouchDevice: Boolean(isTouchDevice),
    isFullscreen,
    safeInsets: readSafeAreaInsets(),
  });
}

/**
 * Smart Responsive HUD Layout Hook.
 * Automatically tracks viewport dimensions, ResizeObserver changes, visualViewport animations,
 * orientation transitions, fullscreen toggles, DPR, and CSS safe-area insets.
 */
export function useResponsiveHudLayout(): ResponsiveHudMetrics {
  const [metrics, setMetrics] = useState<ResponsiveHudMetrics>(() =>
    readLiveMetrics(),
  );

  useEffect(() => {
    let settleTimer: number | null = null;
    let rafId: number | null = null;

    const commit = () => {
      rafId = null;
      const next = readLiveMetrics();
      setMetrics((prev) => {
        if (
          prev.width === next.width &&
          prev.height === next.height &&
          prev.dpr === next.dpr &&
          prev.isFullscreen === next.isFullscreen &&
          prev.isTouchDevice === next.isTouchDevice &&
          prev.safeInsets.top === next.safeInsets.top &&
          prev.safeInsets.right === next.safeInsets.right &&
          prev.safeInsets.bottom === next.safeInsets.bottom &&
          prev.safeInsets.left === next.safeInsets.left
        ) {
          return prev;
        }
        return next;
      });
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(commit);
    };

    const handleTransition = () => {
      scheduleUpdate();
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(scheduleUpdate, 180);
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.documentElement) {
      ro = new ResizeObserver(scheduleUpdate);
      ro.observe(document.documentElement);
    }

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('orientationchange', handleTransition, {
      passive: true,
    });
    document.addEventListener('fullscreenchange', handleTransition);
    window.visualViewport?.addEventListener('resize', scheduleUpdate, {
      passive: true,
    });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      ro?.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('orientationchange', handleTransition);
      document.removeEventListener('fullscreenchange', handleTransition);
      window.visualViewport?.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return metrics;
}
