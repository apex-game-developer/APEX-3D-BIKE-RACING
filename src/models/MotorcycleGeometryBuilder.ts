import * as THREE from 'three';
import {
  getBikeLightingAudioConfig,
  type BikeLightingAudioConfig,
} from '../data/bikeLightingAudioConfig';
import type {
  BikeCustomization,
  BikeLivery,
  ExhaustStyle,
  FairingStyle,
  HeadlightStyle,
  MotorcycleDesignDNA,
  MotorcycleSpec,
  SwingarmStyle,
  TailStyle,
  TankStyle,
  WheelSpokeStyle,
} from '../types/game';
import { buildFuturisticFlyingMotorcycle } from './FuturisticBikeBuilder';
import {
  attachBikeBrandingAndStand,
  type SideStandAnimHandle,
} from './BikeBrandingAndStandBuilder';
import { buildSculptedTireMesh } from './TireDesignSystem';

export interface LoftStation {
  z: number;
  yBottom: number;
  yTop: number;
  halfWidth: number;
  topRound?: number;
  bottomRound?: number;
  waistPinch?: number;
}

export interface LoftCapOptions {
  /** Smoothly rounded forward dome depth (meters) extending along -Z from the first station. */
  frontDomeDepth?: number;
  /** Smoothly rounded rearward dome depth (meters) extending along +Z from the last station. */
  rearDomeDepth?: number;
  /** Number of intermediate ellipsoidal dome rings per domed cap (default 3). */
  domeRings?: number;
}

/**
 * Generates a smooth, organically curved closed 3D surface lofted across Z-axis cross-sections.
 * All side walls, domed transitions, and front/rear end caps use strictly outward-facing CCW winding
 * and welded UV-seam normals for watertight, hole-free PBR rendering from every angle.
 */
