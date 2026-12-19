import * as THREE from 'three';
import type {
  BikeCustomization,
  BikeLivery,
  FairingStyle,
  MotorcycleSpec,
} from '../types/game';
import type {
  BuiltMotorcycleParts,
  MotorcycleMaterialSet,
} from './MotorcycleGeometryBuilder';

export type DecalMotif =
  | 'speed-slash'
  | 'tricolore-bar'
  | 'chamfer-plate'
  | 'twin-rail'
  | 'apex-chevron'
  | 'cyber-neon'
  | 'crown-crest';

export type StandArmStyle =
  | 'forged-billet-taper'
  | 'tubular-race-strut'
  | 'truss-skeleton'
  | 'carbon-blade'
  | 'sculpted-aero-fin'
  | 'futuristic-vector-strut';

export type StandBracketStyle =
  | 'cnc-clevis'
  | 'trellis-gusset'
  | 'monocoque-socket'
  | 'servo-actuator';

export type StandFootplateStyle =
  | 'knurled-pad'
  | 'claw-heel'
  | 'hexa-alloy'
  | 'delta-wing-pad'
  | 'titanium-skid'
  | 'plasma-emitter-pad';

export interface BikeBrandingAndStandProfile {
  /** Exact uppercase / official name fallback verification */
  officialName: string;
  /** Font family expression used on high-DPI canvas typography */
  fontFamily: string;
  /** Slant angle (Canvas ctx transform skewX) */
  italicSkew: number;
  /** Extra letter tracking multiplier */
  letterSpacingPx: number;
  /** Decorative graphic motif flanking the wordmark */
  motif: DecalMotif;
  /** High-contrast primary lettering fill */
  textFillHex: string;
  /** Metallic sheen / gradient secondary stop */
  textHighlightHex: string;
  /** Outline / drop-shadow stroke color */
  strokeHex: string;
  /** Accent stripe / badge highlight */
  badgeAccentHex: string;
  /** Optional glowing emissive branding (especially night/flying bikes) */
  emissiveIntensity: number;
  /** Parked showroom lean angle toward left stand side (degrees, positive = left) */
  parkedLeanDeg: number;
  /** Subtle parked steering lock toward left stand side (degrees, positive = left) */
  parkedSteerDeg: number;
  /** World X coordinate of stand footplate contact center (negative = left side) */
  standContactX: number;
  /** World Z offset relative to bracket pivot (negative = raked slightly forward) */
  standForwardRakeM: number;
  /** Bracket mount Z on bikeBody */
  standMountZ: number;
  /** Bracket mount Y on bikeBody */
  standMountY: number;
  /** Custom stand architecture */
  armStyle: StandArmStyle;
  bracketStyle: StandBracketStyle;
  footplateStyle: StandFootplateStyle;
  /** Custom PBR colors for stand sub-components */
  bracketColorHex: string;
  armColorHex: string;
  footplateColorHex: string;
  accentColorHex: string;
  armMetalness: number;
  armRoughness: number;
  hasSpringDetent: boolean;
  hasKillSwitchSensor: boolean;
  hasNeonAccent: boolean;
}

export interface SideStandAnimHandle {
  pivotGroup: THREE.Group;
  footplateGroup: THREE.Group;
  retractedQuat: THREE.Quaternion;
  deployedQuat: THREE.Quaternion;
  footRestQuat: THREE.Quaternion;
  footLevelQuat: THREE.Quaternion;
  parkedLeanDeg: number;
  parkedSteerDeg: number;
  emissiveMats: THREE.MeshStandardMaterial[];
  /** Stored for automated headless verification */
  worldTargetContact: THREE.Vector3;
}

