import * as THREE from 'three';
import type { BikeCustomization, BikeLivery } from '../types/game';

export type TireTreadPatternId =
  | 'vortex-vblade'
  | 'apex-sprint-chevron'
  | 'kaze-triple-hook'
  | 'strada-dual-wave'
  | 'fury-muscle-block'
  | 'brutale-lightning'
  | 'venom-fang-torque'
  | 'corsa-crescent'
  | 'bavaria-m-chevron'
  | 'raijin-stepped-wave'
  | 'solaris-teardrop'
  | 'phantom-stealth-zig'
  | 'valkyrie-winged-v'
  | 'monza-endurance-arc'
  | 'tempest-hyper-sweep'
  | 'falcon-aero-arrow'
  | 'spectre-turbine-carbon'
  | 'titan-corse-asym'
  | 'hyperion-cyber-circuit'
  | 'kestrel-talon-diamond'
  | 'x600-photon-chevron'
  | 'x800-titan-turbine'
  | 'x1000-omega-predator';

export interface BikeTireDesignConfig {
  bikeId: string;
  label: string;
  patternId: TireTreadPatternId;
  pitches: number;
  rubberBaseHex: string;
  rubberCrownHex: string;
  primaryAccentHex: string;
  secondaryAccentHex: string;
  glowAccentHex: string;
  glowIntensity: number;
  sidewallStyle:
    | 'racing-arcs'
    | 'metallic-ticks'
    | 'triple-crest'
    | 'heritage-script'
    | 'knurled-stencil'
    | 'triple-bar'
    | 'fang-ticks'
    | 'chequered-race'
    | 'motorsport-tri'
    | 'digital-hash'
    | 'solar-pips'
    | 'stealth-lime'
    | 'dual-arc'
    | 'endurance-stripe'
    | 'dash-band'
    | 'winged-chevron'
    | 'carbon-weave'
    | 'temp-gauge'
    | 'cyber-arcs'
    | 'dual-gold-ring'
    | 'x600-electric-blue'
    | 'x800-titanium-crimson'
    | 'x1000-gold-violet';
  treadGlowMicroTicks: boolean;
  centerSpineType: 'split-channel' | 'semi-slick' | 'arrow-spine' | 'diamond-matrix' | 'twin-groove';
  grooveAngleRad: number;
}