export function createLoftedSurface(
  stations: LoftStation[],
  radialSegments = 22,
  capOptions?: LoftCapOptions,
): THREE.BufferGeometry {
  const frontDomeDepth = Math.max(0, capOptions?.frontDomeDepth ?? 0.008);
  const rearDomeDepth = Math.max(0, capOptions?.rearDomeDepth ?? 0.008);
  const domeRings = Math.max(1, capOptions?.domeRings ?? 3);

  // Build effective station list including optional smooth cosine-tapered front & rear dome rings
  // so every nose fairing, headlight mask, tank, belly pan, seat, and tail cowl closes seamlessly
  // without flat-disc shading creases or open caps.
  const effectiveStations: LoftStation[] = [];
  const st0 = stations[0];
  const stLast = stations[stations.length - 1];

  if (frontDomeDepth > 0.0005) {
    const midY0 = (st0.yTop + st0.yBottom) * 0.5;
    const halfH0 = Math.max(0.003, (st0.yTop - st0.yBottom) * 0.5);
    const halfW0 = Math.max(0.003, st0.halfWidth);
    // Rings ordered from closest-to-apex (-Z) toward st0 (+Z)
    for (let i = domeRings; i >= 1; i -= 1) {
      const t = i / (domeRings + 1); // 0 = at st0, 1 = at apex
      const angle = t * (Math.PI * 0.5);
      const radialScale = Math.cos(angle);
      const zOffset = Math.sin(angle) * frontDomeDepth;
      effectiveStations.push({
        z: st0.z - zOffset,
        yBottom: midY0 - halfH0 * radialScale,
        yTop: midY0 + halfH0 * radialScale,
        halfWidth: Math.max(0.002, halfW0 * radialScale),
        topRound: st0.topRound,
        bottomRound: st0.bottomRound,
        waistPinch: (st0.waistPinch ?? 0) * radialScale,
      });
    }
  }

  for (let s = 0; s < stations.length; s += 1) {
    effectiveStations.push(stations[s]);
  }

  if (rearDomeDepth > 0.0005) {
    const midYL = (stLast.yTop + stLast.yBottom) * 0.5;
    const halfHL = Math.max(0.003, (stLast.yTop - stLast.yBottom) * 0.5);
    const halfWL = Math.max(0.003, stLast.halfWidth);
    // Rings ordered from stLast toward rear apex (+Z)
    for (let i = 1; i <= domeRings; i += 1) {
      const t = i / (domeRings + 1);
      const angle = t * (Math.PI * 0.5);
      const radialScale = Math.cos(angle);
      const zOffset = Math.sin(angle) * rearDomeDepth;
      effectiveStations.push({
        z: stLast.z + zOffset,
        yBottom: midYL - halfHL * radialScale,
        yTop: midYL + halfHL * radialScale,
        halfWidth: Math.max(0.002, halfWL * radialScale),
        topRound: stLast.topRound,
        bottomRound: stLast.bottomRound,
        waistPinch: (stLast.waistPinch ?? 0) * radialScale,
      });
    }
  }

  const ringCount = effectiveStations.length;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < ringCount; s += 1) {
    const st = effectiveStations[s];
    const v = ringCount > 1 ? s / (ringCount - 1) : 0;
    const midY = (st.yTop + st.yBottom) * 0.5;
    const halfH = Math.max(0.002, (st.yTop - st.yBottom) * 0.5);
    const halfW = Math.max(0.002, st.halfWidth);
    const topR = st.topRound ?? 1.0;
    const botR = st.bottomRound ?? 1.0;
    const pinch = st.waistPinch ?? 0;

    for (let r = 0; r <= radialSegments; r += 1) {
      const u = r / radialSegments;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const power = sinT >= 0 ? topR : botR;
      const shapedSin = Math.sign(sinT) * Math.pow(Math.abs(sinT), 1 / power);
      const shapedCos = Math.sign(cosT) * Math.pow(Math.abs(cosT), 1 / power);

      const waistFactor = 1 - pinch * Math.exp(-Math.pow(sinT * 2.2, 2));
      const x = shapedCos * halfW * waistFactor;
      const y = midY + shapedSin * halfH;

      positions.push(x, y, st.z);
      uvs.push(u, v);
    }
  }

  // Side-wall & dome-ring quads: stations progress from -Z (front) to +Z (rear);
  // theta progresses CCW in XY (from +X toward +Y) -> (a, d, b) & (b, d, c) face strictly OUTWARD.
  for (let s = 0; s < ringCount - 1; s += 1) {
    for (let r = 0; r < radialSegments; r += 1) {
      const a = s * cols + r;
      const b = (s + 1) * cols + r;
      const c = (s + 1) * cols + r + 1;
      const d = s * cols + r + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Front cap (-Z outward normal): CCW when viewed from -Z looking toward +Z -> (center, r + 1, r)
  const firstCenterIdx = positions.length / 3;
  positions.push(0, (st0.yTop + st0.yBottom) * 0.5, st0.z - frontDomeDepth);
  uvs.push(0.5, 0);
  for (let r = 0; r < radialSegments; r += 1) {
    indices.push(firstCenterIdx, r + 1, r);
  }

  // Rear cap (+Z outward normal): CCW when viewed from +Z looking toward -Z -> (center, r, r + 1)
  const lastCenterIdx = positions.length / 3;
  const lastStart = (ringCount - 1) * cols;
  positions.push(0, (stLast.yTop + stLast.yBottom) * 0.5, stLast.z + rearDomeDepth);
  uvs.push(0.5, 1);
  for (let r = 0; r < radialSegments; r += 1) {
    indices.push(lastCenterIdx, lastStart + r, lastStart + r + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld seam normals where r = 0 and r = radialSegments coincide so clearcoat reflections stay continuous
  const normalAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let s = 0; s < ringCount; s += 1) {
    const idxA = s * cols;
    const idxB = s * cols + radialSegments;
    const nx = normalAttr.getX(idxA) + normalAttr.getX(idxB);
    const ny = normalAttr.getY(idxA) + normalAttr.getY(idxB);
    const nz = normalAttr.getZ(idxA) + normalAttr.getZ(idxB);
    const len = Math.hypot(nx, ny, nz) || 1;
    normalAttr.setXYZ(idxA, nx / len, ny / len, nz / len);
    normalAttr.setXYZ(idxB, nx / len, ny / len, nz / len);
  }
  normalAttr.needsUpdate = true;

  return geo;
}

/**
 * Generates a smooth, thin open parametric 3D curved shell (used for windscreens,
 * wheel-hugging fenders, and sculpted side fairing cowls).
 * Set `flipWinding = true` for mirrored left/right shells so both sides retain outward normals.
 */
function createParametricShell(
  uSteps: number,
  vSteps: number,
  evalPoint: (u: number, v: number, target: THREE.Vector3) => void,
  flipWinding = false,
): THREE.BufferGeometry {
  const cols = uSteps + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let iv = 0; iv <= vSteps; iv += 1) {
    const v = iv / vSteps;
    for (let iu = 0; iu <= uSteps; iu += 1) {
      const u = iu / uSteps;
      evalPoint(u, v, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < vSteps; iv += 1) {
    for (let iu = 0; iu < uSteps; iu += 1) {
      const a = iv * cols + iu;
      const b = (iv + 1) * cols + iu;
      const c = (iv + 1) * cols + iu + 1;
      const d = iv * cols + iu + 1;
      if (flipWinding) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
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
 * Builds a sleek, curved wheel-hugging mudguard/fender centered around a tire axle at (0,0,0).
 */
function createTireFenderShell(
  radius: number,
  halfWidth: number,
  startAngle: number,
  endAngle: number,
  archDrop: number,
): THREE.BufferGeometry {
  return createParametricShell(12, 16, (u, v, out) => {
    const theta = THREE.MathUtils.lerp(startAngle, endAngle, v); // 0 = top (+Y), negative = front (-Z), positive = rear (+Z)
    const widthTaper = 0.82 + 0.18 * Math.sin(v * Math.PI);
    const s = (u - 0.5) * 2; // -1..+1 across width
    const x = s * halfWidth * widthTaper;
    const radialDrop = s * s * archDrop;
    const r = radius - radialDrop;
    out.set(x, Math.cos(theta) * r, Math.sin(theta) * r);
  });
}

export interface MotorcycleMaterialSet {
  primaryPaint: THREE.MeshPhysicalMaterial;
  primaryDouble: THREE.MeshPhysicalMaterial;
  secondaryPaint: THREE.MeshPhysicalMaterial;
  accentPaint: THREE.MeshStandardMaterial;
  carbon: THREE.MeshStandardMaterial;
  carbonDouble: THREE.MeshStandardMaterial;
  frameMetal: THREE.MeshStandardMaterial;
  engineMetal: THREE.MeshStandardMaterial;
  darkAlloy: THREE.MeshStandardMaterial;
  wheelRim: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  forkAnodized: THREE.MeshStandardMaterial;
  caliperMetal: THREE.MeshStandardMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  seatLeather: THREE.MeshStandardMaterial;
  titaniumExhaust: THREE.MeshStandardMaterial;
  exhaustBore: THREE.MeshStandardMaterial;
  windscreen: THREE.MeshPhysicalMaterial;
  headlightLed: THREE.MeshStandardMaterial;
  headlightGlass: THREE.MeshPhysicalMaterial;
  taillightLed: THREE.MeshStandardMaterial;
  indicatorLeftLed: THREE.MeshStandardMaterial;
  indicatorRightLed: THREE.MeshStandardMaterial;
  headlightGlow: THREE.MeshBasicMaterial;
  taillightGlow: THREE.MeshBasicMaterial;
  indicatorLeftGlow: THREE.MeshBasicMaterial;
  indicatorRightGlow: THREE.MeshBasicMaterial;
  mirrorGlass: THREE.MeshStandardMaterial;
  chainMetal: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
}

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
let cachedLightHaloTex: THREE.CanvasTexture | null = null;

export function getSoftLightHaloTexture(): THREE.CanvasTexture {
  if (cachedLightHaloTex) return cachedLightHaloTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.62)');
    grad.addColorStop(0.62, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedLightHaloTex = tex;
  return tex;
}

function getBikeContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 256);

    ctx.save();
    ctx.translate(64, 128);
    ctx.scale(1, 2);
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
    grad.addColorStop(0, 'rgba(0,0,0,0.78)');
    grad.addColorStop(0.58, 'rgba(0,0,0,0.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedContactShadowTex = tex;
  return tex;
}

export function createMotorcycleMaterials(
  livery: BikeLivery,
  design: MotorcycleDesignDNA,
  customization?: BikeCustomization,
): MotorcycleMaterialSet {
  const isSatin = livery.finish === 'satin';
  const isMetallic = livery.finish === 'metallic';
  const effectivePrimaryHex = customization?.bodyColorHex || livery.primaryHex;
  const effectiveWheelHex = customization?.wheelColorHex || '#171C25';
  const effectiveHeadlightHex = customization?.headlightColorHex || '#E8F4FF';
  const exhaustFinish = customization?.exhaustFinish ?? 'titanium';

  const exhaustConfig =
    exhaustFinish === 'carbon'
      ? { color: 0x1a1e26, roughness: 0.44, metalness: 0.35 }
      : exhaustFinish === 'chrome'
        ? { color: 0xe6edf7, roughness: 0.09, metalness: 0.98 }
        : exhaustFinish === 'burnt-blue'
          ? { color: 0x5c7cba, roughness: 0.18, metalness: 0.94 }
          : { color: 0xa49b8f, roughness: 0.22, metalness: 0.92 };

  const primaryOpts: THREE.MeshPhysicalMaterialParameters = {
    color: new THREE.Color(effectivePrimaryHex),
    roughness: isSatin ? 0.34 : isMetallic ? 0.18 : 0.14,
    metalness: isMetallic ? 0.72 : isSatin ? 0.36 : 0.32,
    clearcoat: isSatin ? 0.25 : 1.0,
    clearcoatRoughness: isSatin ? 0.35 : 0.08,
  };

  return {
    primaryPaint: new THREE.MeshPhysicalMaterial(primaryOpts),
    primaryDouble: new THREE.MeshPhysicalMaterial({
      ...primaryOpts,
      side: THREE.DoubleSide,
    }),
    secondaryPaint: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(livery.secondaryHex),
      roughness: 0.32,
      metalness: 0.45,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide,
    }),
    accentPaint: new THREE.MeshStandardMaterial({
      color: new THREE.Color(livery.accentHex),
      roughness: 0.22,
      metalness: 0.55,
    }),
    carbon: new THREE.MeshStandardMaterial({
      color: 0x161a22,
      roughness: 0.42,
      metalness: 0.28,
    }),
    carbonDouble: new THREE.MeshStandardMaterial({
      color: 0x161a22,
      roughness: 0.42,
      metalness: 0.28,
      side: THREE.DoubleSide,
    }),
    frameMetal: new THREE.MeshStandardMaterial({
      color: new THREE.Color(design.frameColorHex),
      roughness: 0.3,
      metalness: 0.82,
    }),
    engineMetal: new THREE.MeshStandardMaterial({
      color: 0x2a303c,
      roughness: 0.46,
      metalness: 0.78,
    }),
    darkAlloy: new THREE.MeshStandardMaterial({
      color: 0x171c25,
      roughness: 0.28,
      metalness: 0.86,
    }),
    wheelRim: new THREE.MeshStandardMaterial({
      color: new THREE.Color(effectiveWheelHex),
      roughness: 0.22,
      metalness: 0.88,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe6edf7,
      roughness: 0.1,
      metalness: 0.96,
    }),
    forkAnodized: new THREE.MeshStandardMaterial({
      color: new THREE.Color(design.forkColorHex),
      roughness: 0.22,
      metalness: 0.88,
    }),
    caliperMetal: new THREE.MeshStandardMaterial({
      color: new THREE.Color(design.caliperColorHex),
      roughness: 0.24,
      metalness: 0.84,
    }),
    brakeDisc: new THREE.MeshStandardMaterial({
      color: 0x9aa5b8,
      roughness: 0.26,
      metalness: 0.92,
      side: THREE.DoubleSide,
    }),
    tireRubber: new THREE.MeshStandardMaterial({
      color: 0x12151b,
      roughness: 0.86,
      metalness: 0.05,
    }),
    seatLeather: new THREE.MeshStandardMaterial({
      color: 0x151820,
      roughness: 0.78,
      metalness: 0.06,
    }),
    titaniumExhaust: new THREE.MeshStandardMaterial({
      color: exhaustConfig.color,
      roughness: exhaustConfig.roughness,
      metalness: exhaustConfig.metalness,
    }),
    exhaustBore: new THREE.MeshStandardMaterial({
      color: 0x050608,
      roughness: 0.95,
      metalness: 0.1,
    }),
    windscreen: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(design.windscreenTint),
      roughness: 0.06,
      metalness: 0.12,
      transparent: true,
      opacity: 0.58,
      clearcoat: 1.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    headlightLed: new THREE.MeshStandardMaterial({
      color: new THREE.Color(effectiveHeadlightHex),
      emissive: new THREE.Color(effectiveHeadlightHex),
      emissiveIntensity: 3.8,
      roughness: 0.08,
      metalness: 0.1,
    }),
    headlightGlass: new THREE.MeshPhysicalMaterial({
      color: 0xeaf4ff,
      roughness: 0.05,
      metalness: 0.1,
      transparent: true,
      opacity: 0.36,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    }),
    taillightLed: new THREE.MeshStandardMaterial({
      color: 0xff223c,
      emissive: 0xff1e38,
      emissiveIntensity: 2.6,
      roughness: 0.14,
      metalness: 0.08,
    }),
    indicatorLeftLed: new THREE.MeshStandardMaterial({
      color: 0xc26d00,
      emissive: 0xff9800,
      emissiveIntensity: 0.14,
      roughness: 0.22,
      metalness: 0.12,
    }),
    indicatorRightLed: new THREE.MeshStandardMaterial({
      color: 0xc26d00,
      emissive: 0xff9800,
      emissiveIntensity: 0.14,
      roughness: 0.22,
      metalness: 0.12,
    }),
    headlightGlow: new THREE.MeshBasicMaterial({
      map: getSoftLightHaloTexture(),
      color: new THREE.Color(effectiveHeadlightHex),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    taillightGlow: new THREE.MeshBasicMaterial({
      map: getSoftLightHaloTexture(),
      color: 0xff2842,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    indicatorLeftGlow: new THREE.MeshBasicMaterial({
      map: getSoftLightHaloTexture(),
      color: 0xffae19,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    indicatorRightGlow: new THREE.MeshBasicMaterial({
      map: getSoftLightHaloTexture(),
      color: 0xffae19,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    mirrorGlass: new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.05,
      metalness: 0.98,
    }),
    chainMetal: new THREE.MeshStandardMaterial({
      color: 0xb89652,
      roughness: 0.34,
      metalness: 0.88,
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: getBikeContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  };
}

/**
 * Builds a realistic radial motorcycle tire + alloy rim + custom spokes + slotted disc brakes.
 * Centered at (0,0,0) with exact outer radius `outerRadius` and axle along X.
 */
export function buildWheelAssembly(params: {
  outerRadius: number;
  tireWidth: number;
  spokeStyle: WheelSpokeStyle;
  isFront: boolean;
  mats: MotorcycleMaterialSet;
  bikeId?: string;
  livery?: BikeLivery;
  customization?: BikeCustomization;
}): THREE.Group {
  const {
    outerRadius,
    tireWidth,
    spokeStyle,
    isFront,
    mats,
    bikeId,
    livery,
    customization,
  } = params;
  const wheelGroup = new THREE.Group();
  wheelGroup.name = isFront ? 'FrontWheelAssembly' : 'RearWheelAssembly';

  const rimRadius = outerRadius * 0.69;
  const halfW = tireWidth * 0.5;

  // 1. 3D Sculpted & PBR-textured per-motorcycle radial sport-tire
  const sculptedTire = buildSculptedTireMesh({
    outerRadius,
    rimRadius,
    tireWidth,
    isFront,
    bikeId,
    livery,
    customization,
  });
  const tireMesh = new THREE.Mesh(sculptedTire.geometry, sculptedTire.material);
  tireMesh.name = isFront ? 'FrontSculptedTire' : 'RearSculptedTire';
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheelGroup.add(tireMesh);

  // 2. Machined alloy rim barrel + accent pinstripe rings
  const rimPts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius - 0.022, -halfW * 0.76),
    new THREE.Vector2(rimRadius + 0.004, -halfW * 0.74),
    new THREE.Vector2(rimRadius - 0.006, -halfW * 0.45),
    new THREE.Vector2(rimRadius - 0.012, 0),
    new THREE.Vector2(rimRadius - 0.006, halfW * 0.45),
    new THREE.Vector2(rimRadius + 0.004, halfW * 0.74),
    new THREE.Vector2(rimRadius - 0.022, halfW * 0.76),
  ];
  const rimGeo = new THREE.LatheGeometry(rimPts, 28);
  rimGeo.rotateZ(Math.PI / 2);
  wheelGroup.add(new THREE.Mesh(rimGeo, mats.wheelRim));

  const stripeGeo = new THREE.TorusGeometry(rimRadius - 0.004, 0.0045, 6, 32);
  stripeGeo.rotateY(Math.PI / 2);
  [-halfW * 0.72, halfW * 0.72].forEach((sx) => {
    const stripe = new THREE.Mesh(stripeGeo, mats.accentPaint);
    stripe.position.x = sx;
    wheelGroup.add(stripe);
  });

  // 3. Central machined wheel hub
  const hubGeo = new THREE.CylinderGeometry(0.056, 0.056, tireWidth * 0.72, 16);
  hubGeo.rotateZ(Math.PI / 2);
  wheelGroup.add(new THREE.Mesh(hubGeo, mats.wheelRim));

  // 4. Custom alloy spoke architecture
  const spokeLen = rimRadius - 0.05;
  const addSpoke = (
    angle: number,
    spreadAngle: number,
    thickness: number,
    depth: number,
  ) => {
    const g = new THREE.CylinderGeometry(thickness * 0.75, thickness, spokeLen, 6);
    const m = new THREE.Mesh(g, mats.wheelRim);
    const midR = 0.05 + spokeLen * 0.5;
    m.position.set(0, Math.cos(angle) * midR, Math.sin(angle) * midR);
    m.rotation.x = angle + spreadAngle;
    m.scale.set(depth / thickness, 1, 1);
    wheelGroup.add(m);
  };

  if (spokeStyle === 'split-5y') {
    for (let i = 0; i < 5; i += 1) {
      const base = (i / 5) * Math.PI * 2;
      addSpoke(base - 0.12, 0.14, 0.011, 0.024);
      addSpoke(base + 0.12, -0.14, 0.011, 0.024);
    }
  } else if (spokeStyle === 'forged-10') {
    for (let i = 0; i < 10; i += 1) {
      addSpoke((i / 10) * Math.PI * 2, 0.08, 0.009, 0.022);
    }
  } else if (spokeStyle === 'tri-blade') {
    for (let i = 0; i < 3; i += 1) {
      addSpoke((i / 3) * Math.PI * 2, 0.12, 0.022, 0.036);
    }
  } else if (spokeStyle === 'turbine-6') {
    for (let i = 0; i < 6; i += 1) {
      addSpoke((i / 6) * Math.PI * 2, 0.24, 0.014, 0.028);
    }
  } else {
    for (let i = 0; i < 7; i += 1) {
      const base = (i / 7) * Math.PI * 2;
      addSpoke(base - 0.07, 0.09, 0.0085, 0.02);
      addSpoke(base + 0.07, -0.09, 0.0085, 0.02);
    }
  }

  // 5. Floating Slotted Brake Discs (Dual front 320mm, Single rear 240mm)
  const discOuter = isFront ? rimRadius * 0.78 : rimRadius * 0.56;
  const discInner = discOuter * 0.64;
  const discSides = isFront ? [-halfW * 0.66, halfW * 0.66] : [halfW * 0.66];

  const rotorGeo = new THREE.RingGeometry(discInner, discOuter, 28);
  rotorGeo.rotateY(Math.PI / 2);
  const carrierGeo = new THREE.RingGeometry(0.052, discInner + 0.006, 16);
  carrierGeo.rotateY(Math.PI / 2);
  const bobbinGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.009, 6);
  bobbinGeo.rotateZ(Math.PI / 2);

  discSides.forEach((dx) => {
    const rotor = new THREE.Mesh(rotorGeo, mats.brakeDisc);
    rotor.position.x = dx;
    wheelGroup.add(rotor);

    const carrier = new THREE.Mesh(carrierGeo, mats.darkAlloy);
    carrier.position.x = dx * 0.96;
    wheelGroup.add(carrier);

    const bobbinCount = isFront ? 8 : 5;
    for (let b = 0; b < bobbinCount; b += 1) {
      const a = (b / bobbinCount) * Math.PI * 2;
      const bob = new THREE.Mesh(bobbinGeo, mats.forkAnodized);
      bob.position.set(dx, Math.cos(a) * discInner, Math.sin(a) * discInner);
      wheelGroup.add(bob);
    }
  });

  // 6. Rear Toothed Sprocket on left side of rear wheel
  if (!isFront) {
    const sprocketRadius = rimRadius * 0.48;
    const sprocketShape = new THREE.Shape();
    const teeth = 24;
    for (let i = 0; i < teeth * 2; i += 1) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? sprocketRadius + 0.008 : sprocketRadius - 0.004;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) sprocketShape.moveTo(sx, sy);
      else sprocketShape.lineTo(sx, sy);
    }
    sprocketShape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, sprocketRadius * 0.56, 0, Math.PI * 2, true);
    sprocketShape.holes.push(hole);

    const sprocketGeo = new THREE.ExtrudeGeometry(sprocketShape, {
      depth: 0.008,
      bevelEnabled: false,
    });
    sprocketGeo.rotateY(Math.PI / 2);
    const sprocket = new THREE.Mesh(sprocketGeo, mats.titaniumExhaust);
    sprocket.position.x = -halfW * 0.72;
    wheelGroup.add(sprocket);
  }

  return wheelGroup;
}

interface ChassisMetrics {
  frontRadius: number;
  rearRadius: number;
  frontZ: number;
  rearZ: number;
  steeringHeadZ: number;
  steeringHeadY: number;
  pivotZ: number;
  pivotY: number;
  noseTipZ: number;
}

/**
 * Builds the cohesive, continuously connected motorcycle bodywork:
 * Nose fairing -> Side fairings -> Belly pan -> Airbox collar -> Tank -> Under-seat side infills -> Tail.
 * Zero floating or disconnected panels.
 */
function buildUnifiedBodywork(
  design: MotorcycleDesignDNA,
  m: ChassisMetrics,
  mats: MotorcycleMaterialSet,
): THREE.Group {
  const group = new THREE.Group();
  const style: FairingStyle = design.fairing;
  const isNaked = style === 'naked-shroud';
  const isRetro = style === 'retro-halfcowl';
  const isHyper = style === 'teardrop-hyper' || style === 'sculpted-gt';
  const isStealth = style === 'stealth-faceted' || style === 'split-winglet';

  const maxFairingW = isHyper ? 0.255 : isStealth ? 0.238 : 0.222;
  const noseTipZ = m.noseTipZ;

  if (isNaked) {
    // 1. Sculpted streetfighter headlight mask bolted tightly to upper triple clamp / steering neck
    const maskStations: LoftStation[] = [
      { z: m.steeringHeadZ - 0.24, yBottom: 0.67, yTop: 0.81, halfWidth: 0.075, topRound: 1.35 },
      { z: m.steeringHeadZ - 0.14, yBottom: 0.64, yTop: 0.90, halfWidth: 0.135, topRound: 1.25 },
      { z: m.steeringHeadZ - 0.02, yBottom: 0.68, yTop: 0.92, halfWidth: 0.12, topRound: 1.1 },
    ];
    const mask = new THREE.Mesh(
      createLoftedSurface(maskStations, 20, { frontDomeDepth: 0.005, rearDomeDepth: 0.012 }),
      mats.primaryPaint,
    );
    mask.castShadow = true;
    mask.receiveShadow = true;
    group.add(mask);

    // Compact flyscreen visor seamlessly attached to mask crown
    const flyGeo = createParametricShell(10, 8, (u, v, out) => {
      const s = (u - 0.5) * 2;
      const z = THREE.MathUtils.lerp(m.steeringHeadZ - 0.16, m.steeringHeadZ + 0.01, v);
      const halfW = THREE.MathUtils.lerp(0.08, 0.105, v);
      const y = THREE.MathUtils.lerp(0.87, 0.99, v) - s * s * 0.025;
      out.set(s * halfW, y, z);
    });
    group.add(new THREE.Mesh(flyGeo, mats.windscreen));

    // Symmetrical sculpted radiator shrouds physically bridging tank shoulders down to radiator sides
    [-1, 1].forEach((side) => {
      const shroudGeo = createParametricShell(
        8,
        10,
        (u, v, out) => {
          // u: 0 (bottom near radiator) -> 1 (top tucked into fuel tank shoulder)
          // v: 0 (leading scoop edge) -> 1 (trailing edge joined to frame spar)
          const z = THREE.MathUtils.lerp(
            m.steeringHeadZ + 0.01 + u * 0.04,
            m.steeringHeadZ + 0.34 - u * 0.04,
            v,
          );
          const y = THREE.MathUtils.lerp(0.50 + v * 0.06, 0.84 - v * 0.04, u);
          const flare = Math.sin(v * Math.PI) * 0.042 + (1 - v) * 0.025;
          const x = side * (0.165 + u * 0.032 + flare);
          out.set(x, y, z);
        },
        side > 0,
      );
      const shroud = new THREE.Mesh(shroudGeo, mats.primaryDouble);
      shroud.castShadow = true;
      group.add(shroud);
    });

    // Sculpted belly pan chin spoiler wrapping cleanly around lower engine headers
    const bellyStations: LoftStation[] = [
      { z: m.steeringHeadZ + 0.02, yBottom: 0.25, yTop: 0.36, halfWidth: 0.11 },
      { z: -0.05, yBottom: 0.21, yTop: 0.35, halfWidth: 0.165 },
      { z: m.pivotZ + 0.05, yBottom: 0.24, yTop: 0.34, halfWidth: 0.145 },
      { z: m.pivotZ + 0.16, yBottom: 0.28, yTop: 0.33, halfWidth: 0.07 },
    ];
    const belly = new THREE.Mesh(createLoftedSurface(bellyStations, 16), mats.carbon);
    belly.castShadow = true;
    group.add(belly);
  } else {
    // FULL-FAIRED OR HALF-COWL SUPERBIKE BODYWORK
    // 1. Sculpted Aerodynamic Upper Nose Cowl (flows seamlessly from nose tip back into fuel tank collar!)
    const noseStations: LoftStation[] = [
      {
        z: noseTipZ,
        yBottom: 0.67,
        yTop: isHyper ? 0.79 : 0.75,
        halfWidth: isHyper ? 0.085 : 0.048,
        topRound: isStealth ? 1.45 : 1.05,
      },
      {
        z: noseTipZ + 0.13 * design.noseLengthScale,
        yBottom: 0.58,
        yTop: 0.87,
        halfWidth: maxFairingW * 0.78,
        topRound: isStealth ? 1.42 : 1.05,
        bottomRound: 0.9,
      },
      {
        z: m.steeringHeadZ - 0.04,
        yBottom: 0.54,
        yTop: 0.94,
        halfWidth: maxFairingW * 0.98,
        topRound: isHyper ? 0.98 : 1.2,
        bottomRound: 0.85,
      },
      {
        z: m.steeringHeadZ + 0.16,
        yBottom: isRetro ? 0.58 : 0.44,
        yTop: 0.92,
        halfWidth: maxFairingW,
        topRound: 1.15,
        bottomRound: 0.85,
        waistPinch: 0.08,
      },
      {
        z: -0.04,
        yBottom: isRetro ? 0.62 : 0.34,
        yTop: 0.86,
        halfWidth: maxFairingW * 0.91,
        topRound: 1.1,
        bottomRound: 0.85,
        waistPinch: 0.12,
      },
      {
        z: m.pivotZ - 0.02,
        yBottom: isRetro ? 0.66 : 0.36,
        yTop: 0.76,
        halfWidth: maxFairingW * 0.74,
        topRound: 1.0,
        bottomRound: 0.9,
      },
    ];
    const upperFairing = new THREE.Mesh(
      createLoftedSurface(noseStations, 24, { frontDomeDepth: 0.009, rearDomeDepth: 0.016 }),
      mats.primaryPaint,
    );
    upperFairing.castShadow = true;
    upperFairing.receiveShadow = true;
    group.add(upperFairing);

    // 2. Sculpted Full Lower Side Fairing Cowls + Integrated Belly Pan (connected continuously to upper fairing!)
    if (!isRetro) {
      const lowerFairingStations: LoftStation[] = [
        { z: m.steeringHeadZ - 0.05, yBottom: 0.28, yTop: 0.59, halfWidth: maxFairingW * 0.78, bottomRound: 0.95 },
        { z: m.steeringHeadZ + 0.18, yBottom: 0.21, yTop: 0.56, halfWidth: maxFairingW * 0.96, bottomRound: 1.05 },
        { z: 0.0, yBottom: 0.20, yTop: 0.50, halfWidth: maxFairingW * 0.90, bottomRound: 1.05 },
        { z: m.pivotZ + 0.02, yBottom: 0.22, yTop: 0.42, halfWidth: maxFairingW * 0.76, bottomRound: 0.95 },
        { z: m.pivotZ + 0.16, yBottom: 0.26, yTop: 0.35, halfWidth: 0.11, bottomRound: 0.9 },
      ];
      const lowerBody = new THREE.Mesh(
        createLoftedSurface(lowerFairingStations, 20, { frontDomeDepth: 0.012, rearDomeDepth: 0.014 }),
        mats.secondaryPaint,
      );
      lowerBody.castShadow = true;
      lowerBody.receiveShadow = true;
      group.add(lowerBody);

      // Sculpted Painted Side Aero Wing-Cheeks bridging upper & lower fairings with recessed heat extractor look
      [-1, 1].forEach((side) => {
        const panelGeo = createParametricShell(
          8,
          12,
          (u, v, out) => {
            // v: 0 (front shoulder) -> 1 (rear knee-fairing trailing edge near frame)
            // u: 0 (lower fairing seam) -> 1 (upper tank-collar seam)
            const z = THREE.MathUtils.lerp(m.steeringHeadZ - 0.02, m.pivotZ + 0.02, v);
            const yLow = THREE.MathUtils.lerp(0.32, 0.36, v);
            const yHigh = THREE.MathUtils.lerp(0.84, 0.74, v);
            const y = THREE.MathUtils.lerp(yLow, yHigh, u);
            const profileBulge = Math.sin(v * Math.PI * 0.85 + 0.2) * 0.025;
            const x =
              side *
              (maxFairingW * THREE.MathUtils.lerp(0.86, 0.97, Math.sin(u * Math.PI)) *
                THREE.MathUtils.lerp(1.0, 0.82, v) +
                profileBulge);
            out.set(x, y, z);
          },
          side > 0,
        );
        const sidePanel = new THREE.Mesh(panelGeo, mats.primaryDouble);
        sidePanel.castShadow = true;
        group.add(sidePanel);

        // Contrasting accent speed-stripe sculpted along the side fairing contour
        const stripeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * (maxFairingW * 0.86), 0.78, m.steeringHeadZ - 0.04),
          new THREE.Vector3(side * (maxFairingW * 1.01), 0.64, m.steeringHeadZ + 0.24),
          new THREE.Vector3(side * (maxFairingW * 0.89), 0.48, m.pivotZ - 0.06),
        ]);
        group.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(stripeCurve, 14, 0.013, 6, false),
            mats.accentPaint,
          ),
        );
      });
    } else {
      // Retro half-cowl clean carbon belly spoiler below exposed cylinders
      const chinStations: LoftStation[] = [
        { z: m.steeringHeadZ + 0.10, yBottom: 0.23, yTop: 0.33, halfWidth: 0.13 },
        { z: 0.04, yBottom: 0.21, yTop: 0.33, halfWidth: 0.16 },
        { z: m.pivotZ + 0.10, yBottom: 0.25, yTop: 0.32, halfWidth: 0.10 },
      ];
      group.add(new THREE.Mesh(createLoftedSurface(chinStations, 14), mats.carbon));
    }

    // 3. Style-Specific Architectural Fairing Signatures
    if (style === 'twin-duct') {
      // Twin swept carbon cheek ram-air intakes seated flush along the sculpted nose flanks
      [-1, 1].forEach((side) => {
        const intakeGroup = new THREE.Group();
        intakeGroup.position.set(side * 0.102, 0.692, noseTipZ + 0.068);
        intakeGroup.rotation.y = side * -0.46;

        const bezel = new THREE.Mesh(
          new THREE.BoxGeometry(0.052, 0.028, 0.046),
          mats.carbon,
        );
        intakeGroup.add(bezel);

        const meshGrill = new THREE.Mesh(
          new THREE.BoxGeometry(0.038, 0.016, 0.048),
          mats.darkAlloy,
        );
        meshGrill.position.z = -0.002;
        intakeGroup.add(meshGrill);

        group.add(intakeGroup);
      });
    } else if (style === 'shark-endurance') {
      [-1, 1].forEach((side) => {
        for (let g = 0; g < 3; g += 1) {
          const finCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(
              side * (maxFairingW * 0.99),
              0.70 - g * 0.075,
              m.steeringHeadZ + 0.10 + g * 0.06,
            ),
            new THREE.Vector3(
              side * (maxFairingW * 0.96),
              0.65 - g * 0.075,
              m.steeringHeadZ + 0.24 + g * 0.06,
            ),
          ]);
          group.add(
            new THREE.Mesh(
              new THREE.TubeGeometry(finCurve, 6, 0.011, 6, false),
              mats.carbon,
            ),
          );
        }
      });
    } else if (style === 'gp-monocoque') {
      // Flush sculpted MotoGP chin ram-air lip integrated cleanly into the lower nose contour
      const scoopGroup = new THREE.Group();
      scoopGroup.position.set(0, 0.672, noseTipZ + 0.022);
      scoopGroup.rotation.x = 0.22;

      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(0.088, 0.026, 0.042),
        mats.carbon,
      );
      scoopGroup.add(lip);

      const divider = new THREE.Mesh(
        new THREE.BoxGeometry(0.010, 0.022, 0.046),
        mats.accentPaint,
      );
      scoopGroup.add(divider);

      const intakeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.072, 0.015, 0.044),
        mats.darkAlloy,
      );
      intakeMesh.position.z = -0.001;
      scoopGroup.add(intakeMesh);

      group.add(scoopGroup);
    }

    // 4. Symmetric Outward-Facing Aerodynamic Winglets (rooted inside fairing shoulders, zero negative-scale bugs!)
    if (
      design.hasWinglets ||
      style === 'split-winglet' ||
      style === 'gp-monocoque' ||
      style === 'vortex-aero'
    ) {
      [-1, 1].forEach((side) => {
        const wingGeo = createParametricShell(
          8,
          8,
          (u, v, out) => {
            // u: 0 (fairing root) -> 1 (wingtip)
            // v: 0 (leading edge) -> 1 (trailing edge)
            const span = 0.115;
            const chord = THREE.MathUtils.lerp(0.16, 0.095, u);
            const zLead = m.steeringHeadZ - 0.12 + u * 0.06;
            const z = zLead + v * chord;
            const x = side * (maxFairingW * 0.84 + u * span);
            const airfoilY = Math.sin(v * Math.PI) * 0.012 - v * 0.018 - u * 0.016;
            out.set(x, 0.74 + airfoilY, z);
          },
          side < 0,
        );
        const wing = new THREE.Mesh(wingGeo, mats.carbonDouble);
        wing.castShadow = true;
        group.add(wing);

        // Endplate fence at wingtip
        const tipPlate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.008, 0.055, 6),
          mats.accentPaint,
        );
        tipPlate.rotation.x = Math.PI / 2;
        tipPlate.scale.set(0.5, 1, 2.2);
        tipPlate.position.set(
          side * (maxFairingW * 0.84 + 0.115),
          0.72,
          m.steeringHeadZ - 0.01,
        );
        group.add(tipPlate);

        if (style === 'split-winglet' || style === 'gp-monocoque') {
          const upperWing = wing.clone();
          upperWing.position.set(0, 0.072, 0.02);
          group.add(upperWing);
        }
      });
    }

    // 5. Sleek Curved Polycarbonate Bubble Windscreen (thin open double-sided shell seated flush on nose brow!)
    const screenGeo = createParametricShell(14, 12, (u, v, out) => {
      const s = (u - 0.5) * 2; // -1..+1 left to right
      const zStart = noseTipZ + 0.12 * design.noseLengthScale;
      const zEnd = m.steeringHeadZ + 0.08;
      const z = THREE.MathUtils.lerp(zStart, zEnd, v);
      const halfW = THREE.MathUtils.lerp(0.085, 0.168, Math.pow(v, 0.65));
      const spineY = THREE.MathUtils.lerp(0.845, 1.115, Math.pow(v, 0.78));
      const domeDrop = s * s * THREE.MathUtils.lerp(0.032, 0.145, v);
      out.set(s * halfW, spineY - domeDrop, z);
    });
    group.add(new THREE.Mesh(screenGeo, mats.windscreen));

    // 6. Properly Anchored Stalk-Mounted Aerodynamic Mirrors (rooted directly in upper fairing shoulders!)
    [-1, 1].forEach((side) => {
      const stalkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (maxFairingW * 0.68), 0.90, m.steeringHeadZ - 0.10),
        new THREE.Vector3(side * (maxFairingW * 1.12), 1.01, m.steeringHeadZ - 0.11),
        new THREE.Vector3(side * (maxFairingW * 1.48), 1.045, m.steeringHeadZ - 0.10),
      ]);
      group.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(stalkCurve, 8, 0.0075, 6, false),
          mats.darkAlloy,
        ),
      );

      const pod = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 12, 10),
        mats.carbon,
      );
      pod.scale.set(1.4, 0.62, 0.42);
      pod.position.set(
        side * (maxFairingW * 1.56),
        1.048,
        m.steeringHeadZ - 0.095,
      );
      pod.rotation.y = side * -0.22;
      group.add(pod);

      const glass = new THREE.Mesh(
        new THREE.CircleGeometry(0.032, 12),
        mats.mirrorGlass,
      );
      glass.scale.set(1.32, 0.6, 1);
      glass.position.set(
        side * (maxFairingW * 1.56),
        1.048,
        m.steeringHeadZ - 0.075,
      );
      glass.rotation.y = side * -0.22;
      group.add(glass);
    });
  }

  // 7. Continuous Mid-Chassis Side Infill Panels (physically connects Tank + Frame + Seat + Tail with ZERO gaps!)
  const seatY = design.seatHeightM;
  const bridgeStations: LoftStation[] = [
    { z: -0.02, yBottom: 0.56, yTop: 0.78, halfWidth: 0.185, topRound: 1.1 },
    { z: 0.18, yBottom: 0.59, yTop: seatY - 0.01, halfWidth: 0.16, topRound: 1.1 },
    { z: 0.36, yBottom: 0.64, yTop: seatY + 0.02, halfWidth: 0.145, topRound: 1.1 },
    { z: 0.50, yBottom: 0.72, yTop: seatY + 0.07, halfWidth: 0.125, topRound: 1.05 },
  ];
  const midBridge = new THREE.Mesh(
    createLoftedSurface(bridgeStations, 18),
    mats.secondaryPaint,
  );
  midBridge.castShadow = true;
  midBridge.receiveShadow = true;
  group.add(midBridge);

  return group;
}

