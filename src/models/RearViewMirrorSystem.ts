import * as THREE from 'three';
import type {
  BikeCustomization,
  BikeLivery,
  MotorcycleSpec,
  ResolvedGraphicsTier,
} from '../types/game';
import type { MotorcycleMaterialSet } from './MotorcycleGeometryBuilder';

export type MirrorStyleArchetype =
  | 'angular-race'
  | 'compact-aero'
  | 'curved-futuristic'
  | 'extended-hyper'
  | 'led-sport'
  | 'fighter-stalk'
  | 'phantom-x600'
  | 'titan-x800'
  | 'omega-x1000';

export type MirrorMountType = 'fairing' | 'handlebar';
export type MirrorHousingFinish =
  | 'carbon'
  | 'body'
  | 'dark-alloy'
  | 'titanium'
  | 'obsidian';
export type MirrorAccentStyle =
  | 'none'
  | 'stripe'
  | 'bezel'
  | 'wingtip'
  | 'led-blade';

export interface MirrorDesignConfig {
  bikeId: string;
  style: MirrorStyleArchetype;
  mountType: MirrorMountType;
  housingWidth: number;
  housingHeight: number;
  housingDepth: number;
  stalkReachX: number;
  headY: number;
  headZOffset: number;
  stalkThickness: number;
  headYawInwardRad: number;
  headTiltXRad: number;
  housingFinish: MirrorHousingFinish;
  accentStyle: MirrorAccentStyle;
  accentHexOverride?: string;
  bezelHex?: string;
  hasLedStrip: boolean;
  /** Optional fairing-shoulder mount tuning for snug per-model seating */
  baseXScale?: number;
  baseYAbs?: number;
  baseZOffset?: number;
}

export interface MirrorAssemblyHandle {
  mirrorGroup: THREE.Group;
  leftRoot: THREE.Group;
  rightRoot: THREE.Group;
  leftGlassMesh: THREE.Mesh;
  rightGlassMesh: THREE.Mesh;
  design: MirrorDesignConfig;
  ledAccentMat?: THREE.MeshStandardMaterial;
}

const DEFAULT_MIRROR_DESIGN: MirrorDesignConfig = {
  bikeId: 'default',
  style: 'angular-race',
  mountType: 'fairing',
  housingWidth: 0.152,
  housingHeight: 0.084,
  housingDepth: 0.052,
  stalkReachX: 0.348,
  headY: 1.095,
  headZOffset: -0.095,
  stalkThickness: 0.011,
  headYawInwardRad: 0.22,
  headTiltXRad: -0.06,
  housingFinish: 'carbon',
  accentStyle: 'stripe',
  hasLedStrip: false,
  baseXScale: 0.80,
  baseYAbs: 0.895,
  baseZOffset: -0.065,
};

/**
 * Distinct per-motorcycle mirror design table covering ALL 23 motorcycles
 * (20 standard superbikes/streetfighters/hyperbikes + 3 premium flying motorcycles).
 * Each bike has realistic, sculpted 3D proportions (~1.75–1.85:1 aspect, substantial depth),
 * outward shoulder-clearing reach, riding-eye height, and tailored mounting offsets.
 */
