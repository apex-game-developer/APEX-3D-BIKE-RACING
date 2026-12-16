import { MOTORCYCLE_DATABASE } from './motorcycleDatabase';
import type { BikeClass, MotorcycleSpec } from '../types/game';

export interface BeamOpticalProfile {
  intensity: number;
  distance: number;
  angle: number;
  penumbra: number;
  targetY: number;
  targetZ: number;
  lensEmissiveDay: number;
  lensEmissiveNight: number;
  haloOpacityDay: number;
  haloOpacityNight: number;
  roadPoolOpacity: number;
}

export interface BikeHeadlightConfig {
  /** World-local Z of the visible headlight optical face (just proud of the nose cowl) */
  lensZ: number;
  /** World-local Y of the headlight assembly center */
  lensY: number;
  /** Horizontal span of the headlight lens cluster */
  lensWidth: number;
  /** Signature optical tint (overridable by player headlightColorHex customization) */
  defaultLensHex: string;
  /** Subtle crystal optical sheen when headlights are switched OFF */
  offLensEmissive: number;
  lowBeam: BeamOpticalProfile;
  highBeam: BeamOpticalProfile;
}

export interface BikeTaillightConfig {
  position: [number, number, number];
  width: number;
  runningEmissive: number;
  brakeEmissive: number;
  glowScale: [number, number];
}

export interface BikeIndicatorsConfig {
  /** 'steering' mounts front indicators on steeringPivot (naked bikes); 'body' mounts on front fairing cheeks */
  frontMount: 'body' | 'steering';
  frontLeft: [number, number, number];
  frontRight: [number, number, number];
  rearLeft: [number, number, number];
  rearRight: [number, number, number];
  podScale: number;
  amberHex: string;
  amberGlowHex: string;
  blinkFrequencyHz: number;
}

export interface BikeHornConfig {
  bikeId: string;
  profileName: string;
  primaryHz: number;
  secondaryHz: number;
  overtoneHz: number;
  waveformA: OscillatorType;
  waveformB: OscillatorType;
  lowpassHz: number;
  presenceHz: number;
  presenceGainDb: number;
  /** Dedicated bus gain (loud, punchy, and distortion-free through master soft limiter) */
  gain: number;
  /** Subtle engine ducking factor (0.76..0.85) while horn is active so horn stays crystal clear at top speed */
  engineDuckFactor: number;
}

export interface BikeLightingAudioConfig {
  bikeId: string;
  bikeClass: BikeClass;
  headlight: BikeHeadlightConfig;
  taillight: BikeTaillightConfig;
  indicators: BikeIndicatorsConfig;
  horn: BikeHornConfig;
}

/**
 * 20 distinct, bike-tailored motorcycle horn voicings covering every motorcycle in MOTORCYCLE_DATABASE.
 * Tuned to realistic dual-tone automotive/motorcycle disc & snail horn intervals (major/minor thirds & fourths)
 * with strong presence and generous gain so every bike's horn is unmistakably audible at all speeds.
 */