interface HeadlightBuildResult {
  group: THREE.Group;
  glowMeshes: THREE.Mesh[];
}

function createHaloQuad(
  width: number,
  height: number,
  mat: THREE.MeshBasicMaterial,
  x: number,
  y: number,
  z: number,
  rotY = 0,
): THREE.Mesh {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  quad.position.set(x, y, z);
  quad.rotation.y = rotY;
  quad.renderOrder = 4;
  return quad;
}

function buildHeadlightAssembly(
  style: HeadlightStyle,
  design: MotorcycleDesignDNA,
  m: ChassisMetrics,
  mats: MotorcycleMaterialSet,
): HeadlightBuildResult {
  const group = new THREE.Group();
  group.name = 'HeadlightAssembly';
  const glowMeshes: THREE.Mesh[] = [];
  const isNaked = design.fairing === 'naked-shroud';
  // Positioned cleanly proud of the nose cowl/mask surface so every bike's headlight is clearly visible day & night
  const zNose = isNaked ? m.steeringHeadZ - 0.246 : m.noseTipZ - 0.012;
  const addHalo = (x: number, y: number, z: number, size: number) => {
    const h = createHaloQuad(size, size * 0.78, mats.headlightGlow, x, y, z - 0.014, Math.PI);
    group.add(h);
    glowMeshes.push(h);
  };

  if (style === 'twin-blade' || style === 'v-fang' || style === 'split-brow') {
    [-1, 1].forEach((side) => {
      // Sculpted dark reflector bezel hugging the nose contour
      const bezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.044, 0.036),
        mats.darkAlloy,
      );
      bezel.position.set(side * 0.072, 0.735, zNose + 0.026);
      bezel.rotation.y = side * -0.42;
      bezel.rotation.z = side * 0.16;
      group.add(bezel);

      // Sweeping DRL signature blade proud of the nose fairing
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.028, 0.722, zNose - 0.002),
        new THREE.Vector3(
          side * 0.095,
          style === 'v-fang' ? 0.768 : 0.752,
          zNose + 0.038,
        ),
        new THREE.Vector3(side * 0.162, 0.805, zNose + 0.105),
      ]);
      group.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(curve, 12, 0.0125, 8, false),
          mats.headlightLed,
        ),
      );

      // High-output projector emitter + clear crystal cover lens
      const emitter = new THREE.Mesh(
        new THREE.SphereGeometry(0.027, 14, 12),
        mats.headlightLed,
      );
      emitter.scale.set(1.25, 0.72, 0.55);
      emitter.position.set(side * 0.074, 0.735, zNose + 0.014);
      emitter.rotation.y = side * -0.38;
      group.add(emitter);

      const cover = new THREE.Mesh(
        new THREE.SphereGeometry(0.031, 12, 10),
        mats.headlightGlass,
      );
      cover.scale.set(1.32, 0.78, 0.45);
      cover.position.set(side * 0.074, 0.735, zNose + 0.009);
      cover.rotation.y = side * -0.38;
      group.add(cover);

      addHalo(side * 0.076, 0.738, zNose + 0.002, 0.24);
    });
  } else if (style === 'cyclops-intake') {
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.068, 0.044, 18),
      mats.darkAlloy,
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, 0.742, zNose + 0.014);
    group.add(housing);

    const projector = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.038, 0.04, 18),
      mats.headlightLed,
    );
    projector.rotation.x = Math.PI / 2;
    projector.position.set(0, 0.742, zNose + 0.002);
    group.add(projector);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.056, 0.0095, 8, 26),
      mats.headlightLed,
    );
    halo.position.set(0, 0.742, zNose - 0.006);
    group.add(halo);

    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 14, 10),
      mats.headlightGlass,
    );
    glass.scale.set(1, 1, 0.35);
    glass.position.set(0, 0.742, zNose - 0.008);
    group.add(glass);

    addHalo(0, 0.742, zNose - 0.01, 0.32);
  } else if (style === 'dual-halo') {
    [-0.068, 0.068].forEach((hx) => {
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.054, 0.056, 0.036, 18),
        mats.darkAlloy,
      );
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(hx, 0.752, zNose + 0.022);
      group.add(bezel);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.047, 0.01, 8, 24),
        mats.headlightLed,
      );
      ring.position.set(hx, 0.752, zNose + 0.008);
      group.add(ring);

      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 14, 10),
        mats.headlightLed,
      );
      core.scale.set(1, 1, 0.45);
      core.position.set(hx, 0.752, zNose + 0.01);
      group.add(core);

      const glass = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 12, 10),
        mats.headlightGlass,
      );
      glass.scale.set(1, 1, 0.32);
      glass.position.set(hx, 0.752, zNose + 0.004);
      group.add(glass);

      addHalo(hx, 0.752, zNose, 0.25);
    });
  } else if (style === 'stacked-projector') {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.098, 0.148, 0.044),
      mats.darkAlloy,
    );
    housing.position.set(0, 0.745, zNose + 0.016);
    group.add(housing);

    [0.708, 0.785].forEach((hy, idx) => {
      const proj = new THREE.Mesh(
        new THREE.CylinderGeometry(idx === 0 ? 0.038 : 0.033, 0.034, 0.042, 18),
        mats.headlightLed,
      );
      proj.rotation.x = Math.PI / 2;
      proj.position.set(0, hy, zNose + 0.002 + idx * 0.01);
      group.add(proj);

      const glass = new THREE.Mesh(
        new THREE.SphereGeometry(0.041, 12, 10),
        mats.headlightGlass,
      );
      glass.scale.set(1, 1, 0.38);
      glass.position.set(0, hy, zNose - 0.004 + idx * 0.01);
      group.add(glass);

      addHalo(0, hy, zNose - 0.006 + idx * 0.01, 0.24);
    });
  } else if (style === 'wrap-visor') {
    const backingCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.155, 0.786, zNose + 0.107),
      new THREE.Vector3(-0.074, 0.748, zNose + 0.032),
      new THREE.Vector3(0, 0.735, zNose + 0.008),
      new THREE.Vector3(0.074, 0.748, zNose + 0.032),
      new THREE.Vector3(0.155, 0.786, zNose + 0.107),
    ]);
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(backingCurve, 20, 0.023, 10, false),
        mats.darkAlloy,
      ),
    );

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.155, 0.786, zNose + 0.095),
      new THREE.Vector3(-0.074, 0.748, zNose + 0.018),
      new THREE.Vector3(0, 0.735, zNose - 0.006),
      new THREE.Vector3(0.074, 0.748, zNose + 0.018),
      new THREE.Vector3(0.155, 0.786, zNose + 0.095),
    ]);
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(curve, 20, 0.017, 10, false),
        mats.headlightLed,
      ),
    );
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(curve, 20, 0.022, 8, false),
        mats.headlightGlass,
      ),
    );
    addHalo(-0.06, 0.746, zNose + 0.002, 0.24);
    addHalo(0.06, 0.746, zNose + 0.002, 0.24);
  } else {
    // triple-led cluster
    [-0.088, 0, 0.088].forEach((hx, idx) => {
      const bz = zNose + 0.004 + Math.abs(hx) * 0.3;
      const by = 0.742 + Math.abs(hx) * 0.2;
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(idx === 1 ? 0.042 : 0.032, 0.036, 0.034, 14),
        mats.darkAlloy,
      );
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(hx, by, bz + 0.014);
      group.add(bezel);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(idx === 1 ? 0.035 : 0.026, 14, 10),
        mats.headlightLed,
      );
      bulb.scale.set(1.18, 0.74, 0.52);
      bulb.position.set(hx, by, bz);
      group.add(bulb);

      const glass = new THREE.Mesh(
        new THREE.SphereGeometry(idx === 1 ? 0.039 : 0.03, 12, 10),
        mats.headlightGlass,
      );
      glass.scale.set(1.2, 0.78, 0.38);
      glass.position.set(hx, by, bz - 0.004);
      group.add(glass);

      addHalo(hx, by, bz - 0.006, idx === 1 ? 0.26 : 0.19);
    });
  }

  return { group, glowMeshes };
}