export const MIRROR_DESIGN_MAP: Record<string, MirrorDesignConfig> = {
  // 1. VORTEX R299 — Sleek wind-tunnel teardrop fairing mirrors
  'vortex-r299': {
    bikeId: 'vortex-r299',
    style: 'compact-aero',
    mountType: 'fairing',
    housingWidth: 0.148,
    housingHeight: 0.082,
    housingDepth: 0.050,
    stalkReachX: 0.342,
    headY: 1.092,
    headZOffset: -0.092,
    stalkThickness: 0.0105,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'carbon',
    accentStyle: 'bezel',
    bezelHex: '#94A3B8',
    hasLedStrip: false,
    baseXScale: 0.80,
    baseYAbs: 0.892,
    baseZOffset: -0.064,
  },
  // 2. APEX 636 SPRINT — Sharp angular supersport mirrors
  'apex-636-sprint': {
    bikeId: 'apex-636-sprint',
    style: 'angular-race',
    mountType: 'fairing',
    housingWidth: 0.150,
    housingHeight: 0.081,
    housingDepth: 0.050,
    stalkReachX: 0.340,
    headY: 1.088,
    headZOffset: -0.094,
    stalkThickness: 0.0108,
    headYawInwardRad: 0.23,
    headTiltXRad: -0.06,
    housingFinish: 'dark-alloy',
    accentStyle: 'wingtip',
    hasLedStrip: false,
    baseXScale: 0.79,
    baseYAbs: 0.892,
    baseZOffset: -0.062,
  },
  // 3. KAZE 675 TRIPLE — Integrated LED-blade sport mirrors
  'kaze-675-triple': {
    bikeId: 'kaze-675-triple',
    style: 'led-sport',
    mountType: 'fairing',
    housingWidth: 0.149,
    housingHeight: 0.082,
    housingDepth: 0.051,
    stalkReachX: 0.344,
    headY: 1.094,
    headZOffset: -0.090,
    stalkThickness: 0.0108,
    headYawInwardRad: 0.21,
    headTiltXRad: -0.055,
    housingFinish: 'body',
    accentStyle: 'led-blade',
    hasLedStrip: true,
    baseXScale: 0.80,
    baseYAbs: 0.895,
    baseZOffset: -0.062,
  },
  // 4. STRADA V2 890 — Italian retro half-cowl sculpted teardrop mirrors
  'strada-v2-890': {
    bikeId: 'strada-v2-890',
    style: 'compact-aero',
    mountType: 'fairing',
    housingWidth: 0.152,
    housingHeight: 0.086,
    housingDepth: 0.052,
    stalkReachX: 0.346,
    headY: 1.098,
    headZOffset: -0.088,
    stalkThickness: 0.011,
    headYawInwardRad: 0.21,
    headTiltXRad: -0.05,
    housingFinish: 'body',
    accentStyle: 'bezel',
    bezelHex: '#CBD5E1',
    hasLedStrip: false,
    baseXScale: 0.78,
    baseYAbs: 0.885,
    baseZOffset: -0.056,
  },
  // 5. FURY 1000 FIGHTER — Handlebar-mounted billet diamond streetfighter mirrors (forward-swept past grips)
  'fury-1000-fighter': {
    bikeId: 'fury-1000-fighter',
    style: 'fighter-stalk',
    mountType: 'handlebar',
    housingWidth: 0.148,
    housingHeight: 0.086,
    housingDepth: 0.044,
    stalkReachX: 0.322,
    headY: 1.132,
    headZOffset: -0.152,
    stalkThickness: 0.0108,
    headYawInwardRad: 0.21,
    headTiltXRad: -0.055,
    housingFinish: 'dark-alloy',
    accentStyle: 'stripe',
    hasLedStrip: false,
  },
  // 6. BRUTALE V4 NAKED — Handlebar-mounted carbon & gold bezel mirrors (forward-swept past grips)
  'brutale-v4-naked': {
    bikeId: 'brutale-v4-naked',
    style: 'fighter-stalk',
    mountType: 'handlebar',
    housingWidth: 0.146,
    housingHeight: 0.088,
    housingDepth: 0.045,
    stalkReachX: 0.318,
    headY: 1.124,
    headZOffset: -0.146,
    stalkThickness: 0.0105,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'carbon',
    accentStyle: 'bezel',
    bezelHex: '#D4A037',
    hasLedStrip: false,
  },
  // 7. VENOM 1290 TORQUE — Handlebar-mounted titanium hyper-naked mirrors (forward-swept past grips)
  'venom-1290-torque': {
    bikeId: 'venom-1290-torque',
    style: 'fighter-stalk',
    mountType: 'handlebar',
    housingWidth: 0.152,
    housingHeight: 0.088,
    housingDepth: 0.046,
    stalkReachX: 0.328,
    headY: 1.138,
    headZOffset: -0.160,
    stalkThickness: 0.0112,
    headYawInwardRad: 0.21,
    headTiltXRad: -0.06,
    housingFinish: 'titanium',
    accentStyle: 'wingtip',
    hasLedStrip: true,
  },
  // 8. CORSA V4 STRADALE — Wide split-winglet LED-blade superbike mirrors
  'corsa-v4-stradale': {
    bikeId: 'corsa-v4-stradale',
    style: 'led-sport',
    mountType: 'fairing',
    housingWidth: 0.154,
    housingHeight: 0.084,
    housingDepth: 0.054,
    stalkReachX: 0.352,
    headY: 1.096,
    headZOffset: -0.098,
    stalkThickness: 0.0112,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'body',
    accentStyle: 'led-blade',
    hasLedStrip: true,
    baseXScale: 0.81,
    baseYAbs: 0.896,
    baseZOffset: -0.066,
  },
  // 9. BAVARIA M1000 APEX — Motorsport carbon angular race mirrors
  'bavaria-m1000-apex': {
    bikeId: 'bavaria-m1000-apex',
    style: 'angular-race',
    mountType: 'fairing',
    housingWidth: 0.156,
    housingHeight: 0.084,
    housingDepth: 0.053,
    stalkReachX: 0.354,
    headY: 1.098,
    headZOffset: -0.096,
    stalkThickness: 0.0112,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'carbon',
    accentStyle: 'stripe',
    accentHexOverride: '#2563EB',
    hasLedStrip: true,
    baseXScale: 0.80,
    baseYAbs: 0.898,
    baseZOffset: -0.066,
  },
  // 10. RAIJIN R1M FACTORY — Factory GP compact stealth mirrors
  'raijin-r1m-factory': {
    bikeId: 'raijin-r1m-factory',
    style: 'angular-race',
    mountType: 'fairing',
    housingWidth: 0.150,
    housingHeight: 0.081,
    housingDepth: 0.051,
    stalkReachX: 0.346,
    headY: 1.090,
    headZOffset: -0.100,
    stalkThickness: 0.0108,
    headYawInwardRad: 0.23,
    headTiltXRad: -0.06,
    housingFinish: 'carbon',
    accentStyle: 'wingtip',
    accentHexOverride: '#F59E0B',
    hasLedStrip: false,
    baseXScale: 0.79,
    baseYAbs: 0.892,
    baseZOffset: -0.068,
  },
  // 11. SOLARIS RSV-X — Chiseled dark-alloy LED endurance mirrors
  'solaris-rsv-x': {
    bikeId: 'solaris-rsv-x',
    style: 'led-sport',
    mountType: 'fairing',
    housingWidth: 0.155,
    housingHeight: 0.085,
    housingDepth: 0.054,
    stalkReachX: 0.354,
    headY: 1.098,
    headZOffset: -0.095,
    stalkThickness: 0.0112,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'dark-alloy',
    accentStyle: 'led-blade',
    hasLedStrip: true,
    baseXScale: 0.80,
    baseYAbs: 0.896,
    baseZOffset: -0.064,
  },
  // 12. PHANTOM ZX-10RR — Stealth faceted race mirrors
  'phantom-zx10rr': {
    bikeId: 'phantom-zx10rr',
    style: 'angular-race',
    mountType: 'fairing',
    housingWidth: 0.152,
    housingHeight: 0.082,
    housingDepth: 0.052,
    stalkReachX: 0.350,
    headY: 1.090,
    headZOffset: -0.102,
    stalkThickness: 0.011,
    headYawInwardRad: 0.23,
    headTiltXRad: -0.06,
    housingFinish: 'body',
    accentStyle: 'wingtip',
    hasLedStrip: false,
    baseXScale: 0.80,
    baseYAbs: 0.894,
    baseZOffset: -0.066,
  },
  // 13. VALKYRIE 1000 SP — Gold-bezel aero teardrop superbike mirrors
  'valkyrie-1000-sp': {
    bikeId: 'valkyrie-1000-sp',
    style: 'compact-aero',
    mountType: 'fairing',
    housingWidth: 0.152,
    housingHeight: 0.084,
    housingDepth: 0.052,
    stalkReachX: 0.348,
    headY: 1.096,
    headZOffset: -0.094,
    stalkThickness: 0.011,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'body',
    accentStyle: 'bezel',
    bezelHex: '#D8A63E',
    hasLedStrip: true,
    baseXScale: 0.80,
    baseYAbs: 0.896,
    baseZOffset: -0.064,
  },
  // 14. MONZA 1199 EVO — Sculpted retro-corsa carbon mirrors
  'monza-1199-evo': {
    bikeId: 'monza-1199-evo',
    style: 'compact-aero',
    mountType: 'fairing',
    housingWidth: 0.148,
    housingHeight: 0.082,
    housingDepth: 0.050,
    stalkReachX: 0.344,
    headY: 1.092,
    headZOffset: -0.092,
    stalkThickness: 0.0106,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'carbon',
    accentStyle: 'stripe',
    hasLedStrip: false,
    baseXScale: 0.78,
    baseYAbs: 0.886,
    baseZOffset: -0.056,
  },
  // 15. TEMPEST GT-1200 — Panoramic sculpted GT titanium mirrors
  'tempest-gt-1200': {
    bikeId: 'tempest-gt-1200',
    style: 'extended-hyper',
    mountType: 'fairing',
    housingWidth: 0.164,
    housingHeight: 0.092,
    housingDepth: 0.058,
    stalkReachX: 0.374,
    headY: 1.116,
    headZOffset: -0.098,
    stalkThickness: 0.012,
    headYawInwardRad: 0.20,
    headTiltXRad: -0.05,
    housingFinish: 'titanium',
    accentStyle: 'led-blade',
    hasLedStrip: true,
    baseXScale: 0.82,
    baseYAbs: 0.905,
    baseZOffset: -0.070,
  },
  // 16. FALCON 1340 GT-R — Wide teardrop hyperbike mirrors
  'falcon-1340-gtr': {
    bikeId: 'falcon-1340-gtr',
    style: 'extended-hyper',
    mountType: 'fairing',
    housingWidth: 0.168,
    housingHeight: 0.094,
    housingDepth: 0.060,
    stalkReachX: 0.382,
    headY: 1.118,
    headZOffset: -0.104,
    stalkThickness: 0.0124,
    headYawInwardRad: 0.19,
    headTiltXRad: -0.05,
    housingFinish: 'body',
    accentStyle: 'bezel',
    bezelHex: '#E2E8F0',
    hasLedStrip: true,
    baseXScale: 0.82,
    baseYAbs: 0.908,
    baseZOffset: -0.072,
  },
  // 17. SPECTRE H2 CARBON — Swept futuristic supercharged carbon mirrors
  'spectre-h2-carbon': {
    bikeId: 'spectre-h2-carbon',
    style: 'curved-futuristic',
    mountType: 'fairing',
    housingWidth: 0.158,
    housingHeight: 0.086,
    housingDepth: 0.056,
    stalkReachX: 0.360,
    headY: 1.102,
    headZOffset: -0.106,
    stalkThickness: 0.0115,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'carbon',
    accentStyle: 'wingtip',
    hasLedStrip: true,
    baseXScale: 0.81,
    baseYAbs: 0.900,
    baseZOffset: -0.070,
  },
  // 18. TITAN V4R CORSE — Gold-wingtip LED hyper-sport mirrors
  'titan-v4r-corse': {
    bikeId: 'titan-v4r-corse',
    style: 'led-sport',
    mountType: 'fairing',
    housingWidth: 0.156,
    housingHeight: 0.085,
    housingDepth: 0.054,
    stalkReachX: 0.354,
    headY: 1.098,
    headZOffset: -0.100,
    stalkThickness: 0.0114,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'body',
    accentStyle: 'wingtip',
    accentHexOverride: '#FBBF24',
    hasLedStrip: true,
    baseXScale: 0.81,
    baseYAbs: 0.898,
    baseZOffset: -0.068,
  },
  // 19. HYPERION X-ONE — Curved titanium futuristic arrow-pod mirrors
  'hyperion-x-one': {
    bikeId: 'hyperion-x-one',
    style: 'curved-futuristic',
    mountType: 'fairing',
    housingWidth: 0.160,
    housingHeight: 0.088,
    housingDepth: 0.057,
    stalkReachX: 0.362,
    headY: 1.104,
    headZOffset: -0.106,
    stalkThickness: 0.0116,
    headYawInwardRad: 0.22,
    headTiltXRad: -0.055,
    housingFinish: 'titanium',
    accentStyle: 'led-blade',
    accentHexOverride: '#38BDF8',
    hasLedStrip: true,
    baseXScale: 0.81,
    baseYAbs: 0.900,
    baseZOffset: -0.070,
  },
  // 20. KESTREL H2R APEX — Aggressive winged carbon track mirrors
  'kestrel-h2r-apex': {
    bikeId: 'kestrel-h2r-apex',
    style: 'angular-race',
    mountType: 'fairing',
    housingWidth: 0.158,
    housingHeight: 0.085,
    housingDepth: 0.056,
    stalkReachX: 0.360,
    headY: 1.098,
    headZOffset: -0.108,
    stalkThickness: 0.0115,
    headYawInwardRad: 0.23,
    headTiltXRad: -0.058,
    housingFinish: 'carbon',
    accentStyle: 'wingtip',
    hasLedStrip: true,
    baseXScale: 0.81,
    baseYAbs: 0.898,
    baseZOffset: -0.070,
  },
  // 21. Premium Flying Bike 01 — APEX PHANTOM X-600
  // Glossy obsidian aero stealth pod, electric-blue blade accent, platinum collar & inlay
  'apex-phantom-x600': {
    bikeId: 'apex-phantom-x600',
    style: 'phantom-x600',
    mountType: 'fairing',
    housingWidth: 0.160,
    housingHeight: 0.088,
    housingDepth: 0.058,
    stalkReachX: 0.364,
    headY: 1.110,
    headZOffset: -0.106,
    stalkThickness: 0.0118,
    headYawInwardRad: 0.21,
    headTiltXRad: -0.055,
    housingFinish: 'obsidian',
    accentStyle: 'led-blade',
    accentHexOverride: '#0EA5E9',
    bezelHex: '#DCE5F2',
    hasLedStrip: true,
    baseXScale: 0.82,
    baseYAbs: 0.900,
    baseZOffset: -0.055,
  },
  // 22. Premium Flying Bike 02 — TITAN AERO X-800
  // Machined titanium curved multi-faceted pod, racing-red wingtip, chrome spine
  'titan-aero-x800': {
    bikeId: 'titan-aero-x800',
    style: 'titan-x800',
    mountType: 'fairing',
    housingWidth: 0.166,
    housingHeight: 0.092,
    housingDepth: 0.062,
    stalkReachX: 0.372,
    headY: 1.116,
    headZOffset: -0.108,
    stalkThickness: 0.0122,
    headYawInwardRad: 0.20,
    headTiltXRad: -0.052,
    housingFinish: 'titanium',
    accentStyle: 'wingtip',
    accentHexOverride: '#E11D48',
    bezelHex: '#F1F5F9',
    hasLedStrip: true,
    baseXScale: 0.74,
    baseYAbs: 0.905,
    baseZOffset: -0.055,
  },
  // 23. Premium Flying Bike 03 — KESTREL OMEGA X-1000
  // Obsidian curved arrow-pod, metallic-gold machined bezel & stalk, electric-violet blade
  'kestrel-omega-x1000': {
    bikeId: 'kestrel-omega-x1000',
    style: 'omega-x1000',
    mountType: 'fairing',
    housingWidth: 0.172,
    housingHeight: 0.096,
    housingDepth: 0.066,
    stalkReachX: 0.382,
    headY: 1.124,
    headZOffset: -0.110,
    stalkThickness: 0.0126,
    headYawInwardRad: 0.20,
    headTiltXRad: -0.052,
    housingFinish: 'obsidian',
    accentStyle: 'led-blade',
    accentHexOverride: '#A855F7',
    bezelHex: '#E5BC4B',
    hasLedStrip: true,
    baseXScale: 0.73,
    baseYAbs: 0.910,
    baseZOffset: -0.055,
  },
};