export const TIRE_DESIGN_REGISTRY: Record<string, BikeTireDesignConfig> = {
  'vortex-r299': {
    bikeId: 'vortex-r299',
    label: 'VORTEX R299',
    patternId: 'vortex-vblade',
    pitches: 18,
    rubberBaseHex: '#13161c',
    rubberCrownHex: '#181c24',
    primaryAccentHex: '#E11D48',
    secondaryAccentHex: '#F8FAFC',
    glowAccentHex: '#E11D48',
    glowIntensity: 0.9,
    sidewallStyle: 'racing-arcs',
    treadGlowMicroTicks: true,
    centerSpineType: 'split-channel',
    grooveAngleRad: 0.62,
  },
  'apex-636-sprint': {
    bikeId: 'apex-636-sprint',
    label: 'APEX 636',
    patternId: 'apex-sprint-chevron',
    pitches: 20,
    rubberBaseHex: '#13171d',
    rubberCrownHex: '#191f27',
    primaryAccentHex: '#10B981',
    secondaryAccentHex: '#CBD5E1',
    glowAccentHex: '#10B981',
    glowIntensity: 0.85,
    sidewallStyle: 'metallic-ticks',
    treadGlowMicroTicks: false,
    centerSpineType: 'semi-slick',
    grooveAngleRad: 0.72,
  },
  'kaze-675-triple': {
    bikeId: 'kaze-675-triple',
    label: 'KAZE 675',
    patternId: 'kaze-triple-hook',
    pitches: 15,
    rubberBaseHex: '#12161e',
    rubberCrownHex: '#171d27',
    primaryAccentHex: '#2563EB',
    secondaryAccentHex: '#F59E0B',
    glowAccentHex: '#3B82F6',
    glowIntensity: 0.9,
    sidewallStyle: 'triple-crest',
    treadGlowMicroTicks: true,
    centerSpineType: 'twin-groove',
    grooveAngleRad: 0.56,
  },
  'strada-v2-890': {
    bikeId: 'strada-v2-890',
    label: 'STRADA V2',
    patternId: 'strada-dual-wave',
    pitches: 16,
    rubberBaseHex: '#14151a',
    rubberCrownHex: '#1a1c22',
    primaryAccentHex: '#B91C1C',
    secondaryAccentHex: '#FDE68A',
    glowAccentHex: '#EF4444',
    glowIntensity: 0.8,
    sidewallStyle: 'heritage-script',
    treadGlowMicroTicks: false,
    centerSpineType: 'split-channel',
    grooveAngleRad: 0.5,
  },
  'fury-1000-fighter': {
    bikeId: 'fury-1000-fighter',
    label: 'FURY 1000',
    patternId: 'fury-muscle-block',
    pitches: 14,
    rubberBaseHex: '#141518',
    rubberCrownHex: '#1b1d21',
    primaryAccentHex: '#D97706',
    secondaryAccentHex: '#F8FAFC',
    glowAccentHex: '#F59E0B',
    glowIntensity: 0.88,
    sidewallStyle: 'knurled-stencil',
    treadGlowMicroTicks: true,
    centerSpineType: 'arrow-spine',
    grooveAngleRad: 0.48,
  },
  'brutale-v4-naked': {
    bikeId: 'brutale-v4-naked',
    label: 'BRUTALE V4',
    patternId: 'brutale-lightning',
    pitches: 16,
    rubberBaseHex: '#131419',
    rubberCrownHex: '#1a1c22',
    primaryAccentHex: '#DC2626',
    secondaryAccentHex: '#D4A037',
    glowAccentHex: '#DC2626',
    glowIntensity: 0.9,
    sidewallStyle: 'triple-bar',
    treadGlowMicroTicks: true,
    centerSpineType: 'twin-groove',
    grooveAngleRad: 0.66,
  },
  'venom-1290-torque': {
    bikeId: 'venom-1290-torque',
    label: 'VENOM 1290',
    patternId: 'venom-fang-torque',
    pitches: 14,
    rubberBaseHex: '#131518',
    rubberCrownHex: '#1a1d22',
    primaryAccentHex: '#EA580C',
    secondaryAccentHex: '#F8FAFC',
    glowAccentHex: '#F97316',
    glowIntensity: 0.95,
    sidewallStyle: 'fang-ticks',
    treadGlowMicroTicks: true,
    centerSpineType: 'arrow-spine',
    grooveAngleRad: 0.58,
  },
  'corsa-v4-stradale': {
    bikeId: 'corsa-v4-stradale',
    label: 'CORSA V4',
    patternId: 'corsa-crescent',
    pitches: 18,
    rubberBaseHex: '#12141a',
    rubberCrownHex: '#181b23',
    primaryAccentHex: '#DC2626',
    secondaryAccentHex: '#F59E0B',
    glowAccentHex: '#EF4444',
    glowIntensity: 0.88,
    sidewallStyle: 'chequered-race',
    treadGlowMicroTicks: false,
    centerSpineType: 'semi-slick',
    grooveAngleRad: 0.68,
  },
  'bavaria-m1000-apex': {
    bikeId: 'bavaria-m1000-apex',
    label: 'M1000 APEX',
    patternId: 'bavaria-m-chevron',
    pitches: 18,
    rubberBaseHex: '#13161d',
    rubberCrownHex: '#191d26',
    primaryAccentHex: '#1D4ED8',
    secondaryAccentHex: '#E11D48',
    glowAccentHex: '#3B82F6',
    glowIntensity: 0.92,
    sidewallStyle: 'motorsport-tri',
    treadGlowMicroTicks: true,
    centerSpineType: 'split-channel',
    grooveAngleRad: 0.6,
  },
  'raijin-r1m-factory': {
    bikeId: 'raijin-r1m-factory',
    label: 'RAIJIN R1M',
    patternId: 'raijin-stepped-wave',
    pitches: 20,
    rubberBaseHex: '#11151d',
    rubberCrownHex: '#161c27',
    primaryAccentHex: '#2563EB',
    secondaryAccentHex: '#E2E8F0',
    glowAccentHex: '#38BDF8',
    glowIntensity: 1.05,
    sidewallStyle: 'digital-hash',
    treadGlowMicroTicks: true,
    centerSpineType: 'twin-groove',
    grooveAngleRad: 0.64,
  },
  'solaris-rsv-x': {
    bikeId: 'solaris-rsv-x',
    label: 'SOLARIS RSV-X',
    patternId: 'solaris-teardrop',
    pitches: 16,
    rubberBaseHex: '#13141c',
    rubberCrownHex: '#1a1b26',
    primaryAccentHex: '#E11D48',
    secondaryAccentHex: '#F59E0B',
    glowAccentHex: '#F59E0B',
    glowIntensity: 0.95,
    sidewallStyle: 'solar-pips',
    treadGlowMicroTicks: false,
    centerSpineType: 'twin-groove',
    grooveAngleRad: 0.54,
  },
  'phantom-zx10rr': {
    bikeId: 'phantom-zx10rr',
    label: 'PHANTOM ZX-10RR',
    patternId: 'phantom-stealth-zig',
    pitches: 18,
    rubberBaseHex: '#101216',
    rubberCrownHex: '#15181e',
    primaryAccentHex: '#65A30D',
    secondaryAccentHex: '#94A3B8',
    glowAccentHex: '#84CC16',
    glowIntensity: 0.95,
    sidewallStyle: 'stealth-lime',
    treadGlowMicroTicks: true,
    centerSpineType: 'split-channel',
    grooveAngleRad: 0.74,
  },
  'valkyrie-1000-sp': {
    bikeId: 'valkyrie-1000-sp',
    label: 'VALKYRIE SP',
    patternId: 'valkyrie-winged-v',
    pitches: 16,
    rubberBaseHex: '#13161c',
    rubberCrownHex: '#191d25',
    primaryAccentHex: '#DC2626',
    secondaryAccentHex: '#1D4ED8',
    glowAccentHex: '#F87171',
    glowIntensity: 0.88,
    sidewallStyle: 'dual-arc',
    treadGlowMicroTicks: false,
    centerSpineType: 'arrow-spine',
    grooveAngleRad: 0.58,
  },
  'monza-1199-evo': {
    bikeId: 'monza-1199-evo',
    label: 'MONZA 1199',
    patternId: 'monza-endurance-arc',
    pitches: 16,
    rubberBaseHex: '#14151a',
    rubberCrownHex: '#1b1d24',
    primaryAccentHex: '#B91C1C',
    secondaryAccentHex: '#F59E0B',
    glowAccentHex: '#F59E0B',
    glowIntensity: 0.85,
    sidewallStyle: 'endurance-stripe',
    treadGlowMicroTicks: false,
    centerSpineType: 'semi-slick',
    grooveAngleRad: 0.52,
  },
  'tempest-gt-1200': {
    bikeId: 'tempest-gt-1200',
    label: 'TEMPEST GT',
    patternId: 'tempest-hyper-sweep',
    pitches: 14,
    rubberBaseHex: '#12161b',
    rubberCrownHex: '#171d24',
    primaryAccentHex: '#0F766E',
    secondaryAccentHex: '#E2E8F0',
    glowAccentHex: '#14B8A6',
    glowIntensity: 0.95,
    sidewallStyle: 'dash-band',
    treadGlowMicroTicks: true,
    centerSpineType: 'twin-groove',
    grooveAngleRad: 0.46,
  },
  'falcon-1340-gtr': {
    bikeId: 'falcon-1340-gtr',
    label: 'FALCON 1340',
    patternId: 'falcon-aero-arrow',
    pitches: 16,
    rubberBaseHex: '#121318',
    rubberCrownHex: '#181a20',
    primaryAccentHex: '#F59E0B',
    secondaryAccentHex: '#94A3B8',
    glowAccentHex: '#F59E0B',
    glowIntensity: 0.92,
    sidewallStyle: 'winged-chevron',
    treadGlowMicroTicks: true,
    centerSpineType: 'arrow-spine',
    grooveAngleRad: 0.7,
  },
  'spectre-h2-carbon': {
    bikeId: 'spectre-h2-carbon',
    label: 'SPECTRE H2',
    patternId: 'spectre-turbine-carbon',
    pitches: 18,
    rubberBaseHex: '#111419',
    rubberCrownHex: '#171b22',
    primaryAccentHex: '#10B981',
    secondaryAccentHex: '#64748B',
    glowAccentHex: '#10B981',
    glowIntensity: 1.1,
    sidewallStyle: 'carbon-weave',
    treadGlowMicroTicks: true,
    centerSpineType: 'split-channel',
    grooveAngleRad: 0.65,
  },
  'titan-v4r-corse': {
    bikeId: 'titan-v4r-corse',
    label: 'TITAN V4-R',
    patternId: 'titan-corse-asym',
    pitches: 20,
    rubberBaseHex: '#121318',
    rubberCrownHex: '#191b22',
    primaryAccentHex: '#E11D48',
    secondaryAccentHex: '#FBBF24',
    glowAccentHex: '#E11D48',
    glowIntensity: 0.96,
    sidewallStyle: 'temp-gauge',
    treadGlowMicroTicks: true,
    centerSpineType: 'semi-slick',
    grooveAngleRad: 0.69,
  },
  'hyperion-x-one': {
    bikeId: 'hyperion-x-one',
    label: 'HYPERION X-ONE',
    patternId: 'hyperion-cyber-circuit',
    pitches: 16,
    rubberBaseHex: '#11161e',
    rubberCrownHex: '#171e29',
    primaryAccentHex: '#06B6D4',
    secondaryAccentHex: '#CBD5E1',
    glowAccentHex: '#22D3EE',
    glowIntensity: 1.15,
    sidewallStyle: 'cyber-arcs',
    treadGlowMicroTicks: true,
    centerSpineType: 'split-channel',
    grooveAngleRad: 0.58,
  },
  'kestrel-h2r-apex': {
    bikeId: 'kestrel-h2r-apex',
    label: 'KESTREL H2R',
    patternId: 'kestrel-talon-diamond',
    pitches: 18,
    rubberBaseHex: '#101216',
    rubberCrownHex: '#16191f',
    primaryAccentHex: '#E11D48',
    secondaryAccentHex: '#F59E0B',
    glowAccentHex: '#F59E0B',
    glowIntensity: 1.12,
    sidewallStyle: 'dual-gold-ring',
    treadGlowMicroTicks: true,
    centerSpineType: 'diamond-matrix',
    grooveAngleRad: 0.72,
  },
  // --- THREE PREMIUM FLYING SUPERBIKES ---
  'apex-phantom-x600': {
    bikeId: 'apex-phantom-x600',
    label: 'APEX PHANTOM X-600',
    patternId: 'x600-photon-chevron',
    pitches: 18,
    rubberBaseHex: '#0f1218',
    rubberCrownHex: '#151a24',
    primaryAccentHex: '#0EA5E9',
    secondaryAccentHex: '#38BDF8',
    glowAccentHex: '#0EA5E9',
    glowIntensity: 1.38,
    sidewallStyle: 'x600-electric-blue',
    treadGlowMicroTicks: true,
    centerSpineType: 'arrow-spine',
    grooveAngleRad: 0.7,
  },
  'titan-aero-x800': {
    bikeId: 'titan-aero-x800',
    label: 'TITAN AERO X-800',
    patternId: 'x800-titan-turbine',
    pitches: 16,
    rubberBaseHex: '#111419',
    rubberCrownHex: '#171c23',
    primaryAccentHex: '#DCE3EC',
    secondaryAccentHex: '#FF2442',
    glowAccentHex: '#FF2442',
    glowIntensity: 1.42,
    sidewallStyle: 'x800-titanium-crimson',
    treadGlowMicroTicks: true,
    centerSpineType: 'twin-groove',
    grooveAngleRad: 0.64,
  },
  'kestrel-omega-x1000': {
    bikeId: 'kestrel-omega-x1000',
    label: 'KESTREL OMEGA X-1000',
    patternId: 'x1000-omega-predator',
    pitches: 20,
    rubberBaseHex: '#0e1017',
    rubberCrownHex: '#141722',
    primaryAccentHex: '#F6C84C',
    secondaryAccentHex: '#A855F7',
    glowAccentHex: '#A855F7',
    glowIntensity: 1.48,
    sidewallStyle: 'x1000-gold-violet',
    treadGlowMicroTicks: true,
    centerSpineType: 'diamond-matrix',
    grooveAngleRad: 0.74,
  },
};