function buildFuelTank(
  style: TankStyle,
  design: MotorcycleDesignDNA,
  m: ChassisMetrics,
  mats: MotorcycleMaterialSet,
): THREE.Group {
  const group = new THREE.Group();
  const wScale = design.tankWidthScale;
  const humpBoost =
    style === 'endurance-hump'
      ? 0.055
      : style === 'muscular-naked'
        ? 0.045
        : style === 'compact-track'
          ? -0.02
          : 0.0;

  // Starts seamlessly right behind the steering head neck & overlaps cleanly into upper fairing & saddle
  const tankFrontZ = m.steeringHeadZ + 0.01;
  const tankRearZ = style === 'long-hyper' ? 0.22 : 0.17;

  const tankStations: LoftStation[] = [
    {
      z: tankFrontZ,
      yBottom: 0.74,
      yTop: 0.91,
      halfWidth: 0.14 * wScale,
      topRound: style === 'angular-stealth' ? 1.52 : 1.05,
    },
    {
      z: tankFrontZ + 0.17,
      yBottom: 0.67,
      yTop: 1.03 + humpBoost,
      halfWidth: 0.215 * wScale,
      topRound: style === 'angular-stealth' ? 1.46 : 0.98,
      waistPinch:
        style === 'deep-scallop' || style === 'sculpted-race' ? 0.16 : 0.08,
    },
    {
      z: 0.01,
      yBottom: 0.65,
      yTop: 1.01 + humpBoost * 0.65,
      halfWidth: 0.20 * wScale,
      topRound: 1.0,
      waistPinch: style === 'deep-scallop' ? 0.22 : 0.13,
    },
    {
      z: tankRearZ,
      yBottom: 0.66,
      yTop: design.seatHeightM + 0.015,
      halfWidth: 0.13 * wScale,
      topRound: 0.96,
    },
  ];

  const tankMesh = new THREE.Mesh(
    createLoftedSurface(tankStations, 22),
    mats.primaryPaint,
  );
  tankMesh.castShadow = true;
  tankMesh.receiveShadow = true;
  group.add(tankMesh);

  // Recessed carbon center airbox cover & flush CNC billet aluminum fuel cap
  const spineStations: LoftStation[] = [
    { z: tankFrontZ + 0.03, yBottom: 0.89, yTop: 0.93, halfWidth: 0.048 },
    {
      z: tankFrontZ + 0.18,
      yBottom: 1.0 + humpBoost,
      yTop: 1.042 + humpBoost,
      halfWidth: 0.064,
    },
    { z: 0.07, yBottom: 0.93, yTop: 0.965, halfWidth: 0.048 },
  ];
  group.add(new THREE.Mesh(createLoftedSurface(spineStations, 12), mats.carbon));

  const fuelCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.038, 0.014, 16),
    mats.chrome,
  );
  fuelCap.position.set(0, 1.035 + humpBoost, tankFrontZ + 0.19);
  fuelCap.rotation.x = 0.14;
  group.add(fuelCap);

  return group;
}

