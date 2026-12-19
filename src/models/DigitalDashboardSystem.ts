import * as THREE from 'three';
import type {
  BikeCustomization,
  BikeLivery,
  FlightPhase,
  HeadlightBeamMode,
  MotorcycleSpec,
} from '../types/game';

export type DashboardBezelShape =
  | 'angular-stealth'
  | 'twin-pod'
  | 'hex-compact'
  | 'oval-visor'
  | 'trapezoid-fighter'
  | 'split-chevron'
  | 'wide-blade'
  | 'triple-bridge'
  | 'diamond-aero'
  | 'phantom-x600'
  | 'titan-x800'
  | 'omega-x1000';

export type DashboardRpmStyle =
  | 'sweeping-arc'
  | 'circular-ring'
  | 'triple-band'
  | 'twin-horns'
  | 'jagged-blocks'
  | 'quadrant-arc'
  | 'chevron-ladder'
  | 'rising-horizon'
  | 'tri-color-m'
  | 'segmented-crown'
  | 'butterfly-wings'
  | 'ninja-matrix'
  | 'vertical-towers'
  | 'hybrid-tach'
  | 'teal-wave'
  | 'copper-bridge'
  | 'boost-pulse'
  | 'corse-vertical'
  | 'holo-dual-arc'
  | 'apex-converge'
  | 'phantom-ion-wings'
  | 'titan-plasma-arc'
  | 'omega-quantum-wings';

export type DashboardLayoutVariant =
  | 'left-speed-right-gear'
  | 'center-speed-bottom-gear'
  | 'left-ring-right-digital'
  | 'center-gear-top-speed'
  | 'wide-telemetry-split'
  | 'stacked-compact-hud'
  | 'phantom-aero-grid'
  | 'titan-panoramic-wing'
  | 'omega-quantum-core';

export interface DashboardDesignConfig {
  bikeId: string;
  clusterTitle: string;
  bezelShape: DashboardBezelShape;
  rpmStyle: DashboardRpmStyle;
  layoutVariant: DashboardLayoutVariant;
  widthM: number;
  heightM: number;
  tiltX: number;
  posY: number;
  posZ: number;
  shellHex: string;
  bezelTrimHex: string;
  bezelGlowHex: string;
  bgTopHex: string;
  bgBottomHex: string;
  primaryLedHex: string;
  secondaryLedHex: string;
  accentLedHex: string;
  speedDigitHex: string;
  gearDigitHex: string;
  redlineHex: string;
  borderHex: string;
  fontStyle: 'italic-race' | 'tech-mono' | 'bold-condensed' | 'futuristic-wide';
  gridPattern: 'none' | 'micro-grid' | 'diagonal-hatch' | 'hex-mesh' | 'scanlines';
  showFlightTelemetry: boolean;
}

export interface DashboardTelemetryState {
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: number;
  maxGears: number;
  isNeutral: boolean;
  engineRunning: boolean;
  nitrousActive: boolean;
  nitrousCharge: number;
  headlightsOn: boolean;
  beamMode: HeadlightBeamMode;
  leftIndicatorOn: boolean;
  rightIndicatorOn: boolean;
  brakeIntensity: number;
  flightActive?: boolean;
  flightPhase?: FlightPhase;
  altitudeM?: number;
}

export interface DashboardHandle {
  group: THREE.Group;
  config: DashboardDesignConfig;
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
  screenTex: THREE.Texture;
  screenMat: THREE.MeshBasicMaterial;
  bezelGlowMat: THREE.MeshStandardMaterial;
  lastRenderKey: string;
  customAccentHex: string;
}