export function getMirrorDesignForBike(bikeId: string): MirrorDesignConfig {
  return MIRROR_DESIGN_MAP[bikeId] ?? { ...DEFAULT_MIRROR_DESIGN, bikeId };
}

/**
 * Generates oriented, deduplicated 2D contour points with optional X mirroring
 * and strict winding direction (CCW outer / CW hole) so both left and right
 * housings, bezels, and glass have outward-pointing normals with ZERO negative scaling.
 */
function toOrientedContour(
  rawShape: THREE.Shape,
  flipX: boolean,
  wantClockwise: boolean,
  divisions = 24,
): THREE.Vector2[] {
  const rawPts = rawShape.getPoints(divisions).map(
    (p) => new THREE.Vector2(flipX ? -p.x : p.x, p.y),
  );
  // Remove closing duplicate or degenerate adjacent points
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < rawPts.length; i += 1) {
    const p = rawPts[i];
    if (pts.length === 0 || p.distanceToSquared(pts[pts.length - 1]) > 1e-10) {
      pts.push(p);
    }
  }
  if (pts.length > 2 && pts[0].distanceToSquared(pts[pts.length - 1]) < 1e-10) {
    pts.pop();
  }
  const isCw = THREE.ShapeUtils.isClockWise(pts);
  if (isCw !== wantClockwise) {
    pts.reverse();
  }
  return pts;
}

/**
 * Builds bike-style 2D contour outline with full rounded, sporty aerodynamic corners.
 */