export function getTireDesignConfig(
  bikeId?: string,
  livery?: BikeLivery,
): BikeTireDesignConfig {
  if (bikeId && TIRE_DESIGN_REGISTRY[bikeId]) {
    return TIRE_DESIGN_REGISTRY[bikeId];
  }
  return {
    bikeId: bikeId ?? 'generic-superbike',
    label: 'APEX CORSA',
    patternId: 'vortex-vblade',
    pitches: 18,
    rubberBaseHex: '#13161c',
    rubberCrownHex: '#181c24',
    primaryAccentHex: livery?.primaryHex ?? '#E11D48',
    secondaryAccentHex: livery?.accentHex ?? '#F8FAFC',
    glowAccentHex: livery?.accentHex ?? '#E11D48',
    glowIntensity: 0.85,
    sidewallStyle: 'racing-arcs',
    treadGlowMicroTicks: false,
    centerSpineType: 'split-channel',
    grooveAngleRad: 0.6,
  };
}

interface ProfileSample {
  r: number;
  y: number;
  nr: number;
  ny: number;
  v: number;
}

export interface TireProfileSampling {
  samples: ProfileSample[];
  sidewallSpanV: number;
}

/**
 * Computes exact uniform-arc-length cross-section samples matching
 * `computeLeanedTireEffectiveRadius` so contact patch & wheel radius are 100% preserved.
 */
export function buildUniformTireProfile(
  outerRadius: number,
  rimRadius: number,
  halfWidth: number,
  profileSteps = 36,
): TireProfileSampling {
  const sidewallH = outerRadius - rimRadius;
  const denseCount = 96;
  const denseR: number[] = [];
  const denseY: number[] = [];
  const denseArc: number[] = [0];
  const denseAngle: number[] = [];

  for (let k = 0; k <= denseCount; k += 1) {
    const t = k / denseCount;
    const angle = (t - 0.5) * Math.PI;
    const y = Math.sin(angle) * halfWidth;
    const r =
      rimRadius - 0.008 + Math.pow(Math.cos(angle), 0.72) * (sidewallH + 0.008);
    denseR.push(r);
    denseY.push(y);
    denseAngle.push(angle);
    if (k > 0) {
      denseArc.push(
        denseArc[k - 1] + Math.hypot(r - denseR[k - 1], y - denseY[k - 1]),
      );
    }
  }

  const totalArc = denseArc[denseCount] || 1;
  // Sidewall ends cleanly around |angle| = 0.34*PI (~61% of profile height)
  let sidewallSpanV = 0.25;
  for (let k = 0; k <= denseCount; k += 1) {
    if (denseAngle[k] >= -0.34 * Math.PI) {
      sidewallSpanV = denseArc[k] / totalArc;
      break;
    }
  }

  const samples: ProfileSample[] = [];
  for (let j = 0; j <= profileSteps; j += 1) {
    const v = j / profileSteps;
    const targetS = v * totalArc;

    // Snap exact center crown vertex to guarantee exact outerRadius
    if (j === profileSteps / 2) {
      samples.push({ r: outerRadius, y: 0, nr: 1, ny: 0, v: 0.5 });
      continue;
    }

    let lo = 0;
    while (lo < denseCount - 1 && denseArc[lo + 1] < targetS) {
      lo += 1;
    }
    const segLen = Math.max(1e-6, denseArc[lo + 1] - denseArc[lo]);
    const frac = Math.max(0, Math.min(1, (targetS - denseArc[lo]) / segLen));
    const r = denseR[lo] + (denseR[lo + 1] - denseR[lo]) * frac;
    const y = denseY[lo] + (denseY[lo + 1] - denseY[lo]) * frac;

    // Outward normal in (r, y) plane perpendicular to tangent (dr, dy)
    const dr = denseR[lo + 1] - denseR[lo];
    const dy = denseY[lo + 1] - denseY[lo];
    // Tangent goes from -y -> +y across crown; outward normal is (+dy, -dr)
    const nLen = Math.hypot(dy, -dr) || 1;
    samples.push({
      r,
      y,
      nr: dy / nLen,
      ny: -dr / nLen,
      v,
    });
  }

  return { samples, sidewallSpanV };
}

interface TireTextureBundle {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpData: Uint8ClampedArray;
  width: number;
  height: number;
}

const MAX_TIRE_CACHE_ENTRIES = 52;
const tireTextureCache = new Map<string, TireTextureBundle>();

function disposeTireTextureBundle(bundle: TireTextureBundle): void {
  bundle.map.dispose();
  bundle.bumpMap.dispose();
  bundle.roughnessMap.dispose();
  bundle.emissiveMap.dispose();
}

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Generates a synchronized 1024x512 PBR canvas texture quartet
 * (Albedo, Bump/Height, Roughness, Emissive) for one specific motorcycle & axle,
 * cached with LRU eviction so garage browsing & retries are instant.
 */