const DASHBOARD_DESIGN_TABLE: Record<string, DashboardDesignConfig> = {
  // 1. VORTEX R299 — Crimson/Carbon Angular Superbike TFT
  'vortex-r299': {
    bikeId: 'vortex-r299',
    clusterTitle: 'VORTEX RACE TFT',
    bezelShape: 'angular-stealth',
    rpmStyle: 'sweeping-arc',
    layoutVariant: 'left-speed-right-gear',
    widthM: 0.164,
    heightM: 0.084,
    tiltX: -0.60,
    posY: 0.088,
    posZ: -0.084,
    shellHex: '#12151C',
    bezelTrimHex: '#DC2626',
    bezelGlowHex: '#EF4444',
    bgTopHex: '#07090E',
    bgBottomHex: '#14090D',
    primaryLedHex: '#F43F5E',
    secondaryLedHex: '#38BDF8',
    accentLedHex: '#FBBF24',
    speedDigitHex: '#F8FAFC',
    gearDigitHex: '#F43F5E',
    redlineHex: '#EF4444',
    borderHex: '#E11D48',
    fontStyle: 'italic-race',
    gridPattern: 'micro-grid',
    showFlightTelemetry: false,
  },

  // 2. APEX 636 SPRINT — Cyan/White Twin-Pod Asymmetric Cluster
  'apex-636-sprint': {
    bikeId: 'apex-636-sprint',
    clusterTitle: '636 SPRINT DUAL',
    bezelShape: 'twin-pod',
    rpmStyle: 'circular-ring',
    layoutVariant: 'left-ring-right-digital',
    widthM: 0.168,
    heightM: 0.082,
    tiltX: -0.58,
    posY: 0.090,
    posZ: -0.084,
    shellHex: '#151B26',
    bezelTrimHex: '#CBD5E1',
    bezelGlowHex: '#0EA5E9',
    bgTopHex: '#050B14',
    bgBottomHex: '#091828',
    primaryLedHex: '#38BDF8',
    secondaryLedHex: '#FFFFFF',
    accentLedHex: '#F59E0B',
    speedDigitHex: '#FFFFFF',
    gearDigitHex: '#38BDF8',
    redlineHex: '#F43F5E',
    borderHex: '#0284C7',
    fontStyle: 'bold-condensed',
    gridPattern: 'scanlines',
    showFlightTelemetry: false,
  },

  // 3. KAZE 675 TRIPLE — Emerald/Gunmetal 3-Band Triple Step Bars
  'kaze-675-triple': {
    bikeId: 'kaze-675-triple',
    clusterTitle: 'KAZE TRIPLE-3',
    bezelShape: 'hex-compact',
    rpmStyle: 'triple-band',
    layoutVariant: 'center-speed-bottom-gear',
    widthM: 0.156,
    heightM: 0.082,
    tiltX: -0.60,
    posY: 0.088,
    posZ: -0.082,
    shellHex: '#181E24',
    bezelTrimHex: '#10B981',
    bezelGlowHex: '#34D399',
    bgTopHex: '#040D0A',
    bgBottomHex: '#091A15',
    primaryLedHex: '#10B981',
    secondaryLedHex: '#A7F3D0',
    accentLedHex: '#FBBF24',
    speedDigitHex: '#ECFDF5',
    gearDigitHex: '#34D399',
    redlineHex: '#EF4444',
    borderHex: '#059669',
    fontStyle: 'tech-mono',
    gridPattern: 'hex-mesh',
    showFlightTelemetry: false,
  },

  // 4. STRADA V2 890 — Italian Rosso/Gold Rounded Visor Cluster
  'strada-v2-890': {
    bikeId: 'strada-v2-890',
    clusterTitle: 'STRADA V2 CORSA',
    bezelShape: 'oval-visor',
    rpmStyle: 'twin-horns',
    layoutVariant: 'center-gear-top-speed',
    widthM: 0.162,
    heightM: 0.080,
    tiltX: -0.58,
    posY: 0.088,
    posZ: -0.082,
    shellHex: '#1B1416',
    bezelTrimHex: '#D4A037',
    bezelGlowHex: '#F59E0B',
    bgTopHex: '#100608',
    bgBottomHex: '#1E0B0E',
    primaryLedHex: '#F59E0B',
    secondaryLedHex: '#FDE68A',
    accentLedHex: '#EF4444',
    speedDigitHex: '#FFFBEB',
    gearDigitHex: '#FBBF24',
    redlineHex: '#DC2626',
    borderHex: '#B91C1C',
    fontStyle: 'italic-race',
    gridPattern: 'none',
    showFlightTelemetry: false,
  },

  // 5. FURY 1000 FIGHTER — Rugged Amber/Alloy Streetfighter Pod
  'fury-1000-fighter': {
    bikeId: 'fury-1000-fighter',
    clusterTitle: 'FURY STREET-HUD',
    bezelShape: 'trapezoid-fighter',
    rpmStyle: 'jagged-blocks',
    layoutVariant: 'stacked-compact-hud',
    widthM: 0.158,
    heightM: 0.084,
    tiltX: -0.56,
    posY: 0.086,
    posZ: -0.078,
    shellHex: '#1F242D',
    bezelTrimHex: '#94A3B8',
    bezelGlowHex: '#F59E0B',
    bgTopHex: '#0B0905',
    bgBottomHex: '#1A1308',
    primaryLedHex: '#F59E0B',
    secondaryLedHex: '#FB923C',
    accentLedHex: '#EF4444',
    speedDigitHex: '#FEF3C7',
    gearDigitHex: '#FB923C',
    redlineHex: '#DC2626',
    borderHex: '#D97706',
    fontStyle: 'bold-condensed',
    gridPattern: 'diagonal-hatch',
    showFlightTelemetry: false,
  },

  // 6. BRUTALE V4 NAKED — Hexagonal Radial 4-Quadrant Crimson/Gold
  'brutale-v4-naked': {
    bikeId: 'brutale-v4-naked',
    clusterTitle: 'BRUTALE V4 HEX',
    bezelShape: 'hex-compact',
    rpmStyle: 'quadrant-arc',
    layoutVariant: 'center-gear-top-speed',
    widthM: 0.160,
    heightM: 0.084,
    tiltX: -0.57,
    posY: 0.087,
    posZ: -0.078,
    shellHex: '#16141A',
    bezelTrimHex: '#D4A037',
    bezelGlowHex: '#DC2626',
    bgTopHex: '#0B0709',
    bgBottomHex: '#190B10',
    primaryLedHex: '#EF4444',
    secondaryLedHex: '#D4A037',
    accentLedHex: '#F8FAFC',
    speedDigitHex: '#F8FAFC',
    gearDigitHex: '#FBBF24',
    redlineHex: '#FF1E42',
    borderHex: '#DC2626',
    fontStyle: 'italic-race',
    gridPattern: 'hex-mesh',
    showFlightTelemetry: false,
  },

  // 7. VENOM 1290 TORQUE — Blaze Orange Split-V Chevron Fighter
  'venom-1290-torque': {
    bikeId: 'venom-1290-torque',
    clusterTitle: 'VENOM TORQUE-V',
    bezelShape: 'split-chevron',
    rpmStyle: 'chevron-ladder',
    layoutVariant: 'left-speed-right-gear',
    widthM: 0.172,
    heightM: 0.084,
    tiltX: -0.56,
    posY: 0.088,
    posZ: -0.080,
    shellHex: '#14171E',
    bezelTrimHex: '#EA580C',
    bezelGlowHex: '#F97316',
    bgTopHex: '#0A0704',
    bgBottomHex: '#1B0E06',
    primaryLedHex: '#F97316',
    secondaryLedHex: '#FDBA74',
    accentLedHex: '#FFFFFF',
    speedDigitHex: '#FFF7ED',
    gearDigitHex: '#FB923C',
    redlineHex: '#EF4444',
    borderHex: '#EA580C',
    fontStyle: 'futuristic-wide',
    gridPattern: 'diagonal-hatch',
    showFlightTelemetry: false,
  },

  // 8. CORSA V4 STRADALE — Wide Panigale-Style Track Blade
  'corsa-v4-stradale': {
    bikeId: 'corsa-v4-stradale',
    clusterTitle: 'CORSA V4 TRACK',
    bezelShape: 'wide-blade',
    rpmStyle: 'rising-horizon',
    layoutVariant: 'wide-telemetry-split',
    widthM: 0.176,
    heightM: 0.084,
    tiltX: -0.60,
    posY: 0.090,
    posZ: -0.086,
    shellHex: '#121318',
    bezelTrimHex: '#DC2626',
    bezelGlowHex: '#F43F5E',
    bgTopHex: '#090608',
    bgBottomHex: '#19080B',
    primaryLedHex: '#EF4444',
    secondaryLedHex: '#F59E0B',
    accentLedHex: '#FFFFFF',
    speedDigitHex: '#FFFFFF',
    gearDigitHex: '#F87171',
    redlineHex: '#FF0033',
    borderHex: '#DC2626',
    fontStyle: 'italic-race',
    gridPattern: 'micro-grid',
    showFlightTelemetry: false,
  },

  // 9. BAVARIA M1000 APEX — Motorsport Tri-Color Blue/Violet/Red TFT
  'bavaria-m1000-apex': {
    bikeId: 'bavaria-m1000-apex',
    clusterTitle: 'M1000 MOTORSPORT',
    bezelShape: 'wide-blade',
    rpmStyle: 'tri-color-m',
    layoutVariant: 'wide-telemetry-split',
    widthM: 0.178,
    heightM: 0.085,
    tiltX: -0.60,
    posY: 0.090,
    posZ: -0.086,
    shellHex: '#161C28',
    bezelTrimHex: '#3B82F6',
    bezelGlowHex: '#60A5FA',
    bgTopHex: '#060A14',
    bgBottomHex: '#0B1324',
    primaryLedHex: '#38BDF8',
    secondaryLedHex: '#818CF8',
    accentLedHex: '#E11D48',
    speedDigitHex: '#F8FAFC',
    gearDigitHex: '#60A5FA',
    redlineHex: '#E11D48',
    borderHex: '#2563EB',
    fontStyle: 'bold-condensed',
    gridPattern: 'scanlines',
    showFlightTelemetry: false,
  },

  // 10. RAIJIN R1M FACTORY — Electric Cobalt Dual-Zone Carbon Dash
  'raijin-r1m-factory': {
    bikeId: 'raijin-r1m-factory',
    clusterTitle: 'R1M YRC TELEMETRY',
    bezelShape: 'angular-stealth',
    rpmStyle: 'segmented-crown',
    layoutVariant: 'left-speed-right-gear',
    widthM: 0.170,
    heightM: 0.084,
    tiltX: -0.60,
    posY: 0.089,
    posZ: -0.085,
    shellHex: '#121824',
    bezelTrimHex: '#60A5FA',
    bezelGlowHex: '#2563EB',
    bgTopHex: '#050914',
    bgBottomHex: '#0B152C',
    primaryLedHex: '#3B82F6',
    secondaryLedHex: '#22D3EE',
    accentLedHex: '#FBBF24',
    speedDigitHex: '#F1F5F9',
    gearDigitHex: '#22D3EE',
    redlineHex: '#F43F5E',
    borderHex: '#3B82F6',
    fontStyle: 'tech-mono',
    gridPattern: 'micro-grid',
    showFlightTelemetry: false,
  },

  // 11. SOLARIS RSV-X — Sunset Rose/Indigo Butterfly Visor Dash
  'solaris-rsv-x': {
    bikeId: 'solaris-rsv-x',
    clusterTitle: 'SOLARIS RSV-HUD',
    bezelShape: 'oval-visor',
    rpmStyle: 'butterfly-wings',
    layoutVariant: 'center-speed-bottom-gear',
    widthM: 0.172,
    heightM: 0.084,
    tiltX: -0.59,
    posY: 0.089,
    posZ: -0.084,
    shellHex: '#181426',
    bezelTrimHex: '#F43F5E',
    bezelGlowHex: '#E11D48',
    bgTopHex: '#0D0716',
    bgBottomHex: '#1B0B1E',
    primaryLedHex: '#F43F5E',
    secondaryLedHex: '#F59E0B',
    accentLedHex: '#A78BFA',
    speedDigitHex: '#FFF1F2',
    gearDigitHex: '#FBBF24',
    redlineHex: '#FB7185',
    borderHex: '#E11D48',
    fontStyle: 'futuristic-wide',
    gridPattern: 'none',
    showFlightTelemetry: false,
  },

  // 12. PHANTOM ZX-10RR — Circuit Lime Faceted Ninja Matrix
  'phantom-zx10rr': {
    bikeId: 'phantom-zx10rr',
    clusterTitle: 'ZX-10RR KRT MATRIX',
    bezelShape: 'diamond-aero',
    rpmStyle: 'ninja-matrix',
    layoutVariant: 'left-speed-right-gear',
    widthM: 0.168,
    heightM: 0.084,
    tiltX: -0.60,
    posY: 0.089,
    posZ: -0.085,
    shellHex: '#121814',
    bezelTrimHex: '#84CC16',
    bezelGlowHex: '#A3E635',
    bgTopHex: '#050C06',
    bgBottomHex: '#0B1A0D',
    primaryLedHex: '#84CC16',
    secondaryLedHex: '#BEF264',
    accentLedHex: '#F8FAFC',
    speedDigitHex: '#F7FEE7',
    gearDigitHex: '#A3E635',
    redlineHex: '#EF4444',
    borderHex: '#65A30D',
    fontStyle: 'bold-condensed',
    gridPattern: 'hex-mesh',
    showFlightTelemetry: false,
  },

  // 13. VALKYRIE 1000 SP — Suzuka Red & Royal Blue Twin-Tower Endurance
  'valkyrie-1000-sp': {
    bikeId: 'valkyrie-1000-sp',
    clusterTitle: 'VALKYRIE HRC-SP',
    bezelShape: 'angular-stealth',
    rpmStyle: 'vertical-towers',
    layoutVariant: 'center-speed-bottom-gear',
    widthM: 0.170,
    heightM: 0.085,
    tiltX: -0.60,
    posY: 0.089,
    posZ: -0.085,
    shellHex: '#161A26',
    bezelTrimHex: '#D4A037',
    bezelGlowHex: '#DC2626',
    bgTopHex: '#080B18',
    bgBottomHex: '#160910',
    primaryLedHex: '#EF4444',
    secondaryLedHex: '#3B82F6',
    accentLedHex: '#FBBF24',
    speedDigitHex: '#F8FAFC',
    gearDigitHex: '#FBBF24',
    redlineHex: '#FF2442',
    borderHex: '#2563EB',
    fontStyle: 'italic-race',
    gridPattern: 'micro-grid',
    showFlightTelemetry: false,
  },

  // 14. MONZA 1199 EVO — Monza Rosso & Gold Hybrid Gauge Visor
  'monza-1199-evo': {
    bikeId: 'monza-1199-evo',
    clusterTitle: 'MONZA 1199 EVO',
    bezelShape: 'twin-pod',
    rpmStyle: 'hybrid-tach',
    layoutVariant: 'left-ring-right-digital',
    widthM: 0.172,
    heightM: 0.084,
    tiltX: -0.59,
    posY: 0.089,
    posZ: -0.085,
    shellHex: '#171316',
    bezelTrimHex: '#F59E0B',
    bezelGlowHex: '#B91C1C',
    bgTopHex: '#0C0607',
    bgBottomHex: '#1B0A0C',
    primaryLedHex: '#F59E0B',
    secondaryLedHex: '#EF4444',
    accentLedHex: '#FDE68A',
    speedDigitHex: '#FFFBEB',
    gearDigitHex: '#F59E0B',
    redlineHex: '#DC2626',
    borderHex: '#D97706',
    fontStyle: 'italic-race',
    gridPattern: 'none',
    showFlightTelemetry: false,
  },

  // 15. TEMPEST GT-1200 — Baltic Teal & Platinum Grand Hyper Blade
  'tempest-gt-1200': {
    bikeId: 'tempest-gt-1200',
    clusterTitle: 'TEMPEST GT-1200',
    bezelShape: 'wide-blade',
    rpmStyle: 'teal-wave',
    layoutVariant: 'wide-telemetry-split',
    widthM: 0.180,
    heightM: 0.086,
    tiltX: -0.58,
    posY: 0.092,
    posZ: -0.086,
    shellHex: '#152026',
    bezelTrimHex: '#94A3B8',
    bezelGlowHex: '#14B8A6',
    bgTopHex: '#040F12',
    bgBottomHex: '#081D22',
    primaryLedHex: '#14B8A6',
    secondaryLedHex: '#94A3B8',
    accentLedHex: '#F59E0B',
    speedDigitHex: '#F0FDFA',
    gearDigitHex: '#2DD4BF',
    redlineHex: '#F43F5E',
    borderHex: '#0D9488',
    fontStyle: 'futuristic-wide',
    gridPattern: 'scanlines',
    showFlightTelemetry: false,
  },

  // 16. FALCON 1340 GT-R — Copper/Titanium Triple-Bridge Hyper Cruiser
  'falcon-1340-gtr': {
    bikeId: 'falcon-1340-gtr',
    clusterTitle: 'FALCON 1340 BRIDGE',
    bezelShape: 'triple-bridge',
    rpmStyle: 'copper-bridge',
    layoutVariant: 'wide-telemetry-split',
    widthM: 0.184,
    heightM: 0.084,
    tiltX: -0.58,
    posY: 0.091,
    posZ: -0.086,
    shellHex: '#1C1917',
    bezelTrimHex: '#D97706',
    bezelGlowHex: '#F59E0B',
    bgTopHex: '#0E0A06',
    bgBottomHex: '#1C130A',
    primaryLedHex: '#F59E0B',
    secondaryLedHex: '#CBD5E1',
    accentLedHex: '#EF4444',
    speedDigitHex: '#FEF3C7',
    gearDigitHex: '#FBBF24',
    redlineHex: '#EF4444',
    borderHex: '#B45309',
    fontStyle: 'tech-mono',
    gridPattern: 'micro-grid',
    showFlightTelemetry: false,
  },

  // 17. SPECTRE H2 CARBON — Supercharged Emerald Diamond-Aero Carbon
  'spectre-h2-carbon': {
    bikeId: 'spectre-h2-carbon',
    clusterTitle: 'SPECTRE H2 BOOST',
    bezelShape: 'diamond-aero',
    rpmStyle: 'boost-pulse',
    layoutVariant: 'center-gear-top-speed',
    widthM: 0.174,
    heightM: 0.086,
    tiltX: -0.60,
    posY: 0.090,
    posZ: -0.085,
    shellHex: '#111618',
    bezelTrimHex: '#10B981',
    bezelGlowHex: '#34D399',
    bgTopHex: '#040C09',
    bgBottomHex: '#081A14',
    primaryLedHex: '#10B981',
    secondaryLedHex: '#6EE7B7',
    accentLedHex: '#F43F5E',
    speedDigitHex: '#ECFDF5',
    gearDigitHex: '#34D399',
    redlineHex: '#F43F5E',
    borderHex: '#059669',
    fontStyle: 'futuristic-wide',
    gridPattern: 'hex-mesh',
    showFlightTelemetry: false,
  },

  // 18. TITAN V4-R CORSE — MotoGP Recessed Scarlet/Amber Race HUD
  'titan-v4r-corse': {
    bikeId: 'titan-v4r-corse',
    clusterTitle: 'TITAN V4-R MOTO-HUD',
    bezelShape: 'split-chevron',
    rpmStyle: 'corse-vertical',
    layoutVariant: 'left-speed-right-gear',
    widthM: 0.176,
    heightM: 0.086,
    tiltX: -0.60,
    posY: 0.091,
    posZ: -0.086,
    shellHex: '#13151B',
    bezelTrimHex: '#FBBF24',
    bezelGlowHex: '#E11D48',
    bgTopHex: '#0A0508',
    bgBottomHex: '#1B070E',
    primaryLedHex: '#E11D48',
    secondaryLedHex: '#FBBF24',
    accentLedHex: '#FFFFFF',
    speedDigitHex: '#FFFFFF',
    gearDigitHex: '#FBBF24',
    redlineHex: '#FF1744',
    borderHex: '#E11D48',
    fontStyle: 'italic-race',
    gridPattern: 'diagonal-hatch',
    showFlightTelemetry: false,
  },

  // 19. HYPERION X-ONE — Liquid Cyan/Silver Floating Prism Hologram
  'hyperion-x-one': {
    bikeId: 'hyperion-x-one',
    clusterTitle: 'HYPERION PRISM-X',
    bezelShape: 'triple-bridge',
    rpmStyle: 'holo-dual-arc',
    layoutVariant: 'center-speed-bottom-gear',
    widthM: 0.180,
    heightM: 0.086,
    tiltX: -0.59,
    posY: 0.092,
    posZ: -0.086,
    shellHex: '#16202C',
    bezelTrimHex: '#E2E8F0',
    bezelGlowHex: '#06B6D4',
    bgTopHex: '#030B12',
    bgBottomHex: '#071B26',
    primaryLedHex: '#06B6D4',
    secondaryLedHex: '#E2E8F0',
    accentLedHex: '#38BDF8',
    speedDigitHex: '#ECFEFF',
    gearDigitHex: '#22D3EE',
    redlineHex: '#FB7185',
    borderHex: '#0891B2',
    fontStyle: 'futuristic-wide',
    gridPattern: 'scanlines',
    showFlightTelemetry: false,
  },

  // 20. KESTREL H2R APEX — Crimson-Gold Aero Stealth Interceptor
  'kestrel-h2r-apex': {
    bikeId: 'kestrel-h2r-apex',
    clusterTitle: 'KESTREL H2R APEX',
    bezelShape: 'diamond-aero',
    rpmStyle: 'apex-converge',
    layoutVariant: 'stacked-compact-hud',
    widthM: 0.178,
    heightM: 0.086,
    tiltX: -0.60,
    posY: 0.091,
    posZ: -0.086,
    shellHex: '#111319',
    bezelTrimHex: '#D97706',
    bezelGlowHex: '#E11D48',
    bgTopHex: '#08060B',
    bgBottomHex: '#17080E',
    primaryLedHex: '#E11D48',
    secondaryLedHex: '#F59E0B',
    accentLedHex: '#F8FAFC',
    speedDigitHex: '#FFF1F2',
    gearDigitHex: '#FBBF24',
    redlineHex: '#FF1E42',
    borderHex: '#D97706',
    fontStyle: 'bold-condensed',
    gridPattern: 'hex-mesh',
    showFlightTelemetry: false,
  },

  // 21. APEX PHANTOM X-600 — Obsidian-Black & Electric-Blue Platinum Angular Flight HUD
  'apex-phantom-x600': {
    bikeId: 'apex-phantom-x600',
    clusterTitle: 'PHANTOM X-600 · ION FLIGHT CORE',
    bezelShape: 'phantom-x600',
    rpmStyle: 'phantom-ion-wings',
    layoutVariant: 'phantom-aero-grid',
    widthM: 0.194,
    heightM: 0.096,
    tiltX: -0.58,
    posY: 0.092,
    posZ: -0.090,
    shellHex: '#080C14',
    bezelTrimHex: '#DCE6F2',
    bezelGlowHex: '#0EA5E9',
    bgTopHex: '#030814',
    bgBottomHex: '#07172E',
    primaryLedHex: '#0EA5E9',
    secondaryLedHex: '#7DD3FC',
    accentLedHex: '#E2E8F0',
    speedDigitHex: '#E0F2FE',
    gearDigitHex: '#38BDF8',
    redlineHex: '#F43F5E',
    borderHex: '#0284C7',
    fontStyle: 'futuristic-wide',
    gridPattern: 'micro-grid',
    showFlightTelemetry: true,
  },

  // 22. TITAN AERO X-800 — Titanium-Silver & Chrome Panoramic Crimson Flight Wing
  'titan-aero-x800': {
    bikeId: 'titan-aero-x800',
    clusterTitle: 'TITAN X-800 · PLASMA TELEMETRY',
    bezelShape: 'titan-x800',
    rpmStyle: 'titan-plasma-arc',
    layoutVariant: 'titan-panoramic-wing',
    widthM: 0.204,
    heightM: 0.096,
    tiltX: -0.58,
    posY: 0.092,
    posZ: -0.090,
    shellHex: '#B8C4D4',
    bezelTrimHex: '#F1F5F9',
    bezelGlowHex: '#FF2442',
    bgTopHex: '#0B0E14',
    bgBottomHex: '#1D0910',
    primaryLedHex: '#FF2442',
    secondaryLedHex: '#E2E8F0',
    accentLedHex: '#FB7185',
    speedDigitHex: '#FFFFFF',
    gearDigitHex: '#FF3B5C',
    redlineHex: '#FF1744',
    borderHex: '#E11D48',
    fontStyle: 'italic-race',
    gridPattern: 'scanlines',
    showFlightTelemetry: true,
  },

  // 23. KESTREL OMEGA X-1000 — Obsidian-Black, Metallic-Gold & Electric-Violet Quantum HUD
  'kestrel-omega-x1000': {
    bikeId: 'kestrel-omega-x1000',
    clusterTitle: 'OMEGA X-1000 · QUANTUM HYPER-HUD',
    bezelShape: 'omega-x1000',
    rpmStyle: 'omega-quantum-wings',
    layoutVariant: 'omega-quantum-core',
    widthM: 0.208,
    heightM: 0.098,
    tiltX: -0.58,
    posY: 0.094,
    posZ: -0.090,
    shellHex: '#070910',
    bezelTrimHex: '#D8A944',
    bezelGlowHex: '#A855F7',
    bgTopHex: '#080514',
    bgBottomHex: '#160B2A',
    primaryLedHex: '#A855F7',
    secondaryLedHex: '#EAB308',
    accentLedHex: '#E9D5FF',
    speedDigitHex: '#FAF5FF',
    gearDigitHex: '#FACC15',
    redlineHex: '#F43F5E',
    borderHex: '#9333EA',
    fontStyle: 'futuristic-wide',
    gridPattern: 'hex-mesh',
    showFlightTelemetry: true,
  },
};