function makeMirrorOutlineShape(
  style: MirrorStyleArchetype,
  w: number,
  h: number,
  sx: number,
  sy: number,
): THREE.Shape {
  const pw = w * 0.5 * sx;
  const ph = h * 0.5 * sy;
  const shape = new THREE.Shape();

  if (style === 'angular-race' || style === 'phantom-x600') {
    // Swept stealth hexagonal superbike mirror with smooth rounded transitions
    shape.moveTo(-pw * 0.88, -ph * 0.52);
    shape.quadraticCurveTo(-pw * 1.02, 0.0, -pw * 0.90, ph * 0.50);
    shape.quadraticCurveTo(-pw * 0.62, ph * 0.96, -pw * 0.14, ph * 0.98);
    shape.lineTo(pw * 0.56, ph * 0.92);
    shape.quadraticCurveTo(pw * 0.96, ph * 0.72, pw * 1.02, ph * 0.12);
    shape.quadraticCurveTo(pw * 0.96, -ph * 0.64, pw * 0.54, -ph * 0.90);
    shape.lineTo(-pw * 0.34, -ph * 0.94);
    shape.quadraticCurveTo(-pw * 0.74, -ph * 0.86, -pw * 0.88, -ph * 0.52);
  } else if (style === 'compact-aero') {
    // Smooth wind-tunnel rounded teardrop fairing mirror
    shape.moveTo(-pw * 0.88, -ph * 0.44);
    shape.bezierCurveTo(-pw * 1.04, ph * 0.16, -pw * 0.68, ph * 0.98, -pw * 0.04, ph * 0.98);
    shape.bezierCurveTo(pw * 0.66, ph * 0.98, pw * 1.04, ph * 0.42, pw * 0.94, -ph * 0.28);
    shape.bezierCurveTo(pw * 0.80, -ph * 0.92, -pw * 0.52, -ph * 0.96, -pw * 0.88, -ph * 0.44);
  } else if (style === 'curved-futuristic' || style === 'omega-x1000') {
    // Sculpted futuristic swept arrow-pod with tall panoramic glass window
    shape.moveTo(-pw * 0.94, -ph * 0.38);
    shape.bezierCurveTo(-pw * 1.04, ph * 0.38, -pw * 0.54, ph * 0.99, pw * 0.18, ph * 0.98);
    shape.quadraticCurveTo(pw * 0.88, ph * 0.88, pw * 1.02, ph * 0.32);
    shape.quadraticCurveTo(pw * 0.98, -ph * 0.48, pw * 0.68, -ph * 0.78);
    shape.bezierCurveTo(pw * 0.24, -ph * 1.00, -pw * 0.60, -ph * 0.92, -pw * 0.94, -ph * 0.38);
  } else if (style === 'extended-hyper') {
    // Panoramic hyperbike / GT sculpted oval-polygon housing
    shape.moveTo(-pw * 0.92, -ph * 0.48);
    shape.bezierCurveTo(-pw * 1.04, ph * 0.22, -pw * 0.76, ph * 0.96, -pw * 0.20, ph * 0.96);
    shape.lineTo(pw * 0.44, ph * 0.94);
    shape.bezierCurveTo(pw * 0.92, ph * 0.88, pw * 1.04, ph * 0.26, pw * 0.94, -ph * 0.42);
    shape.bezierCurveTo(pw * 0.78, -ph * 0.94, -pw * 0.64, -ph * 0.98, -pw * 0.92, -ph * 0.48);
  } else if (style === 'led-sport' || style === 'titan-x800') {
    // Faceted aero superbike housing with sculpted lower cheek
    shape.moveTo(-pw * 0.90, -ph * 0.46);
    shape.quadraticCurveTo(-pw * 1.02, ph * 0.22, -pw * 0.84, ph * 0.62);
    shape.quadraticCurveTo(-pw * 0.44, ph * 0.99, pw * 0.16, ph * 0.96);
    shape.quadraticCurveTo(pw * 0.86, ph * 0.84, pw * 1.02, ph * 0.08);
    shape.quadraticCurveTo(pw * 0.96, -ph * 0.68, pw * 0.56, -ph * 0.90);
    shape.lineTo(-pw * 0.36, -ph * 0.94);
    shape.quadraticCurveTo(-pw * 0.78, -ph * 0.84, -pw * 0.90, -ph * 0.46);
  } else {
    // fighter-stalk: sculpted billet pentagon/diamond streetfighter pod
    shape.moveTo(-pw * 0.92, -ph * 0.22);
    shape.quadraticCurveTo(-pw * 0.96, ph * 0.54, -pw * 0.44, ph * 0.92);
    shape.lineTo(pw * 0.42, ph * 0.94);
    shape.quadraticCurveTo(pw * 0.98, ph * 0.66, pw * 0.96, -ph * 0.02);
    shape.quadraticCurveTo(pw * 0.84, -ph * 0.76, pw * 0.34, -ph * 0.92);
    shape.lineTo(-pw * 0.48, -ph * 0.86);
    shape.quadraticCurveTo(-pw * 0.86, -ph * 0.68, -pw * 0.92, -ph * 0.22);
  }
  return shape;
}

/**
 * Builds a TRUE sculpted 3D aerodynamic domed mirror housing shell (multi-station loft
 * tapering smoothly from the rounded bezel rim at z=0 back to a curved convex crown at z=-depth),
 * with outward-pointing normals and strict max.z <= 0 so the shell NEVER occludes the glass.
 */