function createTireTextureBundle(params: {
  config: BikeTireDesignConfig;
  isFront: boolean;
  tireWidthM: number;
  sidewallSpanV: number;
}): TireTextureBundle | null {
  if (typeof document === 'undefined') return null;

  const { config, isFront, tireWidthM, sidewallSpanV } = params;
  const cacheKey = `${config.bikeId}_${isFront ? 'F' : 'R'}_${config.glowAccentHex}_${config.primaryAccentHex}_${tireWidthM.toFixed(3)}_${sidewallSpanV.toFixed(3)}`;
  const cached = tireTextureCache.get(cacheKey);
  if (cached) {
    // Refresh LRU order
    tireTextureCache.delete(cacheKey);
    tireTextureCache.set(cacheKey, cached);
    return cached;
  }
  // Render at crisp 512x256 physical resolution using 0.5x scaling over the 1024x512 logical design space.
  // Cuts GPU VRAM & bumpData heap by 75% across all 23 bikes with visually identical tread & sidewall graphics.
  const OUT_W = 512;
  const OUT_H = 256;
  const W = 1024;
  const H = 512;
  const SCALE_X = OUT_W / W;
  const SCALE_Y = OUT_H / H;

  const albedoCanvas = createCanvas(OUT_W, OUT_H);
  const bumpCanvas = createCanvas(OUT_W, OUT_H);
  const roughCanvas = createCanvas(OUT_W, OUT_H);
  const emissiveCanvas = createCanvas(OUT_W, OUT_H);

  const aCtx = albedoCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const eCtx = emissiveCanvas.getContext('2d');
  if (!aCtx || !bCtx || !rCtx || !eCtx) return null;

  aCtx.scale(SCALE_X, SCALE_Y);
  bCtx.scale(SCALE_X, SCALE_Y);
  rCtx.scale(SCALE_X, SCALE_Y);
  eCtx.scale(SCALE_X, SCALE_Y);

  const swPx = Math.round(sidewallSpanV * H);
  const crownTopY = swPx;
  const crownBotY = H - swPx;
  const centerY = H * 0.5;
  const crownSpan = crownBotY - crownTopY;

  // 1. Realistic rubber base layers across all 4 maps
  aCtx.fillStyle = config.rubberBaseHex;
  aCtx.fillRect(0, 0, W, H);

  // Subtle scrubbed compound band in the contact crown
  const crownGrad = aCtx.createLinearGradient(0, crownTopY, 0, crownBotY);
  crownGrad.addColorStop(0, config.rubberBaseHex);
  crownGrad.addColorStop(0.25, config.rubberCrownHex);
  crownGrad.addColorStop(0.5, config.rubberCrownHex);
  crownGrad.addColorStop(0.75, config.rubberCrownHex);
  crownGrad.addColorStop(1, config.rubberBaseHex);
  aCtx.fillStyle = crownGrad;
  aCtx.fillRect(0, crownTopY, W, crownSpan);

  // Height map: 255 = full outer rubber block surface
  bCtx.fillStyle = '#ffffff';
  bCtx.fillRect(0, 0, W, H);

  // Roughness map: crown rubber ~0.68 (#ae), sidewall matte ~0.82 (#d1)
  rCtx.fillStyle = '#d1d1d1';
  rCtx.fillRect(0, 0, W, H);
  const roughCrownGrad = rCtx.createLinearGradient(0, crownTopY, 0, crownBotY);
  roughCrownGrad.addColorStop(0, '#c8c8c8');
  roughCrownGrad.addColorStop(0.22, '#ababab');
  roughCrownGrad.addColorStop(0.5, '#a4a4a4');
  roughCrownGrad.addColorStop(0.78, '#ababab');
  roughCrownGrad.addColorStop(1, '#c8c8c8');
  rCtx.fillStyle = roughCrownGrad;
  rCtx.fillRect(0, crownTopY, W, crownSpan);

  // Emissive map: pure black base (ONLY tiny accents illuminate)
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, W, H);

  // Micro vulcanized rubber grain (deterministic PRNG keyed to bikeId)
  let seed = 9187;
  for (let c = 0; c < config.bikeId.length; c += 1) {
    seed = (seed * 31 + config.bikeId.charCodeAt(c)) % 2147483647;
  }
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i += 1) {
    const gx = rand() * W;
    const gy = rand() * H;
    const sz = 1 + rand() * 1.6;
    aCtx.fillStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.09)';
    aCtx.fillRect(gx, gy, sz, sz);
  }

  // Helper to carve a sculpted tread stroke across Albedo, Bump, and Roughness seamlessly
  const carveStroke = (
    drawPath: (ctx: CanvasRenderingContext2D, ox: number) => void,
    lineWidth: number,
    depthShade = 1.0,
    cap: CanvasLineCap = 'round',
  ) => {
    for (const ctx of [aCtx, bCtx, rCtx]) {
      ctx.save();
      ctx.lineCap = cap;
      ctx.lineJoin = 'round';
    }

    // Bevel halo on bump map for crisp 3D chamfered groove edges
    bCtx.strokeStyle = `rgba(110, 110, 110, ${0.85 * depthShade})`;
    bCtx.lineWidth = lineWidth + 3.2;
    for (const ox of [-W, 0, W]) {
      bCtx.beginPath();
      drawPath(bCtx, ox);
      bCtx.stroke();
    }

    // Deep groove core
    bCtx.strokeStyle = depthShade > 0.7 ? '#050505' : '#3a3a3a';
    bCtx.lineWidth = lineWidth;
    aCtx.strokeStyle = depthShade > 0.7 ? '#040508' : '#080a0e';
    aCtx.lineWidth = lineWidth + 0.6;
    rCtx.strokeStyle = '#f2f2f2';
    rCtx.lineWidth = lineWidth + 1.0;

    for (const ox of [-W, 0, W]) {
      bCtx.beginPath();
      drawPath(bCtx, ox);
      bCtx.stroke();

      aCtx.beginPath();
      drawPath(aCtx, ox);
      aCtx.stroke();

      rCtx.beginPath();
      drawPath(rCtx, ox);
      rCtx.stroke();
    }

    for (const ctx of [aCtx, bCtx, rCtx]) {
      ctx.restore();
    }
  };

  const drawAccentStroke = (
    drawPath: (ctx: CanvasRenderingContext2D, ox: number) => void,
    lineWidth: number,
    colorHex: string,
    glowColorHex?: string,
  ) => {
    aCtx.save();
    aCtx.strokeStyle = colorHex;
    aCtx.lineWidth = lineWidth;
    aCtx.lineCap = 'round';
    for (const ox of [-W, 0, W]) {
      aCtx.beginPath();
      drawPath(aCtx, ox);
      aCtx.stroke();
    }
    aCtx.restore();

    if (glowColorHex) {
      eCtx.save();
      eCtx.strokeStyle = glowColorHex;
      eCtx.lineWidth = Math.max(1.2, lineWidth * 0.85);
      eCtx.lineCap = 'round';
      for (const ox of [-W, 0, W]) {
        eCtx.beginPath();
        drawPath(eCtx, ox);
        eCtx.stroke();
      }
      eCtx.restore();
    }
  };

  const carvePolygon = (pts: ReadonlyArray<[number, number]>, depth = 1.0) => {
    const drawPoly = (ctx: CanvasRenderingContext2D, ox: number) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0] + ox, pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) {
        ctx.lineTo(pts[i][0] + ox, pts[i][1]);
      }
      ctx.closePath();
    };
    for (const ox of [-W, 0, W]) {
      bCtx.fillStyle = depth > 0.7 ? '#080808' : '#3c3c3c';
      drawPoly(bCtx, ox);
      bCtx.fill();

      aCtx.fillStyle = '#050609';
      drawPoly(aCtx, ox);
      aCtx.fill();

      rCtx.fillStyle = '#f0f0f0';
      drawPoly(rCtx, ox);
      rCtx.fill();
    }
  };

  // 2. Central tread spine differentiation (Front steering precision vs Rear traction)
  const frontSlopeMul = isFront ? 1.15 : 0.92;
  const grooveBaseW = isFront ? 5.2 : 6.4;

  if (config.centerSpineType === 'split-channel') {
    const sep = isFront ? 6 : 11;
    if (isFront) {
      // Precision segmented central steering track (solid rubber contact lugs maintain exact outerRadius)
      const segs = config.pitches;
      const segW = W / segs;
      for (let k = 0; k < segs; k += 1) {
        const sx = k * segW;
        carveStroke((ctx, ox) => {
          ctx.moveTo(ox + sx + segW * 0.16, centerY);
          ctx.lineTo(ox + sx + segW * 0.68, centerY);
        }, 3.2, 0.85, 'butt');
      }
      for (const s of [-1, 1]) {
        carveStroke((ctx, ox) => {
          ctx.moveTo(ox, centerY + s * sep);
          ctx.lineTo(ox + W, centerY + s * sep);
        }, 2.4, 0.72, 'butt');
      }
    } else {
      // Twin flanking traction channels leaving solid high-torque center drive spine
      for (const s of [-1, 1]) {
        carveStroke((ctx, ox) => {
          ctx.moveTo(ox, centerY + s * sep);
          ctx.lineTo(ox + W, centerY + s * sep);
        }, 3.4, 0.8, 'butt');
      }
    }
  } else if (config.centerSpineType === 'twin-groove') {
    const sep = isFront ? 8 : 15;
    for (const s of [-1, 1]) {
      carveStroke((ctx, ox) => {
        ctx.moveTo(ox, centerY + s * sep);
        ctx.lineTo(ox + W, centerY + s * sep);
      }, 3.2, 0.78, 'butt');
    }
  }

  // 3. Individualized 23-Bike Tread Geometry Patterns
  const pitches = config.pitches;
  const pw = W / pitches;
  const shoulderOut = crownSpan * 0.45;
  const innerStart = isFront ? 5 : 10;

  for (let p = 0; p < pitches; p += 1) {
    const x0 = p * pw;
    const alt = p % 2 === 0 ? 1 : -1;

    for (const side of [-1, 1]) {
      const yIn = centerY + side * innerStart;
      const yMid = centerY + side * shoulderOut * 0.56;
      const yOut = centerY + side * shoulderOut;
      const sweep = pw * 0.72 * frontSlopeMul;

      switch (config.patternId) {
        case 'vortex-vblade': {
          // Sharp directional twin V-blades + shoulder bleed slot
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.12, yIn);
            ctx.quadraticCurveTo(ox + x0 + pw * 0.48, yMid, ox + x0 + sweep, yOut);
          }, grooveBaseW);
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.58, yMid + side * 6);
            ctx.lineTo(ox + x0 + pw * 0.94, yOut);
          }, grooveBaseW * 0.68, 0.8);
          break;
        }
        case 'apex-sprint-chevron': {
          // High-angle overlapping sprint chevrons + tight shoulder sipe
          const off = side > 0 ? 0 : pw * 0.5;
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + off + pw * 0.08, yIn + side * 4);
            ctx.lineTo(ox + x0 + off + pw * 0.52, yMid);
            ctx.lineTo(ox + x0 + off + pw * 0.86, yOut);
          }, grooveBaseW * 0.92);
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + off + pw * 0.34, yOut - side * 18);
            ctx.lineTo(ox + x0 + off + pw * 0.64, yOut);
          }, grooveBaseW * 0.52, 0.72);
          break;
        }
        case 'kaze-triple-hook': {
          // 3-stage triple-hook directional channels
          const phase = p % 3;
          const reach = phase === 0 ? 0.98 : phase === 1 ? 0.78 : 0.62;
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.1, yIn);
            ctx.bezierCurveTo(
              ox + x0 + pw * 0.35,
              yMid - side * 8,
              ox + x0 + pw * 0.55,
              yMid + side * 10,
              ox + x0 + pw * 0.88,
              centerY + side * shoulderOut * reach,
            );
          }, grooveBaseW * (phase === 0 ? 1.05 : 0.82));
          break;
        }
        case 'strada-dual-wave': {
          // Refined Italian S-curve racing grooves
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.08, yIn);
            ctx.bezierCurveTo(
              ox + x0 + pw * 0.32,
              yIn + side * 26,
              ox + x0 + pw * 0.48,
              yMid - side * 14,
              ox + x0 + pw * 0.86,
              yOut,
            );
          }, grooveBaseW * 0.9);
          break;
        }
        case 'fury-muscle-block': {
          // Bold muscular streetfighter polygon lugs + wide diagonal slash
          carvePolygon([
            [x0 + pw * 0.14, yMid - side * 10],
            [x0 + pw * 0.44, yMid - side * 4],
            [x0 + pw * 0.72, yOut],
            [x0 + pw * 0.38, yOut],
          ]);
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.05, yIn);
            ctx.lineTo(ox + x0 + pw * 0.52, yMid + side * 8);
          }, grooveBaseW * 1.15);
          break;
        }
        case 'brutale-lightning': {
          // Jagged street-performance lightning Z-slash
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.08, yIn);
            ctx.lineTo(ox + x0 + pw * 0.46, yMid - side * 8);
            ctx.lineTo(ox + x0 + pw * 0.32, yMid + side * 10);
            ctx.lineTo(ox + x0 + pw * 0.82, yOut);
          }, grooveBaseW * 0.95, 1.0, 'square');
          break;
        }
        case 'venom-fang-torque': {
          // Deep fang-shaped shoulder pockets + herringbone torque groove
          carvePolygon([
            [x0 + pw * 0.25, yMid + side * 6],
            [x0 + pw * 0.78, yOut - side * 2],
            [x0 + pw * 0.56, yOut],
            [x0 + pw * 0.14, yMid + side * 16],
          ]);
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.06, yIn);
            ctx.lineTo(ox + x0 + pw * 0.48, yMid);
          }, grooveBaseW * 1.08);
          break;
        }
        case 'corsa-crescent': {
          // WorldSBK semi-slick center with outer crescent arcs
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.18, yIn + side * 12);
            ctx.quadraticCurveTo(ox + x0 + pw * 0.65, yMid, ox + x0 + pw * 0.9, yOut);
          }, grooveBaseW * 0.84);
          break;
        }
        case 'bavaria-m-chevron': {
          // Geometric M-chevron with micro shoulder tick
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.1, yIn);
            ctx.lineTo(ox + x0 + pw * 0.42, yMid);
            ctx.lineTo(ox + x0 + pw * 0.68, yMid - side * 6);
            ctx.lineTo(ox + x0 + pw * 0.92, yOut);
          }, grooveBaseW * 0.9);
          break;
        }
        case 'raijin-stepped-wave': {
          // Stepped digital wave grooves
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.08, yIn);
            ctx.lineTo(ox + x0 + pw * 0.36, yMid - side * 6);
            ctx.lineTo(ox + x0 + pw * 0.56, yMid - side * 6);
            ctx.lineTo(ox + x0 + pw * 0.86, yOut);
          }, grooveBaseW * 0.86);
          break;
        }
        case 'solaris-teardrop': {
          // Laminar teardrop groove
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.14, yIn + side * 8);
            ctx.bezierCurveTo(
              ox + x0 + pw * 0.45,
              yMid - side * 10,
              ox + x0 + pw * 0.72,
              yMid + side * 8,
              ox + x0 + pw * 0.92,
              yOut,
            );
          }, grooveBaseW * 0.88);
          break;
        }
        case 'phantom-stealth-zig': {
          // Faceted stealth zig-zag cuts + outer edge notch
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.12, yIn);
            ctx.lineTo(ox + x0 + pw * 0.55, yMid);
            ctx.lineTo(ox + x0 + pw * 0.82, yOut);
          }, grooveBaseW * 0.88, 1.0, 'butt');
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.64, yMid + side * 12);
            ctx.lineTo(ox + x0 + pw * 0.96, yOut);
          }, grooveBaseW * 0.55, 0.75, 'butt');
          break;
        }
        case 'valkyrie-winged-v': {
          // Winged dual-angle V groove
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.1, yIn);
            ctx.lineTo(ox + x0 + pw * 0.44, yMid + side * 4);
            ctx.lineTo(ox + x0 + pw * 0.9, yOut - side * 4);
          }, grooveBaseW * 0.94);
          break;
        }
        case 'monza-endurance-arc': {
          // Twin endurance curved channels
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.16, yIn + side * 10);
            ctx.quadraticCurveTo(ox + x0 + pw * 0.52, yMid + side * 6, ox + x0 + pw * 0.88, yOut);
          }, grooveBaseW * 0.85);
          break;
        }
        case 'tempest-hyper-sweep': {
          // Long-sweep evacuation channels
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.06, yIn);
            ctx.quadraticCurveTo(ox + x0 + pw * 0.42, yMid - side * 4, ox + x0 + pw * 0.95, yOut);
          }, grooveBaseW * 1.04);
          break;
        }
        case 'falcon-aero-arrow': {
          // Swept-wing high-speed arrow grooves + arrowhead vent
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.08, yIn);
            ctx.lineTo(ox + x0 + pw * 0.68, yMid);
            ctx.lineTo(ox + x0 + pw * 0.94, yOut);
          }, grooveBaseW * 0.95);
          carvePolygon([
            [x0 + pw * 0.34, yOut - side * 20],
            [x0 + pw * 0.6, yOut],
            [x0 + pw * 0.42, yOut],
          ], 0.85);
          break;
        }
        case 'spectre-turbine-carbon': {
          // Spiral turbine-vane slashes + shoulder dimple pad
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.12, yIn);
            ctx.bezierCurveTo(
              ox + x0 + pw * 0.48,
              yIn + side * 20,
              ox + x0 + pw * 0.62,
              yMid + side * 14,
              ox + x0 + pw * 0.96,
              yOut,
            );
          }, grooveBaseW * 0.94);
          carvePolygon([
            [x0 + pw * 0.18, yOut - side * 14],
            [x0 + pw * 0.34, yOut - side * 6],
            [x0 + pw * 0.24, yOut],
          ], 0.72);
          break;
        }
        case 'titan-corse-asym': {
          // Competition asymmetric MotoGP diagonal cuts
          const shift = side > 0 ? 0 : pw * 0.38;
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + shift + pw * 0.12, yIn + side * 8);
            ctx.lineTo(ox + x0 + shift + pw * 0.84, yOut);
          }, grooveBaseW * 0.86);
          break;
        }
        case 'hyperion-cyber-circuit': {
          // Polygonal cyber-circuit channels + node pocket
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.08, yIn);
            ctx.lineTo(ox + x0 + pw * 0.36, yMid - side * 4);
            ctx.lineTo(ox + x0 + pw * 0.62, yMid - side * 4);
            ctx.lineTo(ox + x0 + pw * 0.88, yOut);
          }, grooveBaseW * 0.88, 1.0, 'butt');
          break;
        }
        case 'kestrel-talon-diamond': {
          // Exclusive twin-diamond center matrix + swept talon shoulder blades
          carvePolygon([
            [x0 + pw * 0.15, centerY],
            [x0 + pw * 0.38, centerY + side * 13],
            [x0 + pw * 0.62, centerY],
          ], 0.85);
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.36, yMid - side * 8);
            ctx.quadraticCurveTo(ox + x0 + pw * 0.7, yMid + side * 6, ox + x0 + pw * 0.95, yOut);
          }, grooveBaseW * 0.95);
          break;
        }
        case 'x600-photon-chevron': {
          // APEX PHANTOM X-600: Sharp photon-chevrons + hexagonal shoulder grip cells
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.08, yIn);
            ctx.lineTo(ox + x0 + pw * 0.46, yMid);
            ctx.lineTo(ox + x0 + pw * 0.86, yOut);
          }, grooveBaseW * 1.02, 1.0, 'butt');
          carvePolygon([
            [x0 + pw * 0.56, yMid + side * 8],
            [x0 + pw * 0.78, yMid + side * 14],
            [x0 + pw * 0.92, yOut - side * 2],
            [x0 + pw * 0.68, yOut],
          ], 0.92);
          break;
        }
        case 'x800-titan-turbine': {
          // TITAN AERO X-800: Sculpted diagonal turbine blades + deep bevelled aero gills
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.1, yIn);
            ctx.bezierCurveTo(
              ox + x0 + pw * 0.38,
              yMid - side * 10,
              ox + x0 + pw * 0.64,
              yMid + side * 8,
              ox + x0 + pw * 0.94,
              yOut,
            );
          }, grooveBaseW * 1.05);
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.46, yMid + side * 12);
            ctx.lineTo(ox + x0 + pw * 0.72, yOut);
          }, grooveBaseW * 0.66, 0.82);
          break;
        }
        case 'x1000-omega-predator': {
          // KESTREL OMEGA X-1000: Multi-tiered talon chevrons + diamond center matrix + dual-wave blades
          if (side === 1) {
            carvePolygon([
              [x0 + pw * 0.12, centerY],
              [x0 + pw * 0.38, centerY - 12],
              [x0 + pw * 0.64, centerY],
              [x0 + pw * 0.38, centerY + 12],
            ], 0.92);
          }
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.24, yIn + side * 6);
            ctx.lineTo(ox + x0 + pw * 0.56, yMid);
            ctx.quadraticCurveTo(ox + x0 + pw * 0.76, yMid + side * 12, ox + x0 + pw * 0.96, yOut);
          }, grooveBaseW * 0.98);
          carveStroke((ctx, ox) => {
            ctx.moveTo(ox + x0 + pw * 0.04, yMid + side * 10);
            ctx.lineTo(ox + x0 + pw * 0.34, yOut);
          }, grooveBaseW * 0.64, 0.8);
          break;
        }
      }

      // Subtle color-matched geometric micro-pips on shoulder grooves ONLY (never flooding tread!)
      if (config.treadGlowMicroTicks && p % 2 === 0) {
        const tickX = x0 + pw * (alt > 0 ? 0.8 : 0.74);
        const tickY0 = yOut - side * 13;
        const tickY1 = yOut - side * 4;
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + tickX, tickY0);
            ctx.lineTo(ox + tickX + pw * 0.08, tickY1);
          },
          2.0,
          config.secondaryAccentHex,
          config.glowAccentHex,
        );
      }
    }
  }

  // 4. Sidewall Detailing, Lettering & Controlled Illuminated Accents (Left & Right Sidewalls)
  const tireSizeLabel = isFront
    ? `${Math.round(tireWidthM * 1000)}/70 ZR17`
    : `${Math.round(tireWidthM * 1000)}/${tireWidthM > 0.2 ? 50 : 55} ZR17`;

  for (const sideIdx of [0, 1]) {
    // sideIdx 0 = Left sidewall (bottom of canvas, rotated 180° to read upright from -X)
    // sideIdx 1 = Right sidewall (top of canvas, normal orientation from +X)
    const isTop = sideIdx === 1;
    const swMidY = isTop ? swPx * 0.52 : H - swPx * 0.52;
    const swInnerY = isTop ? swPx * 0.22 : H - swPx * 0.22; // Closer to rim
    const swOuterY = isTop ? swPx * 0.84 : H - swPx * 0.84; // Closer to shoulder

    // Subtle radial sidewall rim-protector serrations & carbon weave band for Spectre/X-1000
    for (let k = 0; k < 48; k += 1) {
      const sx = (k / 48) * W;
      bCtx.strokeStyle = 'rgba(180, 180, 180, 0.55)';
      bCtx.lineWidth = 1.6;
      bCtx.beginPath();
      bCtx.moveTo(sx, swInnerY);
      bCtx.lineTo(sx + 6, swOuterY);
      bCtx.stroke();
    }

    if (
      config.sidewallStyle === 'carbon-weave' ||
      config.sidewallStyle === 'x1000-gold-violet'
    ) {
      for (let k = 0; k < 96; k += 1) {
        const cx = (k / 96) * W;
        aCtx.fillStyle = k % 2 === 0 ? '#1b2029' : '#0e1117';
        aCtx.fillRect(cx, Math.min(swInnerY, swOuterY), 5, Math.abs(swOuterY - swInnerY) * 0.45);
      }
    }

    // Thin segmented sidewall illuminated arcs & bike-specific metallic detailing (4 quadrants)
    for (let q = 0; q < 4; q += 1) {
      const qStart = (q / 4) * W + 24;
      const arcLen = W * 0.115;

      // Primary subtle metallic/colored sidewall arc
      drawAccentStroke(
        (ctx, ox) => {
          ctx.moveTo(ox + qStart, swOuterY);
          ctx.lineTo(ox + qStart + arcLen, swOuterY);
        },
        2.2,
        config.primaryAccentHex,
        config.sidewallStyle === 'x600-electric-blue' ||
          config.sidewallStyle === 'x800-titanium-crimson' ||
          config.sidewallStyle === 'x1000-gold-violet' ||
          config.sidewallStyle === 'cyber-arcs' ||
          config.sidewallStyle === 'stealth-lime' ||
          config.sidewallStyle === 'motorsport-tri'
          ? config.glowAccentHex
          : undefined,
      );

      // Bike-specific secondary sidewall detail
      if (config.sidewallStyle === 'motorsport-tri') {
        const colors = ['#F8FAFC', '#1D4ED8', '#E11D48'];
        colors.forEach((col, ci) => {
          drawAccentStroke(
            (ctx, ox) => {
              ctx.moveTo(ox + qStart + ci * 14, swMidY - 8);
              ctx.lineTo(ox + qStart + ci * 14 + 8, swMidY + 8);
            },
            4.5,
            col,
            ci === 1 ? '#3B82F6' : undefined,
          );
        });
      } else if (config.sidewallStyle === 'x600-electric-blue') {
        // Electric-blue futuristic geometric markings + segmented inner arc
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart + 8, swInnerY);
            ctx.lineTo(ox + qStart + arcLen * 0.72, swInnerY);
          },
          2.0,
          '#38BDF8',
          '#0EA5E9',
        );
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart + arcLen + 10, swMidY);
            ctx.lineTo(ox + qStart + arcLen + 20, swOuterY);
            ctx.lineTo(ox + qStart + arcLen + 30, swMidY);
          },
          2.0,
          '#38BDF8',
          '#0EA5E9',
        );
      } else if (config.sidewallStyle === 'x800-titanium-crimson') {
        // Titanium-silver machined blocks + racing-red illuminated laser strips
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart, swInnerY);
            ctx.lineTo(ox + qStart + arcLen * 0.85, swInnerY);
          },
          3.0,
          '#DCE3EC',
        );
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart + 10, swOuterY);
            ctx.lineTo(ox + qStart + arcLen * 0.65, swOuterY);
          },
          2.2,
          '#FF2442',
          '#FF2442',
        );
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart + arcLen + 14, swMidY - 7);
            ctx.lineTo(ox + qStart + arcLen + 24, swMidY + 7);
          },
          2.4,
          '#FF2442',
          '#FF2442',
        );
      } else if (config.sidewallStyle === 'x1000-gold-violet') {
        // KESTREL OMEGA X-1000: Metallic-gold graduated orbital crest + electric-violet segmented illumination
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart, swInnerY);
            ctx.lineTo(ox + qStart + arcLen * 0.92, swInnerY);
          },
          3.2,
          '#F6C84C',
        );
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart + 8, swOuterY);
            ctx.lineTo(ox + qStart + arcLen * 0.78, swOuterY);
          },
          2.2,
          '#C084FC',
          '#A855F7',
        );
        // Gold geometric crest ticks + violet core pip
        for (let t = 0; t < 3; t += 1) {
          drawAccentStroke(
            (ctx, ox) => {
              ctx.moveTo(ox + qStart + arcLen + 10 + t * 8, swMidY - 7);
              ctx.lineTo(ox + qStart + arcLen + 14 + t * 8, swMidY + 7);
            },
            2.4,
            '#F6C84C',
          );
        }
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart + arcLen + 38, swMidY - 5);
            ctx.lineTo(ox + qStart + arcLen + 44, swMidY + 5);
          },
          2.2,
          '#C084FC',
          '#A855F7',
        );
      } else {
        // Standard bikes: refined dual geometric hash pips
        drawAccentStroke(
          (ctx, ox) => {
            ctx.moveTo(ox + qStart + arcLen + 12, swMidY - 6);
            ctx.lineTo(ox + qStart + arcLen + 18, swMidY + 6);
          },
          2.2,
          config.secondaryAccentHex,
          config.glowAccentHex,
        );
      }

      // Crisp raised sidewall lettering (2 opposing placements per side so always readable)
      if (q === 0 || q === 2) {
        const textX = qStart + arcLen + 56;
        for (const target of [
          { ctx: aCtx, fill: config.secondaryAccentHex, stroke: false },
          { ctx: bCtx, fill: '#f2f2f2', stroke: false },
        ]) {
          target.ctx.save();
          target.ctx.translate(textX, swMidY);
          if (!isTop) target.ctx.rotate(Math.PI);
          target.ctx.fillStyle = target.fill;
          target.ctx.font = 'bold 13px monospace';
          target.ctx.textAlign = 'left';
          target.ctx.textBaseline = 'middle';
          target.ctx.fillText(config.label, 0, -5);
          target.ctx.font = '10px monospace';
          target.ctx.fillStyle =
            target.ctx === aCtx ? 'rgba(226, 232, 240, 0.72)' : '#dcdcdc';
          target.ctx.fillText(tireSizeLabel, 0, 8);
          target.ctx.restore();
        }
      }
    }
  }

  // getImageData operates in raw physical canvas pixels (OUT_W x OUT_H), matching width/height below
  const bumpImageData = bCtx.getImageData(0, 0, OUT_W, OUT_H).data;

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 4;
  map.userData.__cachedSharedTex = true;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 4;
  bumpMap.userData.__cachedSharedTex = true;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.anisotropy = 4;
  roughnessMap.userData.__cachedSharedTex = true;
  roughnessMap.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.anisotropy = 4;
  emissiveMap.userData.__cachedSharedTex = true;
  emissiveMap.needsUpdate = true;

  const bundle: TireTextureBundle = {
    map,
    bumpMap,
    roughnessMap,
    emissiveMap,
    bumpData: bumpImageData,
    width: OUT_W,
    height: OUT_H,
  };

  if (tireTextureCache.size >= MAX_TIRE_CACHE_ENTRIES) {
    const oldestKey = tireTextureCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldest = tireTextureCache.get(oldestKey);
      tireTextureCache.delete(oldestKey);
      if (oldest) disposeTireTextureBundle(oldest);
    }
  }
  tireTextureCache.set(cacheKey, bundle);

  return bundle;
}