interface TailBuildResult {
  group: THREE.Group;
  taillightGlowMesh: THREE.Mesh;
  rearLeftPod: THREE.Group;
  rearRightPod: THREE.Group;
  rearLeftGlow: THREE.Mesh;
  rearRightGlow: THREE.Mesh;
}

export function buildIndicatorPod(params: {
  side: -1 | 1;
  isRear: boolean;
  ledMat: THREE.MeshStandardMaterial;
  glowMat: THREE.MeshBasicMaterial;
  housingMat: THREE.MeshStandardMaterial;
  scale?: number;
}): { pod: THREE.Group; glow: THREE.Mesh } {
  const { side, isRear, ledMat, glowMat, housingMat, scale = 1 } = params;
  const pod = new THREE.Group();
  pod.name = `${isRear ? 'Rear' : 'Front'}${side < 0 ? 'Left' : 'Right'}AmberIndicator`;

  // Flexible black rubber stalk bridging chassis/fairing cleanly to the LED head
  const stalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.01, 0.046, 8),
    housingMat,
  );
  stalk.rotation.z = Math.PI / 2;
  stalk.position.set(side * 0.02, 0, 0);
  pod.add(stalk);

  // Sleek aerodynamic indicator bezel housing
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.022, 0.028),
    housingMat,
  );
  housing.position.set(side * 0.048, 0, 0);
  pod.add(housing);

  // Bright sculpted wraparound amber LED lens visible from front, side, and rear-chase angles
  const lens = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.018, 0.032),
    ledMat,
  );
  lens.position.set(side * 0.052, 0, isRear ? 0.004 : -0.004);
  pod.add(lens);

  // Side-tip amber diffuser dome for unmistakable lateral visibility
  const tipLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 10, 8),
    ledMat,
  );
  tipLens.scale.set(1.2, 0.85, 0.9);
  tipLens.position.set(side * 0.072, 0, 0);
  pod.add(tipLens);

  // Soft amber optical halo quad (oriented cleanly toward viewer + crossed quad for side visibility)
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), glowMat);
  glow.position.set(side * 0.058, 0, isRear ? 0.024 : -0.024);
  glow.renderOrder = 5;
  pod.add(glow);

  const sideGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), glowMat);
  sideGlow.position.set(side * 0.078, 0, 0);
  sideGlow.rotation.y = side * (Math.PI / 2);
  sideGlow.renderOrder = 5;
  pod.add(sideGlow);

  pod.scale.setScalar(scale);
  return { pod, glow };
}

function buildSeatAndTail(
  style: TailStyle,
  design: MotorcycleDesignDNA,
  m: ChassisMetrics,
  mats: MotorcycleMaterialSet,
): TailBuildResult {
  const group = new THREE.Group();
  const seatY = design.seatHeightM;
  const tailTipZ =
    style === 'stubby-fighter'
      ? m.rearZ + 0.10
      : m.rearZ + 0.29 * design.tailLengthScale;

  // 1. Contoured Sport Saddle seated solidly on the mid-chassis side panels
  const seatStations: LoftStation[] = [
    { z: 0.09, yBottom: seatY - 0.075, yTop: seatY + 0.015, halfWidth: 0.12 },
    { z: 0.25, yBottom: seatY - 0.085, yTop: seatY, halfWidth: 0.15, topRound: 1.25 },
    { z: 0.43, yBottom: seatY - 0.055, yTop: seatY + 0.045, halfWidth: 0.135, topRound: 1.1 },
  ];
  const seatMesh = new THREE.Mesh(
    createLoftedSurface(seatStations, 18),
    mats.seatLeather,
  );
  seatMesh.castShadow = true;
  group.add(seatMesh);

  // 2. Sculpted Continuous Tail Cowl overlapping seamlessly into the seat rear and mid-chassis
  const tailPeakY =
    style === 'razor-gp' || style === 'monoposto-blade'
      ? seatY + 0.18
      : style === 'stubby-fighter'
        ? seatY + 0.13
        : seatY + 0.15;

  const tailStations: LoftStation[] = [
    { z: 0.34, yBottom: seatY - 0.12, yTop: seatY + 0.03, halfWidth: 0.145, topRound: 1.1 },
    {
      z: (0.34 + tailTipZ) * 0.54,
      yBottom: seatY - 0.03,
      yTop: tailPeakY,
      halfWidth: style === 'aero-tunnel' ? 0.145 : 0.12,
      topRound: 1.15,
    },
    {
      z: tailTipZ,
      yBottom: tailPeakY - 0.055,
      yTop: tailPeakY + 0.01,
      halfWidth: style === 'dual-sport' ? 0.075 : 0.035,
    },
  ];
  const tailCowl = new THREE.Mesh(
    createLoftedSurface(tailStations, 20, { frontDomeDepth: 0.016, rearDomeDepth: 0.007 }),
    mats.primaryPaint,
  );
  tailCowl.castShadow = true;
  tailCowl.receiveShadow = true;
  group.add(tailCowl);

  // Aero-tunnel rear wings or speed-fin dorsal accents rooted cleanly in the tail
  if (style === 'aero-tunnel' || style === 'speed-fin') {
    [-1, 1].forEach((side) => {
      const finCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.115, seatY + 0.03, 0.44),
        new THREE.Vector3(side * 0.135, tailPeakY - 0.02, tailTipZ - 0.12),
        new THREE.Vector3(side * 0.045, tailPeakY - 0.01, tailTipZ - 0.01),
      ]);
      group.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(finCurve, 10, 0.016, 6, false),
          mats.carbon,
        ),
      );
    });
  }

  // Structural subframe spars connecting main frame pivot cleanly up into the tail undertray
  [-0.095, 0.095].forEach((sx) => {
    const strutPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 1.45, m.pivotY + 0.16, m.pivotZ),
      new THREE.Vector3(sx, seatY - 0.08, 0.44),
      new THREE.Vector3(sx * 0.55, tailPeakY - 0.06, tailTipZ - 0.14),
    ]);
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(strutPath, 10, 0.015, 6, false),
        mats.frameMetal,
      ),
    );
  });

  // Sculpted curved taillight bezel hugging the tapered tail tip + bright LED taillight signature
  const tailBezelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.072, tailPeakY - 0.038, tailTipZ - 0.034),
    new THREE.Vector3(0, tailPeakY - 0.024, tailTipZ + 0.008),
    new THREE.Vector3(0.072, tailPeakY - 0.038, tailTipZ - 0.034),
  ]);
  const tailBezel = new THREE.Mesh(
    new THREE.TubeGeometry(tailBezelCurve, 12, 0.020, 8, false),
    mats.darkAlloy,
  );
  group.add(tailBezel);

  const tailLedCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.072, tailPeakY - 0.038, tailTipZ - 0.022),
    new THREE.Vector3(0, tailPeakY - 0.024, tailTipZ + 0.018),
    new THREE.Vector3(0.072, tailPeakY - 0.038, tailTipZ - 0.022),
  ]);
  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(tailLedCurve, 12, 0.014, 8, false),
      mats.taillightLed,
    ),
  );

  const taillightGlowMesh = createHaloQuad(
    0.34,
    0.16,
    mats.taillightGlow,
    0,
    tailPeakY - 0.026,
    tailTipZ + 0.034,
    0,
  );
  group.add(taillightGlowMesh);

  // Sleek under-tail license/indicator stalk bridge holding rear-left & rear-right amber indicators
  const tailTidyArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.018, 0.042),
    mats.darkAlloy,
  );
  tailTidyArm.position.set(0, tailPeakY - 0.082, tailTipZ - 0.055);
  group.add(tailTidyArm);

  const tailTidyNeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.054, 0.024),
    mats.darkAlloy,
  );
  tailTidyNeck.position.set(0, tailPeakY - 0.058, tailTipZ - 0.068);
  tailTidyNeck.rotation.x = 0.28;
  group.add(tailTidyNeck);

  const rearLeft = buildIndicatorPod({
    side: -1,
    isRear: true,
    ledMat: mats.indicatorLeftLed,
    glowMat: mats.indicatorLeftGlow,
    housingMat: mats.darkAlloy,
    scale: 1.04,
  });
  rearLeft.pod.position.set(-0.068, tailPeakY - 0.082, tailTipZ - 0.055);
  group.add(rearLeft.pod);

  const rearRight = buildIndicatorPod({
    side: 1,
    isRear: true,
    ledMat: mats.indicatorRightLed,
    glowMat: mats.indicatorRightGlow,
    housingMat: mats.darkAlloy,
    scale: 1.04,
  });
  rearRight.pod.position.set(0.068, tailPeakY - 0.082, tailTipZ - 0.055);
  group.add(rearRight.pod);

  return {
    group,
    taillightGlowMesh,
    rearLeftPod: rearLeft.pod,
    rearRightPod: rearRight.pod,
    rearLeftGlow: rearLeft.glow,
    rearRightGlow: rearRight.glow,
  };
}