function buildDomedMirrorShellGeometry(
  outerContour: THREE.Vector2[],
  depth: number,
): THREE.BufferGeometry {
  const segCount = outerContour.length;
  // Compute centroid of contour for clean smooth dome tapering
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < segCount; i += 1) {
    cx += outerContour[i].x;
    cy += outerContour[i].y;
  }
  cx /= segCount;
  cy /= segCount;

  // Profile stations from front rim (t=0, z=0) curving smoothly back to aerodynamic apex (t=1, z=-depth)
  const stations = [
    { scale: 1.00, z: 0.0, shiftY: 0.0 },
    { scale: 1.02, z: -depth * 0.14, shiftY: 0.001 },
    { scale: 0.97, z: -depth * 0.38, shiftY: 0.003 },
    { scale: 0.84, z: -depth * 0.64, shiftY: 0.005 },
    { scale: 0.60, z: -depth * 0.86, shiftY: 0.007 },
    { scale: 0.28, z: -depth * 0.98, shiftY: 0.008 },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < stations.length; r += 1) {
    const st = stations[r];
    const vCoord = r / (stations.length - 1);
    for (let i = 0; i < segCount; i += 1) {
      const p = outerContour[i];
      const vx = cx + (p.x - cx) * st.scale;
      const vy = cy + (p.y - cy) * st.scale + st.shiftY;
      positions.push(vx, vy, st.z);
      uvs.push(i / segCount, vCoord);
    }
  }

  // Side loft walls — winding verified: (a, c, b) & (b, c, d) yields outward normals
  for (let r = 0; r < stations.length - 1; r += 1) {
    const row0 = r * segCount;
    const row1 = (r + 1) * segCount;
    for (let i = 0; i < segCount; i += 1) {
      const next = (i + 1) % segCount;
      const a = row0 + i;
      const b = row0 + next;
      const c = row1 + i;
      const d = row1 + next;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Rear aerodynamic dome cap center (pointing strictly -Z outward)
  const rearCenterIdx = positions.length / 3;
  positions.push(cx, cy + 0.008, -depth);
  uvs.push(0.5, 1.0);
  const lastRow = (stations.length - 1) * segCount;
  for (let i = 0; i < segCount; i += 1) {
    const next = (i + 1) % segCount;
    indices.push(rearCenterIdx, lastRow + next, lastRow + i);
  }

  // Front recessed inner backing plate at z = 0 (strictly +Z outward, zero light leaks)
  const frontCenterIdx = positions.length / 3;
  positions.push(cx, cy, 0.0);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < segCount; i += 1) {
    const next = (i + 1) % segCount;
    indices.push(frontCenterIdx, i, next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  return geo;
}

/**
 * Builds a subtly convex curved optical mirror glass surface whose UVs accurately
 * flip horizontally (`u = 1 - normX`) so left-behind shows on the left edge and
 * right-behind shows on the right edge, facing strictly +Z toward the rider.
 */
function buildConvexMirrorGlassGeometry(
  glassContour: THREE.Vector2[],
  convexRise = 0.0038,
): THREE.BufferGeometry {
  const segCount = glassContour.length;
  let cx = 0;
  let cy = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < segCount; i += 1) {
    const p = glassContour[i];
    cx += p.x;
    cy += p.y;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  cx /= segCount;
  cy /= segCount;

  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);

  const rings = 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Center vertex (vertex 0) at peak of subtle convex mirror curve
  positions.push(cx, cy, convexRise);
  uvs.push(1 - (cx - minX) / spanX, (cy - minY) / spanY);

  for (let r = 1; r <= rings; r += 1) {
    const t = r / rings;
    const zCurve = convexRise * (1 - t * t);
    for (let i = 0; i < segCount; i += 1) {
      const p = glassContour[i];
      const px = cx + (p.x - cx) * t;
      const py = cy + (p.y - cy) * t;
      positions.push(px, py, zCurve);
      // Optically accurate horizontal flip for real rear-view mirror reflection
      uvs.push(1 - (px - minX) / spanX, (py - minY) / spanY);
    }
  }

  // Inner fan (CCW facing +Z)
  for (let i = 0; i < segCount; i += 1) {
    const next = (i + 1) % segCount;
    indices.push(0, 1 + i, 1 + next);
  }

  // Outer concentric rings (CCW facing +Z)
  for (let r = 1; r < rings; r += 1) {
    const row0 = 1 + (r - 1) * segCount;
    const row1 = 1 + r * segCount;
    for (let i = 0; i < segCount; i += 1) {
      const next = (i + 1) % segCount;
      const a = row0 + i;
      const b = row0 + next;
      const c = row1 + i;
      const d = row1 + next;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  return geo;
}

/**
 * Builds a sleek, tapered aerodynamic airfoil mirror stalk along a 3D curve
 * (wide muscular base tapering smoothly into a streamlined blade entering the swivel socket).
 */
function buildAirfoilStalkGeometry(
  curve: THREE.CatmullRomCurve3,
  baseRadius: number,
  segments = 14,
  radialSegs = 12,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangent = new THREE.Vector3();
  const sideDir = new THREE.Vector3();
  const foreDir = new THREE.Vector3();
  const refFore = new THREE.Vector3(0, 0, -1);
  const altFore = new THREE.Vector3(0, 1, 0);

  for (let s = 0; s <= segments; s += 1) {
    const t = s / segments;
    const pt = curve.getPoint(t);
    curve.getTangent(t, tangent).normalize();

    // Keep blade profile aligned fore-to-aft cleanly against airflow (zero twisting)
    const ref = Math.abs(tangent.dot(refFore)) > 0.92 ? altFore : refFore;
    sideDir.crossVectors(tangent, ref).normalize();
    foreDir.crossVectors(sideDir, tangent).normalize();

    // Muscular at fairing/bar root, sleek tapered blade mid-span, reinforced swivel end
    const taper =
      t < 0.25
        ? THREE.MathUtils.lerp(1.28, 0.95, t / 0.25)
        : t < 0.8
          ? THREE.MathUtils.lerp(0.95, 0.84, (t - 0.25) / 0.55)
          : THREE.MathUtils.lerp(0.84, 0.98, (t - 0.8) / 0.2);

    const rx = baseRadius * 0.68 * taper; // Slim cross-wind thickness
    const rz = baseRadius * 1.45 * taper; // Aerodynamic fore-aft chord length

    for (let j = 0; j < radialSegs; j += 1) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const vx = pt.x + sideDir.x * (ca * rx) + foreDir.x * (sa * rz);
      const vy = pt.y + sideDir.y * (ca * rx) + foreDir.y * (sa * rz);
      const vz = pt.z + sideDir.z * (ca * rx) + foreDir.z * (sa * rz);
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegs, t);
    }
  }

  for (let s = 0; s < segments; s += 1) {
    const row0 = s * radialSegs;
    const row1 = (s + 1) * radialSegs;
    for (let j = 0; j < radialSegs; j += 1) {
      const next = (j + 1) % radialSegs;
      const a = row0 + j;
      const b = row0 + next;
      const c = row1 + j;
      const d = row1 + next;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates the complete curved domed housing shell, thick beveled perimeter bezel,
 * and subtly convex optical glass for either left (`flipX=false`) or right (`flipX=true`).
 */
function buildMirrorShellAndGlassGeometry(
  style: MirrorStyleArchetype,
  w: number,
  h: number,
  depth: number,
  flipX = false,
): {
  shellGeo: THREE.BufferGeometry;
  glassGeo: THREE.BufferGeometry;
  bezelGeo: THREE.BufferGeometry;
} {
  const rawOutline = makeMirrorOutlineShape(style, w, h, 1.0, 1.0);
  const rawGlass = makeMirrorOutlineShape(style, w, h, 0.885, 0.855);
  const rawBezelOuter = makeMirrorOutlineShape(style, w, h, 1.0, 1.0);
  const rawBezelInner = makeMirrorOutlineShape(style, w, h, 0.87, 0.84);

  const outerContour = toOrientedContour(rawOutline, flipX, false, 28);
  const glassContour = toOrientedContour(rawGlass, flipX, false, 28);

  const shellGeo = buildDomedMirrorShellGeometry(outerContour, depth);

  // Curved beveled metallic perimeter rim framing the glass opening with crisp thickness
  const bezelRing = new THREE.Shape(toOrientedContour(rawBezelOuter, flipX, false, 24));
  bezelRing.closePath();
  const bezelHole = new THREE.Path(toOrientedContour(rawBezelInner, flipX, true, 24));
  bezelHole.closePath();
  bezelRing.holes.push(bezelHole);

  const bezelGeo = new THREE.ExtrudeGeometry(bezelRing, {
    depth: 0.0052,
    bevelEnabled: true,
    bevelThickness: 0.0018,
    bevelSize: Math.min(w, h) * 0.016,
    bevelSegments: 2,
    curveSegments: 12,
  });
  bezelGeo.computeBoundingBox();
  if (bezelGeo.boundingBox) {
    // Back of bezel meets shell front cap (z=0), front lip rises to +0.007 framing the glass
    bezelGeo.translate(0, 0, -bezelGeo.boundingBox.min.z - 0.0012);
  }

  // Slightly convex optical mirror glass nestled cleanly inside the rim lip
  const glassGeo = buildConvexMirrorGlassGeometry(glassContour, 0.0036);

  return { shellGeo, glassGeo, bezelGeo };
}

export function attachBikeMirrors(params: {
  spec: MotorcycleSpec;
  livery: BikeLivery;
  customization?: BikeCustomization;
  bikeBody: THREE.Group;
  steeringPivot: THREE.Group;
  steeringHeadZ: number;
  steeringHeadY: number;
  maxFairingW: number;
  barLocalY: number;
  barLocalZ: number;
  mats: MotorcycleMaterialSet;
  glassMaterialLeft?: THREE.Material;
  glassMaterialRight?: THREE.Material;
}): MirrorAssemblyHandle {
  const {
    spec,
    livery,
    customization,
    bikeBody,
    steeringPivot,
    steeringHeadZ,
    steeringHeadY,
    maxFairingW,
    barLocalY,
    barLocalZ,
    mats,
    glassMaterialLeft,
    glassMaterialRight,
  } = params;

  const design = getMirrorDesignForBike(spec.id);
  const mirrorGroup = new THREE.Group();
  mirrorGroup.name = 'RearViewMirrorAssembly';

  const accentHex =
    design.accentHexOverride ||
    (spec.isFlyingBike ? customization?.headlightColorHex : undefined) ||
    livery.accentHex;

  // Bespoke housing finish material matching bike livery & material contrast
  let housingMat: THREE.Material = mats.carbon;
  if (design.housingFinish === 'body') {
    housingMat = mats.primaryDouble;
  } else if (design.housingFinish === 'titanium') {
    housingMat = new THREE.MeshPhysicalMaterial({
      color: design.style === 'titan-x800' ? '#D6DEE8' : '#94A3B8',
      roughness: 0.22,
      metalness: 0.88,
      clearcoat: 0.78,
      clearcoatRoughness: 0.14,
    });
  } else if (design.housingFinish === 'obsidian') {
    housingMat = new THREE.MeshPhysicalMaterial({
      color: '#0C1018',
      roughness: 0.14,
      metalness: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
  } else if (design.housingFinish === 'dark-alloy') {
    housingMat = mats.darkAlloy;
  }

  const stemMat =
    design.style === 'titan-x800'
      ? mats.chrome
      : design.style === 'omega-x1000'
        ? new THREE.MeshStandardMaterial({
            color: '#1E1F2A',
            roughness: 0.28,
            metalness: 0.82,
          })
        : new THREE.MeshStandardMaterial({
            color: '#202631',
            roughness: 0.42,
            metalness: 0.65,
          });

  const bootMat = new THREE.MeshStandardMaterial({
    color: '#111419',
    roughness: 0.86,
    metalness: 0.08,
  });

  const bezelMat = new THREE.MeshStandardMaterial({
    color: design.bezelHex || (design.housingFinish === 'obsidian' ? '#475569' : '#334155'),
    roughness: 0.24,
    metalness: 0.86,
  });

  let ledAccentMat: THREE.MeshStandardMaterial | undefined;
  const accentMat =
    design.hasLedStrip || design.accentStyle === 'led-blade'
      ? (ledAccentMat = new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: spec.isFlyingBike ? 1.55 : 1.05,
          roughness: 0.22,
          metalness: 0.35,
        }))
      : new THREE.MeshStandardMaterial({
          color: accentHex,
          roughness: 0.28,
          metalness: 0.45,
        });

  const leftGeoSet = buildMirrorShellAndGlassGeometry(
    design.style,
    design.housingWidth,
    design.housingHeight,
    design.housingDepth,
    false,
  );
  const rightGeoSet = buildMirrorShellAndGlassGeometry(
    design.style,
    design.housingWidth,
    design.housingHeight,
    design.housingDepth,
    true,
  );

  const attachTarget =
    design.mountType === 'handlebar' ? steeringPivot : bikeBody;
  attachTarget.add(mirrorGroup);

  const leftRoot = new THREE.Group();
  leftRoot.name = 'LeftRearViewMirror';
  const rightRoot = new THREE.Group();
  rightRoot.name = 'RightRearViewMirror';
  mirrorGroup.add(leftRoot, rightRoot);

  const barHalfW = spec.design.handlebarWidthM * 0.5;
  let leftGlassMesh!: THREE.Mesh;
  let rightGlassMesh!: THREE.Mesh;

  [-1, 1].forEach((side) => {
    const isLeft = side < 0;
    const sideRoot = isLeft ? leftRoot : rightRoot;
    const geoSet = isLeft ? leftGeoSet : rightGeoSet;

    let baseX: number;
    let baseY: number;
    let baseZ: number;
    let headX: number;
    let headY: number;
    let headZ: number;

    if (design.mountType === 'handlebar') {
      // Exact point along the actual clip-on/handlebar tube (t=0.26 -> clear of grips & rider hands!)
      const innerX = 0.095;
      const innerY = barLocalY + 0.02;
      const innerZ = barLocalZ - 0.035;
      const outerX = barHalfW;
      const outerY = barLocalY - 0.025;
      const outerZ = barLocalZ + 0.045;
      const t = 0.26;
      baseX = side * THREE.MathUtils.lerp(innerX, outerX, t);
      baseY = THREE.MathUtils.lerp(innerY, outerY, t) + 0.008;
      baseZ = THREE.MathUtils.lerp(innerZ, outerZ, t);
      headX = side * design.stalkReachX;
      headY = design.headY - steeringHeadY;
      headZ = barLocalZ + design.headZOffset;
    } else {
      // Anchored snugly onto this motorcycle's own upper fairing shoulder contour
      baseX = side * (maxFairingW * (design.baseXScale ?? 0.80));
      baseY = design.baseYAbs ?? 0.895;
      baseZ = steeringHeadZ + (design.baseZOffset ?? -0.065);
      headX = side * design.stalkReachX;
      headY = design.headY;
      headZ = steeringHeadZ + design.headZOffset;
    }

    // Sculpted mounting base flange / CNC perch clamp
    if (design.mountType === 'handlebar') {
      const clamp = new THREE.Mesh(
        new THREE.CylinderGeometry(
          design.stalkThickness * 1.9,
          design.stalkThickness * 1.9,
          0.028,
          12,
        ),
        stemMat,
      );
      clamp.position.set(baseX, baseY - 0.008, baseZ);
      clamp.rotation.z = Math.PI / 2;
      clamp.rotation.y = side * -0.22;
      sideRoot.add(clamp);

      const boss = new THREE.Mesh(
        new THREE.CylinderGeometry(
          design.stalkThickness * 1.35,
          design.stalkThickness * 1.6,
          0.026,
          10,
        ),
        design.style === 'omega-x1000' ? bezelMat : bootMat,
      );
      boss.position.set(baseX, baseY + 0.01, baseZ);
      boss.rotation.z = side * -0.28;
      sideRoot.add(boss);
    } else {
      const flange = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.022, 0.062),
        bootMat,
      );
      flange.position.set(baseX, baseY - 0.002, baseZ);
      flange.rotation.z = side * -0.42;
      flange.rotation.x = 0.22;
      sideRoot.add(flange);

      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(
          design.stalkThickness * 1.35,
          design.stalkThickness * 1.85,
          0.028,
          10,
        ),
        design.style === 'omega-x1000' ? bezelMat : stemMat,
      );
      collar.position.set(baseX + side * 0.008, baseY + 0.012, baseZ - 0.004);
      collar.rotation.z = side * -0.58;
      sideRoot.add(collar);
    }

    // Mirror Pod Head Group (angled cleanly toward rider's cockpit eye position)
    const headGroup = new THREE.Group();
    headGroup.name = isLeft ? 'LeftMirrorHead' : 'RightMirrorHead';
    headGroup.position.set(headX, headY, headZ);
    headGroup.rotation.set(
      design.headTiltXRad,
      side * -design.headYawInwardRad,
      side * 0.03,
    );
    sideRoot.add(headGroup);

    // Exact world-aligned anchor on the rear-lower center of the mirror housing for seamless stalk connection
    const socketLocal = new THREE.Vector3(
      -side * design.housingWidth * 0.16,
      -design.housingHeight * 0.14,
      -design.housingDepth * 0.56,
    );
    const socketInRoot = socketLocal
      .clone()
      .applyEuler(headGroup.rotation)
      .add(headGroup.position);

    // Sculpted tapered airfoil mirror stalk connecting flange/clamp cleanly into housing socket
    const mid1 = new THREE.Vector3(
      THREE.MathUtils.lerp(baseX, socketInRoot.x, 0.36) + side * 0.006,
      THREE.MathUtils.lerp(baseY, socketInRoot.y, 0.52),
      THREE.MathUtils.lerp(baseZ, socketInRoot.z, 0.44) - 0.010,
    );
    const mid2 = new THREE.Vector3(
      THREE.MathUtils.lerp(baseX, socketInRoot.x, 0.78),
      THREE.MathUtils.lerp(baseY, socketInRoot.y, 0.88),
      THREE.MathUtils.lerp(baseZ, socketInRoot.z, 0.82) - 0.006,
    );
    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(baseX, baseY, baseZ),
      mid1,
      mid2,
      socketInRoot,
    ]);
    const stalkMesh = new THREE.Mesh(
      buildAirfoilStalkGeometry(stalkCurve, design.stalkThickness, 14, 12),
      stemMat,
    );
    stalkMesh.castShadow = true;
    sideRoot.add(stalkMesh);

    // Ball-joint swivel knuckle seated inside the rear of the domed shell
    const swivelBall = new THREE.Mesh(
      new THREE.SphereGeometry(design.stalkThickness * 1.45, 10, 8),
      design.style === 'omega-x1000' ? bezelMat : bootMat,
    );
    swivelBall.position.copy(socketLocal);
    headGroup.add(swivelBall);

    // Signature aerodynamic spine inlay for the 3 premium flying motorcycles
    if (
      design.style === 'phantom-x600' ||
      design.style === 'titan-x800' ||
      design.style === 'omega-x1000'
    ) {
      const inlayMesh = new THREE.Mesh(
        new THREE.TubeGeometry(stalkCurve, 10, design.stalkThickness * 0.42, 6, false),
        design.style === 'omega-x1000' ? bezelMat : mats.chrome,
      );
      inlayMesh.position.y += 0.006;
      inlayMesh.position.z -= 0.005;
      sideRoot.add(inlayMesh);
    }

    // Domed 3D aerodynamic housing shell (strictly behind z <= 0)
    const shellMesh = new THREE.Mesh(geoSet.shellGeo, housingMat);
    shellMesh.castShadow = true;
    headGroup.add(shellMesh);

    // Curved beveled metallic perimeter rim framing the glass cleanly
    const bezelMesh = new THREE.Mesh(geoSet.bezelGeo, bezelMat);
    bezelMesh.position.z = 0.0;
    headGroup.add(bezelMesh);

    // Bike-specific outer/forward aero trim detailing (never encroaches onto reflective glass!)
    if (design.accentStyle === 'led-blade' || design.hasLedStrip) {
      const stripGeo = new THREE.BoxGeometry(
        design.housingWidth * 0.64,
        0.0075,
        0.0085,
      );
      const frontStrip = new THREE.Mesh(stripGeo, accentMat);
      frontStrip.position.set(
        side * design.housingWidth * 0.04,
        design.housingHeight * 0.14,
        -design.housingDepth * 0.86,
      );
      frontStrip.rotation.z = side * -0.08;
      headGroup.add(frontStrip);
    }

    if (
      design.accentStyle === 'wingtip' ||
      design.style === 'titan-x800' ||
      design.style === 'omega-x1000'
    ) {
      const finGeo = new THREE.BoxGeometry(
        design.housingWidth * 0.24,
        0.009,
        design.housingDepth * 0.72,
      );
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(
        side * design.housingWidth * 0.44,
        design.housingHeight * 0.24,
        -design.housingDepth * 0.48,
      );
      fin.rotation.z = side * 0.24;
      headGroup.add(fin);
    } else if (design.accentStyle === 'stripe') {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(design.housingWidth * 0.56, 0.0085, 0.006),
        accentMat,
      );
      stripe.position.set(0, 0.008, -design.housingDepth * 0.90);
      headGroup.add(stripe);
    }

    // Optical Mirror Glass Mesh (subtle convex dome facing +Z toward rider, snugly framed inside bezel!)
    const activeGlassMat = isLeft
      ? glassMaterialLeft ?? mats.mirrorGlass
      : glassMaterialRight ?? mats.mirrorGlass;
    const glassMesh = new THREE.Mesh(geoSet.glassGeo, activeGlassMat);
    glassMesh.name = isLeft ? 'LeftMirrorGlass' : 'RightMirrorGlass';
    glassMesh.position.z = 0.0018;
    headGroup.add(glassMesh);

    if (isLeft) {
      leftGlassMesh = glassMesh;
    } else {
      rightGlassMesh = glassMesh;
    }
  });

  return {
    mirrorGroup,
    leftRoot,
    rightRoot,
    leftGlassMesh,
    rightGlassMesh,
    design,
    ledAccentMat,
  };
}