/**
 * Pure-math fallback heightfield evaluator when running in headless Node without DOM Canvas,
 * ensuring deterministic per-bike tread differentiation during automated tests.
 */
function fallbackGrooveHeight01(
  u: number,
  v: number,
  sidewallSpanV: number,
  config: BikeTireDesignConfig,
  isFront: boolean,
): number {
  const centerDist = Math.abs(v - 0.5);
  const treadSpan = 0.5 - sidewallSpanV;
  if (centerDist > treadSpan) {
    // Sidewall micro-rib
    const rib = Math.sin(u * Math.PI * 2 * 48);
    return rib > 0.72 ? 0.68 : 1.0;
  }
  const lat = centerDist / Math.max(0.05, treadSpan);
  const sweep = lat * (isFront ? 0.85 : 0.65) * Math.tan(config.grooveAngleRad);
  const phase = ((u * config.pitches - sweep) % 1 + 1) % 1;
  const distToGroove = Math.abs(phase - 0.5);
  if (distToGroove < 0.09 && lat > 0.08) return 0.12;
  if (isFront && config.centerSpineType === 'split-channel' && lat < 0.04) {
    const segPhase = ((u * config.pitches) % 1 + 1) % 1;
    if (segPhase > 0.16 && segPhase < 0.68) return 0.25;
  }
  return 1.0;
}