export function getDashboardDesignConfig(bikeId: string): DashboardDesignConfig {
  const found = DASHBOARD_DESIGN_TABLE[bikeId];
  if (found) return found;
  return DASHBOARD_DESIGN_TABLE['vortex-r299'];
}

export function getAllDashboardDesignConfigs(): DashboardDesignConfig[] {
  return Object.values(DASHBOARD_DESIGN_TABLE);
}

function buildExtrudedChamferShape(
  w: number,
  h: number,
  chamferX: number,
  chamferY: number,
): THREE.Shape {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cx = Math.min(chamferX, hw * 0.45);
  const cy = Math.min(chamferY, hh * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + cx, -hh);
  s.lineTo(hw - cx, -hh);
  s.lineTo(hw, -hh + cy);
  s.lineTo(hw, hh - cy);
  s.lineTo(hw - cx, hh);
  s.lineTo(-hw + cx, hh);
  s.lineTo(-hw, hh - cy);
  s.lineTo(-hw, -hh + cy);
  s.closePath();
  return s;
}

function buildCustomBezelGeometry(
  shapeType: DashboardBezelShape,
  w: number,
  h: number,
  depth: number,
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const shape = new THREE.Shape();

  if (shapeType === 'hex-compact') {
    shape.moveTo(-hw * 0.80, -hh);
    shape.lineTo(hw * 0.80, -hh);
    shape.lineTo(hw, 0);
    shape.lineTo(hw * 0.82, hh);
    shape.lineTo(-hw * 0.82, hh);
    shape.lineTo(-hw, 0);
    shape.closePath();
  } else if (shapeType === 'oval-visor') {
    const r = hh * 0.96;
    const straight = Math.max(0.01, hw - r);
    shape.absarc(-straight, 0, r, Math.PI * 0.5, Math.PI * 1.5, false);
    shape.lineTo(straight, -r);
    shape.absarc(straight, 0, r, -Math.PI * 0.5, Math.PI * 0.5, false);
    shape.lineTo(-straight, r);
  } else if (shapeType === 'trapezoid-fighter') {
    shape.moveTo(-hw * 0.96, -hh);
    shape.lineTo(hw * 0.96, -hh);
    shape.lineTo(hw * 0.84, hh);
    shape.lineTo(-hw * 0.84, hh);
    shape.closePath();
  } else if (shapeType === 'split-chevron') {
    shape.moveTo(-hw * 0.88, -hh);
    shape.lineTo(0, -hh * 0.88);
    shape.lineTo(hw * 0.88, -hh);
    shape.lineTo(hw, hh * 0.45);
    shape.lineTo(hw * 0.80, hh);
    shape.lineTo(-hw * 0.80, hh);
    shape.lineTo(-hw, hh * 0.45);
    shape.closePath();
  } else if (shapeType === 'diamond-aero') {
    shape.moveTo(-hw * 0.82, -hh);
    shape.lineTo(hw * 0.82, -hh);
    shape.lineTo(hw, -hh * 0.15);
    shape.lineTo(hw * 0.86, hh);
    shape.lineTo(-hw * 0.86, hh);
    shape.lineTo(-hw, -hh * 0.15);
    shape.closePath();
  } else if (shapeType === 'phantom-x600') {
    shape.moveTo(-hw * 0.84, -hh);
    shape.lineTo(hw * 0.84, -hh);
    shape.lineTo(hw * 1.04, hh * 0.18);
    shape.lineTo(hw * 0.88, hh);
    shape.lineTo(0, hh * 0.94);
    shape.lineTo(-hw * 0.88, hh);
    shape.lineTo(-hw * 1.04, hh * 0.18);
    shape.closePath();
  } else if (shapeType === 'titan-x800') {
    shape.moveTo(-hw * 0.92, -hh * 0.96);
    shape.lineTo(hw * 0.92, -hh * 0.96);
    shape.lineTo(hw * 1.05, 0);
    shape.lineTo(hw * 0.95, hh);
    shape.lineTo(-hw * 0.95, hh);
    shape.lineTo(-hw * 1.05, 0);
    shape.closePath();
  } else if (shapeType === 'omega-x1000') {
    shape.moveTo(-hw * 0.82, -hh);
    shape.lineTo(0, -hh * 1.06);
    shape.lineTo(hw * 0.82, -hh);
    shape.lineTo(hw * 1.04, 0);
    shape.lineTo(hw * 0.86, hh);
    shape.lineTo(0, hh * 1.06);
    shape.lineTo(-hw * 0.86, hh);
    shape.lineTo(-hw * 1.04, 0);
    shape.closePath();
  } else {
    // angular-stealth, twin-pod, wide-blade, triple-bridge
    return new THREE.ExtrudeGeometry(
      buildExtrudedChamferShape(w, h, w * 0.08, h * 0.16),
      {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.0025,
        bevelSize: 0.0025,
        bevelSegments: 2,
      },
    );
  }

  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
}