function buildEngineAndFrame(
  design: MotorcycleDesignDNA,
  m: ChassisMetrics,
  mats: MotorcycleMaterialSet,
): THREE.Group {
  const group = new THREE.Group();

  // 1. Sculpted Cast-Aluminum Crankcase & Cylinder Block nested solidly inside the chassis
  const crankcase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.138, 0.34, 16),
    mats.engineMetal,
  );
  crankcase.rotation.z = Math.PI / 2;
  crankcase.position.set(0, 0.40, 0.01);
  crankcase.castShadow = true;
  group.add(crankcase);

  const addCylBank = (tiltX: number, zOff: number, width: number) => {
    const bank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.108, 0.118, width, 12),
      mats.engineMetal,
    );
    bank.rotation.z = Math.PI / 2;
    bank.scale.set(1.2, 1, 0.85);
    bank.position.set(0, 0.54, zOff);
    bank.rotation.x = tiltX;
    group.add(bank);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.096, width * 0.92, 10),
      mats.darkAlloy,
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.set(0, 0.63, zOff - Math.sin(tiltX) * 0.06);
    group.add(cap);
  };

  if (design.engineLayout === 'v4' || design.engineLayout === 'vtwin') {
    addCylBank(0.45, -0.14, design.engineLayout === 'vtwin' ? 0.25 : 0.31);
    addCylBank(-0.42, 0.13, design.engineLayout === 'vtwin' ? 0.25 : 0.31);
  } else {
    addCylBank(0.38, -0.11, design.engineLayout === 'triple' ? 0.29 : 0.35);
  }

  // Right-side machined clutch cover & left-side stator cover
  const clutchCover = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.094, 0.055, 18),
    mats.darkAlloy,
  );
  clutchCover.rotation.z = Math.PI / 2;
  clutchCover.position.set(0.185, 0.39, 0.03);
  group.add(clutchCover);

  const statorCover = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.086, 0.048, 16),
    mats.darkAlloy,
  );
  statorCover.rotation.z = Math.PI / 2;
  statorCover.position.set(-0.18, 0.39, -0.02);
  group.add(statorCover);

  // Curved aluminum radiator core behind front wheel
  const radCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.15, 0.56, m.steeringHeadZ + 0.08),
    new THREE.Vector3(0, 0.56, m.steeringHeadZ + 0.04),
    new THREE.Vector3(0.15, 0.56, m.steeringHeadZ + 0.08),
  ]);
  for (let row = 0; row < 5; row += 1) {
    const fin = new THREE.Mesh(
      new THREE.TubeGeometry(radCurve, 10, 0.014, 6, false),
      mats.darkAlloy,
    );
    fin.position.y = -row * 0.044;
    group.add(fin);
  }

  // 2. Main Chassis Frame connecting exact Steering Head -> exact Swingarm Pivot
  [-1, 1].forEach((side) => {
    if (design.frame === 'trellis-steel') {
      const upperTube = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.075, m.steeringHeadY - 0.02, m.steeringHeadZ),
        new THREE.Vector3(side * 0.19, 0.71, -0.04),
        new THREE.Vector3(side * 0.165, m.pivotY + 0.16, m.pivotZ),
      ]);
      const lowerTube = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.075, m.steeringHeadY - 0.14, m.steeringHeadZ + 0.04),
        new THREE.Vector3(side * 0.18, 0.57, -0.04),
        new THREE.Vector3(side * 0.165, m.pivotY + 0.02, m.pivotZ),
      ]);
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(upperTube, 12, 0.015, 8, false), mats.frameMetal),
      );
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(lowerTube, 12, 0.014, 8, false), mats.frameMetal),
      );

      const braceA = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.13, 0.77, m.steeringHeadZ + 0.16),
        new THREE.Vector3(side * 0.18, 0.58, -0.03),
      ]);
      const braceB = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.19, 0.70, -0.03),
        new THREE.Vector3(side * 0.165, m.pivotY + 0.04, m.pivotZ),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(braceA, 6, 0.01, 6, false), mats.frameMetal));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(braceB, 6, 0.01, 6, false), mats.frameMetal));
    } else {
      const sparCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.072, m.steeringHeadY - 0.03, m.steeringHeadZ),
        new THREE.Vector3(side * 0.195, 0.70, -0.05),
        new THREE.Vector3(side * 0.175, m.pivotY + 0.13, m.pivotZ),
        new THREE.Vector3(side * 0.16, m.pivotY - 0.02, m.pivotZ + 0.02),
      ]);
      group.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(sparCurve, 14, 0.028, 8, false),
          design.frame === 'carbon-mono' ? mats.carbon : mats.frameMetal,
        ),
      );
    }
  });

  // Steering head column tube connecting upper & lower frame rails cleanly
  const headTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.18, 12),
    mats.frameMetal,
  );
  headTube.position.set(0, m.steeringHeadY - 0.08, m.steeringHeadZ);
  headTube.rotation.x = 0.45;
  group.add(headTube);

  return group;
}

function buildRearSuspensionAndDrivetrain(
  swingarmStyle: SwingarmStyle,
  design: MotorcycleDesignDNA,
  m: ChassisMetrics,
  mats: MotorcycleMaterialSet,
): { group: THREE.Group; swingarmPivot: THREE.Group } {
  const group = new THREE.Group();
  const halfSwingX = design.rearTireWidthM * 0.5 + 0.046;

  // Articulated swingarm assembly pivoted at exact frame swingarm pivot (0, pivotY, pivotZ)
  // so swingarm, rear axle, brake caliper & hugger stay dead-locked to the grounded rear wheel hub!
  const swingarmPivot = new THREE.Group();
  swingarmPivot.name = 'RearSwingarmPivot';
  swingarmPivot.position.set(0, m.pivotY, m.pivotZ);
  group.add(swingarmPivot);

  const swingarmContent = new THREE.Group();
  swingarmContent.position.set(0, -m.pivotY, -m.pivotZ);
  swingarmPivot.add(swingarmContent);

  // 1. Swingarm connecting exact pivotZ -> exact rearZ
  const sides = swingarmStyle === 'single-sided' ? [-1] : [-1, 1];
  sides.forEach((side) => {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.135, m.pivotY, m.pivotZ),
      new THREE.Vector3(side * (halfSwingX * 0.96), m.pivotY + 0.04, (m.pivotZ + m.rearZ) * 0.5),
      new THREE.Vector3(side * halfSwingX, m.rearRadius, m.rearZ),
    ]);
    const armRadius = swingarmStyle === 'single-sided' ? 0.036 : 0.026;
    const arm = new THREE.Mesh(
      new THREE.TubeGeometry(armCurve, 14, armRadius, 8, false),
      mats.frameMetal,
    );
    arm.castShadow = true;
    swingarmContent.add(arm);

    if (swingarmStyle === 'truss-braced' || swingarmStyle === 'gull-double') {
      const lowerBrace = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.125, m.pivotY - 0.055, m.pivotZ + 0.04),
        new THREE.Vector3(side * (halfSwingX * 0.92), m.pivotY - 0.095, (m.pivotZ + m.rearZ) * 0.54),
        new THREE.Vector3(side * halfSwingX, m.rearRadius - 0.015, m.rearZ - 0.03),
      ]);
      swingarmContent.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(lowerBrace, 10, 0.014, 6, false),
          mats.frameMetal,
        ),
      );
    }
  });

  // Rear axle shaft
  const rearAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, halfSwingX * 2.08, 12),
    mats.chrome,
  );
  rearAxle.rotation.z = Math.PI / 2;
  rearAxle.position.set(0, m.rearRadius, m.rearZ);
  swingarmContent.add(rearAxle);

  // Rear brake caliper mounted solidly on right side of rear disc
  const rearCaliper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.036, 0.055, 10),
    mats.caliperMetal,
  );
  rearCaliper.position.set(
    design.rearTireWidthM * 0.36,
    m.rearRadius + 0.085,
    m.rearZ - 0.055,
  );
  swingarmContent.add(rearCaliper);

  // 2. Central Rear Coilover Monoshock (Helical spring + damper shaft)
  const shockTop = new THREE.Vector3(0, 0.63, m.pivotZ + 0.05);
  const shockBot = new THREE.Vector3(0, 0.35, m.pivotZ + 0.19);
  const shockDir = new THREE.Vector3().subVectors(shockBot, shockTop);
  const shockLen = shockDir.length();

  const damper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, shockLen, 10),
    mats.chrome,
  );
  damper.position.copy(shockTop).addScaledVector(shockDir, 0.5);
  damper.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    shockDir.clone().normalize(),
  );
  group.add(damper);

  const helixPts: THREE.Vector3[] = [];
  const turns = 7;
  const samples = 44;
  const axis = shockDir.clone().normalize();
  const perp1 = new THREE.Vector3(1, 0, 0);
  const perp2 = new THREE.Vector3().crossVectors(axis, perp1).normalize();
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const angle = t * turns * Math.PI * 2;
    const r = 0.032;
    const pt = shockTop
      .clone()
      .addScaledVector(shockDir, 0.14 + t * 0.72)
      .addScaledVector(perp1, Math.cos(angle) * r)
      .addScaledVector(perp2, Math.sin(angle) * r);
    helixPts.push(pt);
  }
  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 44, 0.0065, 6, false),
      mats.caliperMetal,
    ),
  );

  // 3. Continuous Roller Drive Chain (left side, moves cleanly with swingarm)
  const chainX = -design.rearTireWidthM * 0.36;
  const frontSprocketZ = m.pivotZ - 0.04;
  const frontSprocketY = m.pivotY;
  const rearSprocketR = m.rearRadius * 0.69 * 0.48;

  const chainPts = [
    new THREE.Vector3(chainX, frontSprocketY + 0.048, frontSprocketZ),
    new THREE.Vector3(chainX, m.rearRadius + rearSprocketR, m.rearZ),
    new THREE.Vector3(chainX, m.rearRadius, m.rearZ + rearSprocketR),
    new THREE.Vector3(chainX, m.rearRadius - rearSprocketR, m.rearZ),
    new THREE.Vector3(chainX, frontSprocketY - 0.048, frontSprocketZ),
    new THREE.Vector3(chainX, frontSprocketY, frontSprocketZ - 0.048),
  ];
  swingarmContent.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts, true), 36, 0.009, 6, true),
      mats.chainMetal,
    ),
  );

  // 4. Sleek Curved Carbon Rear Tire Hugger hugging rear tire arc cleanly
  const huggerGeo = createTireFenderShell(
    m.rearRadius + 0.022,
    design.rearTireWidthM * 0.55,
    -1.25,
    -0.08,
    0.036,
  );
  const hugger = new THREE.Mesh(huggerGeo, mats.carbonDouble);
  hugger.position.set(0, m.rearRadius, m.rearZ);
  swingarmContent.add(hugger);

  return { group, swingarmPivot };
}