export interface SculptedTireBuildResult {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  sidewallSpanV: number;
  maxCrownRadius: number;
}

/**
 * Constructs a watertight 3D vertex-sculpted motorcycle tyre + bike-specific PBR materials
 * (albedo + bump + roughness + controlled emissive) with zero road penetration & zero stretching.
 */
export function buildSculptedTireMesh(params: {
  outerRadius: number;
  rimRadius: number;
  tireWidth: number;
  isFront: boolean;
  bikeId?: string;
  livery?: BikeLivery;
  customization?: BikeCustomization;
}): SculptedTireBuildResult {
  const { outerRadius, rimRadius, tireWidth, isFront, bikeId, livery, customization } = params;
  const baseConfig = getTireDesignConfig(bikeId, livery);
  const config: BikeTireDesignConfig = customization?.headlightColorHex && baseConfig.bikeId === 'generic-superbike'
    ? { ...baseConfig, glowAccentHex: customization.headlightColorHex }
    : baseConfig;

  const halfW = tireWidth * 0.5;
  const circSegments = 80;
  const profileSteps = 24;
  const { samples, sidewallSpanV } = buildUniformTireProfile(
    outerRadius,
    rimRadius,
    halfW,
    profileSteps,
  );

  const texBundle = createTireTextureBundle({
    config,
    isFront,
    tireWidthM: tireWidth,
    sidewallSpanV,
  });

  const sampleHeight01 = (u: number, v: number): number => {
    if (!texBundle) {
      return fallbackGrooveHeight01(u, v, sidewallSpanV, config, isFront);
    }
    const { bumpData, width, height } = texBundle;
    const uWrap = ((u % 1) + 1) % 1;
    const px = Math.min(width - 1, Math.max(0, Math.round(uWrap * (width - 1))));
    const py = Math.min(height - 1, Math.max(0, Math.round((1 - v) * (height - 1))));
    // Small 3-tap average along circumference for smooth 3D bevel transitions
    const pxL = (px - 1 + width) % width;
    const pxR = (px + 1) % width;
    const c = bumpData[(py * width + px) * 4];
    const l = bumpData[(py * width + pxL) * 4];
    const r = bumpData[(py * width + pxR) * 4];
    return (c * 2 + l + r) / (4 * 255);
  };

  const cols = profileSteps + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let maxCrownRadius = 0;

  for (let i = 0; i <= circSegments; i += 1) {
    const u = i / circSegments;
    const phi = u * Math.PI * 2;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    for (let j = 0; j <= profileSteps; j += 1) {
      const sp = samples[j];
      const h01 = sampleHeight01(u, sp.v);

      // Bead anchor safety: zero indentation within 6% of rim lip so tire seals seamlessly to rim
      const beadFade = Math.min(
        1,
        Math.min(sp.v / 0.06, (1 - sp.v) / 0.06),
      );
      const isCrown = sp.v >= sidewallSpanV && sp.v <= 1 - sidewallSpanV;
      const maxDepthM = isCrown ? (isFront ? 0.0024 : 0.0028) : 0.0009;
      const indentM = (1 - h01) * maxDepthM * beadFade;

      const x = sp.y - sp.ny * indentM;
      const rEff = sp.r - sp.nr * indentM;
      const y = rEff * sinP;
      const z = rEff * cosP;

      if (rEff > maxCrownRadius) maxCrownRadius = rEff;
      positions.push(x, y, z);
      uvs.push(u, sp.v);
    }
  }

  for (let i = 0; i < circSegments; i += 1) {
    for (let j = 0; j < profileSteps; j += 1) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + j + 1;
      const d = i * cols + j + 1;
      // Strict outward CCW winding verified against (dP/dv) x (dP/du)
      indices.push(a, d, b);
      indices.push(d, c, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Weld circumferential seam normals (i = 0 and i = circSegments) for seamless 360° reflections
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  for (let j = 0; j <= profileSteps; j += 1) {
    const idxA = j;
    const idxB = circSegments * cols + j;
    const nx = normAttr.getX(idxA) + normAttr.getX(idxB);
    const ny = normAttr.getY(idxA) + normAttr.getY(idxB);
    const nz = normAttr.getZ(idxA) + normAttr.getZ(idxB);
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(idxA, nx / len, ny / len, nz / len);
    normAttr.setXYZ(idxB, nx / len, ny / len, nz / len);
  }
  normAttr.needsUpdate = true;

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texBundle?.map ?? null,
    bumpMap: texBundle?.bumpMap ?? null,
    bumpScale: 0.012,
    roughnessMap: texBundle?.roughnessMap ?? null,
    roughness: 1.0, // Driven per-pixel by roughnessMap (0.64 crown rubber -> 0.94 matte groove)
    metalness: 0.06,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: texBundle?.emissiveMap ?? null,
    emissiveIntensity: config.glowIntensity,
  });

  return {
    geometry,
    material,
    sidewallSpanV,
    maxCrownRadius,
  };
}