// Reusable zero-GC scratch math objects for real-time dual rear-view mirror rendering
const _mLeftPos = new THREE.Vector3();
const _mRightPos = new THREE.Vector3();
const _mBodyQuat = new THREE.Quaternion();
const _mRightAxis = new THREE.Vector3();
const _mRearAxis = new THREE.Vector3();
const _mBodyUp = new THREE.Vector3();
const _mCamOrigin = new THREE.Vector3();
const _mCamTarget = new THREE.Vector3();
const _mForwardDir = new THREE.Vector3();
const _mUpDir = new THREE.Vector3();
const _mWorldUp = new THREE.Vector3(0, 1, 0);

/**
 * Lightweight single-pass automotive coated mirror glass shader.
 * Renders crisp live rear-view imagery with subtle anti-glare tint, gentle
 * shadow lift for night/evening clarity, and natural edge bevel shading.
 */
function createMirrorGlassMaterial(
  texture: THREE.Texture,
  useHdrLinear: boolean,
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTint: { value: new THREE.Color(0.92, 0.96, 1.0) },
      uNightBoost: { value: 0.0 },
      uExposure: { value: useHdrLinear ? 1.12 : 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      uniform float uNightBoost;
      uniform float uExposure;
      varying vec2 vUv;

      void main() {
        vec2 uv = clamp(vUv, 0.002, 0.998);
        vec3 col = texture2D(uMap, uv).rgb * uExposure;

        // Gentle shadow lift in evening/night so dark asphalt & rear vehicles stay clearly readable
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float liftAmt = mix(0.015, 0.065, uNightBoost);
        col += vec3(liftAmt * 0.7, liftAmt * 0.85, liftAmt) * (1.0 - smoothstep(0.02, 0.35, luma));

        // Soft highlight rolloff prevents oncoming headlight glare from washing out the reflection
        col = col / (1.0 + max(vec3(0.0), col - vec3(1.4)) * 0.55);

        // Subtle blue-silver optical mirror glass coating tint
        col *= uTint;

        // Subtle recessed-in-housing border vignette + whisper-light diagonal glass sheen
        vec2 d = abs(uv - 0.5) * 2.0;
        float edge = max(d.x, d.y);
        float borderShade = 1.0 - smoothstep(0.84, 1.02, edge) * 0.24;
        float glassSheen = smoothstep(0.82, 0.98, 1.0 - abs(uv.x * 0.65 + uv.y * 0.85 - 0.95)) * 0.022;
        col = col * borderShade + vec3(0.85, 0.92, 1.0) * glassSheen;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    toneMapped: true,
    depthWrite: true,
    depthTest: true,
  });
  mat.userData.__cachedSharedMat = true;
  return mat;
}