function buildDashboardScreenGeometry(
  shapeType: DashboardBezelShape,
  screenW: number,
  screenH: number,
): THREE.BufferGeometry {
  let screenShape: THREE.Shape;
  if (shapeType === 'oval-visor') {
    const hw = screenW * 0.5;
    const r = screenH * 0.34;
    const straight = Math.max(0.008, hw - r);
    const s = new THREE.Shape();
    s.moveTo(-straight, screenH * 0.5);
    s.lineTo(straight, screenH * 0.5);
    s.absarc(straight, screenH * 0.5 - r, r, Math.PI * 0.5, 0, true);
    s.lineTo(hw, -screenH * 0.5 + r);
    s.absarc(straight, -screenH * 0.5 + r, r, 0, -Math.PI * 0.5, true);
    s.lineTo(-straight, -screenH * 0.5);
    s.absarc(-straight, -screenH * 0.5 + r, r, -Math.PI * 0.5, -Math.PI, true);
    s.lineTo(-hw, screenH * 0.5 - r);
    s.absarc(-straight, screenH * 0.5 - r, r, Math.PI, Math.PI * 0.5, true);
    s.closePath();
    screenShape = s;
  } else {
    screenShape = buildExtrudedChamferShape(
      screenW,
      screenH,
      screenW * 0.045,
      screenH * 0.09,
    );
  }

  const geo = new THREE.ShapeGeometry(screenShape, 12);
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const invW = 1 / Math.max(1e-5, screenW);
  const invH = 1 / Math.max(1e-5, screenH);
  for (let i = 0; i < posAttr.count; i += 1) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    uvAttr.setXY(
      i,
      THREE.MathUtils.clamp(px * invW + 0.5, 0, 1),
      THREE.MathUtils.clamp(py * invH + 0.5, 0, 1),
    );
  }
  uvAttr.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function getFontFamily(style: DashboardDesignConfig['fontStyle']): string {
  switch (style) {
    case 'italic-race':
      return 'italic 900';
    case 'bold-condensed':
      return '800';
    case 'futuristic-wide':
      return '900';
    default:
      return 'bold';
  }
}