function buildExhaustSystem(
  style: ExhaustStyle,
  m: ChassisMetrics,
  mats: MotorcycleMaterialSet,
): THREE.Group {
  const group = new THREE.Group();

  // 4 header downpipes exiting cylinder head into under-engine collector
  [-0.085, -0.028, 0.028, 0.085].forEach((hx) => {
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hx, 0.54, m.steeringHeadZ + 0.16),
      new THREE.Vector3(hx * 1.12, 0.35, m.steeringHeadZ + 0.11),
      new THREE.Vector3(hx * 0.65, 0.23, m.steeringHeadZ + 0.28),
      new THREE.Vector3(hx * 0.35, 0.22, 0.06),
    ]);
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(headerCurve, 12, 0.015, 6, false),
        mats.titaniumExhaust,
      ),
    );
  });

  const addCanister = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    rStart: number,
    rEnd: number,
    mat: THREE.Material,
    hangerAnchor?: THREE.Vector3,
  ) => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(rEnd, rStart, len, 14),
      mat,
    );
    can.position.copy(start).addScaledVector(dir, 0.5);
    can.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    can.castShadow = true;
    group.add(can);

    const bore = new THREE.Mesh(
      new THREE.CylinderGeometry(rEnd * 0.74, rEnd * 0.74, 0.02, 12),
      mats.exhaustBore,
    );
    bore.position.copy(end);
    bore.quaternion.copy(can.quaternion);
    group.add(bore);

    if (hangerAnchor) {
      const midPoint = start.clone().lerp(end, 0.55);
      const hangerCurve = new THREE.CatmullRomCurve3([midPoint, hangerAnchor]);
      group.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(hangerCurve, 4, 0.008, 6, false),
          mats.frameMetal,
        ),
      );
    }
  };

  if (style === 'underslung-gp' || style === 'belly-slash') {
    const mid = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 0.22, 0.08),
      new THREE.Vector3(0.18, 0.23, 0.32),
      new THREE.Vector3(0.24, 0.31, 0.46),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(mid, 10, 0.024, 8, false), mats.titaniumExhaust),
    );
    addCanister(
      new THREE.Vector3(0.22, 0.29, 0.42),
      new THREE.Vector3(0.245, 0.36, 0.60),
      0.036,
      0.044,
      style === 'belly-slash' ? mats.titaniumExhaust : mats.carbon,
      new THREE.Vector3(0.20, 0.40, 0.32),
    );
  } else if (style === 'dual-undertail') {
    [-0.072, 0.072].forEach((sx) => {
      const upPipe = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.5, 0.22, 0.12),
        new THREE.Vector3(sx * 1.4, 0.48, 0.36),
        new THREE.Vector3(sx, 0.78, m.rearZ - 0.04),
      ]);
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(upPipe, 14, 0.02, 8, false), mats.titaniumExhaust),
      );
      addCanister(
        new THREE.Vector3(sx, 0.78, m.rearZ - 0.06),
        new THREE.Vector3(sx, 0.84, m.rearZ + 0.24),
        0.033,
        0.037,
        mats.titaniumExhaust,
      );
    });
  } else if (style === 'twin-symmetrical') {
    [-1, 1].forEach((side) => {
      const link = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.08, 0.22, 0.10),
        new THREE.Vector3(side * 0.21, 0.28, 0.38),
        new THREE.Vector3(side * 0.245, 0.42, m.rearZ - 0.14),
      ]);
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(link, 12, 0.021, 8, false), mats.titaniumExhaust),
      );
      addCanister(
        new THREE.Vector3(side * 0.24, 0.40, m.rearZ - 0.16),
        new THREE.Vector3(side * 0.255, 0.55, m.rearZ + 0.20),
        0.04,
        0.048,
        mats.carbon,
        new THREE.Vector3(side * 0.14, 0.72, 0.46),
      );
    });
  } else if (style === 'triple-shorty') {
    const link = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 0.22, 0.10),
      new THREE.Vector3(0.21, 0.28, 0.36),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(link, 8, 0.024, 8, false), mats.titaniumExhaust),
    );
    [0, 1, 2].forEach((idx) => {
      addCanister(
        new THREE.Vector3(0.21, 0.27 + idx * 0.05, 0.35 + idx * 0.02),
        new THREE.Vector3(0.245, 0.35 + idx * 0.05, 0.58 + idx * 0.03),
        0.019,
        0.023,
        mats.titaniumExhaust,
      );
    });
  } else if (style === 'high-titanium') {
    const link = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 0.22, 0.10),
      new THREE.Vector3(0.21, 0.34, 0.36),
      new THREE.Vector3(0.235, 0.51, m.rearZ - 0.12),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(link, 12, 0.022, 8, false), mats.titaniumExhaust),
    );
    addCanister(
      new THREE.Vector3(0.23, 0.49, m.rearZ - 0.14),
      new THREE.Vector3(0.23, 0.67, m.rearZ + 0.20),
      0.038,
      0.046,
      mats.titaniumExhaust,
      new THREE.Vector3(0.13, 0.75, 0.52),
    );
  } else {
    const link = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 0.22, 0.10),
      new THREE.Vector3(0.21, 0.28, 0.36),
      new THREE.Vector3(0.245, 0.41, m.rearZ - 0.14),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(link, 12, 0.023, 8, false), mats.titaniumExhaust),
    );
    addCanister(
      new THREE.Vector3(0.24, 0.39, m.rearZ - 0.16),
      new THREE.Vector3(0.255, 0.55, m.rearZ + 0.22),
      0.042,
      0.052,
      mats.carbon,
      new THREE.Vector3(0.14, 0.72, 0.48),
    );
  }

  return group;
}

export interface MotorcycleKinematicsMetrics {
  wheelbaseM: number;
  frontRadius: number;
  rearRadius: number;
  frontTireHalfWidth: number;
  rearTireHalfWidth: number;
  frontZ: number;
  rearZ: number;
  steeringHeadZ: number;
  steeringHeadY: number;
  pivotZ: number;
  pivotY: number;
  rakeRad: number;
  forkLength: number;
}

export interface FlightPodHandle {
  group: THREE.Group;
  retractedPos: [number, number, number];
  deployedPos: [number, number, number];
  retractedRot: [number, number, number];
  deployedRot: [number, number, number];
  retractedScale?: [number, number, number];
  deployedScale?: [number, number, number];
}

export interface FlightBikeAnimHandles {
  pods: FlightPodHandle[];
  thrusterCones: THREE.Mesh[];
  thrusterMats: THREE.MeshBasicMaterial[];
  emissivePanelMats: THREE.MeshStandardMaterial[];
  wheelGlowMats: THREE.MeshStandardMaterial[];
  nosGlowMats?: THREE.MeshStandardMaterial[];
  drlMats?: THREE.MeshStandardMaterial[];
  brakeRotorGlowMats?: THREE.MeshStandardMaterial[];
  brakeCaliperGlowMats?: THREE.MeshStandardMaterial[];
  brakePulseMeshes?: THREE.Mesh[];
  shadowMesh: THREE.Mesh;
}

export interface BuiltMotorcycleParts {
  root: THREE.Group;
  leanPivot: THREE.Group;
  wheeliePivot: THREE.Group;
  bikeBody: THREE.Group;
  steeringPivot: THREE.Group;
  frontForkSlider: THREE.Group;
  frontWheelMount: THREE.Group;
  frontWheelSpin: THREE.Group;
  rearWheelSpin: THREE.Group;
  rearSwingarmPivot: THREE.Group;
  riderSeatMount: THREE.Group;
  leftGripAnchor: THREE.Object3D;
  rightGripAnchor: THREE.Object3D;
  leftFootpegAnchor: THREE.Object3D;
  rightFootpegAnchor: THREE.Object3D;
  cameraChaseAnchor: THREE.Object3D;
  headlightBeam: THREE.SpotLight | null;
  headlightGlowMeshes: THREE.Mesh[];
  taillightGlowMesh: THREE.Mesh;
  indicatorLeftPods: THREE.Object3D[];
  indicatorRightPods: THREE.Object3D[];
  indicatorLeftGlows: THREE.Mesh[];
  indicatorRightGlows: THREE.Mesh[];
  nitroFlameGroup: THREE.Group;
  underglowMesh: THREE.Mesh;
  shadowMesh?: THREE.Mesh;
  flightAnimHandles?: FlightBikeAnimHandles;
  sideStand?: SideStandAnimHandle;
  brandingGroup?: THREE.Group;
  materials: MotorcycleMaterialSet;
  kinematics: MotorcycleKinematicsMetrics;
  lightingAudioConfig: BikeLightingAudioConfig;
}

/**
 * Constructs a completely assembled, structurally connected 3D superbike.
 * Exact shared asset used identically in both Showroom and live Gameplay.
 * Both wheels sit flush on Y = 0, with correct positive fork rake placing the
 * front wheel cleanly forward under the nose fairing.
 */