export const BIKE_HORN_PRESETS: Record<string, BikeHornConfig> = {
  'vortex-r299': {
    bikeId: 'vortex-r299',
    profileName: 'Vortex Twin-Disc Sport',
    primaryHz: 425,
    secondaryHz: 535,
    overtoneHz: 1070,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 3000,
    presenceHz: 1420,
    presenceGainDb: 5.2,
    gain: 0.68,
    engineDuckFactor: 0.80,
  },
  'apex-636-sprint': {
    bikeId: 'apex-636-sprint',
    profileName: 'Crisp Supersport High-Disc',
    primaryHz: 470,
    secondaryHz: 592,
    overtoneHz: 1184,
    waveformA: 'sawtooth',
    waveformB: 'triangle',
    lowpassHz: 3300,
    presenceHz: 1580,
    presenceGainDb: 5.4,
    gain: 0.66,
    engineDuckFactor: 0.80,
  },
  'kaze-675-triple': {
    bikeId: 'kaze-675-triple',
    profileName: 'Triple Compact Dual-Pitch',
    primaryHz: 452,
    secondaryHz: 568,
    overtoneHz: 1136,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 3200,
    presenceHz: 1510,
    presenceGainDb: 5.0,
    gain: 0.67,
    engineDuckFactor: 0.80,
  },
  'strada-v2-890': {
    bikeId: 'strada-v2-890',
    profileName: 'Italian Dual-Tone Snail',
    primaryHz: 412,
    secondaryHz: 518,
    overtoneHz: 1036,
    waveformA: 'sawtooth',
    waveformB: 'sawtooth',
    lowpassHz: 2950,
    presenceHz: 1380,
    presenceGainDb: 5.3,
    gain: 0.69,
    engineDuckFactor: 0.79,
  },
  'fury-1000-fighter': {
    bikeId: 'fury-1000-fighter',
    profileName: 'Streetfighter Sharp Horn',
    primaryHz: 438,
    secondaryHz: 552,
    overtoneHz: 1104,
    waveformA: 'square',
    waveformB: 'sawtooth',
    lowpassHz: 3150,
    presenceHz: 1480,
    presenceGainDb: 5.6,
    gain: 0.70,
    engineDuckFactor: 0.78,
  },
  'brutale-v4-naked': {
    bikeId: 'brutale-v4-naked',
    profileName: 'Bologna Dual-Shell Blaster',
    primaryHz: 398,
    secondaryHz: 502,
    overtoneHz: 1004,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 2900,
    presenceHz: 1320,
    presenceGainDb: 5.5,
    gain: 0.71,
    engineDuckFactor: 0.78,
  },
  'venom-1290-torque': {
    bikeId: 'venom-1290-torque',
    profileName: 'Deep Torque Twin-Snail',
    primaryHz: 372,
    secondaryHz: 468,
    overtoneHz: 936,
    waveformA: 'sawtooth',
    waveformB: 'sawtooth',
    lowpassHz: 2750,
    presenceHz: 1240,
    presenceGainDb: 5.4,
    gain: 0.72,
    engineDuckFactor: 0.78,
  },
  'corsa-v4-stradale': {
    bikeId: 'corsa-v4-stradale',
    profileName: 'Stradale Precision Twin-Tone',
    primaryHz: 432,
    secondaryHz: 544,
    overtoneHz: 1088,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 3100,
    presenceHz: 1450,
    presenceGainDb: 5.2,
    gain: 0.69,
    engineDuckFactor: 0.79,
  },
  'bavaria-m1000-apex': {
    bikeId: 'bavaria-m1000-apex',
    profileName: 'Autobahn Dual-Fanfare',
    primaryHz: 405,
    secondaryHz: 510,
    overtoneHz: 1020,
    waveformA: 'sawtooth',
    waveformB: 'triangle',
    lowpassHz: 3000,
    presenceHz: 1360,
    presenceGainDb: 5.1,
    gain: 0.70,
    engineDuckFactor: 0.79,
  },
  'raijin-r1m-factory': {
    bikeId: 'raijin-r1m-factory',
    profileName: 'Factory Crossplane Dual-Disc',
    primaryHz: 446,
    secondaryHz: 562,
    overtoneHz: 1124,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 3250,
    presenceHz: 1520,
    presenceGainDb: 5.3,
    gain: 0.68,
    engineDuckFactor: 0.79,
  },
  'solaris-rsv-x': {
    bikeId: 'solaris-rsv-x',
    profileName: 'Noale Resonant Twin-Horn',
    primaryHz: 418,
    secondaryHz: 526,
    overtoneHz: 1052,
    waveformA: 'sawtooth',
    waveformB: 'sawtooth',
    lowpassHz: 3050,
    presenceHz: 1400,
    presenceGainDb: 5.4,
    gain: 0.69,
    engineDuckFactor: 0.79,
  },
  'phantom-zx10rr': {
    bikeId: 'phantom-zx10rr',
    profileName: 'Circuit Piercing Twin-Disc',
    primaryHz: 460,
    secondaryHz: 580,
    overtoneHz: 1160,
    waveformA: 'square',
    waveformB: 'sawtooth',
    lowpassHz: 3350,
    presenceHz: 1600,
    presenceGainDb: 5.5,
    gain: 0.68,
    engineDuckFactor: 0.79,
  },
  'valkyrie-1000-sp': {
    bikeId: 'valkyrie-1000-sp',
    profileName: 'Suzuka High-Clarity Dual',
    primaryHz: 440,
    secondaryHz: 554,
    overtoneHz: 1108,
    waveformA: 'sawtooth',
    waveformB: 'triangle',
    lowpassHz: 3200,
    presenceHz: 1490,
    presenceGainDb: 5.2,
    gain: 0.69,
    engineDuckFactor: 0.79,
  },
  'monza-1199-evo': {
    bikeId: 'monza-1199-evo',
    profileName: 'Monza Grand-Touring Dual',
    primaryHz: 392,
    secondaryHz: 494,
    overtoneHz: 988,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 2900,
    presenceHz: 1310,
    presenceGainDb: 5.4,
    gain: 0.71,
    engineDuckFactor: 0.78,
  },
  'tempest-gt-1200': {
    bikeId: 'tempest-gt-1200',
    profileName: 'Expressway GT Dual-Air',
    primaryHz: 382,
    secondaryHz: 482,
    overtoneHz: 964,
    waveformA: 'sawtooth',
    waveformB: 'sawtooth',
    lowpassHz: 2800,
    presenceHz: 1270,
    presenceGainDb: 5.6,
    gain: 0.73,
    engineDuckFactor: 0.77,
  },
  'falcon-1340-gtr': {
    bikeId: 'falcon-1340-gtr',
    profileName: 'Hyper-Tourer Deep Dual-Shell',
    primaryHz: 362,
    secondaryHz: 456,
    overtoneHz: 912,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 2650,
    presenceHz: 1200,
    presenceGainDb: 5.8,
    gain: 0.74,
    engineDuckFactor: 0.77,
  },
  'spectre-h2-carbon': {
    bikeId: 'spectre-h2-carbon',
    profileName: 'Supercharged Carbon Blast',
    primaryHz: 388,
    secondaryHz: 489,
    overtoneHz: 978,
    waveformA: 'square',
    waveformB: 'sawtooth',
    lowpassHz: 2950,
    presenceHz: 1340,
    presenceGainDb: 5.7,
    gain: 0.73,
    engineDuckFactor: 0.77,
  },
  'titan-v4r-corse': {
    bikeId: 'titan-v4r-corse',
    profileName: 'Corse Racing Dual-Snail',
    primaryHz: 408,
    secondaryHz: 514,
    overtoneHz: 1028,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 3050,
    presenceHz: 1390,
    presenceGainDb: 5.5,
    gain: 0.72,
    engineDuckFactor: 0.78,
  },
  'hyperion-x-one': {
    bikeId: 'hyperion-x-one',
    profileName: 'Hyperion Harmonic Twin-Beam',
    primaryHz: 378,
    secondaryHz: 476,
    overtoneHz: 952,
    waveformA: 'sawtooth',
    waveformB: 'triangle',
    lowpassHz: 2850,
    presenceHz: 1290,
    presenceGainDb: 5.8,
    gain: 0.74,
    engineDuckFactor: 0.76,
  },
  'kestrel-h2r-apex': {
    bikeId: 'kestrel-h2r-apex',
    profileName: 'Apex Legend Dual-Command',
    primaryHz: 356,
    secondaryHz: 448,
    overtoneHz: 896,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 2700,
    presenceHz: 1180,
    presenceGainDb: 6.0,
    gain: 0.75,
    engineDuckFactor: 0.76,
  },
  'apex-phantom-x600': {
    bikeId: 'apex-phantom-x600',
    profileName: 'Phantom Vector Ion-Resonator',
    primaryHz: 495,
    secondaryHz: 624,
    overtoneHz: 1248,
    waveformA: 'sawtooth',
    waveformB: 'triangle',
    lowpassHz: 3600,
    presenceHz: 1680,
    presenceGainDb: 5.8,
    gain: 0.74,
    engineDuckFactor: 0.76,
  },
  'titan-aero-x800': {
    bikeId: 'titan-aero-x800',
    profileName: 'Titan Orbital Dual-Harmonic',
    primaryHz: 410,
    secondaryHz: 516,
    overtoneHz: 1032,
    waveformA: 'square',
    waveformB: 'sawtooth',
    lowpassHz: 3400,
    presenceHz: 1520,
    presenceGainDb: 6.0,
    gain: 0.75,
    engineDuckFactor: 0.75,
  },
  'kestrel-omega-x1000': {
    bikeId: 'kestrel-omega-x1000',
    profileName: 'Omega Singularity Chord Horn',
    primaryHz: 528,
    secondaryHz: 665,
    overtoneHz: 1330,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 3800,
    presenceHz: 1760,
    presenceGainDb: 6.2,
    gain: 0.76,
    engineDuckFactor: 0.75,
  },
};