/**
 * Shared persistent dual-channel Rear-View Mirror WebGLRenderTarget Renderer.
 * Reuses ONE left RenderTarget and ONE right RenderTarget across ALL 23 motorcycles
 * with zero per-frame allocations, HDR HalfFloat precision (zero dark crush),
 * realistic 34° convex FOV, and adaptive per-tier cadence.
 */
export class RearViewMirrorRenderer {
  private leftTarget: THREE.WebGLRenderTarget;
  private rightTarget: THREE.WebGLRenderTarget;
  private leftGlassMat: THREE.ShaderMaterial;
  private rightGlassMat: THREE.ShaderMaterial;
  private leftCam: THREE.PerspectiveCamera;
  private rightCam: THREE.PerspectiveCamera;
  private frameCounter = 0;
  private forceRefreshFrames = 6;
  private targetW = 288;
  private targetH = 160;
  private useHalfFloat = false;
  private disposed = false;
  private riderHiddenScratch: boolean[] = [];
  private lastShowroomSignature = '';

  constructor(
    initialTier: ResolvedGraphicsTier = 'high',
    isSoftwareGl = false,
    renderer?: THREE.WebGLRenderer,
  ) {
    const dims = this.getDimsForTier(initialTier, isSoftwareGl);
    this.targetW = dims.w;
    this.targetH = dims.h;

    // Auto-detect HalfFloat render target support so linear dark asphalt & night scenes never crush to 0..4/255
    if (renderer) {
      const caps = renderer.capabilities;
      const hasFloatRt =
        caps.isWebGL2
          ? Boolean(
              renderer.extensions.has('EXT_color_buffer_float') ||
                renderer.extensions.has('EXT_color_buffer_half_float'),
            )
          : Boolean(renderer.extensions.has('EXT_color_buffer_half_float'));
      this.useHalfFloat = hasFloatRt && !isSoftwareGl;
    }

    const rtOpts: THREE.RenderTargetOptions = {
      type: this.useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
    };

    this.leftTarget = new THREE.WebGLRenderTarget(this.targetW, this.targetH, rtOpts);
    this.rightTarget = new THREE.WebGLRenderTarget(this.targetW, this.targetH, rtOpts);

    // Mark textures as shared engine-owned resources so rig eviction never disposes them
    this.leftTarget.texture.userData.__cachedSharedTex = true;
    this.rightTarget.texture.userData.__cachedSharedTex = true;

    this.leftGlassMat = createMirrorGlassMaterial(
      this.leftTarget.texture,
      this.useHalfFloat,
    );
    this.rightGlassMat = createMirrorGlassMaterial(
      this.rightTarget.texture,
      this.useHalfFloat,
    );

    const aspect = this.targetW / this.targetH;
    // Realistic 34° vertical FOV (~57° horizontal at 1.8:1) — zero fisheye distortion, clear cars behind!
    // Far plane 900m encompasses full 680m atmospheric skyDome, skyline & approaching rear traffic.
    this.leftCam = new THREE.PerspectiveCamera(34, aspect, 0.18, 900);
    this.rightCam = new THREE.PerspectiveCamera(34, aspect, 0.18, 900);
  }

  private getDimsForTier(
    tier: ResolvedGraphicsTier,
    isSoftwareGl: boolean,
  ): { w: number; h: number } {
    // 1.80:1 matches the realistic mirror glass aspect across all 23 motorcycles
    if (isSoftwareGl || tier === 'low') return { w: 160, h: 90 };
    if (tier === 'medium') return { w: 224, h: 124 };
    if (tier === 'ultra') return { w: 384, h: 214 };
    return { w: 288, h: 160 };
  }

  public getGlassMaterials(): {
    left: THREE.ShaderMaterial;
    right: THREE.ShaderMaterial;
  } {
    return { left: this.leftGlassMat, right: this.rightGlassMat };
  }

  public invalidate(): void {
    this.forceRefreshFrames = Math.max(this.forceRefreshFrames, 6);
    this.lastShowroomSignature = '';
  }