export function buildDetailedMotorcycle(
  spec: MotorcycleSpec,
  livery: BikeLivery,
  mode: 'showroom' | 'racing',
  customization?: BikeCustomization,
): BuiltMotorcycleParts {
  if (spec.isFlyingBike) {
    const flyingParts = buildFuturisticFlyingMotorcycle(
      spec,
      livery,
      mode,
      customization,
    );
    const attached = attachBikeBrandingAndStand(
      flyingParts,
      spec,
      livery,
      customization,
    );
    flyingParts.sideStand = attached.sideStand;
    flyingParts.brandingGroup = attached.brandingGroup;
    return flyingParts;
  }
  const design = spec.design;
  const mats = createMotorcycleMaterials(livery, design, customization);
  const effectiveSpokeStyle = customization?.rimStyle ?? design.wheels;

  const frontRadius = 0.31;
  const rearRadius = 0.32;
  const halfWheelbase = design.wheelbaseM * 0.5;
  const frontZ = -halfWheelbase;
  const rearZ = halfWheelbase;
  const steeringHeadZ = frontZ + 0.285;
  const steeringHeadY = 0.855;
  const pivotZ = rearZ - 0.50;
  const pivotY = 0.385;
  const noseTipZ = frontZ - 0.165 * design.noseLengthScale;

  const metrics: ChassisMetrics = {
    frontRadius,
    rearRadius,
    frontZ,
    rearZ,
    steeringHeadZ,
    steeringHeadY,
    pivotZ,
    pivotY,
    noseTipZ,
  };

  const root = new THREE.Group();
  root.name = `Superbike_${spec.id}`;

  const leanPivot = new THREE.Group();
  leanPivot.name = 'LeanPivot';
  root.add(leanPivot);

  const shadowGeo = new THREE.PlaneGeometry(0.95, design.wheelbaseM * 1.48);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadow);
  shadowMesh.position.y = 0.012;
  leanPivot.add(shadowMesh);

  // Pivot chassis pitch & wheelie around exact REAR AXLE CENTER (0, rearRadius, rearZ)
  // so rear wheel stays 100% grounded at Y = 0 across ALL pitch and wheelie angles!
  const wheeliePivot = new THREE.Group();
  wheeliePivot.name = 'WheelieRearAxlePivot';
  wheeliePivot.position.set(0, rearRadius, rearZ);
  leanPivot.add(wheeliePivot);

  const bikeBody = new THREE.Group();
  bikeBody.name = 'BikeChassisBody';
  bikeBody.position.set(0, -rearRadius, -rearZ);
  wheeliePivot.add(bikeBody);

  // --- REAR WHEEL (grounded directly on leanPivot at exact Y = rearRadius -> bottom Y = 0.000) ---
  const rearWheelSpin = buildWheelAssembly({
    outerRadius: rearRadius,
    tireWidth: design.rearTireWidthM,
    spokeStyle: effectiveSpokeStyle,
    isFront: false,
    mats,
    bikeId: spec.id,
    livery,
    customization,
  });
  rearWheelSpin.position.set(0, rearRadius, rearZ);
  leanPivot.add(rearWheelSpin);

  // --- FRONT USD SUSPENSION, STEERING FORKS, FENDER & FRONT WHEEL ---
  // Positive rakeRad rotates downward fork vector (0, -L, 0) FORWARD (-Z) to exact (0, frontRadius, frontZ)!
  const rakeRad = Math.atan2(steeringHeadZ - frontZ, steeringHeadY - frontRadius);
  const forkLength = Math.hypot(steeringHeadZ - frontZ, steeringHeadY - frontRadius);

  const steeringPivot = new THREE.Group();
  steeringPivot.name = 'SteeringHeadPivot';
  steeringPivot.position.set(0, steeringHeadY, steeringHeadZ);
  bikeBody.add(steeringPivot);

  const forkRig = new THREE.Group();
  forkRig.rotation.x = rakeRad; // Verified: z' = -L * sin(+rakeRad) < 0 (FORWARD to frontZ!)
  steeringPivot.add(forkRig);

  // Upper & lower CNC machined triple clamps (sprung chassis side)
  [-0.015, -0.17].forEach((cy) => {
    const clamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.24, 10),
      mats.darkAlloy,
    );
    clamp.rotation.z = Math.PI / 2;
    clamp.position.set(0, cy, 0);
    forkRig.add(clamp);
  });

  // Unsprung telescopic lower fork assembly (slides smoothly along forkRig local Y axis!)
  const frontForkSlider = new THREE.Group();
  frontForkSlider.name = 'FrontForkTelescopicSlider';
  forkRig.add(frontForkSlider);

  // Twin USD telescopic forks (anodized upper outer tubes on forkRig + sliding chrome lower stanchions & calipers on frontForkSlider)
  const forkSpanX = design.frontTireWidthM * 0.5 + 0.044;
  [-forkSpanX, forkSpanX].forEach((fx) => {
    const upperLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.024, forkLength * 0.62, 12),
      mats.forkAnodized,
    );
    upperLeg.position.set(fx, -forkLength * 0.31, 0);
    upperLeg.castShadow = true;
    forkRig.add(upperLeg);

    // Extended internal overlap inside upperLeg guarantees zero separation at max rebound and zero top poke-through at max compression
    const lowerStanchion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, forkLength * 0.54, 12),
      mats.chrome,
    );
    lowerStanchion.position.set(fx, -forkLength * 0.73, 0);
    frontForkSlider.add(lowerStanchion);

    const forkFoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.022, 0.068, 10),
      mats.darkAlloy,
    );
    forkFoot.position.set(fx, -forkLength + 0.02, 0);
    frontForkSlider.add(forkFoot);

    // Radial 4-piston brake caliper mounted cleanly behind front fork foot gripping the front rotor
    const caliper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.072, 10),
      mats.caliperMetal,
    );
    caliper.position.set(fx * 0.82, -forkLength + 0.085, 0.075);
    caliper.rotation.x = 0.5;
    frontForkSlider.add(caliper);
  });

  // Front axle shaft (unsprung, moves strictly with front wheel)
  const frontAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, forkSpanX * 2.14, 10),
    mats.chrome,
  );
  frontAxle.rotation.z = Math.PI / 2;
  frontAxle.position.set(0, -forkLength, 0);
  frontForkSlider.add(frontAxle);

  // Level hub group at exact front axle (0, frontRadius, frontZ)
  const frontWheelMount = new THREE.Group();
  frontWheelMount.position.set(0, -forkLength, 0);
  frontWheelMount.rotation.x = -rakeRad; // Cancels +rakeRad so wheel & fender sit dead-level!
  frontForkSlider.add(frontWheelMount);

  // Sleek curved wheel-hugging front fender
  const frontFenderGeo = createTireFenderShell(
    frontRadius + 0.018,
    design.frontTireWidthM * 0.58,
    -0.88,
    0.72,
    0.032,
  );
  const frontFender = new THREE.Mesh(frontFenderGeo, mats.primaryDouble);
  frontFender.castShadow = true;
  frontWheelMount.add(frontFender);

  // Front wheel assembly (grounded at exact Y = frontRadius -> bottom Y = 0.000)
  const frontWheelSpin = buildWheelAssembly({
    outerRadius: frontRadius,
    tireWidth: design.frontTireWidthM,
    spokeStyle: effectiveSpokeStyle,
    isFront: true,
    mats,
    bikeId: spec.id,
    livery,
    customization,
  });
  frontWheelMount.add(frontWheelSpin);

  // Clip-on Handlebars, Grips, Brake/Clutch Levers, and TFT Cockpit Dash
  const barHalfW = design.handlebarWidthM * 0.5;
  const barLocalY = design.handlebarHeightM - steeringHeadY;
  const barLocalZ = design.handlebarZ - steeringHeadZ;

  const leftGripAnchor = new THREE.Object3D();
  const rightGripAnchor = new THREE.Object3D();
  leftGripAnchor.name = 'LeftGripAnchor';
  rightGripAnchor.name = 'RightGripAnchor';

  [-1, 1].forEach((side) => {
    const inner = new THREE.Vector3(side * 0.095, barLocalY + 0.02, barLocalZ - 0.035);
    const outer = new THREE.Vector3(side * barHalfW, barLocalY - 0.025, barLocalZ + 0.045);
    const clipOn = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([inner, outer]), 6, 0.013, 8, false),
      mats.darkAlloy,
    );
    steeringPivot.add(clipOn);

    const gripStart = inner.clone().lerp(outer, 0.42);
    const grip = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([gripStart, outer]), 6, 0.0175, 8, false),
      mats.tireRubber,
    );
    steeringPivot.add(grip);

    const leverCurve = new THREE.CatmullRomCurve3([
      gripStart.clone().add(new THREE.Vector3(0, 0, -0.02)),
      outer.clone().add(new THREE.Vector3(-side * 0.02, -0.01, -0.045)),
    ]);
    steeringPivot.add(
      new THREE.Mesh(new THREE.TubeGeometry(leverCurve, 6, 0.0055, 6, false), mats.chrome),
    );

    const gripCenter = gripStart.clone().lerp(outer, 0.52);
    if (side < 0) {
      leftGripAnchor.position.copy(gripCenter);
      steeringPivot.add(leftGripAnchor);
    } else {
      rightGripAnchor.position.copy(gripCenter);
      steeringPivot.add(rightGripAnchor);
    }
  });

  // Compact TFT digital dash cluster behind windscreen
  const dashBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.064, 0.022, 6),
    mats.darkAlloy,
  );
  dashBody.scale.set(1.45, 1, 0.8);
  dashBody.position.set(0, 0.065, -0.095);
  dashBody.rotation.x = 0.65;
  steeringPivot.add(dashBody);

  // --- UNIFIED CONNECTED BODYWORK, TANK, TAIL, ENGINE, FRAME, SUSPENSION, EXHAUST ---
  const lightingAudioConfig = getBikeLightingAudioConfig(spec);
  bikeBody.add(buildUnifiedBodywork(design, metrics, mats));

  const headlightBuild = buildHeadlightAssembly(
    design.headlight,
    design,
    metrics,
    mats,
  );
  bikeBody.add(headlightBuild.group);

  bikeBody.add(buildFuelTank(design.tank, design, metrics, mats));

  const tailBuild = buildSeatAndTail(design.tail, design, metrics, mats);
  bikeBody.add(tailBuild.group);

  // --- FRONT AMBER SIDE INDICATORS (integrated cleanly on fairing cheeks or naked fork/mask) ---
  const isNakedFairing = design.fairing === 'naked-shroud';
  const isHyperFairing =
    design.fairing === 'teardrop-hyper' || design.fairing === 'sculpted-gt';
  const isStealthFairing =
    design.fairing === 'stealth-faceted' || design.fairing === 'split-winglet';
  const maxFairingHalfW = isHyperFairing ? 0.255 : isStealthFairing ? 0.238 : 0.222;

  const frontLeftInd = buildIndicatorPod({
    side: -1,
    isRear: false,
    ledMat: mats.indicatorLeftLed,
    glowMat: mats.indicatorLeftGlow,
    housingMat: mats.darkAlloy,
    scale: lightingAudioConfig.indicators.podScale,
  });
  const frontRightInd = buildIndicatorPod({
    side: 1,
    isRear: false,
    ledMat: mats.indicatorRightLed,
    glowMat: mats.indicatorRightGlow,
    housingMat: mats.darkAlloy,
    scale: lightingAudioConfig.indicators.podScale,
  });

  if (isNakedFairing) {
    // Streetfighters: mount on steeringPivot flanking the upper fork & headlight mask so they steer naturally
    frontLeftInd.pod.position.set(-0.125, -0.092, -0.155);
    frontRightInd.pod.position.set(0.125, -0.092, -0.155);
    steeringPivot.add(frontLeftInd.pod, frontRightInd.pod);
  } else {
    // Faired sport/superbikes: mount directly on the outer upper fairing cheek shoulder
    const cheekX = maxFairingHalfW * 0.88;
    const cheekY = 0.755;
    const cheekZ = steeringHeadZ - 0.065;
    frontLeftInd.pod.position.set(-cheekX, cheekY, cheekZ);
    frontRightInd.pod.position.set(cheekX, cheekY, cheekZ);
    bikeBody.add(frontLeftInd.pod, frontRightInd.pod);
  }

  const indicatorLeftPods: THREE.Object3D[] = [frontLeftInd.pod, tailBuild.rearLeftPod];
  const indicatorRightPods: THREE.Object3D[] = [frontRightInd.pod, tailBuild.rearRightPod];
  const indicatorLeftGlows: THREE.Mesh[] = [frontLeftInd.glow, tailBuild.rearLeftGlow];
  const indicatorRightGlows: THREE.Mesh[] = [frontRightInd.glow, tailBuild.rearRightGlow];

  bikeBody.add(buildEngineAndFrame(design, metrics, mats));
  const rearDrivetrain = buildRearSuspensionAndDrivetrain(
    design.swingarm,
    design,
    metrics,
    mats,
  );
  bikeBody.add(rearDrivetrain.group);
  const rearSwingarmPivot = rearDrivetrain.swingarmPivot;
  bikeBody.add(buildExhaustSystem(design.exhaust, metrics, mats));

  // --- REAR-SET ALUMINUM FOOTPEGS & RIDER ANCHORS ---
  const leftFootpegAnchor = new THREE.Object3D();
  const rightFootpegAnchor = new THREE.Object3D();
  leftFootpegAnchor.name = 'LeftFootpegAnchor';
  rightFootpegAnchor.name = 'RightFootpegAnchor';

  [-1, 1].forEach((side) => {
    const bracketCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.16, pivotY + 0.04, design.footpegZ - 0.10),
      new THREE.Vector3(side * 0.21, design.footpegY, design.footpegZ),
    ]);
    bikeBody.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(bracketCurve, 6, 0.011, 6, false),
        mats.frameMetal,
      ),
    );

    const peg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.095, 8),
      mats.chrome,
    );
    peg.rotation.z = Math.PI / 2;
    peg.position.set(side * 0.245, design.footpegY, design.footpegZ);
    bikeBody.add(peg);

    const anchor = side < 0 ? leftFootpegAnchor : rightFootpegAnchor;
    anchor.position.set(side * 0.245, design.footpegY + 0.035, design.footpegZ);
    bikeBody.add(anchor);
  });

  // Rider Seat Mount & Chase Camera Anchor
  const riderSeatMount = new THREE.Group();
  riderSeatMount.name = 'RiderSeatMount';
  riderSeatMount.position.set(0, design.seatHeightM, 0.23);
  bikeBody.add(riderSeatMount);

  const cameraChaseAnchor = new THREE.Object3D();
  cameraChaseAnchor.name = 'CameraChaseAnchor';
  cameraChaseAnchor.position.set(0, 1.48, 3.45);
  bikeBody.add(cameraChaseAnchor);

  // Dynamic headlight beam projection on the expressway (driven by centralized per-bike config)
  let headlightBeam: THREE.SpotLight | null = null;
  const beamColor = new THREE.Color(
    customization?.headlightColorHex || lightingAudioConfig.headlight.defaultLensHex,
  );
  if (mode === 'racing') {
    const low = lightingAudioConfig.headlight.lowBeam;
    headlightBeam = new THREE.SpotLight(
      beamColor,
      low.intensity,
      low.distance,
      low.angle,
      low.penumbra,
      1.25,
    );
    const beamZ = isNakedFairing ? steeringHeadZ - 0.28 : noseTipZ - 0.04;
    headlightBeam.position.set(0, 0.75, beamZ);
    headlightBeam.target.position.set(0, low.targetY, beamZ + low.targetZ);
    bikeBody.add(headlightBeam);
    bikeBody.add(headlightBeam.target);
  }

  // Optional Nitrous Afterburner Exhaust Flame VFX (mounted cleanly behind exhaust outlet)
  const nitroFlameGroup = new THREE.Group();
  nitroFlameGroup.name = 'NitroExhaustFlameFX';
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerConeGeo = new THREE.ConeGeometry(0.052, 0.55, 10);
  outerConeGeo.rotateX(Math.PI / 2);
  outerConeGeo.translate(0, 0, 0.27);
  const innerConeGeo = new THREE.ConeGeometry(0.026, 0.34, 8);
  innerConeGeo.rotateX(Math.PI / 2);
  innerConeGeo.translate(0, 0, 0.16);

  const flameX = design.exhaust === 'dual-undertail' || design.exhaust === 'twin-symmetrical' ? 0 : 0.21;
  const flameY = design.exhaust === 'dual-undertail' ? 0.74 : 0.39;
  const flameZ = rearZ + 0.12;
  const outerCone = new THREE.Mesh(outerConeGeo, flameOuterMat);
  const innerCone = new THREE.Mesh(innerConeGeo, flameInnerMat);
  nitroFlameGroup.add(outerCone, innerCone);
  nitroFlameGroup.position.set(flameX, flameY, flameZ);
  nitroFlameGroup.visible = false;
  bikeBody.add(nitroFlameGroup);

  // Optional Subtle Chassis Underglow FX (projected cleanly onto road/turntable beneath belly pan)
  const glowColor = new THREE.Color(
    customization?.bodyColorHex || livery.primaryHex,
  );
  const underglowMat = new THREE.MeshBasicMaterial({
    color: glowColor,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const underglowGeo = new THREE.PlaneGeometry(0.76, design.wheelbaseM * 1.15);
  underglowGeo.rotateX(-Math.PI / 2);
  const underglowMesh = new THREE.Mesh(underglowGeo, underglowMat);
  underglowMesh.position.set(0, 0.022, 0.04);
  underglowMesh.visible = customization?.visualFx === 'underglow';
  leanPivot.add(underglowMesh);

  const kinematics: MotorcycleKinematicsMetrics = {
    wheelbaseM: design.wheelbaseM,
    frontRadius,
    rearRadius,
    frontTireHalfWidth: design.frontTireWidthM * 0.5,
    rearTireHalfWidth: design.rearTireWidthM * 0.5,
    frontZ,
    rearZ,
    steeringHeadZ,
    steeringHeadY,
    pivotZ,
    pivotY,
    rakeRad,
    forkLength,
  };

  const standardParts: BuiltMotorcycleParts = {
    root,
    leanPivot,
    wheeliePivot,
    bikeBody,
    steeringPivot,
    frontForkSlider,
    frontWheelMount,
    frontWheelSpin,
    rearWheelSpin,
    rearSwingarmPivot,
    riderSeatMount,
    leftGripAnchor,
    rightGripAnchor,
    leftFootpegAnchor,
    rightFootpegAnchor,
    cameraChaseAnchor,
    headlightBeam,
    headlightGlowMeshes: headlightBuild.glowMeshes,
    taillightGlowMesh: tailBuild.taillightGlowMesh,
    indicatorLeftPods,
    indicatorRightPods,
    indicatorLeftGlows,
    indicatorRightGlows,
    nitroFlameGroup,
    underglowMesh,
    shadowMesh,
    materials: mats,
    kinematics,
    lightingAudioConfig,
  };

  const attached = attachBikeBrandingAndStand(
    standardParts,
    spec,
    livery,
    customization,
  );
  standardParts.sideStand = attached.sideStand;
  standardParts.brandingGroup = attached.brandingGroup;
  return standardParts;
}