function drawBackgroundGrid(
  ctx: CanvasRenderingContext2D,
  cfg: DashboardDesignConfig,
  w: number,
  h: number,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, cfg.bgTopHex);
  grad.addColorStop(1, cfg.bgBottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (cfg.gridPattern === 'none') return;

  ctx.save();
  ctx.strokeStyle = `${cfg.primaryLedHex}18`;
  ctx.lineWidth = 1;

  if (cfg.gridPattern === 'micro-grid') {
    for (let x = 0; x <= w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (cfg.gridPattern === 'scanlines') {
    ctx.fillStyle = `${cfg.primaryLedHex}0E`;
    for (let y = 4; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }
  } else if (cfg.gridPattern === 'diagonal-hatch') {
    for (let x = -h; x < w + h; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }
  } else if (cfg.gridPattern === 'hex-mesh') {
    for (let x = 16; x < w; x += 40) {
      for (let y = 16; y < h; y += 36) {
        ctx.beginPath();
        for (let k = 0; k < 6; k += 1) {
          const ang = (Math.PI / 3) * k;
          const px = x + Math.cos(ang) * 14;
          const py = y + Math.sin(ang) * 14;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawFrameBorder(
  ctx: CanvasRenderingContext2D,
  cfg: DashboardDesignConfig,
  w: number,
  h: number,
  activeAccent: string,
): void {
  ctx.save();
  ctx.strokeStyle = activeAccent;
  ctx.lineWidth = 3.5;

  if (
    cfg.bezelShape === 'phantom-x600' ||
    cfg.bezelShape === 'angular-stealth' ||
    cfg.bezelShape === 'diamond-aero'
  ) {
    ctx.beginPath();
    ctx.moveTo(22, 6);
    ctx.lineTo(w - 22, 6);
    ctx.lineTo(w - 6, 22);
    ctx.lineTo(w - 6, h - 22);
    ctx.lineTo(w - 22, h - 6);
    ctx.lineTo(22, h - 6);
    ctx.lineTo(6, h - 22);
    ctx.lineTo(6, 22);
    ctx.closePath();
    ctx.stroke();
  } else if (cfg.bezelShape === 'oval-visor') {
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 48);
    ctx.stroke();
  } else if (cfg.bezelShape === 'omega-x1000') {
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.lineTo(w * 0.5, 2);
    ctx.lineTo(w - 32, 6);
    ctx.lineTo(w - 6, h * 0.5);
    ctx.lineTo(w - 32, h - 6);
    ctx.lineTo(w * 0.5, h - 2);
    ctx.lineTo(32, h - 6);
    ctx.lineTo(6, h * 0.5);
    ctx.closePath();
    ctx.stroke();

    // Gold corner accents
    ctx.strokeStyle = cfg.secondaryLedHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, 34);
    ctx.lineTo(14, 14);
    ctx.lineTo(34, 14);
    ctx.moveTo(w - 34, 14);
    ctx.lineTo(w - 14, 14);
    ctx.lineTo(w - 14, 34);
    ctx.moveTo(14, h - 34);
    ctx.lineTo(14, h - 14);
    ctx.lineTo(34, h - 14);
    ctx.moveTo(w - 34, h - 14);
    ctx.lineTo(w - 14, h - 14);
    ctx.lineTo(w - 14, h - 34);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRpmGraphic(
  ctx: CanvasRenderingContext2D,
  cfg: DashboardDesignConfig,
  rpmRatio: number,
  w: number,
  h: number,
  activePrimary: string,
): void {
  const ratio = THREE.MathUtils.clamp(rpmRatio, 0, 1);
  const style = cfg.rpmStyle;
  ctx.save();

  if (style === 'circular-ring' || style === 'hybrid-tach') {
    const cx = 112;
    const cy = 136;
    const radius = 74;
    const segments = 24;
    const startAng = Math.PI * 0.78;
    const sweep = Math.PI * 1.44;
    for (let i = 0; i < segments; i += 1) {
      const t = i / (segments - 1);
      const a0 = startAng + t * sweep;
      const a1 = a0 + sweep / segments * 0.72;
      const lit = ratio >= t * 0.96 && ratio > 0.01;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, a0, a1);
      ctx.lineWidth = style === 'hybrid-tach' ? 14 : 11;
      ctx.strokeStyle = !lit
        ? '#1E293B'
        : t > 0.84
          ? cfg.redlineHex
          : t > 0.62
            ? cfg.accentLedHex
            : activePrimary;
      ctx.stroke();
    }
  } else if (style === 'sweeping-arc' || style === 'titan-plasma-arc' || style === 'holo-dual-arc') {
    const bars = 26;
    const startX = 28;
    const totalW = w - 56;
    const stepW = totalW / bars;
    for (let i = 0; i < bars; i += 1) {
      const t = i / (bars - 1);
      const lit = ratio >= t * 0.96 && ratio > 0.01;
      const curveLift =
        style === 'holo-dual-arc'
          ? Math.sin(t * Math.PI) * 14
          : Math.pow(t, 1.35) * 14;
      const bx = startX + i * stepW;
      const by = 46 - curveLift * 0.45;
      const bh = 16 + curveLift * 0.55;
      ctx.fillStyle = !lit
        ? '#1B2434'
        : t > 0.85
          ? cfg.redlineHex
          : t > 0.64
            ? cfg.secondaryLedHex
            : activePrimary;
      ctx.fillRect(bx, by, stepW - 3.5, bh);
    }
  } else if (style === 'phantom-ion-wings' || style === 'omega-quantum-wings' || style === 'butterfly-wings') {
    // Symmetrical outer-to-inner or inner-to-outer glowing telemetry wings
    const segs = 12;
    for (let i = 0; i < segs; i += 1) {
      const t = i / (segs - 1);
      const lit = ratio >= t * 0.95 && ratio > 0.01;
      const col = !lit
        ? '#182032'
        : t > 0.82
          ? cfg.redlineHex
          : t > 0.55
            ? cfg.secondaryLedHex
            : activePrimary;
      ctx.fillStyle = col;
      const y = 196 - i * 13;
      const barW = 28 + (segs - i) * 2.2;
      // Left wing
      ctx.fillRect(20, y, barW, 9);
      // Right wing
      ctx.fillRect(w - 20 - barW, y, barW, 9);
    }
  } else if (style === 'vertical-towers' || style === 'corse-vertical' || style === 'chevron-ladder') {
    const segs = 12;
    for (let i = 0; i < segs; i += 1) {
      const t = i / (segs - 1);
      const lit = ratio >= t * 0.95 && ratio > 0.01;
      ctx.fillStyle = !lit
        ? '#1E2533'
        : t > 0.82
          ? cfg.redlineHex
          : t > 0.58
            ? cfg.accentLedHex
            : activePrimary;
      const y = 192 - i * 13;
      const barW = style === 'chevron-ladder' ? 32 + i * 2 : 34;
      ctx.fillRect(22, y, barW, 9);
      if (style !== 'corse-vertical') {
        ctx.fillRect(w - 22 - barW, y, barW, 9);
      }
    }
  } else if (style === 'tri-color-m' || style === 'rising-horizon' || style === 'teal-wave' || style === 'copper-bridge' || style === 'segmented-crown' || style === 'boost-pulse') {
    const segs = 28;
    const startX = 24;
    const totalW = w - 48;
    const stepW = totalW / segs;
    for (let i = 0; i < segs; i += 1) {
      const t = i / (segs - 1);
      const lit = ratio >= t * 0.96 && ratio > 0.01;
      let col = activePrimary;
      if (style === 'tri-color-m') {
        col = t < 0.35 ? '#38BDF8' : t < 0.7 ? '#818CF8' : '#E11D48';
      } else if (t > 0.84) {
        col = cfg.redlineHex;
      } else if (t > 0.62) {
        col = cfg.secondaryLedHex;
      }
      ctx.fillStyle = lit ? col : '#1B2333';
      const slant = style === 'rising-horizon' ? Math.round((1 - t) * 10) : 0;
      ctx.fillRect(startX + i * stepW, 38 + slant, stepW - 3, 22 - slant * 0.5);
    }
  } else {
    // triple-band, twin-horns, jagged-blocks, quadrant-arc, ninja-matrix, apex-converge
    const segs = 22;
    const startX = 30;
    const totalW = w - 60;
    const stepW = totalW / segs;
    for (let i = 0; i < segs; i += 1) {
      const t = i / (segs - 1);
      const lit = ratio >= t * 0.96 && ratio > 0.01;
      ctx.fillStyle = !lit
        ? '#1C2430'
        : t > 0.82
          ? cfg.redlineHex
          : t > 0.55
            ? cfg.secondaryLedHex
            : activePrimary;
      const heightBoost = style === 'jagged-blocks' && i % 2 === 0 ? 6 : 0;
      ctx.fillRect(startX + i * stepW, 40 - heightBoost * 0.5, stepW - 4, 18 + heightBoost);
    }
  }

  ctx.restore();
}

function drawStatusIconsBar(
  ctx: CanvasRenderingContext2D,
  cfg: DashboardDesignConfig,
  telemetry: DashboardTelemetryState,
  w: number,
  h: number,
): void {
  ctx.save();
  const y = h - 22;

  // Left indicator arrow
  ctx.fillStyle = telemetry.leftIndicatorOn ? '#F59E0B' : '#263042';
  ctx.beginPath();
  ctx.moveTo(22, y - 5);
  ctx.lineTo(38, y - 13);
  ctx.lineTo(38, y + 3);
  ctx.closePath();
  ctx.fill();

  // Right indicator arrow
  ctx.fillStyle = telemetry.rightIndicatorOn ? '#F59E0B' : '#263042';
  ctx.beginPath();
  ctx.moveTo(w - 22, y - 5);
  ctx.lineTo(w - 38, y - 13);
  ctx.lineTo(w - 38, y + 3);
  ctx.closePath();
  ctx.fill();

  // Center telemetry pills
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Headlight / High Beam
  const hlOn = telemetry.headlightsOn;
  const isHigh = telemetry.beamMode === 'high';
  ctx.fillStyle = !hlOn
    ? '#283244'
    : isHigh
      ? '#38BDF8'
      : '#34D399';
  ctx.fillRect(62, y - 13, 62, 18);
  ctx.fillStyle = hlOn ? '#040811' : '#64748B';
  ctx.fillText(hlOn ? (isHigh ? 'HI-BEAM' : 'LIGHTS') : 'LT OFF', 93, y - 4);

  // ABS / Brake
  const braking = telemetry.brakeIntensity > 0.08;
  ctx.fillStyle = braking ? '#EF4444' : '#1E293B';
  ctx.fillRect(134, y - 13, 52, 18);
  ctx.fillStyle = braking ? '#FFFFFF' : '#64748B';
  ctx.fillText(braking ? 'BRAKE' : 'ABS', 160, y - 4);

  // NOS bar / active indicator (nitrousCharge is 0..100)
  const nosRatio = THREE.MathUtils.clamp(telemetry.nitrousCharge / 100, 0, 1);
  const nosPct = Math.round(nosRatio * 100);
  ctx.fillStyle = '#182234';
  ctx.fillRect(196, y - 13, 120, 18);
  ctx.fillStyle = telemetry.nitrousActive ? '#F43F5E' : cfg.secondaryLedHex;
  ctx.fillRect(198, y - 11, Math.max(0, 116 * (nosPct / 100)), 14);
  ctx.fillStyle = telemetry.nitrousActive ? '#FFFFFF' : '#E2E8F0';
  ctx.fillText(telemetry.nitrousActive ? 'NOS MAX!' : `NOS ${nosPct}%`, 256, y - 4);

  // Engine status badge
  ctx.fillStyle = telemetry.engineRunning ? '#10B981' : '#334155';
  ctx.fillRect(326, y - 13, 54, 18);
  ctx.fillStyle = telemetry.engineRunning ? '#03120B' : '#94A3B8';
  ctx.fillText(telemetry.engineRunning ? 'RUN' : 'STBY', 353, y - 4);

  // Gear mode tag
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(390, y - 13, 60, 18);
  ctx.fillStyle = cfg.accentLedHex;
  ctx.fillText(`${telemetry.maxGears}-SPD`, 420, y - 4);

  ctx.restore();
}

function renderDashboardCanvas(
  handle: DashboardHandle,
  telemetry: DashboardTelemetryState,
): void {
  const { ctx, canvas, config: cfg } = handle;
  if (!ctx || !canvas) return;

  const w = canvas.width;
  const h = canvas.height;
  const speedInt = Math.max(0, Math.round(telemetry.speedKmh));
  const maxRpm = Math.max(4000, telemetry.maxRpm);
  const rpmRatio = THREE.MathUtils.clamp(telemetry.rpm / maxRpm, 0, 1);
  const gearLabel = telemetry.isNeutral
    ? 'N'
    : String(
        THREE.MathUtils.clamp(
          Math.round(telemetry.gear),
          1,
          Math.max(6, telemetry.maxGears),
        ),
      );
  const activePrimary = handle.customAccentHex || cfg.primaryLedHex;
  const fontPrefix = getFontFamily(cfg.fontStyle);

  drawBackgroundGrid(ctx, cfg, w, h);
  drawFrameBorder(ctx, cfg, w, h, activePrimary);

  // Top model header strip
  ctx.save();
  ctx.fillStyle = cfg.secondaryLedHex;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cfg.clusterTitle, w * 0.5, 21);
  ctx.restore();

  // RPM Bar / Arc / Wings
  drawRpmGraphic(ctx, cfg, rpmRatio, w, h, activePrimary);

  // Main layout variants for Speed, Gear, RPM digits, and Flight Telemetry
  ctx.save();
  if (cfg.showFlightTelemetry) {
    const flightPhase = telemetry.flightPhase ?? 'ground';
    const flightLabel =
      flightPhase === 'taking-off'
        ? 'TAKEOFF'
        : flightPhase === 'flying'
          ? 'AIRBORNE'
          : flightPhase === 'stabilizing'
            ? 'STABILISE'
            : flightPhase === 'landing'
              ? 'LANDING'
              : 'GROUND';
    const altStr = `${Math.max(0, telemetry.altitudeM ?? 0).toFixed(1)}m`;

    if (cfg.layoutVariant === 'phantom-aero-grid') {
      // APEX PHANTOM X-600: Angular blue grid, large central-left speed, octagonal right gear, flight bar below
      ctx.fillStyle = 'rgba(8, 20, 44, 0.72)';
      ctx.fillRect(68, 66, 250, 118);
      ctx.strokeStyle = activePrimary;
      ctx.lineWidth = 2;
      ctx.strokeRect(68, 66, 250, 118);

      ctx.fillStyle = cfg.speedDigitHex;
      ctx.font = `${fontPrefix} 78px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(speedInt), 193, 120);

      ctx.fillStyle = cfg.secondaryLedHex;
      ctx.font = 'bold 14px monospace';
      ctx.fillText('KM/H · ION TELEMETRY', 193, 168);

      // Right Gear Octagon
      ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
      ctx.fillRect(332, 66, 112, 82);
      ctx.strokeStyle = cfg.gearDigitHex;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(332, 66, 112, 82);
      ctx.fillStyle = telemetry.isNeutral ? '#34D399' : cfg.gearDigitHex;
      ctx.font = 'bold 54px monospace';
      ctx.fillText(gearLabel, 388, 108);
      ctx.fillStyle = '#93C5FD';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('GEAR', 388, 76);

      // Flight & Altitude pill
      ctx.fillStyle = flightPhase !== 'ground' ? '#0EA5E9' : '#0F1E36';
      ctx.fillRect(332, 154, 112, 30);
      ctx.fillStyle = flightPhase !== 'ground' ? '#030814' : '#7DD3FC';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`${flightLabel} ${altStr}`, 388, 169);
    } else if (cfg.layoutVariant === 'titan-panoramic-wing') {
      // TITAN AERO X-800: Panoramic crimson/chrome split telemetry
      // Left Speed Wing
      ctx.fillStyle = 'rgba(26, 8, 14, 0.8)';
      ctx.fillRect(26, 68, 224, 116);
      ctx.strokeStyle = cfg.borderHex;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(26, 68, 224, 116);

      ctx.fillStyle = cfg.speedDigitHex;
      ctx.font = `${fontPrefix} 80px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(speedInt), 138, 122);
      ctx.fillStyle = cfg.accentLedHex;
      ctx.font = 'bold 14px monospace';
      ctx.fillText('KM/H · TITAN V8', 138, 168);

      // Center Telemetry & Flight Status
      ctx.fillStyle = 'rgba(18, 24, 38, 0.85)';
      ctx.fillRect(260, 68, 118, 116);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(260, 68, 118, 116);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('RPM', 319, 84);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`${Math.round(telemetry.rpm / 100) / 10}k`, 319, 105);

      ctx.fillStyle = flightPhase !== 'ground' ? '#FF2442' : '#94A3B8';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(flightLabel, 319, 140);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`ALT ${altStr}`, 319, 164);

      // Right Chrome-Bordered Gear Core
      ctx.fillStyle = 'rgba(225, 29, 72, 0.18)';
      ctx.fillRect(388, 68, 98, 116);
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(388, 68, 98, 116);
      ctx.fillStyle = telemetry.isNeutral ? '#34D399' : cfg.gearDigitHex;
      ctx.font = 'bold 62px monospace';
      ctx.fillText(gearLabel, 437, 128);
      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('GEAR', 437, 84);
    } else {
      // KESTREL OMEGA X-1000: Quantum violet & gold core centerpiece
      ctx.strokeStyle = cfg.secondaryLedHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(74, 56, 224, 132, 16);
      ctx.stroke();

      ctx.fillStyle = cfg.speedDigitHex;
      ctx.font = `${fontPrefix} 82px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(speedInt), 186, 114);

      ctx.fillStyle = cfg.accentLedHex;
      ctx.font = 'bold 14px monospace';
      ctx.fillText('KM/H · QUANTUM DRIVE', 186, 166);

      // Gold Gear Pod
      ctx.fillStyle = 'rgba(168, 85, 247, 0.18)';
      ctx.beginPath();
      ctx.roundRect(310, 56, 134, 80, 12);
      ctx.fill();
      ctx.strokeStyle = cfg.secondaryLedHex;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = telemetry.isNeutral ? '#34D399' : cfg.gearDigitHex;
      ctx.font = 'bold 54px monospace';
      ctx.fillText(gearLabel, 377, 100);
      ctx.fillStyle = '#E9D5FF';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('QUANTUM GEAR', 377, 68);

      // Flight & Altitude Quantum Pill
      ctx.fillStyle = flightPhase !== 'ground' ? '#9333EA' : '#1E1133';
      ctx.fillRect(310, 144, 134, 44);
      ctx.strokeStyle = cfg.secondaryLedHex;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(310, 144, 134, 44);
      ctx.fillStyle = '#FACC15';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(flightLabel, 377, 158);
      ctx.fillStyle = '#FAF5FF';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`ALT ${altStr}`, 377, 176);
    }
  } else if (cfg.layoutVariant === 'left-ring-right-digital') {
    // Circular tach ring on left (already drawn at cx=112, cy=136) with gear inside ring, speed on right
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = telemetry.isNeutral ? '#34D399' : cfg.gearDigitHex;
    ctx.font = 'bold 50px monospace';
    ctx.fillText(gearLabel, 112, 136);
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('GEAR', 112, 174);

    // Right Speed Block
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(210, 62, 272, 132);
    ctx.strokeStyle = activePrimary;
    ctx.lineWidth = 2;
    ctx.strokeRect(210, 62, 272, 132);

    ctx.fillStyle = cfg.speedDigitHex;
    ctx.font = `${fontPrefix} 86px sans-serif`;
    ctx.fillText(String(speedInt), 346, 122);
    ctx.fillStyle = cfg.secondaryLedHex;
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`KM/H · ${Math.round(telemetry.rpm)} RPM`, 346, 174);
  } else if (cfg.layoutVariant === 'center-gear-top-speed') {
    // Speed big left-center, Gear centered/right in circular/hex badge
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cfg.speedDigitHex;
    ctx.font = `${fontPrefix} 86px sans-serif`;
    ctx.fillText(String(speedInt), 184, 126);
    ctx.fillStyle = cfg.secondaryLedHex;
    ctx.font = 'bold 15px monospace';
    ctx.fillText('KM/H', 184, 178);

    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(386, 128, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = activePrimary;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = telemetry.isNeutral ? '#34D399' : cfg.gearDigitHex;
    ctx.font = 'bold 58px monospace';
    ctx.fillText(gearLabel, 386, 126);
    ctx.fillStyle = cfg.accentLedHex;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('GEAR', 386, 162);
  } else if (cfg.layoutVariant === 'center-speed-bottom-gear') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cfg.speedDigitHex;
    ctx.font = `${fontPrefix} 84px sans-serif`;
    ctx.fillText(String(speedInt), 220, 124);
    ctx.fillStyle = cfg.secondaryLedHex;
    ctx.font = 'bold 14px monospace';
    ctx.fillText('KM/H', 220, 174);

    // Gear Pill on right
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(354, 72, 92, 112);
    ctx.strokeStyle = cfg.gearDigitHex;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(354, 72, 92, 112);
    ctx.fillStyle = telemetry.isNeutral ? '#34D399' : cfg.gearDigitHex;
    ctx.font = 'bold 58px monospace';
    ctx.fillText(gearLabel, 400, 132);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('GEAR', 400, 88);
  } else if (cfg.layoutVariant === 'wide-telemetry-split') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Left RPM readout box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(26, 74, 114, 112);
    ctx.strokeStyle = cfg.secondaryLedHex;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(26, 74, 114, 112);
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('ENGINE RPM', 83, 94);
    ctx.fillStyle = cfg.secondaryLedHex;
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`${Math.round(telemetry.rpm)}`, 83, 130);
    ctx.fillStyle = cfg.accentLedHex;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`MAX ${Math.round(maxRpm / 1000)}K`, 83, 166);

    // Center Speed
    ctx.fillStyle = cfg.speedDigitHex;
    ctx.font = `${fontPrefix} 84px sans-serif`;
    ctx.fillText(String(speedInt), 258, 126);
    ctx.fillStyle = activePrimary;
    ctx.font = 'bold 15px monospace';
    ctx.fillText('KM/H', 258, 176);

    // Right Gear Box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(384, 74, 102, 112);
    ctx.strokeStyle = activePrimary;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(384, 74, 102, 112);
    ctx.fillStyle = telemetry.isNeutral ? '#34D399' : cfg.gearDigitHex;
    ctx.font = 'bold 60px monospace';
    ctx.fillText(gearLabel, 435, 132);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('GEAR', 435, 90);
  } else {
    // left-speed-right-gear / stacked-compact-hud
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cfg.speedDigitHex;
    ctx.font = `${fontPrefix} 86px sans-serif`;
    ctx.fillText(String(speedInt), 205, 126);
    ctx.fillStyle = cfg.secondaryLedHex;
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`KM/H · ${Math.round(telemetry.rpm)} RPM`, 205, 178);

    ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
    ctx.fillRect(356, 72, 102, 114);
    ctx.strokeStyle = activePrimary;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(356, 72, 102, 114);
    ctx.fillStyle = telemetry.isNeutral ? '#34D399' : cfg.gearDigitHex;
    ctx.font = 'bold 60px monospace';
    ctx.fillText(gearLabel, 407, 134);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('GEAR', 407, 88);
  }
  ctx.restore();

  drawStatusIconsBar(ctx, cfg, telemetry, w, h);

  handle.screenTex.needsUpdate = true;
}

export function attachBikeDashboard(params: {
  steeringPivot: THREE.Object3D;
  spec: MotorcycleSpec;
  livery: BikeLivery;
  customization?: BikeCustomization;
  darkAlloyMat: THREE.Material;
}): DashboardHandle {
  const cfg = getDashboardDesignConfig(params.spec.id);
  const group = new THREE.Group();
  group.name = `DigitalDashboard_${cfg.bikeId}`;
  group.position.set(0, cfg.posY, cfg.posZ);
  group.rotation.x = cfg.tiltX;

  const shellMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cfg.shellHex),
    roughness: cfg.bezelShape === 'titan-x800' ? 0.22 : 0.42,
    metalness: cfg.bezelShape === 'titan-x800' ? 0.88 : 0.55,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cfg.bezelTrimHex),
    roughness: 0.22,
    metalness: 0.88,
  });

  const bezelGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cfg.bezelGlowHex),
    emissive: new THREE.Color(cfg.bezelGlowHex),
    emissiveIntensity: cfg.showFlightTelemetry ? 2.6 : 1.6,
    roughness: 0.18,
    metalness: 0.2,
  });

  const depth = 0.015;
  const housingGeo = buildCustomBezelGeometry(
    cfg.bezelShape,
    cfg.widthM,
    cfg.heightM,
    depth,
  );
  // Shift housing strictly behind z = 0 so its front bevel never occludes the LED screen
  housingGeo.computeBoundingBox();
  if (housingGeo.boundingBox) {
    housingGeo.translate(0, 0, -housingGeo.boundingBox.max.z);
  }
  const housingMesh = new THREE.Mesh(housingGeo, shellMat);
  housingMesh.castShadow = false;
  group.add(housingMesh);

  // Sculpted upper glare-shield / visor hood unique to sports & flying bikes
  const hoodW = cfg.widthM * (cfg.showFlightTelemetry ? 0.96 : 0.86);
  const hoodGeo = new THREE.BoxGeometry(hoodW, 0.008, 0.022);
  const hoodMesh = new THREE.Mesh(hoodGeo, params.darkAlloyMat);
  hoodMesh.position.set(0, cfg.heightM * 0.525, 0.004);
  hoodMesh.rotation.x = 0.22;
  group.add(hoodMesh);

  // Twin-pod circular tach ring collar for twin-pod models (sits strictly behind display plane)
  if (cfg.bezelShape === 'twin-pod') {
    const podRing = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.heightM * 0.45, 0.0028, 8, 24),
      trimMat,
    );
    podRing.position.set(-cfg.widthM * 0.24, 0, 0.001);
    group.add(podRing);
  }

  // Side accent trim wings & illuminated bezel strips
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(0.011, cfg.heightM * 0.72, 0.012),
      trimMat,
    );
    wing.position.set(side * (cfg.widthM * 0.49), 0, -0.003);
    wing.rotation.z = side * -0.14;
    group.add(wing);

    const glowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, cfg.heightM * 0.62, 0.005),
      bezelGlowMat,
    );
    glowStrip.position.set(side * (cfg.widthM * 0.465), 0, 0.0015);
    group.add(glowStrip);
  });

  // Premium corner / lower bezel accent rails for the 3 flying superbikes
  if (cfg.showFlightTelemetry) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.widthM * 0.82, 0.0045, 0.005),
      bezelGlowMat,
    );
    rail.position.set(0, -cfg.heightM * 0.45, 0.0015);
    group.add(rail);
  }

  // Create high-contrast dynamic Canvas2D display surface
  const canvas =
    typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (canvas) {
    canvas.width = 512;
    canvas.height = 256;
  }
  const ctx = canvas ? canvas.getContext('2d') : null;

  const screenTex = canvas
    ? new THREE.CanvasTexture(canvas)
    : new THREE.DataTexture(new Uint8Array([10, 14, 24, 255]), 1, 1);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.generateMipmaps = false;
  screenTex.minFilter = THREE.LinearFilter;
  screenTex.magFilter = THREE.LinearFilter;

  const screenMat = new THREE.MeshBasicMaterial({
    map: screenTex,
    toneMapped: false,
  });

  const screenMesh = new THREE.Mesh(
    buildDashboardScreenGeometry(
      cfg.bezelShape,
      cfg.widthM * 0.82,
      cfg.heightM * 0.76,
    ),
    screenMat,
  );
  // Strictly proud of housing (max.z = 0) and perimeter trim so every LED digit is 100% visible
  screenMesh.position.set(0, 0, 0.0045);
  group.add(screenMesh);

  params.steeringPivot.add(group);

  const customAccentHex = cfg.primaryLedHex;

  const handle: DashboardHandle = {
    group,
    config: cfg,
    canvas,
    ctx,
    screenTex,
    screenMat,
    bezelGlowMat,
    lastRenderKey: '',
    customAccentHex,
  };

  // Render initial clean 0 km/h parked frame immediately
  updateBikeDashboard(handle, {
    speedKmh: 0,
    rpm: 0,
    maxRpm: params.spec.redlineRpm,
    gear: 1,
    maxGears: params.spec.gearRatios.length,
    isNeutral: true,
    engineRunning: false,
    nitrousActive: false,
    nitrousCharge: 100,
    headlightsOn: true,
    beamMode: 'low',
    leftIndicatorOn: false,
    rightIndicatorOn: false,
    brakeIntensity: 0,
    flightActive: false,
    flightPhase: 'ground',
    altitudeM: 0,
  });

  return handle;
}

export function updateDashboardCustomization(
  handle: DashboardHandle | undefined,
  spec: MotorcycleSpec,
  customization?: BikeCustomization,
): void {
  if (!handle) return;
  void spec;
  void customization;
}

export function updateBikeDashboard(
  handle: DashboardHandle | undefined,
  telemetry: DashboardTelemetryState,
): boolean {
  if (!handle) return false;
  const cfg = handle.config;
  const speedInt = Math.max(0, Math.round(telemetry.speedKmh));
  const maxRpm = Math.max(4000, telemetry.maxRpm);
  const rpmRatio = THREE.MathUtils.clamp(telemetry.rpm / maxRpm, 0, 1);
  const rpmBucket = Math.round(rpmRatio * 40);
  const gearKey = telemetry.isNeutral
    ? 'N'
    : String(
        THREE.MathUtils.clamp(
          Math.round(telemetry.gear),
          1,
          Math.max(6, telemetry.maxGears),
        ),
      );
  const nosBucket = Math.round(
    THREE.MathUtils.clamp(telemetry.nitrousCharge / 100, 0, 1) * 20,
  );
  const altTenth = cfg.showFlightTelemetry
    ? Math.round(Math.max(0, telemetry.altitudeM ?? 0) * 10)
    : 0;
  const fPhase = cfg.showFlightTelemetry ? (telemetry.flightPhase ?? 'ground') : 'g';

  const key = `${speedInt}|${gearKey}|${rpmBucket}|${telemetry.engineRunning ? 1 : 0}|${telemetry.nitrousActive ? 1 : 0}|${nosBucket}|${telemetry.headlightsOn ? 1 : 0}|${telemetry.beamMode}|${telemetry.leftIndicatorOn ? 1 : 0}|${telemetry.rightIndicatorOn ? 1 : 0}|${telemetry.brakeIntensity > 0.08 ? 1 : 0}|${fPhase}|${altTenth}|${handle.customAccentHex}`;

  if (key === handle.lastRenderKey) {
    return false;
  }

  handle.lastRenderKey = key;
  renderDashboardCanvas(handle, telemetry);
  return true;
}