function computeBikeLightingAudioConfig(spec: MotorcycleSpec): BikeLightingAudioConfig {
  const d = spec.design;
  const frontAxleZ = -d.wheelbaseM * 0.5;
  const rearAxleZ = d.wheelbaseM * 0.5;
  const isNaked = d.fairing === 'naked-shroud';

  // Exact nose & tail coordinates matching MotorcycleGeometryBuilder.ts
  const noseTipZ = frontAxleZ - 0.16 * d.noseLengthScale;
  const tailTipZ = rearAxleZ + 0.34 * d.tailLengthScale;

  // Headlight optical face positioned right on / slightly proud of nose surface
  const lensZ = isNaked ? frontAxleZ - 0.08 : noseTipZ - 0.015;
  const lensY = isNaked ? 0.87 : 0.86;
  const lensWidth = isNaked ? 0.24 : 0.31;

  // Class-tuned beam power (Premium Flying & Hyperbikes get ultra-long-range optics)
  const classBeamScale =
    spec.bikeClass === 'Premium Flying'
      ? 1.35
      : spec.bikeClass === 'Hyperbike'
        ? 1.18
        : spec.bikeClass === 'Superbike'
          ? 1.1
          : spec.bikeClass === 'Streetfighter'
            ? 1.04
            : 1.0;

  const headlight: BikeHeadlightConfig = {
    lensZ,
    lensY,
    lensWidth,
    defaultLensHex:
      spec.flightSpecs?.energySignatureHex ??
      (spec.bikeClass === 'Hyperbike'
        ? '#E6F5FF'
        : spec.bikeClass === 'Streetfighter'
          ? '#F8FBFF'
          : '#F2F8FF'),
    offLensEmissive: 0.24,
    lowBeam: {
      intensity: 19 * classBeamScale,
      distance: 108 * Math.sqrt(classBeamScale),
      angle: 0.44,
      penumbra: 0.62,
      targetY: 0.05,
      targetZ: -44,
      lensEmissiveDay: 3.1,
      lensEmissiveNight: 6.4,
      haloOpacityDay: 0.34,
      haloOpacityNight: 0.72,
      roadPoolOpacity: 0.44,
    },
    highBeam: {
      intensity: 34 * classBeamScale,
      distance: 175 * Math.sqrt(classBeamScale),
      angle: 0.6,
      penumbra: 0.54,
      targetY: 0.28,
      targetZ: -78,
      lensEmissiveDay: 4.8,
      lensEmissiveNight: 9.2,
      haloOpacityDay: 0.54,
      haloOpacityNight: 0.96,
      roadPoolOpacity: 0.68,
    },
  };

  // Rear LED taillight coordinates aligned with buildSeatAndTail
  const taillight: BikeTaillightConfig = {
    position: [0, d.seatHeightM + 0.125, tailTipZ + 0.032],
    width: d.tail === 'stubby-fighter' ? 0.145 : 0.175,
    runningEmissive: 2.1,
    brakeEmissive: 6.4,
    glowScale: [0.34, 0.16],
  };

  // Front & rear amber turn indicators cleanly integrated into each bike's silhouette
  // - Naked bikes: front indicators mount on steeringPivot flanking the fork/headlight cowl
  // - Faired bikes: front indicators flush-mount on outer fairing cheeks proud of the bodywork
  const frontIndicatorX = isNaked
    ? 0.185
    : 0.235 * Math.max(0.95, Math.min(1.12, d.tankWidthScale));
  const frontIndicatorY = isNaked ? 0.875 : 0.835;
  const frontIndicatorZ = isNaked
    ? -0.105 // Local to steeringPivot (sits flanking fork/headlight cowl)
    : noseTipZ + 0.23;

  const rearIndicatorX = 0.142;
  const rearIndicatorY = d.seatHeightM + 0.052;
  const rearIndicatorZ = tailTipZ - 0.03;

  const indicators: BikeIndicatorsConfig = {
    frontMount: isNaked ? 'steering' : 'body',
    frontLeft: [-frontIndicatorX, frontIndicatorY, frontIndicatorZ],
    frontRight: [frontIndicatorX, frontIndicatorY, frontIndicatorZ],
    rearLeft: [-rearIndicatorX, rearIndicatorY, rearIndicatorZ],
    rearRight: [rearIndicatorX, rearIndicatorY, rearIndicatorZ],
    podScale: isNaked ? 1.05 : 1.0,
    amberHex: '#FF9800',
    amberGlowHex: '#FFB732',
    blinkFrequencyHz: 1.45,
  };

  const horn = BIKE_HORN_PRESETS[spec.id] ?? {
    bikeId: spec.id,
    profileName: 'Standard Dual-Tone Disc',
    primaryHz: 425,
    secondaryHz: 535,
    overtoneHz: 1070,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 3000,
    presenceHz: 1420,
    presenceGainDb: 5.2,
    gain: 0.68,
    engineDuckFactor: 0.8,
  };

  return {
    bikeId: spec.id,
    bikeClass: spec.bikeClass,
    headlight,
    taillight,
    indicators,
    horn,
  };
}

/** Pre-computed registry covering every single one of the 20 motorcycles */
export const ALL_BIKE_LIGHTING_AUDIO_CONFIGS: Record<string, BikeLightingAudioConfig> =
  Object.fromEntries(
    MOTORCYCLE_DATABASE.map((spec) => [spec.id, computeBikeLightingAudioConfig(spec)]),
  );

export function getBikeLightingAudioConfig(
  spec: MotorcycleSpec,
): BikeLightingAudioConfig {
  return ALL_BIKE_LIGHTING_AUDIO_CONFIGS[spec.id] ?? computeBikeLightingAudioConfig(spec);
}