export const BIKE_BRANDING_STAND_PROFILES: Record<string, BikeBrandingAndStandProfile> = {
  // 1. VORTEX R299
  'vortex-r299': {
    officialName: 'VORTEX R299',
    fontFamily: '"Arial Black", "Impact", "Segoe UI", sans-serif',
    italicSkew: -0.22,
    letterSpacingPx: 4,
    motif: 'speed-slash',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#E2E8F0',
    strokeHex: '#090D16',
    badgeAccentHex: '#F59E0B',
    emissiveIntensity: 0.22,
    parkedLeanDeg: 7.5,
    parkedSteerDeg: 11,
    standContactX: -0.355,
    standForwardRakeM: 0.045,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'forged-billet-taper',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'knurled-pad',
    bracketColorHex: '#2A313D',
    armColorHex: '#CBD5E1',
    footplateColorHex: '#1E242E',
    accentColorHex: '#D4A037',
    armMetalness: 0.9,
    armRoughness: 0.22,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 2. APEX 636 SPRINT
  'apex-636-sprint': {
    officialName: 'APEX 636 SPRINT',
    fontFamily: '"Trebuchet MS", "Arial Black", sans-serif',
    italicSkew: -0.26,
    letterSpacingPx: 3,
    motif: 'apex-chevron',
    textFillHex: '#F8FAFC',
    textHighlightHex: '#A7F3D0',
    strokeHex: '#051912',
    badgeAccentHex: '#10B981',
    emissiveIntensity: 0.24,
    parkedLeanDeg: 8.0,
    parkedSteerDeg: 12,
    standContactX: -0.34,
    standForwardRakeM: 0.042,
    standMountZ: 0.025,
    standMountY: 0.258,
    armStyle: 'tubular-race-strut',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'hexa-alloy',
    bracketColorHex: '#1B222C',
    armColorHex: '#252B36',
    footplateColorHex: '#0F172A',
    accentColorHex: '#10B981',
    armMetalness: 0.85,
    armRoughness: 0.26,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 3. KAZE 675 TRIPLE
  'kaze-675-triple': {
    officialName: 'KAZE 675 TRIPLE',
    fontFamily: '"Franklin Gothic Heavy", "Arial Narrow", sans-serif',
    italicSkew: -0.18,
    letterSpacingPx: 3.5,
    motif: 'tricolore-bar',
    textFillHex: '#F8FAFC',
    textHighlightHex: '#BAE6FD',
    strokeHex: '#0A1224',
    badgeAccentHex: '#F59E0B',
    emissiveIntensity: 0.22,
    parkedLeanDeg: 7.8,
    parkedSteerDeg: 12,
    standContactX: -0.345,
    standForwardRakeM: 0.04,
    standMountZ: 0.025,
    standMountY: 0.258,
    armStyle: 'truss-skeleton',
    bracketStyle: 'trellis-gusset',
    footplateStyle: 'claw-heel',
    bracketColorHex: '#64748B',
    armColorHex: '#94A3B8',
    footplateColorHex: '#1E293B',
    accentColorHex: '#2563EB',
    armMetalness: 0.88,
    armRoughness: 0.24,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 4. STRADA V2 890
  'strada-v2-890': {
    officialName: 'STRADA V2 890',
    fontFamily: '"Georgia", "Times New Roman", serif',
    italicSkew: -0.16,
    letterSpacingPx: 4,
    motif: 'tricolore-bar',
    textFillHex: '#FEF3C7',
    textHighlightHex: '#FFFFFF',
    strokeHex: '#240707',
    badgeAccentHex: '#D9A74A',
    emissiveIntensity: 0.18,
    parkedLeanDeg: 7.6,
    parkedSteerDeg: 11,
    standContactX: -0.35,
    standForwardRakeM: 0.044,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'tubular-race-strut',
    bracketStyle: 'trellis-gusset',
    footplateStyle: 'knurled-pad',
    bracketColorHex: '#B91C1C',
    armColorHex: '#232730',
    footplateColorHex: '#D9A74A',
    accentColorHex: '#DC2626',
    armMetalness: 0.82,
    armRoughness: 0.28,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 5. FURY 1000 FIGHTER
  'fury-1000-fighter': {
    officialName: 'FURY 1000 FIGHTER',
    fontFamily: '"Impact", "Arial Black", sans-serif',
    italicSkew: -0.24,
    letterSpacingPx: 3,
    motif: 'chamfer-plate',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#FDE68A',
    strokeHex: '#110D05',
    badgeAccentHex: '#D97706',
    emissiveIntensity: 0.24,
    parkedLeanDeg: 7.4,
    parkedSteerDeg: 13,
    standContactX: -0.36,
    standForwardRakeM: 0.045,
    standMountZ: 0.02,
    standMountY: 0.255,
    armStyle: 'forged-billet-taper',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'claw-heel',
    bracketColorHex: '#334155',
    armColorHex: '#1F242D',
    footplateColorHex: '#D97706',
    accentColorHex: '#F59E0B',
    armMetalness: 0.86,
    armRoughness: 0.3,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 6. BRUTALE V4 NAKED
  'brutale-v4-naked': {
    officialName: 'BRUTALE V4 NAKED',
    fontFamily: '"Arial Black", "Helvetica Neue", sans-serif',
    italicSkew: -0.2,
    letterSpacingPx: 3.5,
    motif: 'twin-rail',
    textFillHex: '#F8FAFC',
    textHighlightHex: '#FDE68A',
    strokeHex: '#12080A',
    badgeAccentHex: '#D4A037',
    emissiveIntensity: 0.22,
    parkedLeanDeg: 7.5,
    parkedSteerDeg: 13,
    standContactX: -0.36,
    standForwardRakeM: 0.045,
    standMountZ: 0.02,
    standMountY: 0.258,
    armStyle: 'truss-skeleton',
    bracketStyle: 'trellis-gusset',
    footplateStyle: 'hexa-alloy',
    bracketColorHex: '#B48A45',
    armColorHex: '#252932',
    footplateColorHex: '#DC2626',
    accentColorHex: '#D4A037',
    armMetalness: 0.88,
    armRoughness: 0.25,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 7. VENOM 1290 TORQUE
  'venom-1290-torque': {
    officialName: 'VENOM 1290 TORQUE',
    fontFamily: '"Impact", "Arial Black", sans-serif',
    italicSkew: -0.26,
    letterSpacingPx: 3,
    motif: 'speed-slash',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#FED7AA',
    strokeHex: '#180B04',
    badgeAccentHex: '#EA580C',
    emissiveIntensity: 0.26,
    parkedLeanDeg: 7.5,
    parkedSteerDeg: 14,
    standContactX: -0.365,
    standForwardRakeM: 0.048,
    standMountZ: 0.02,
    standMountY: 0.258,
    armStyle: 'sculpted-aero-fin',
    bracketStyle: 'trellis-gusset',
    footplateStyle: 'claw-heel',
    bracketColorHex: '#EA580C',
    armColorHex: '#181C24',
    footplateColorHex: '#EA580C',
    accentColorHex: '#FB923C',
    armMetalness: 0.84,
    armRoughness: 0.28,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 8. CORSA V4 STRADALE
  'corsa-v4-stradale': {
    officialName: 'CORSA V4 STRADALE',
    fontFamily: '"Segoe UI", "Arial Black", sans-serif',
    italicSkew: -0.22,
    letterSpacingPx: 3,
    motif: 'tricolore-bar',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#FDE047',
    strokeHex: '#1A0609',
    badgeAccentHex: '#F59E0B',
    emissiveIntensity: 0.24,
    parkedLeanDeg: 7.8,
    parkedSteerDeg: 11,
    standContactX: -0.355,
    standForwardRakeM: 0.045,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'carbon-blade',
    bracketStyle: 'monocoque-socket',
    footplateStyle: 'titanium-skid',
    bracketColorHex: '#1A1F28',
    armColorHex: '#1E242E',
    footplateColorHex: '#D8A63E',
    accentColorHex: '#DC2626',
    armMetalness: 0.65,
    armRoughness: 0.34,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 9. BAVARIA M1000 APEX
  'bavaria-m1000-apex': {
    officialName: 'BAVARIA M1000 APEX',
    fontFamily: '"Arial Black", "Segoe UI", sans-serif',
    italicSkew: -0.18,
    letterSpacingPx: 3,
    motif: 'tricolore-bar',
    textFillHex: '#0F172A',
    textHighlightHex: '#1D4ED8',
    strokeHex: '#FFFFFF',
    badgeAccentHex: '#1D4ED8',
    emissiveIntensity: 0.16,
    parkedLeanDeg: 7.6,
    parkedSteerDeg: 11,
    standContactX: -0.358,
    standForwardRakeM: 0.046,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'forged-billet-taper',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'hexa-alloy',
    bracketColorHex: '#475569',
    armColorHex: '#E2E8F0',
    footplateColorHex: '#1D4ED8',
    accentColorHex: '#E11D48',
    armMetalness: 0.94,
    armRoughness: 0.16,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 10. RAIJIN R1M FACTORY
  'raijin-r1m-factory': {
    officialName: 'RAIJIN R1M FACTORY',
    fontFamily: '"Impact", "Arial Black", sans-serif',
    italicSkew: -0.25,
    letterSpacingPx: 3,
    motif: 'apex-chevron',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#93C5FD',
    strokeHex: '#091124',
    badgeAccentHex: '#E2E8F0',
    emissiveIntensity: 0.26,
    parkedLeanDeg: 8.0,
    parkedSteerDeg: 12,
    standContactX: -0.352,
    standForwardRakeM: 0.044,
    standMountZ: 0.028,
    standMountY: 0.262,
    armStyle: 'sculpted-aero-fin',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'titanium-skid',
    bracketColorHex: '#1E293B',
    armColorHex: '#334155',
    footplateColorHex: '#D8A63E',
    accentColorHex: '#2563EB',
    armMetalness: 0.9,
    armRoughness: 0.2,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 11. SOLARIS RSV-X
  'solaris-rsv-x': {
    officialName: 'SOLARIS RSV-X',
    fontFamily: '"Arial Black", "Trebuchet MS", sans-serif',
    italicSkew: -0.22,
    letterSpacingPx: 4,
    motif: 'twin-rail',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#FDE68A',
    strokeHex: '#1C0A14',
    badgeAccentHex: '#F59E0B',
    emissiveIntensity: 0.24,
    parkedLeanDeg: 7.7,
    parkedSteerDeg: 11,
    standContactX: -0.355,
    standForwardRakeM: 0.045,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'forged-billet-taper',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'delta-wing-pad',
    bracketColorHex: '#94A3B8',
    armColorHex: '#CBD5E1',
    footplateColorHex: '#E11D48',
    accentColorHex: '#F59E0B',
    armMetalness: 0.92,
    armRoughness: 0.18,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 12. PHANTOM ZX-10RR
  'phantom-zx10rr': {
    officialName: 'PHANTOM ZX-10RR',
    fontFamily: '"Impact", "Arial Black", sans-serif',
    italicSkew: -0.27,
    letterSpacingPx: 3.5,
    motif: 'chamfer-plate',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#BEF264',
    strokeHex: '#0B1206',
    badgeAccentHex: '#84CC16',
    emissiveIntensity: 0.28,
    parkedLeanDeg: 7.8,
    parkedSteerDeg: 12,
    standContactX: -0.356,
    standForwardRakeM: 0.046,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'carbon-blade',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'hexa-alloy',
    bracketColorHex: '#1F2633',
    armColorHex: '#272E3B',
    footplateColorHex: '#65A30D',
    accentColorHex: '#84CC16',
    armMetalness: 0.72,
    armRoughness: 0.3,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 13. VALKYRIE 1000 SP
  'valkyrie-1000-sp': {
    officialName: 'VALKYRIE 1000 SP',
    fontFamily: '"Arial Black", "Segoe UI", sans-serif',
    italicSkew: -0.21,
    letterSpacingPx: 3.5,
    motif: 'speed-slash',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#FDE68A',
    strokeHex: '#0C1426',
    badgeAccentHex: '#D8A63E',
    emissiveIntensity: 0.24,
    parkedLeanDeg: 7.8,
    parkedSteerDeg: 11,
    standContactX: -0.356,
    standForwardRakeM: 0.046,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'forged-billet-taper',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'titanium-skid',
    bracketColorHex: '#9CA3AF',
    armColorHex: '#E2E8F0',
    footplateColorHex: '#D8A63E',
    accentColorHex: '#DC2626',
    armMetalness: 0.94,
    armRoughness: 0.16,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 14. MONZA 1199 EVO
  'monza-1199-evo': {
    officialName: 'MONZA 1199 EVO',
    fontFamily: '"Georgia", "Arial Black", serif',
    italicSkew: -0.18,
    letterSpacingPx: 3.5,
    motif: 'crown-crest',
    textFillHex: '#FEF3C7',
    textHighlightHex: '#FFFFFF',
    strokeHex: '#180507',
    badgeAccentHex: '#F59E0B',
    emissiveIntensity: 0.22,
    parkedLeanDeg: 7.8,
    parkedSteerDeg: 11,
    standContactX: -0.354,
    standForwardRakeM: 0.045,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'carbon-blade',
    bracketStyle: 'monocoque-socket',
    footplateStyle: 'titanium-skid',
    bracketColorHex: '#181C24',
    armColorHex: '#262B36',
    footplateColorHex: '#D4A037',
    accentColorHex: '#B91C1C',
    armMetalness: 0.78,
    armRoughness: 0.26,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 15. TEMPEST GT-1200
  'tempest-gt-1200': {
    officialName: 'TEMPEST GT-1200',
    fontFamily: '"Segoe UI", "Trebuchet MS", sans-serif',
    italicSkew: -0.16,
    letterSpacingPx: 4,
    motif: 'twin-rail',
    textFillHex: '#F8FAFC',
    textHighlightHex: '#99F6E4',
    strokeHex: '#041C1B',
    badgeAccentHex: '#14B8A6',
    emissiveIntensity: 0.2,
    parkedLeanDeg: 7.2,
    parkedSteerDeg: 10,
    standContactX: -0.375,
    standForwardRakeM: 0.05,
    standMountZ: 0.035,
    standMountY: 0.258,
    armStyle: 'forged-billet-taper',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'knurled-pad',
    bracketColorHex: '#334155',
    armColorHex: '#94A3B8',
    footplateColorHex: '#0F766E',
    accentColorHex: '#E2E8F0',
    armMetalness: 0.9,
    armRoughness: 0.2,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 16. FALCON 1340 GT-R
  'falcon-1340-gtr': {
    officialName: 'FALCON 1340 GT-R',
    fontFamily: '"Arial Black", "Impact", sans-serif',
    italicSkew: -0.24,
    letterSpacingPx: 3.5,
    motif: 'speed-slash',
    textFillHex: '#F8FAFC',
    textHighlightHex: '#FCD34D',
    strokeHex: '#09090B',
    badgeAccentHex: '#F59E0B',
    emissiveIntensity: 0.25,
    parkedLeanDeg: 7.2,
    parkedSteerDeg: 10,
    standContactX: -0.382,
    standForwardRakeM: 0.052,
    standMountZ: 0.035,
    standMountY: 0.258,
    armStyle: 'sculpted-aero-fin',
    bracketStyle: 'cnc-clevis',
    footplateStyle: 'delta-wing-pad',
    bracketColorHex: '#272E3B',
    armColorHex: '#3F4756',
    footplateColorHex: '#D4A037',
    accentColorHex: '#F59E0B',
    armMetalness: 0.88,
    armRoughness: 0.2,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 17. SPECTRE H2 CARBON
  'spectre-h2-carbon': {
    officialName: 'SPECTRE H2 CARBON',
    fontFamily: '"Impact", "Arial Black", sans-serif',
    italicSkew: -0.25,
    letterSpacingPx: 3.5,
    motif: 'chamfer-plate',
    textFillHex: '#ECFDF5',
    textHighlightHex: '#34D399',
    strokeHex: '#050A08',
    badgeAccentHex: '#10B981',
    emissiveIntensity: 0.34,
    parkedLeanDeg: 7.6,
    parkedSteerDeg: 11,
    standContactX: -0.365,
    standForwardRakeM: 0.048,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'carbon-blade',
    bracketStyle: 'trellis-gusset',
    footplateStyle: 'claw-heel',
    bracketColorHex: '#10B981',
    armColorHex: '#1E242E',
    footplateColorHex: '#10B981',
    accentColorHex: '#34D399',
    armMetalness: 0.72,
    armRoughness: 0.28,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 18. TITAN V4-R CORSE
  'titan-v4r-corse': {
    officialName: 'TITAN V4-R CORSE',
    fontFamily: '"Arial Black", "Segoe UI", sans-serif',
    italicSkew: -0.23,
    letterSpacingPx: 3.5,
    motif: 'apex-chevron',
    textFillHex: '#FFFFFF',
    textHighlightHex: '#FDE047',
    strokeHex: '#1A0408',
    badgeAccentHex: '#FBBF24',
    emissiveIntensity: 0.28,
    parkedLeanDeg: 8.2,
    parkedSteerDeg: 12,
    standContactX: -0.358,
    standForwardRakeM: 0.046,
    standMountZ: 0.03,
    standMountY: 0.262,
    armStyle: 'truss-skeleton',
    bracketStyle: 'monocoque-socket',
    footplateStyle: 'titanium-skid',
    bracketColorHex: '#161A22',
    armColorHex: '#EAB308',
    footplateColorHex: '#E11D48',
    accentColorHex: '#FBBF24',
    armMetalness: 0.92,
    armRoughness: 0.18,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 19. HYPERION X-ONE
  'hyperion-x-one': {
    officialName: 'HYPERION X-ONE',
    fontFamily: '"Trebuchet MS", "Arial Black", sans-serif',
    italicSkew: -0.22,
    letterSpacingPx: 4.5,
    motif: 'twin-rail',
    textFillHex: '#0F172A',
    textHighlightHex: '#06B6D4',
    strokeHex: '#F8FAFC',
    badgeAccentHex: '#06B6D4',
    emissiveIntensity: 0.36,
    parkedLeanDeg: 7.8,
    parkedSteerDeg: 11,
    standContactX: -0.362,
    standForwardRakeM: 0.048,
    standMountZ: 0.03,
    standMountY: 0.26,
    armStyle: 'sculpted-aero-fin',
    bracketStyle: 'monocoque-socket',
    footplateStyle: 'delta-wing-pad',
    bracketColorHex: '#1E293B',
    armColorHex: '#CBD5E1',
    footplateColorHex: '#06B6D4',
    accentColorHex: '#38BDF8',
    armMetalness: 0.94,
    armRoughness: 0.14,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 20. KESTREL H2R APEX
  'kestrel-h2r-apex': {
    officialName: 'KESTREL H2R APEX',
    fontFamily: '"Impact", "Arial Black", sans-serif',
    italicSkew: -0.26,
    letterSpacingPx: 3.5,
    motif: 'crown-crest',
    textFillHex: '#F8FAFC',
    textHighlightHex: '#FDA4AF',
    strokeHex: '#0A080C',
    badgeAccentHex: '#E11D48',
    emissiveIntensity: 0.34,
    parkedLeanDeg: 8.0,
    parkedSteerDeg: 12,
    standContactX: -0.368,
    standForwardRakeM: 0.05,
    standMountZ: 0.032,
    standMountY: 0.262,
    armStyle: 'carbon-blade',
    bracketStyle: 'trellis-gusset',
    footplateStyle: 'claw-heel',
    bracketColorHex: '#E11D48',
    armColorHex: '#1E242E',
    footplateColorHex: '#D4A037',
    accentColorHex: '#E11D48',
    armMetalness: 0.85,
    armRoughness: 0.22,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: false,
  },

  // 21. APEX PHANTOM X-600 (Electric Blue – Black – Platinum)
  'apex-phantom-x600': {
    officialName: 'APEX PHANTOM X-600',
    fontFamily: '"Arial Black", "Impact", sans-serif',
    italicSkew: -0.25,
    letterSpacingPx: 3.5,
    motif: 'cyber-neon',
    textFillHex: '#E8F4FF',
    textHighlightHex: '#FFFFFF',
    strokeHex: '#040914',
    badgeAccentHex: '#0EA5E9',
    emissiveIntensity: 1.65,
    parkedLeanDeg: 7.6,
    parkedSteerDeg: 11,
    standContactX: -0.36,
    standForwardRakeM: 0.048,
    standMountZ: 0.02,
    standMountY: 0.258,
    armStyle: 'futuristic-vector-strut',
    bracketStyle: 'servo-actuator',
    footplateStyle: 'plasma-emitter-pad',
    bracketColorHex: '#0F172A',
    armColorHex: '#111827',
    footplateColorHex: '#0D6EFD',
    accentColorHex: '#0EA5E9',
    armMetalness: 0.9,
    armRoughness: 0.18,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: true,
  },

  // 22. TITAN AERO X-800 (Aerospace Titanium Silver – Racing Red – Chrome)
  'titan-aero-x800': {
    officialName: 'TITAN AERO X-800',
    fontFamily: '"Impact", "Arial Black", sans-serif',
    italicSkew: -0.25,
    letterSpacingPx: 3.5,
    motif: 'cyber-neon',
    textFillHex: '#F8FAFC',
    textHighlightHex: '#FFFFFF',
    strokeHex: '#11060B',
    badgeAccentHex: '#FF2442',
    emissiveIntensity: 1.65,
    parkedLeanDeg: 7.8,
    parkedSteerDeg: 11,
    standContactX: -0.366,
    standForwardRakeM: 0.05,
    standMountZ: 0.02,
    standMountY: 0.258,
    armStyle: 'futuristic-vector-strut',
    bracketStyle: 'servo-actuator',
    footplateStyle: 'plasma-emitter-pad',
    bracketColorHex: '#E11D48',
    armColorHex: '#CBD5E1',
    footplateColorHex: '#1C2430',
    accentColorHex: '#FF2442',
    armMetalness: 0.94,
    armRoughness: 0.14,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: true,
  },

  // 23. KESTREL OMEGA X-1000 (Obsidian Black – 24K Gold – Electric Violet Flagship)
  'kestrel-omega-x1000': {
    officialName: 'KESTREL OMEGA X-1000',
    fontFamily: '"Arial Black", "Georgia", sans-serif',
    italicSkew: -0.24,
    letterSpacingPx: 3,
    motif: 'crown-crest',
    textFillHex: '#F7D26A',
    textHighlightHex: '#FFFBEB',
    strokeHex: '#080512',
    badgeAccentHex: '#A855F7',
    emissiveIntensity: 1.85,
    parkedLeanDeg: 8.0,
    parkedSteerDeg: 11,
    standContactX: -0.37,
    standForwardRakeM: 0.052,
    standMountZ: 0.02,
    standMountY: 0.258,
    armStyle: 'futuristic-vector-strut',
    bracketStyle: 'servo-actuator',
    footplateStyle: 'plasma-emitter-pad',
    bracketColorHex: '#090B12',
    armColorHex: '#141722',
    footplateColorHex: '#E5BC4B',
    accentColorHex: '#A855F7',
    armMetalness: 0.92,
    armRoughness: 0.16,
    hasSpringDetent: true,
    hasKillSwitchSensor: true,
    hasNeonAccent: true,
  },
};

export function getBikeBrandingAndStandProfile(
  spec: MotorcycleSpec,
): BikeBrandingAndStandProfile {
  return (
    BIKE_BRANDING_STAND_PROFILES[spec.id] ?? {
      ...BIKE_BRANDING_STAND_PROFILES['vortex-r299'],
      officialName: spec.model,
    }
  );
}

// ---------------------------------------------------------------------------
// HIGH-DPI PROCEDURAL FACTORY WORDMARK / DECAL TEXTURE GENERATOR
// ---------------------------------------------------------------------------

const MAX_BRAND_DECAL_CACHE = 80;
const brandDecalCache = new Map<
  string,
  { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture | null }
>();

function createBrandDecalTexture(params: {
  text: string;
  profile: BikeBrandingAndStandProfile;
  livery: BikeLivery;
  variant: 'primary-fairing' | 'tail-crest' | 'tank-crown';
  customization?: BikeCustomization;
}): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture | null } {
  const { text, profile, variant } = params;
  const cacheKey = `${text}_${variant}_${profile.badgeAccentHex}_${profile.textFillHex}_${profile.emissiveIntensity.toFixed(2)}`;
  const cached = brandDecalCache.get(cacheKey);
  if (cached) {
    brandDecalCache.delete(cacheKey);
    brandDecalCache.set(cacheKey, cached);
    return cached;
  }

  const width = variant === 'primary-fairing' ? 1024 : 512;
  const height = variant === 'primary-fairing' ? 224 : 160;
  const outW = width >> 1;
  const outH = height >> 1;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.scale(0.5, 0.5);

  const isLuxuryGlowing = profile.emissiveIntensity > 0.35;
  const emissiveCanvas = isLuxuryGlowing ? document.createElement('canvas') : null;
  if (emissiveCanvas) {
    emissiveCanvas.width = outW;
    emissiveCanvas.height = outH;
  }
  const eCtx = emissiveCanvas?.getContext('2d') ?? null;
  if (eCtx) eCtx.scale(0.5, 0.5);

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    if (eCtx) {
      eCtx.fillStyle = '#000000';
      eCtx.fillRect(0, 0, width, height);
    }
    const padX = variant === 'primary-fairing' ? 68 : 34;

    // Optional subtle translucent metallic/carbon back-stripe (never a clunky box!)
    if (variant === 'primary-fairing') {
      if (profile.motif === 'tricolore-bar') {
        ctx.fillStyle = profile.badgeAccentHex;
        ctx.fillRect(padX, height * 0.78, width - padX * 2, 7);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(padX + 40, height * 0.83, width - padX * 2 - 120, 4);
      } else if (profile.motif === 'speed-slash') {
        ctx.save();
        ctx.fillStyle = profile.badgeAccentHex;
        ctx.beginPath();
        ctx.moveTo(padX, height * 0.76);
        ctx.lineTo(width - padX - 24, height * 0.76);
        ctx.lineTo(width - padX - 44, height * 0.84);
        ctx.lineTo(padX - 18, height * 0.84);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (profile.motif === 'chamfer-plate') {
        ctx.save();
        ctx.fillStyle = 'rgba(10, 14, 22, 0.56)';
        ctx.strokeStyle = profile.badgeAccentHex;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(padX + 18, 22);
        ctx.lineTo(width - padX, 22);
        ctx.lineTo(width - padX - 28, height - 22);
        ctx.lineTo(padX - 10, height - 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (profile.motif === 'twin-rail') {
        ctx.fillStyle = profile.badgeAccentHex;
        ctx.fillRect(padX + 12, 26, width - padX * 2 - 24, 5);
        ctx.fillRect(padX - 6, height - 30, width - padX * 2 - 12, 5);
      } else if (profile.motif === 'apex-chevron') {
        ctx.save();
        ctx.fillStyle = profile.badgeAccentHex;
        ctx.beginPath();
        ctx.moveTo(padX - 12, height * 0.5);
        ctx.lineTo(padX + 26, height * 0.24);
        ctx.lineTo(padX + 44, height * 0.24);
        ctx.lineTo(padX + 8, height * 0.5);
        ctx.lineTo(padX + 44, height * 0.76);
        ctx.lineTo(padX + 26, height * 0.76);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (profile.motif === 'cyber-neon' || profile.motif === 'crown-crest') {
        const isCrown = profile.motif === 'crown-crest';
        const drawFramePath = (targetCtx: CanvasRenderingContext2D) => {
          targetCtx.beginPath();
          targetCtx.moveTo(padX + 24, 22);
          targetCtx.lineTo(width - padX + 8, 22);
          targetCtx.lineTo(width - padX - 24, height - 22);
          targetCtx.lineTo(padX - 12, height - 22);
          targetCtx.closePath();
        };

        // Deep brushed carbon badge backing
        ctx.save();
        drawFramePath(ctx);
        const plateGrad = ctx.createLinearGradient(0, 22, 0, height - 22);
        plateGrad.addColorStop(0, 'rgba(7, 10, 18, 0.82)');
        plateGrad.addColorStop(0.5, 'rgba(14, 19, 32, 0.74)');
        plateGrad.addColorStop(1, 'rgba(5, 7, 14, 0.86)');
        ctx.fillStyle = plateGrad;
        ctx.fill();

        // Outer neon chamfer stroke
        ctx.strokeStyle = profile.badgeAccentHex;
        ctx.lineWidth = 4.5;
        ctx.stroke();

        // Inner fine platinum/gold metallic hairline bezel
        ctx.strokeStyle = isCrown ? '#E5BC4B' : 'rgba(226, 238, 252, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(padX + 32, 30);
        ctx.lineTo(width - padX - 4, 30);
        ctx.lineTo(width - padX - 32, height - 30);
        ctx.lineTo(padX - 2, height - 30);
        ctx.closePath();
        ctx.stroke();

        // Twin racing underline rail
        ctx.fillStyle = isCrown ? '#E5BC4B' : profile.badgeAccentHex;
        ctx.fillRect(padX + 12, height - 37, width - padX * 2 - 40, 3.5);
        ctx.restore();

        if (eCtx) {
          eCtx.save();
          drawFramePath(eCtx);
          eCtx.strokeStyle = '#FFFFFF';
          eCtx.lineWidth = 4;
          eCtx.stroke();
          eCtx.fillStyle = '#D8D8D8';
          eCtx.fillRect(padX + 12, height - 37, width - padX * 2 - 40, 3.5);
          eCtx.restore();
        }
      }
    } else if (variant === 'tank-crown') {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
      ctx.strokeStyle = profile.badgeAccentHex;
      ctx.lineWidth = 3;
      ctx.fillRect(28, 22, width - 56, height - 44);
      ctx.strokeRect(28, 22, width - 56, height - 44);
      ctx.restore();
      if (eCtx) {
        eCtx.strokeStyle = '#E0E0E0';
        eCtx.lineWidth = 3;
        eCtx.strokeRect(28, 22, width - 56, height - 44);
      }
    } else {
      // tail-crest minimal sleek underline
      ctx.fillStyle = profile.badgeAccentHex;
      ctx.fillRect(34, height * 0.76, width - 68, 6);
      if (eCtx) {
        eCtx.fillStyle = '#D0D0D0';
        eCtx.fillRect(34, height * 0.76, width - 68, 6);
      }
    }

    // Auto-fit crisp bold lettering across canvas width with zero clipping
    const maxTextWidth = width - padX * 2 - 18;
    let fontSize = variant === 'primary-fairing' ? 92 : variant === 'tank-crown' ? 44 : 50;
    ctx.font = `900 ${fontSize}px ${profile.fontFamily}`;
    while (ctx.measureText(text).width > maxTextWidth && fontSize > 22) {
      fontSize -= 2;
      ctx.font = `900 ${fontSize}px ${profile.fontFamily}`;
    }

    ctx.save();
    ctx.translate(width * 0.5, height * (variant === 'primary-fairing' ? 0.49 : 0.46));
    ctx.transform(1, 0, profile.italicSkew, 1, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp dark border / backing shadow for unmistakable contrast on any paint
    ctx.lineJoin = 'round';
    ctx.lineWidth = variant === 'primary-fairing' ? 13 : 8;
    ctx.strokeStyle = profile.strokeHex;
    ctx.strokeText(text, 0, 2);

    // 4-stop metallic luxury gradient across typography
    const grad = ctx.createLinearGradient(0, -fontSize * 0.55, 0, fontSize * 0.55);
    grad.addColorStop(0, profile.textHighlightHex);
    grad.addColorStop(0.42, profile.textFillHex);
    grad.addColorStop(0.62, profile.textHighlightHex);
    grad.addColorStop(1, profile.textFillHex);
    ctx.fillStyle = grad;
    ctx.fillText(text, 0, 0);

    // Subtle specular top glint edge
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
    ctx.strokeText(text, 0, -1);
    ctx.restore();

    if (eCtx) {
      eCtx.save();
      eCtx.font = `900 ${fontSize}px ${profile.fontFamily}`;
      eCtx.translate(width * 0.5, height * (variant === 'primary-fairing' ? 0.49 : 0.46));
      eCtx.transform(1, 0, profile.italicSkew, 1, 0, 0);
      eCtx.textAlign = 'center';
      eCtx.textBaseline = 'middle';
      eCtx.fillStyle = profile.motif === 'crown-crest' ? '#E8E8E8' : '#C8C8C8';
      eCtx.fillText(text, 0, 0);
      eCtx.restore();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.userData.__cachedSharedTex = true;
  map.needsUpdate = true;

  let emissiveMap: THREE.CanvasTexture | null = null;
  if (emissiveCanvas) {
    emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = 4;
    emissiveMap.userData.__cachedSharedTex = true;
    emissiveMap.needsUpdate = true;
  }

  const entry = { map, emissiveMap };
  if (brandDecalCache.size >= MAX_BRAND_DECAL_CACHE) {
    const oldestKey = brandDecalCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldest = brandDecalCache.get(oldestKey);
      brandDecalCache.delete(oldestKey);
      if (oldest) {
        oldest.map.dispose();
        oldest.emissiveMap?.dispose();
      }
    }
  }
  brandDecalCache.set(cacheKey, entry);

  return entry;
}

function createCurvedDecalGeometry(
  uSteps: number,
  vSteps: number,
  evalPoint: (u: number, v: number, target: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const cols = uSteps + 1;

  for (let iv = 0; iv <= vSteps; iv += 1) {
    const v = iv / vSteps;
    for (let iu = 0; iu <= uSteps; iu += 1) {
      const u = iu / uSteps;
      evalPoint(u, v, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  // Matches MotorcycleGeometryBuilder createParametricShell(..., flipWinding = true)
  // Normal = (dP/du) x (dP/dv), strictly OUTWARD when u=left->right & v=bottom->top!
  for (let iv = 0; iv < vSteps; iv += 1) {
    for (let iu = 0; iu < uSteps; iu += 1) {
      const a = iv * cols + iu;
      const b = (iv + 1) * cols + iu;
      const c = (iv + 1) * cols + iu + 1;
      const d = iv * cols + iu + 1;
      indices.push(a, d, b);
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

function buildDecalMaterial(
  tex: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture | null },
  profile: BikeBrandingAndStandProfile,
  emissiveMult = 1.0,
): THREE.MeshStandardMaterial {
  const isGlowing = profile.emissiveIntensity > 0.35;
  const matParams: THREE.MeshStandardMaterialParameters = {
    map: tex.map,
    transparent: true,
    alphaTest: 0.06,
    roughness: isGlowing ? 0.16 : 0.2,
    metalness: isGlowing ? 0.35 : 0.62,
    emissive: new THREE.Color(profile.badgeAccentHex),
    emissiveIntensity: isGlowing
      ? profile.emissiveIntensity * emissiveMult
      : profile.emissiveIntensity * 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    depthWrite: false,
  };
  if (tex.emissiveMap) {
    matParams.emissiveMap = tex.emissiveMap;
  }
  return new THREE.MeshStandardMaterial(matParams);
}

// ---------------------------------------------------------------------------
// PARAMETRIC BODYWORK BRANDING ATTACHMENT (ALL 23 MOTORCYCLES)
// ---------------------------------------------------------------------------

function attachCurvedBrandingDecals(
  parts: BuiltMotorcycleParts,
  spec: MotorcycleSpec,
  livery: BikeLivery,
  profile: BikeBrandingAndStandProfile,
  customization?: BikeCustomization,
): THREE.Group {
  const brandingGroup = new THREE.Group();
  brandingGroup.name = `FactoryBranding_${spec.id}`;
  const design = spec.design;

  const primaryTex = createBrandDecalTexture({
    text: spec.model,
    profile,
    livery,
    variant: 'primary-fairing',
    customization,
  });
  const tailTex = createBrandDecalTexture({
    text: spec.model,
    profile,
    livery,
    variant: 'tail-crest',
    customization,
  });
  const tankTex = createBrandDecalTexture({
    text: spec.model,
    profile,
    livery,
    variant: 'tank-crown',
    customization,
  });

  const primaryDecalMat = buildDecalMaterial(primaryTex, profile, 1.0);
  const tailDecalMat = buildDecalMaterial(tailTex, profile, 0.85);
  const tankDecalMat = buildDecalMaterial(tankTex, profile, 0.75);

  const halfWheelbase = design.wheelbaseM * 0.5;
  const frontZ = -halfWheelbase;
  const rearZ = halfWheelbase;
  const steeringHeadZ = frontZ + 0.285;
  const pivotZ = rearZ - 0.5;

  if (spec.isFlyingBike) {
    // =========================================================================
    // 3 PREMIUM FLYING SUPERBIKES: BESPOKE ANGLED ARMOR & TAIL BRANDING
    // =========================================================================
    const isTitan = spec.id === 'titan-aero-x800';
    const isOmega = spec.id === 'kestrel-omega-x1000';

    [-1, 1].forEach((side) => {
      // 1. Primary Upper Nose / Tank Shoulder Metallic Plaque (clear of LEDs, turbines & gills!)
      const zStart = isOmega ? -0.47 : -0.49;
      const zEnd = isOmega ? -0.05 : -0.06;
      const yBaseStart = isTitan ? 0.825 : 0.815;
      const yBaseEnd = isTitan ? 0.885 : 0.875;
      const bandH = 0.088;

      const geoSide = createCurvedDecalGeometry(16, 4, (u, v, out) => {
        // Left side (-1): u=0 is Front (-Z) -> u=1 is Rear (+Z)
        // Right side (+1): u=0 is Rear (+Z) -> u=1 is Front (-Z) (strictly Left-to-Right!)
        const zParam = side < 0 ? u : 1 - u;
        const z = THREE.MathUtils.lerp(zStart, zEnd, zParam);
        const yCenter = THREE.MathUtils.lerp(yBaseStart, yBaseEnd, zParam);
        const y = yCenter + (v - 0.5) * bandH;
        // Contour matches exact upperNoseBlueGeo / silverHornNoseGeo / goldTankCrownGeo outer plane
        const archBulge = Math.sin(zParam * Math.PI) * 0.018;
        const slopeX = (0.9 - y) * 0.24;
        const xAbs = (isTitan ? 0.214 : isOmega ? 0.206 : 0.21) + archBulge + slopeX;
        out.set(side * xAbs, y, z);
      });
      const sideMesh = new THREE.Mesh(geoSide, primaryDecalMat);
      sideMesh.name = `PrimaryBranding_${side < 0 ? 'L' : 'R'}`;
      sideMesh.renderOrder = 3;
      brandingGroup.add(sideMesh);

      // 2. Secondary Tail Side Cowl Badge (clear of thruster pods & wing roots)
      const tailZStart = 0.36;
      const tailZEnd = 0.69;
      const tailYStart = design.seatHeightM + 0.035;
      const tailYEnd = design.seatHeightM + 0.135;
      const tailBandH = 0.064;

      const geoTail = createCurvedDecalGeometry(12, 3, (u, v, out) => {
        const zParam = side < 0 ? u : 1 - u;
        const z = THREE.MathUtils.lerp(tailZStart, tailZEnd, zParam);
        const yCenter = THREE.MathUtils.lerp(tailYStart, tailYEnd, zParam);
        const y = yCenter + (v - 0.5) * tailBandH;
        const xBase = isOmega ? 0.156 : isTitan ? 0.162 : 0.154;
        const xAbs = xBase - zParam * 0.022 + Math.sin(zParam * Math.PI) * 0.012;
        out.set(side * xAbs, y, z);
      });
      const tailMesh = new THREE.Mesh(geoTail, tailDecalMat);
      tailMesh.name = `TailBranding_${side < 0 ? 'L' : 'R'}`;
      tailMesh.renderOrder = 3;
      brandingGroup.add(tailMesh);
    });

    // 3. Top Canopy / Tank Spine Crest (visible in Cockpit & Hero-Above views)
    const spineGeo = createCurvedDecalGeometry(8, 6, (u, v, out) => {
      // u: left (-X) -> right (+X), v: rear (+Z) -> front (-Z)
      const x = THREE.MathUtils.lerp(-0.088, 0.088, u);
      const z = THREE.MathUtils.lerp(-0.02, -0.21, v);
      const y = 1.004 - Math.abs(x) * 0.12 - v * 0.018;
      out.set(x, y, z);
    });
    const spineMesh = new THREE.Mesh(spineGeo, tankDecalMat);
    spineMesh.name = 'TankCrownBranding';
    spineMesh.renderOrder = 3;
    brandingGroup.add(spineMesh);
  } else {
    // =========================================================================
    // 20 STANDARD MOTORCYCLES: PARAMETRIC SURFACE-CONFORMING CURVED DECALS
    // =========================================================================
    const style: FairingStyle = design.fairing;
    const isNaked = style === 'naked-shroud';
    const isRetro = style === 'retro-halfcowl';
    const isHyper = style === 'teardrop-hyper' || style === 'sculpted-gt';
    const isStealth = style === 'stealth-faceted' || style === 'split-winglet';
    const maxFairingW = isHyper ? 0.255 : isStealth ? 0.238 : 0.222;

    [-1, 1].forEach((side) => {
      if (isNaked) {
        // Naked streetfighters: hug the exact 3D radiator shroud curvature (lines 810-825)
        const geoShroud = createCurvedDecalGeometry(14, 4, (u, v, out) => {
          const vShroud = THREE.MathUtils.lerp(0.10, 0.90, side < 0 ? u : 1 - u);
          const uShroud = THREE.MathUtils.lerp(0.28, 0.72, v);
          const z = THREE.MathUtils.lerp(
            steeringHeadZ + 0.01 + uShroud * 0.04,
            steeringHeadZ + 0.34 - uShroud * 0.04,
            vShroud,
          );
          const y = THREE.MathUtils.lerp(0.50 + vShroud * 0.06, 0.84 - vShroud * 0.04, uShroud);
          const flare = Math.sin(vShroud * Math.PI) * 0.042 + (1 - vShroud) * 0.025;
          const x = side * (0.165 + uShroud * 0.032 + flare + 0.008);
          out.set(x, y, z);
        });
        const shroudMesh = new THREE.Mesh(geoShroud, primaryDecalMat);
        shroudMesh.name = `PrimaryBranding_${side < 0 ? 'L' : 'R'}`;
        shroudMesh.renderOrder = 3;
        brandingGroup.add(shroudMesh);
      } else if (isRetro) {
        // Retro half-cowl: sleek sculpted lettering hugging upper half-cowl & fuel tank cheek
        const zStart = steeringHeadZ + 0.02;
        const zEnd = 0.08;
        const geoRetro = createCurvedDecalGeometry(14, 4, (u, v, out) => {
          const t = side < 0 ? u : 1 - u;
          const z = THREE.MathUtils.lerp(zStart, zEnd, t);
          const yCenter = THREE.MathUtils.lerp(0.765, 0.815, t);
          const y = yCenter + (v - 0.5) * 0.084;
          const wCurve =
            Math.sin(t * Math.PI) * 0.028 +
            THREE.MathUtils.lerp(maxFairingW * 0.96, 0.212 * design.tankWidthScale, t);
          out.set(side * (wCurve + 0.008), y, z);
        });
        const retroMesh = new THREE.Mesh(geoRetro, primaryDecalMat);
        retroMesh.name = `PrimaryBranding_${side < 0 ? 'L' : 'R'}`;
        retroMesh.renderOrder = 3;
        brandingGroup.add(retroMesh);
      } else {
        // Full-faired Sport / Superbike / Hyperbike: hugs exact sculpted sidePanel parametric shell!
        const zA = steeringHeadZ - 0.02;
        const zB = pivotZ + 0.02;
        // Shift slightly below any shark-endurance gills or front winglets, cleanly centered in broad flank
        const uYMin = style === 'shark-endurance' ? 0.24 : 0.34;
        const uYMax = style === 'shark-endurance' ? 0.44 : 0.56;
        const vZMin = 0.16;
        const vZMax = 0.92;

        const geoFairing = createCurvedDecalGeometry(16, 4, (u, v, out) => {
          const vFairing = THREE.MathUtils.lerp(vZMin, vZMax, side < 0 ? u : 1 - u);
          const uFairing = THREE.MathUtils.lerp(uYMin, uYMax, v);
          const z = THREE.MathUtils.lerp(zA, zB, vFairing);
          const yLow = THREE.MathUtils.lerp(0.32, 0.36, vFairing);
          const yHigh = THREE.MathUtils.lerp(0.84, 0.74, vFairing);
          const y = THREE.MathUtils.lerp(yLow, yHigh, uFairing);
          const profileBulge = Math.sin(vFairing * Math.PI * 0.85 + 0.2) * 0.025;
          const x =
            side *
            (maxFairingW *
              THREE.MathUtils.lerp(0.86, 0.97, Math.sin(uFairing * Math.PI)) *
              THREE.MathUtils.lerp(1.0, 0.82, vFairing) +
              profileBulge +
              0.011);
          out.set(x, y, z);
        });
        const fairingMesh = new THREE.Mesh(geoFairing, primaryDecalMat);
        fairingMesh.name = `PrimaryBranding_${side < 0 ? 'L' : 'R'}`;
        fairingMesh.renderOrder = 3;
        brandingGroup.add(fairingMesh);
      }

      // Secondary Rear Tail Side Crest (clean on every standard bike, hugging tail cowl contour)
      const tailTipZ =
        design.tail === 'stubby-fighter'
          ? rearZ + 0.1
          : rearZ + 0.29 * design.tailLengthScale;
      const tZStart = 0.42;
      const tZEnd = Math.max(tZStart + 0.24, tailTipZ - 0.14);
      const tYStart = design.seatHeightM + 0.01;
      const tYEnd = design.seatHeightM + (design.tail === 'stubby-fighter' ? 0.075 : 0.095);

      const geoTail = createCurvedDecalGeometry(12, 3, (u, v, out) => {
        const t = side < 0 ? u : 1 - u;
        const z = THREE.MathUtils.lerp(tZStart, tZEnd, t);
        const yCenter = THREE.MathUtils.lerp(tYStart, tYEnd, t);
        const y = yCenter + (v - 0.5) * 0.056;
        const hw = THREE.MathUtils.lerp(0.142, 0.095, t);
        out.set(side * (hw + 0.008), y, z);
      });
      const tailMesh = new THREE.Mesh(geoTail, tailDecalMat);
      tailMesh.name = `TailBranding_${side < 0 ? 'L' : 'R'}`;
      tailMesh.renderOrder = 3;
      brandingGroup.add(tailMesh);
    });

    // Top Fuel Tank Airbox Crest (centered cleanly ahead of fuel cap for Cockpit / Top view)
    const humpBoost =
      design.tank === 'endurance-hump'
        ? 0.055
        : design.tank === 'muscular-naked'
          ? 0.045
          : design.tank === 'compact-track'
            ? -0.02
            : 0.0;
    const spineZBack = steeringHeadZ + 0.14;
    const spineZFront = steeringHeadZ + 0.025;
    const tankCrownGeo = createCurvedDecalGeometry(8, 6, (u, v, out) => {
      const x = THREE.MathUtils.lerp(-0.068, 0.068, u);
      const z = THREE.MathUtils.lerp(spineZBack, spineZFront, v);
      const yBase = THREE.MathUtils.lerp(1.01 + humpBoost * 0.78, 0.94 + humpBoost * 0.25, v);
      const y = yBase + 0.008 - Math.abs(x) * 0.14;
      out.set(x, y, z);
    });
    const tankCrownMesh = new THREE.Mesh(tankCrownGeo, tankDecalMat);
    tankCrownMesh.name = 'TankCrownBranding';
    tankCrownMesh.renderOrder = 3;
    brandingGroup.add(tankCrownMesh);
  }

  parts.bikeBody.add(brandingGroup);
  return brandingGroup;
}

// ---------------------------------------------------------------------------
// BESPOKE SINGLE-SIDE MOTORCYCLE STAND BUILDER (ALL 23 MOTORCYCLES)
// ---------------------------------------------------------------------------

function buildCustomSideStand(
  parts: BuiltMotorcycleParts,
  spec: MotorcycleSpec,
  profile: BikeBrandingAndStandProfile,
): SideStandAnimHandle {
  const k = parts.kinematics;
  const leanRad = THREE.MathUtils.degToRad(profile.parkedLeanDeg);
  const cosPhi = Math.cos(leanRad);
  const sinPhi = Math.sin(leanRad);

  // Match MotorcycleModels.applyPhysicsTransform exact leanPivotY formula (with upright rearRadius)
  const rearHalfW = k.rearTireHalfWidth;
  const rimRadius = k.rearRadius * 0.69;
  const sidewallH = k.rearRadius - rimRadius;
  let rearEffR = k.rearRadius * cosPhi;
  for (let i = 1; i <= 10; i += 1) {
    const a = (i / 10) * (Math.PI * 0.5);
    const x = Math.sin(a) * rearHalfW;
    const r = rimRadius - 0.008 + Math.pow(Math.cos(a), 0.72) * (sidewallH + 0.008);
    const drop = r * cosPhi + x * sinPhi;
    if (drop > rearEffR) rearEffR = drop;
  }
  const leanPivotY = Math.max(0, rearEffR - k.rearRadius * cosPhi);

  // Desired world contact on turntable Y = 0.000
  const worldTargetContact = new THREE.Vector3(
    profile.standContactX,
    0,
    profile.standMountZ - profile.standForwardRakeM,
  );

  // Invert leanPivot transform (with pitch=0, rearComp=0):
  // (xB, yB) = Rz(-leanRad) * (xW, yW - leanPivotY)
  const dxW = worldTargetContact.x;
  const dyW = worldTargetContact.y - leanPivotY;
  const xFootBottomLocal = dxW * cosPhi + dyW * sinPhi;
  const yFootBottomLocal = -dxW * sinPhi + dyW * cosPhi;
  const zFootBottomLocal = worldTargetContact.z;

  // Bracket bolted onto lower-left chassis frame rail
  const xMount = -0.15;
  const yMount = profile.standMountY;
  const zMount = profile.standMountZ;

  // 1. Frame Mounting Bracket (stationary on bikeBody)
  const bracketMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.bracketColorHex),
    metalness: 0.88,
    roughness: 0.24,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.armColorHex),
    metalness: profile.armMetalness,
    roughness: profile.armRoughness,
  });
  const footMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.footplateColorHex),
    metalness: 0.86,
    roughness: 0.28,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.accentColorHex),
    metalness: 0.78,
    roughness: 0.22,
    emissive: new THREE.Color(profile.hasNeonAccent ? profile.accentColorHex : '#000000'),
    emissiveIntensity: profile.hasNeonAccent ? 2.4 : 0,
  });
  const rubberPadMat = new THREE.MeshStandardMaterial({
    color: 0x0f1218,
    metalness: 0.08,
    roughness: 0.88,
  });
  const emissiveMats: THREE.MeshStandardMaterial[] = [];
  if (profile.hasNeonAccent) {
    emissiveMats.push(accentMat);
  }

  const bracketGroup = new THREE.Group();
  bracketGroup.name = `SideStandBracket_${spec.id}`;
  bracketGroup.position.set(xMount, yMount, zMount);

  if (profile.bracketStyle === 'cnc-clevis') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.056, 0.062), bracketMat);
    plate.position.set(0.018, 0.015, 0);
    bracketGroup.add(plate);
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.044, 10),
      accentMat,
    );
    bolt.rotation.z = Math.PI / 2;
    bracketGroup.add(bolt);
  } else if (profile.bracketStyle === 'trellis-gusset') {
    const gusset = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 0.052, 8),
      bracketMat,
    );
    gusset.rotation.z = Math.PI / 2;
    gusset.position.set(0.014, 0.012, 0);
    bracketGroup.add(gusset);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.058, 0.022), bracketMat);
    strut.position.set(0.02, 0.026, -0.018);
    bracketGroup.add(strut);
  } else if (profile.bracketStyle === 'monocoque-socket') {
    const pod = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 12, 10),
      bracketMat,
    );
    pod.scale.set(0.7, 1.0, 1.35);
    pod.position.set(0.014, 0.012, 0);
    bracketGroup.add(pod);
  } else {
    // servo-actuator (for the 3 flying superbikes)
    const servoBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.026, 0.052, 14),
      bracketMat,
    );
    servoBody.rotation.z = Math.PI / 2;
    servoBody.position.set(0.012, 0.008, 0);
    bracketGroup.add(servoBody);

    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 8, 18), accentMat);
    haloRing.rotation.y = Math.PI / 2;
    haloRing.position.set(-0.015, 0.008, 0);
    bracketGroup.add(haloRing);
  }

  // Optional kill-switch sensor & dual coil return spring assembly
  if (profile.hasKillSwitchSensor) {
    const sensor = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.024, 8), rubberPadMat);
    sensor.position.set(0.008, 0.03, 0.026);
    bracketGroup.add(sensor);
  }

  parts.bikeBody.add(bracketGroup);

  // 2. Articulated Stand Pivot Group positioned at (xMount, yMount, zMount)
  const pivotGroup = new THREE.Group();
  pivotGroup.name = `CustomSideStandPivot_${spec.id}`;
  pivotGroup.position.set(xMount, yMount, zMount);
  parts.bikeBody.add(pivotGroup);

  const padHeight = 0.013;
  // Ankle joint sits cleanly `padHeight` vertically above world Y=0 (accounted in local frame!)
  const ankleTargetLocal = new THREE.Vector3(
    xFootBottomLocal - xMount + Math.sin(leanRad) * padHeight,
    yFootBottomLocal - yMount + Math.cos(leanRad) * padHeight,
    zFootBottomLocal - zMount,
  );
  const armLen = ankleTargetLocal.length();
  const deployDir = ankleTargetLocal.clone().normalize();

  // Compute deployed & retracted quaternions (with local arm built along -Y axis `(0, -1, 0)`)
  const localNegY = new THREE.Vector3(0, -1, 0);
  const deployedQuat = new THREE.Quaternion().setFromUnitVectors(localNegY, deployDir);

  // Retracted along lower-left frame rail (rearward +Z, tucked cleanly inward & upward)
  const retractDir = new THREE.Vector3(0.055, 0.22, 0.974).normalize();
  const retractedQuat = new THREE.Quaternion().setFromUnitVectors(localNegY, retractDir);

  // Build bespoke arm shaft along local (0, 0, 0) -> (0, -armLen, 0)
  if (profile.armStyle === 'forged-billet-taper') {
    const legGeo = new THREE.CylinderGeometry(0.018, 0.012, armLen, 10);
    legGeo.scale(0.85, 1, 1.3);
    const leg = new THREE.Mesh(legGeo, armMat);
    leg.position.set(0, -armLen * 0.5, 0);
    leg.castShadow = true;
    pivotGroup.add(leg);

    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.008, armLen * 0.72, 0.008), accentMat);
    rib.position.set(-0.014, -armLen * 0.48, 0);
    pivotGroup.add(rib);
  } else if (profile.armStyle === 'tubular-race-strut') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, armLen, 12), armMat);
    tube.position.set(0, -armLen * 0.5, 0);
    tube.castShadow = true;
    pivotGroup.add(tube);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.026, 12), accentMat);
    collar.position.set(0, -armLen * 0.18, 0);
    pivotGroup.add(collar);
  } else if (profile.armStyle === 'truss-skeleton') {
    const strutA = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.007, armLen, 8), armMat);
    strutA.position.set(0, -armLen * 0.5, -0.01);
    strutA.rotation.x = 0.04;
    strutA.castShadow = true;
    pivotGroup.add(strutA);

    const strutB = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.007, armLen, 8), armMat);
    strutB.position.set(0, -armLen * 0.5, 0.01);
    strutB.rotation.x = -0.04;
    strutB.castShadow = true;
    pivotGroup.add(strutB);

    const crossTie = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.028), accentMat);
    crossTie.position.set(0, -armLen * 0.5, 0);
    pivotGroup.add(crossTie);
  } else if (profile.armStyle === 'carbon-blade') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, armLen, 0.032), armMat);
    blade.position.set(0, -armLen * 0.5, 0);
    blade.castShadow = true;
    pivotGroup.add(blade);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.016, armLen * 0.65, 0.007), accentMat);
    trim.position.set(-0.003, -armLen * 0.48, -0.013);
    pivotGroup.add(trim);
  } else if (profile.armStyle === 'sculpted-aero-fin') {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.01, armLen, 6), armMat);
    core.scale.set(0.75, 1, 1.5);
    core.position.set(0, -armLen * 0.5, 0);
    core.castShadow = true;
    pivotGroup.add(core);

    const heelTang = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.038, 8), accentMat);
    heelTang.rotation.z = Math.PI / 2;
    heelTang.position.set(-0.022, -armLen * 0.66, 0.01);
    pivotGroup.add(heelTang);
  } else {
    // futuristic-vector-strut (Bikes 21–23)
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.016, armLen, 0.036), armMat);
    fin.position.set(0, -armLen * 0.5, 0);
    fin.castShadow = true;
    pivotGroup.add(fin);

    const neonCore = new THREE.Mesh(new THREE.BoxGeometry(0.018, armLen * 0.78, 0.008), accentMat);
    neonCore.position.set(-0.002, -armLen * 0.48, -0.012);
    pivotGroup.add(neonCore);
  }

  // Return tension spring visibly tucked beside upper stand pivot
  if (profile.hasSpringDetent) {
    const spring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, armLen * 0.34, 8),
      accentMat,
    );
    spring.position.set(0.015, -armLen * 0.2, 0.012);
    pivotGroup.add(spring);
  }

  // 3. Bespoke Footplate Assembly anchored at ankle `(0, -armLen, 0)`
  const footplateGroup = new THREE.Group();
  footplateGroup.name = `CustomFootplate_${spec.id}`;
  footplateGroup.position.set(0, -armLen, 0);
  pivotGroup.add(footplateGroup);

  // World-level rotation inside pivotGroup when deployed:
  // `bikeBody` has `leanRad` around Z, `pivotGroup` has `deployedQuat`.
  // Desired total footplate rotation relative to world = identity (flat on Y=0).
  // So inside `pivotGroup`, `footLevelQuat = deployedQuat.clone().invert().multiply(Rz(-leanRad))`
  const invBikeLeanQuat = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1),
    -leanRad,
  );
  const footLevelQuat = deployedQuat.clone().invert().multiply(invBikeLeanQuat);
  const footRestQuat = new THREE.Quaternion(); // tucked flat along arm when retracted
  footplateGroup.quaternion.copy(footLevelQuat);

  // Footplate meshes whose bottom surface sits at local y = -padHeight (exactly world Y=0!)
  if (profile.footplateStyle === 'knurled-pad' || profile.footplateStyle === 'claw-heel') {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.04, padHeight, 12),
      footMat,
    );
    pad.position.set(0, -padHeight * 0.5, 0);
    pad.castShadow = true;
    footplateGroup.add(pad);
    if (profile.footplateStyle === 'claw-heel') {
      const spur = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.007, 0.018), accentMat);
      spur.position.set(-0.02, -padHeight * 0.35, 0.012);
      footplateGroup.add(spur);
    }
  } else if (profile.footplateStyle === 'hexa-alloy') {
    const hex = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.042, padHeight, 6),
      footMat,
    );
    hex.position.set(0, -padHeight * 0.5, 0);
    hex.castShadow = true;
    footplateGroup.add(hex);
  } else if (profile.footplateStyle === 'delta-wing-pad') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.068, padHeight, 0.078), footMat);
    plate.position.set(0, -padHeight * 0.5, 0);
    plate.castShadow = true;
    footplateGroup.add(plate);
  } else if (profile.footplateStyle === 'titanium-skid') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.064, padHeight * 0.72, 0.088), footMat);
    base.position.set(0, -padHeight * 0.36, 0);
    base.castShadow = true;
    footplateGroup.add(base);
    const rubberSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, padHeight * 0.28, 0.092),
      rubberPadMat,
    );
    rubberSole.position.set(0, -padHeight * 0.86, 0);
    footplateGroup.add(rubberSole);
  } else {
    // plasma-emitter-pad (Bikes 21–23)
    const emitterCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.046, padHeight * 0.7, 8),
      footMat,
    );
    emitterCap.position.set(0, -padHeight * 0.35, 0);
    emitterCap.castShadow = true;
    footplateGroup.add(emitterCap);

    const glowBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.048, padHeight * 0.3, 16),
      accentMat,
    );
    glowBase.position.set(0, -padHeight * 0.85, 0);
    footplateGroup.add(glowBase);
  }

  // Default to retracted until MotorcycleModels.applyPhysicsTransform deploys for showroom
  pivotGroup.quaternion.copy(retractedQuat);
  footplateGroup.quaternion.copy(footRestQuat);

  return {
    pivotGroup,
    footplateGroup,
    retractedQuat,
    deployedQuat,
    footRestQuat,
    footLevelQuat,
    parkedLeanDeg: profile.parkedLeanDeg,
    parkedSteerDeg: profile.parkedSteerDeg,
    emissiveMats,
    worldTargetContact,
  };
}

// ---------------------------------------------------------------------------
// PUBLIC ENTRYPOINT: ATTACH BOTH BRANDING + CUSTOM STAND TO ANY MOTORCYCLE
// ---------------------------------------------------------------------------

export function attachBikeBrandingAndStand(
  parts: BuiltMotorcycleParts,
  spec: MotorcycleSpec,
  livery: BikeLivery,
  customization?: BikeCustomization,
): {
  brandingGroup: THREE.Group;
  sideStand: SideStandAnimHandle;
  profile: BikeBrandingAndStandProfile;
} {
  const profile = getBikeBrandingAndStandProfile(spec);
  const brandingGroup = attachCurvedBrandingDecals(
    parts,
    spec,
    livery,
    profile,
    customization,
  );
  const sideStand = buildCustomSideStand(parts, spec, profile);
  return { brandingGroup, sideStand, profile };
}

export type UnusedMaterialRef = MotorcycleMaterialSet;