  public setQualityTier(tier: ResolvedGraphicsTier, isSoftwareGl: boolean): void {
    if (this.disposed) return;
    const { w, h } = this.getDimsForTier(tier, isSoftwareGl);
    if (w === this.targetW && h === this.targetH) return;
    this.targetW = w;
    this.targetH = h;
    this.leftTarget.setSize(w, h);
    this.rightTarget.setSize(w, h);
    const aspect = w / h;
    this.leftCam.aspect = aspect;
    this.leftCam.updateProjectionMatrix();
    this.rightCam.aspect = aspect;
    this.rightCam.updateProjectionMatrix();
    this.invalidate();
  }

  /**
   * Renders real-time left and right 3D rear-view reflections into the persistent
   * render targets with adaptive cadence and shadow/self-occlusion bypass.
   */
  public renderMirrors(params: {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    bikeBody: THREE.Object3D;
    mirrorAssembly?: THREE.Object3D | null;
    leftGlassMesh: THREE.Mesh;
    rightGlassMesh: THREE.Mesh;
    riderObjectsToHide?: (THREE.Object3D | null | undefined)[];
    altitudeM?: number;
    flightDeploy01?: number;
    tier: ResolvedGraphicsTier;
    isSoftwareGl: boolean;
    highPriorityView: boolean;
    isShowroom: boolean;
    isNightEnv?: boolean;
  }): void {
    if (this.disposed) return;
    const {
      renderer,
      scene,
      bikeBody,
      mirrorAssembly,
      leftGlassMesh,
      rightGlassMesh,
      riderObjectsToHide,
      altitudeM = 0,
      flightDeploy01 = 0,
      tier,
      isSoftwareGl,
      highPriorityView,
      isShowroom,
      isNightEnv = false,
    } = params;

    // Keep mirror brightness & shadow lift smoothly tuned to daylight vs evening/night
    const nightBoost = isNightEnv ? 1.0 : 0.0;
    this.leftGlassMat.uniforms.uNightBoost.value = nightBoost;
    this.rightGlassMat.uniforms.uNightBoost.value = nightBoost;

    this.frameCounter += 1;
    const forcing = this.forceRefreshFrames > 0;
    if (forcing) {
      this.forceRefreshFrames -= 1;
    }

    // Decide whether to render left, right, or both this tick
    let renderLeft = false;
    let renderRight = false;

    if (forcing || (highPriorityView && !isSoftwareGl && tier !== 'low')) {
      // Update BOTH mirrors simultaneously on initial frames & cockpit view
      renderLeft = true;
      renderRight = true;
    } else if (isShowroom) {
      const mod = this.frameCounter % 2;
      renderLeft = mod === 0;
      renderRight = mod === 1;
    } else {
      // Alternating Left / Right across frames cuts GPU pass cost cleanly in half
      renderLeft = this.frameCounter % 2 === 0;
      renderRight = !renderLeft;
    }

    if (!renderLeft && !renderRight) return;

    bikeBody.updateMatrixWorld(true);
    bikeBody.getWorldQuaternion(_mBodyQuat);
    _mRightAxis.set(1, 0, 0).applyQuaternion(_mBodyQuat).normalize();
    _mBodyUp.set(0, 1, 0).applyQuaternion(_mBodyQuat).normalize();
    _mRearAxis.set(0, 0, 1).applyQuaternion(_mBodyQuat).normalize();

    if (isShowroom && !forcing) {
      // Skip redundant mirror re-renders when a stationary showroom bike has not moved/rotated
      leftGlassMesh.getWorldPosition(_mLeftPos);
      const sig = `${Math.round(_mBodyQuat.x * 1e3)},${Math.round(_mBodyQuat.y * 1e3)},${Math.round(_mBodyQuat.z * 1e3)},${Math.round(_mBodyQuat.w * 1e3)},${Math.round(_mLeftPos.x * 1e3)},${Math.round(_mLeftPos.y * 1e3)},${Math.round(_mLeftPos.z * 1e3)},${nightBoost}`;
      if (sig === this.lastShowroomSignature) {
        return;
      }
      this.lastShowroomSignature = sig;
    }

    _mUpDir.copy(_mBodyUp);
    // Natural roll damping keeps the rear horizon readable during steep corner leans
    _mUpDir.lerp(_mWorldUp, 0.55).normalize();

    const prevTarget = renderer.getRenderTarget();
    // Use shadowMap.autoUpdate instead of shadowMap.enabled so Three.js r187 does NOT flip
    // parameters.shadowMapEnabled defines (which can switch/recompile shader programs per frame).
    const prevShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    const prevLeftVisible = leftGlassMesh.visible;
    const prevRightVisible = rightGlassMesh.visible;
    const prevMirrorAssemblyVisible = mirrorAssembly ? mirrorAssembly.visible : true;

    const hiddenStates = this.riderHiddenScratch;
    hiddenStates.length = 0;
    if (riderObjectsToHide) {
      for (let i = 0; i < riderObjectsToHide.length; i += 1) {
        const obj = riderObjectsToHide[i];
        hiddenStates.push(obj ? obj.visible : false);
        if (obj) obj.visible = false;
      }
    }

    // Prevent mirror housings, stalks, glass, and rider torso from blocking or recursively reflecting
    if (mirrorAssembly) {
      mirrorAssembly.visible = false;
    }
    leftGlassMesh.visible = false;
    rightGlassMesh.visible = false;
    renderer.shadowMap.autoUpdate = false;

    const aimAndRender = (
      glassMesh: THREE.Mesh,
      sideSign: -1 | 1,
      cam: THREE.PerspectiveCamera,
      target: THREE.WebGLRenderTarget,
      worldPosScratch: THREE.Vector3,
    ) => {
      glassMesh.getWorldPosition(worldPosScratch);
      const pitchDown = isShowroom
        ? -0.04
        : -0.024 - Math.min(0.22, altitudeM * 0.015);
      // Distinct outward angles: Left sees rear-LEFT lane (~-12°), Right sees rear-RIGHT lane (~+12°)
      // With 34° vFov (~57° hFov), Left covers -40.5°..+16.5° and Right covers -16.5°..+40.5°.
      const outwardYaw = sideSign * 0.21;

      _mForwardDir.set(outwardYaw, pitchDown, 1).normalize().applyQuaternion(_mBodyQuat);

      // Camera positioned right at each mirror pod (slightly outboard/aft to clear fairing & deployed flight wings)
      _mCamOrigin
        .copy(worldPosScratch)
        .addScaledVector(_mRightAxis, sideSign * (0.08 + flightDeploy01 * 0.14))
        .addScaledVector(_mBodyUp, 0.03 + flightDeploy01 * 0.08)
        .addScaledVector(_mRearAxis, 0.06);
      _mCamTarget
        .copy(_mCamOrigin)
        .addScaledVector(_mForwardDir, 45);

      cam.position.copy(_mCamOrigin);
      cam.up.copy(_mUpDir);
      cam.lookAt(_mCamTarget);
      cam.updateMatrixWorld();

      renderer.setRenderTarget(target);
      renderer.clear(true, true, false);
      renderer.render(scene, cam);
    };

    try {
      if (renderLeft) {
        aimAndRender(leftGlassMesh, -1, this.leftCam, this.leftTarget, _mLeftPos);
      }
      if (renderRight) {
        aimAndRender(
          rightGlassMesh,
          1,
          this.rightCam,
          this.rightTarget,
          _mRightPos,
        );
      }
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.autoUpdate = prevShadowAutoUpdate;
      if (mirrorAssembly) {
        mirrorAssembly.visible = prevMirrorAssemblyVisible;
      }
      leftGlassMesh.visible = prevLeftVisible;
      rightGlassMesh.visible = prevRightVisible;
      if (riderObjectsToHide) {
        for (let i = 0; i < riderObjectsToHide.length; i += 1) {
          const obj = riderObjectsToHide[i];
          if (obj) obj.visible = hiddenStates[i];
        }
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.leftGlassMat.dispose();
    this.rightGlassMat.dispose();
    this.leftTarget.dispose();
    this.rightTarget.dispose();
  }
}
