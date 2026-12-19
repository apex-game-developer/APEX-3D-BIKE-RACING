import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type TrafficArchetype =
  | 'sedan'
  | 'coupe'
  | 'suv'
  | 'sports-car'
  | 'delivery-van'
  | 'bus'
  | 'truck';

export interface RotatingWheelHandle {
  pivot: THREE.Group;
  radius: number;
  spinSign: number;
}

export interface BuiltTrafficVehicle {
  group: THREE.Group;
  archetype: TrafficArchetype;
  widthM: number;
  lengthM: number;
  heightM: number;
  plateNumber: string;
  wheels: RotatingWheelHandle[];
  brakeMeshes: THREE.Mesh[];
  leftBlinkerMeshes: THREE.Mesh[];
  rightBlinkerMeshes: THREE.Mesh[];
  nightGlowMesh: THREE.Mesh | null;
  shadowCasterMeshes: THREE.Mesh[];
  plateTextures: THREE.CanvasTexture[];
}

type TireClass = 'street' | 'sport' | 'suv' | 'heavy';

interface TireTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

interface WheelPlacement {
  x: number;
  z: number;
  radius: number;
  width: number;
  sideSign: -1 | 1;
}

interface MaterialBuckets {
  body: THREE.BufferGeometry[];
  secondary: THREE.BufferGeometry[];
  trim: THREE.BufferGeometry[];
  chrome: THREE.BufferGeometry[];
  glass: THREE.BufferGeometry[];
  interior: THREE.BufferGeometry[];
  grille: THREE.BufferGeometry[];
  headlight: THREE.BufferGeometry[];
  tailRun: THREE.BufferGeometry[];
  brake: THREE.BufferGeometry[];
  leftBlinker: THREE.BufferGeometry[];
  rightBlinker: THREE.BufferGeometry[];
  cargo: THREE.BufferGeometry[];
  stripe: THREE.BufferGeometry[];
}

const STANDARD_PALETTE = [
  0x1f2d3d, // Midnight Slate Metallic
  0xb8bec6, // Liquid Titanium Silver
  0x12161d, // Obsidian Gloss Black
  0x8f1d28, // Metallic Crimson Burgundy
  0x163f6b, // Deep Sapphire Blue
  0xe4e8ed, // Pearl Glacier White
  0x454f5e, // Graphite Gunmetal
  0x1a4d3e, // British Racing Green
  0xa99672, // Champagne Gold
  0x6b3a2e, // Liquid Bronze
];

const SPORTS_PALETTE = [
  0xc81e28, // Corsa Metallic Red
  0x1c5fd4, // Electric Cobalt Blue
  0xd99616, // Solar Metallic Gold
  0x0d8c60, // Emerald Viper
  0xd84e14, // Track Papaya Orange
  0xc9ced6, // Pearl Chalk
  0x2d3540, // Stealth Satin Grey
];

const VAN_PALETTE = [
  0xe6eaef, // Arctic Fleet White
  0xc5cdd6, // Fleet Silver
  0x2d5885, // Logistics Steel Blue
  0x2f3742, // Commercial Charcoal
  0xdbc58c, // Courier Sand
];

const BUS_PALETTE = [
  0x1a4b9c, // Transit Cobalt
  0x0e6e68, // Metro Teal
  0x8c2332, // Express Burgundy
  0xc97b14, // City Amber
];

const TRUCK_CAB_PALETTE = [
  0x8f1d24, // Deep Crimson Hauler
  0x1a385c, // Navy Freight
  0x33404f, // Gunmetal Titanium
  0x185240, // Forest Haul
  0xdbe2ea, // Polar Freight White
];

const PLATE_PREFIXES = [
  'AV', 'SL', 'VR', 'HX', 'KN', 'TR', 'MP', 'CR', 'DX', 'GT', 'ZN', 'BX',
];
const PLATE_LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';

function createEmptyBuckets(): MaterialBuckets {
  return {
    body: [],
    secondary: [],
    trim: [],
    chrome: [],
    glass: [],
    interior: [],
    grille: [],
    headlight: [],
    tailRun: [],
    brake: [],
    leftBlinker: [],
    rightBlinker: [],
    cargo: [],
    stripe: [],
  };
}

/**
 * Guarantees every BufferGeometry in a merge bucket is non-indexed with
 * matching float32 `position`, `normal`, and `uv` attributes so
 * `mergeGeometries` never throws or produces corrupted normals.
 */
function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();

  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  const posAttr = g.attributes.position;
  if (!g.attributes.uv) {
    const uvs = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i += 1) {
      uvs[i * 2] = posAttr.getX(i) * 0.5 + 0.5;
      uvs[i * 2 + 1] = posAttr.getY(i) * 0.5 + 0.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  return g;
}

function mergeNormalized(geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (geos.length === 0) return null;
  if (geos.length === 1) return normalizeForMerge(geos[0]);
  const normalized = geos.map(normalizeForMerge);
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < normalized.length; i += 1) {
    normalized[i].dispose();
  }
  return merged;
}

function bakedBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  if (x !== 0 || y !== 0 || z !== 0) g.translate(x, y, z);
  return g;
}

function bakedCylinder(
  rTop: number,
  rBot: number,
  height: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBot, height, seg);
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  if (x !== 0 || y !== 0 || z !== 0) g.translate(x, y, z);
  return g;
}

/**
 * Extrudes a sculpted 2D side-profile along X so shape `-X` maps to `-Z` (front)
 * and `+X` maps to `+Z` (rear). Smooth curves and wheel-arch cutouts eliminate
 * boxy silhouettes.
 */
function extrudeSideProfile(
  shape: THREE.Shape,
  width: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments = 2,
  curveSegments = 8,
  offsetX = 0,
): THREE.BufferGeometry {
  const innerDepth = Math.max(0.05, width - bevelThickness * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  g.translate(0, 0, -innerDepth * 0.5);
  g.rotateY(-Math.PI / 2);
  if (offsetX !== 0) g.translate(offsetX, 0, 0);
  g.computeVertexNormals();
  return g;
}

/**
 * Draws the lower floor sill line along X going from front (`-halfL`) to rear (`+halfL`)
 * with smooth circular wheel-arch cutouts centered at each axle position.
 */
function traceLowerSillWithArches(
  shape: THREE.Shape,
  frontX: number,
  rearX: number,
  floorY: number,
  arches: { z: number; r: number }[],
): void {
  const sorted = [...arches].sort((a, b) => a.z - b.z);
  shape.moveTo(frontX, floorY + 0.04);
  for (const arch of sorted) {
    const startX = arch.z - arch.r;
    const endX = arch.z + arch.r;
    shape.lineTo(startX, floorY);
    // Semicircular arch rising above axle height
    const steps = 10;
    for (let s = 1; s <= steps; s += 1) {
      const ang = Math.PI - (s / steps) * Math.PI;
      const ax = arch.z + Math.cos(ang) * arch.r;
      const ay = arch.r * 0.92 + Math.sin(ang) * arch.r * 0.86;
      shape.lineTo(ax, Math.max(floorY, ay));
    }
    shape.lineTo(endX, floorY);
  }
  shape.lineTo(rearX, floorY + 0.05);
}

/**
 * Adds a sculpted 4-point side-profile trapezoid/quad extruded cleanly for
 * flush windshields, side windows, or angled light lenses.
 */
function extrudeQuadStrip(
  pts: [number, number][],
  width: number,
  bevel = 0.015,
  offsetX = 0,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  return extrudeSideProfile(shape, width, bevel, bevel, 1, 2, offsetX);
}

/**
 * Adds interior dashboard, steering wheel, front bucket seats + headrests,
 * and optional rear bench/rows so tinted transparent windows show depth.
 */
function addCabinInterior(
  b: MaterialBuckets,
  width: number,
  dashZ: number,
  dashY: number,
  seatFrontZ: number,
  seatFloorY: number,
  rearSeatZ: number | null,
  seatHeight = 0.52,
  isBus = false,
): void {
  const innerW = width * 0.72;
  // Dashboard shelf + center console
  b.interior.push(bakedBox(innerW, 0.24, 0.42, 0, dashY, dashZ, 0.14, 0, 0));
  b.interior.push(
    bakedBox(0.24, 0.22, 0.88, 0, seatFloorY + 0.18, dashZ + 0.56),
  );
  // Steering wheel torus (driver left side)
  const wheelGeo = new THREE.TorusGeometry(0.14, 0.022, 6, 12);
  wheelGeo.rotateX(0.38);
  wheelGeo.translate(-innerW * 0.26, dashY + 0.18, dashZ + 0.24);
  b.interior.push(wheelGeo);

  // Front bucket seats + headrests
  if (!isBus) {
    for (const sx of [-innerW * 0.26, innerW * 0.26]) {
      b.interior.push(
        bakedBox(0.42, seatHeight, 0.14, sx, seatFloorY + seatHeight * 0.5, seatFrontZ, -0.18, 0, 0),
      );
      b.interior.push(
        bakedBox(0.2, 0.17, 0.1, sx, seatFloorY + seatHeight + 0.11, seatFrontZ + 0.05),
      );
    }
    if (rearSeatZ !== null) {
      b.interior.push(
        bakedBox(innerW * 0.9, seatHeight * 0.92, 0.15, 0, seatFloorY + seatHeight * 0.46, rearSeatZ, -0.14, 0, 0),
      );
      for (const hx of [-innerW * 0.28, innerW * 0.28]) {
        b.interior.push(
          bakedBox(0.2, 0.16, 0.1, hx, seatFloorY + seatHeight + 0.07, rearSeatZ + 0.04),
        );
      }
    }
  } else {
    // Coach passenger rows
    b.interior.push(
      bakedBox(0.46, 0.62, 0.16, -innerW * 0.34, seatFloorY + 0.38, dashZ + 0.65, -0.12, 0, 0),
    );
    for (let rz = dashZ + 1.5; rz <= rearSeatZ!; rz += 1.05) {
      for (const sx of [-innerW * 0.32, innerW * 0.32]) {
        b.interior.push(
          bakedBox(0.56, 0.58, 0.14, sx, seatFloorY + 0.38, rz, -0.12, 0, 0),
        );
      }
    }
  }
}

function addSideMirrors(
  b: MaterialBuckets,
  bodyHalfW: number,
  y: number,
  z: number,
  large = false,
): void {
  const capW = large ? 0.16 : 0.2;
  const capH = large ? 0.34 : 0.12;
  const capD = large ? 0.14 : 0.16;
  for (const s of [-1, 1]) {
    const stalkX = s * (bodyHalfW + (large ? 0.09 : 0.07));
    const capX = s * (bodyHalfW + (large ? 0.16 : 0.15));
    b.trim.push(bakedBox(0.14, large ? 0.045 : 0.036, 0.055, stalkX, y - (large ? 0.02 : 0.02), z));
    if (large) {
      b.trim.push(bakedBox(capW, capH, capD, capX, y - 0.14, z + 0.03));
    } else {
      b.body.push(bakedBox(capW, capH, capD, capX, y + 0.01, z + 0.03, 0, s * -0.18, 0));
      b.chrome.push(bakedBox(capW * 0.8, capH * 0.72, 0.012, capX, y + 0.01, z + capD * 0.5 + 0.032, 0, s * -0.18, 0));
    }
  }
}

function addDoorHandles(
  b: MaterialBuckets,
  bodyHalfW: number,
  y: number,
  zPositions: number[],
): void {
  for (const s of [-1, 1]) {
    for (const z of zPositions) {
      b.chrome.push(bakedBox(0.03, 0.036, 0.16, s * (bodyHalfW + 0.008), y, z));
    }
  }
}

function addWheelArchLiners(
  b: MaterialBuckets,
  halfW: number,
  arches: { z: number; r: number }[],
): void {
  for (const arch of arches) {
    for (const s of [-1, 1]) {
      const liner = new THREE.CylinderGeometry(
        arch.r * 0.99,
        arch.r * 0.99,
        0.38,
        14,
        1,
        true,
        0,
        Math.PI,
      );
      liner.rotateZ(Math.PI / 2);
      // After rotateZ(PI/2), cylinder arc theta=[0..PI] already spans +Z -> +Y (top) -> -Z
      liner.translate(s * (halfW - 0.2), arch.r * 0.92, arch.z);
      b.trim.push(liner);

      // Subtle flared wheel-arch fender lip for sculpted muscle
      const lip = new THREE.TorusGeometry(arch.r * 1.01, 0.026, 6, 14, Math.PI);
      lip.rotateY(Math.PI / 2);
      lip.translate(s * (halfW - 0.005), arch.r * 0.92, arch.z);
      b.trim.push(lip);
    }
  }
}

export class TrafficVehicleBuilder {
  private readonly usedPlates = new Set<string>();
  private plateCounter = 0;

  // Shared materials (low draw calls, zero per-vehicle shader clones)
  private readonly sharedMaterials: THREE.Material[] = [];
  private readonly bodyMatCache = new Map<string, THREE.MeshPhysicalMaterial>();
  private readonly tireTexCache = new Map<TireClass, TireTextureSet>();
  private readonly tireMatCache = new Map<TireClass, THREE.MeshStandardMaterial>();
  private readonly rimMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private readonly wheelGeoCache = new Map<string, {
    tire: THREE.BufferGeometry;
    rim: THREE.BufferGeometry;
    disc: THREE.BufferGeometry;
    caliper: THREE.BufferGeometry;
  }>();
  private readonly contactShadowTexture: THREE.CanvasTexture;
  private readonly glowTexture: THREE.CanvasTexture;

  public readonly glassMat: THREE.MeshPhysicalMaterial;
  public readonly interiorMat: THREE.MeshStandardMaterial;
  public readonly trimMat: THREE.MeshStandardMaterial;
  public readonly chromeMat: THREE.MeshStandardMaterial;
  public readonly grilleMat: THREE.MeshStandardMaterial;
  public readonly secondaryDarkMat: THREE.MeshStandardMaterial;
  public readonly cargoMat: THREE.MeshStandardMaterial;
  public readonly stripeMat: THREE.MeshStandardMaterial;
  public readonly discMat: THREE.MeshStandardMaterial;
  public readonly caliperMat: THREE.MeshStandardMaterial;
  public readonly headlightMat: THREE.MeshStandardMaterial;
  public readonly tailRunMat: THREE.MeshStandardMaterial;
  public readonly brakeOffMat: THREE.MeshStandardMaterial;
  public readonly brakeOnMat: THREE.MeshStandardMaterial;
  public readonly blinkerOffMat: THREE.MeshStandardMaterial;
  public readonly blinkerOnMat: THREE.MeshStandardMaterial;
  public readonly shadowMat: THREE.MeshBasicMaterial;
  public readonly headlightGlowMat: THREE.MeshBasicMaterial;

  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly nightGlowMeshes: THREE.Mesh[] = [];
  private readonly shadowGeoCache = new Map<string, THREE.BufferGeometry>();

  constructor() {
    this.contactShadowTexture = this.createContactShadowTexture();
    this.glowTexture = this.createHeadlightGlowTexture();

    // Realistic transparent tinted automotive glass with crisp clearcoat highlights
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c1726,
      roughness: 0.06,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1.35,
    });

    this.interiorMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.88,
      metalness: 0.06,
    });

    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0x171b22,
      roughness: 0.72,
      metalness: 0.22,
    });

    this.chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd9e1ec,
      roughness: 0.18,
      metalness: 0.94,
      envMapIntensity: 1.3,
    });

    this.grilleMat = new THREE.MeshStandardMaterial({
      color: 0x10141a,
      roughness: 0.56,
      metalness: 0.55,
    });

    this.secondaryDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1e242e,
      roughness: 0.34,
      metalness: 0.58,
    });

    this.cargoMat = new THREE.MeshPhysicalMaterial({
      color: 0xe3e8ee,
      roughness: 0.38,
      metalness: 0.22,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
    });

    this.stripeMat = new THREE.MeshPhysicalMaterial({
      color: 0x2563eb,
      roughness: 0.24,
      metalness: 0.52,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });

    this.discMat = new THREE.MeshStandardMaterial({
      color: 0x7c8694,
      roughness: 0.36,
      metalness: 0.86,
    });

    this.caliperMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.34,
      metalness: 0.42,
    });

    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xebf4ff,
      emissiveIntensity: 2.6,
      roughness: 0.08,
      metalness: 0.2,
    });

    // Normal driving running tail lights (subtle red day, crisp glow night)
    this.tailRunMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xdc2626,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.15,
    });

    // Dedicated brake lights (inactive dark ruby -> blazing red when decelerating)
    this.brakeOffMat = new THREE.MeshStandardMaterial({
      color: 0x450a0a,
      emissive: 0x991b1b,
      emissiveIntensity: 0.28,
      roughness: 0.16,
      metalness: 0.22,
    });
    this.brakeOnMat = new THREE.MeshStandardMaterial({
      color: 0xff2222,
      emissive: 0xff1118,
      emissiveIntensity: 4.8,
      roughness: 0.1,
      metalness: 0.1,
    });

    this.blinkerOffMat = new THREE.MeshStandardMaterial({
      color: 0x522505,
      emissive: 0xd97706,
      emissiveIntensity: 0,
      roughness: 0.22,
    });
    this.blinkerOnMat = new THREE.MeshStandardMaterial({
      color: 0xffb020,
      emissive: 0xf59e0b,
      emissiveIntensity: 4.2,
      roughness: 0.15,
    });

    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.headlightGlowMat = new THREE.MeshBasicMaterial({
      map: this.glowTexture,
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.sharedMaterials.push(
      this.glassMat,
      this.interiorMat,
      this.trimMat,
      this.chromeMat,
      this.grilleMat,
      this.secondaryDarkMat,
      this.cargoMat,
      this.stripeMat,
      this.discMat,
      this.caliperMat,
      this.headlightMat,
      this.tailRunMat,
      this.brakeOffMat,
      this.brakeOnMat,
      this.blinkerOffMat,
      this.blinkerOnMat,
      this.shadowMat,
      this.headlightGlowMat,
    );
  }

  public setNightLighting(isDarkOrFog: boolean): void {
    this.headlightMat.emissiveIntensity = isDarkOrFog ? 5.0 : 2.6;
    this.tailRunMat.emissiveIntensity = isDarkOrFog ? 2.65 : 1.1;
    this.brakeOnMat.emissiveIntensity = isDarkOrFog ? 6.2 : 4.6;
    this.brakeOffMat.emissiveIntensity = isDarkOrFog ? 0.55 : 0.25;
    this.headlightGlowMat.opacity = isDarkOrFog ? 0.34 : 0.08;
    const tireGlow = isDarkOrFog ? 1.2 : 0.55;
    this.tireMatCache.forEach((mat) => {
      mat.emissiveIntensity = tireGlow;
    });
  }

  public pickPaintHex(archetype: TrafficArchetype, index: number): number {
    switch (archetype) {
      case 'sports-car':
        return SPORTS_PALETTE[index % SPORTS_PALETTE.length];
      case 'delivery-van':
        return VAN_PALETTE[index % VAN_PALETTE.length];
      case 'bus':
        return BUS_PALETTE[index % BUS_PALETTE.length];
      case 'truck':
        return TRUCK_CAB_PALETTE[index % TRUCK_CAB_PALETTE.length];
      default:
        return STANDARD_PALETTE[index % STANDARD_PALETTE.length];
    }
  }

  private getBodyMaterial(
    archetype: TrafficArchetype,
    paintHex: number,
  ): THREE.MeshPhysicalMaterial {
    const isSport = archetype === 'sports-car' || archetype === 'coupe';
    const isCommercial = archetype === 'delivery-van' || archetype === 'bus' || archetype === 'truck';
    const key = `${isSport ? 'sp' : isCommercial ? 'cm' : 'st'}_${paintHex}`;
    let mat = this.bodyMatCache.get(key);
    if (!mat) {
      mat = new THREE.MeshPhysicalMaterial({
        color: paintHex,
        roughness: isSport ? 0.18 : isCommercial ? 0.32 : 0.24,
        metalness: isSport ? 0.78 : isCommercial ? 0.42 : 0.66,
        clearcoat: isCommercial ? 0.65 : 1.0,
        clearcoatRoughness: isSport ? 0.07 : isCommercial ? 0.22 : 0.11,
        envMapIntensity: isSport ? 1.35 : 1.15,
      });
      this.bodyMatCache.set(key, mat);
      this.sharedMaterials.push(mat);
    }
    return mat;
  }

  private generateUniquePlate(): string {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const n = this.plateCounter;
      this.plateCounter += 1;
      const prefix = PLATE_PREFIXES[(n * 5 + 3) % PLATE_PREFIXES.length];
      const regionNum = String(((n * 7 + 14) % 89) + 10);
      const l1 = PLATE_LETTERS[(n * 3 + 1) % PLATE_LETTERS.length];
      const l2 = PLATE_LETTERS[(n * 11 + 5) % PLATE_LETTERS.length];
      const digits = String(((n * 137 + 209) % 899) + 100);
      const plate = `${prefix}-${regionNum} ${l1}${l2}${digits}`;
      if (!this.usedPlates.has(plate)) {
        this.usedPlates.add(plate);
        return plate;
      }
    }
    const fallback = `AV-${String(this.plateCounter).padStart(2, '0')} X${String(100 + (this.plateCounter % 899))}`;
    this.usedPlates.add(fallback);
    this.plateCounter += 1;
    return fallback;
  }

  private createPlateTexture(plateText: string, accentHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    // Slight ivory/white reflective metallic plate base
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, '#f4f6f9');
    grad.addColorStop(0.5, '#e6ebf2');
    grad.addColorStop(1, '#d5dde7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 64);

    // Outer dark embossed border frame
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);

    // Regional blue/accent side band
    ctx.fillStyle = accentHex;
    ctx.fillRect(4, 4, 28, 56);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 18, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('AX', 18, 44);

    // Crisp stamped dark registration typography
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 27px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plateText, 144, 34);

    // Subtle mounting screw dots
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(42, 12, 2.5, 0, Math.PI * 2);
    ctx.arc(242, 12, 2.5, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private createContactShadowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 256);
    ctx.save();
    ctx.translate(64, 128);
    ctx.scale(1, 2);
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
    grad.addColorStop(0, 'rgba(0,0,0,0.72)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createHeadlightGlowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(64, 128, 64, 4);
    grad.addColorStop(0, 'rgba(230, 244, 255, 0.85)');
    grad.addColorStop(0.45, 'rgba(186, 224, 255, 0.25)');
    grad.addColorStop(1, 'rgba(186, 224, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(40, 128);
    ctx.lineTo(88, 128);
    ctx.lineTo(124, 4);
    ctx.lineTo(4, 4);
    ctx.closePath();
    ctx.fill();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Procedural rubber tire textures per vehicle class with distinct tread grooves,
   * bump depth, and restrained futuristic glowing cyan/ice-blue grip channels.
   */
  private getTireMaterial(tireClass: TireClass): THREE.MeshStandardMaterial {
    const existing = this.tireMatCache.get(tireClass);
    if (existing) return existing;

    const w = 256;
    const h = 256;

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = w;
    albedoCanvas.height = h;
    const aCtx = albedoCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = w;
    bumpCanvas.height = h;
    const bCtx = bumpCanvas.getContext('2d')!;

    const emisCanvas = document.createElement('canvas');
    emisCanvas.width = w;
    emisCanvas.height = h;
    const eCtx = emisCanvas.getContext('2d')!;

    // Base vulcanized dark rubber
    aCtx.fillStyle = '#14171c';
    aCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = '#b8b8b8';
    bCtx.fillRect(0, 0, w, h);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    // Sidewall bands (left & right UV borders along X = tire width)
    const sw = 42;
    aCtx.fillStyle = '#191d24';
    aCtx.fillRect(0, 0, sw, h);
    aCtx.fillRect(w - sw, 0, sw, h);

    // Circumferential rain grooves + category-specific tread blocks
    const grooveColor = '#090b0f';
    const bumpLow = '#242424';
    const accentColor =
      tireClass === 'sport'
        ? '#38bdf8' // Crisp electric cyan micro-line
        : tireClass === 'suv'
          ? '#60a5fa' // Cool glacier blue
          : tireClass === 'heavy'
            ? '#93c5fd' // Subtle ice blue
            : '#bae6fd'; // Restrained cool white-blue

    // Draw longitudinal channels (around tire circumference = Y axis of canvas)
    const channelXs =
      tireClass === 'sport'
        ? [88, 128, 168]
        : tireClass === 'suv'
          ? [74, 114, 142, 182]
          : tireClass === 'heavy'
            ? [68, 108, 148, 188]
            : [80, 118, 138, 176];

    for (const cx of channelXs) {
      aCtx.fillStyle = grooveColor;
      aCtx.fillRect(cx - 4, 0, 8, h);
      bCtx.fillStyle = bumpLow;
      bCtx.fillRect(cx - 4, 0, 8, h);
    }

    // Diagonal chevron / block tread sipes
    const blockStep = tireClass === 'suv' ? 24 : tireClass === 'heavy' ? 20 : 16;
    aCtx.strokeStyle = grooveColor;
    bCtx.strokeStyle = bumpLow;
    aCtx.lineWidth = tireClass === 'suv' ? 5 : 3;
    bCtx.lineWidth = aCtx.lineWidth;
    for (let y = -24; y < h + 24; y += blockStep) {
      const skew = tireClass === 'sport' ? 18 : tireClass === 'suv' ? 10 : 12;
      aCtx.beginPath();
      aCtx.moveTo(sw + 4, y);
      aCtx.lineTo(w * 0.5, y + skew);
      aCtx.lineTo(w - sw - 4, y);
      aCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(sw + 4, y);
      bCtx.lineTo(w * 0.5, y + skew);
      bCtx.lineTo(w - sw - 4, y);
      bCtx.stroke();
    }

    // Subtle futuristic glowing grip accent micro-lines tucked into outer shoulders
    eCtx.fillStyle = accentColor;
    eCtx.globalAlpha = tireClass === 'sport' ? 0.92 : 0.65;
    eCtx.fillRect(sw + 6, 0, 3, h);
    eCtx.fillRect(w - sw - 9, 0, 3, h);
    if (tireClass === 'sport' || tireClass === 'street') {
      // Delicate dashed shoulder ticks inside groove
      for (let y = 0; y < h; y += blockStep * 2) {
        eCtx.fillRect(w * 0.5 - 1.5, y, 3, blockStep * 0.55);
      }
    }
    eCtx.globalAlpha = 1;

    const map = new THREE.CanvasTexture(albedoCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.anisotropy = 4;

    const emissiveMap = new THREE.CanvasTexture(emisCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.RepeatWrapping;
    emissiveMap.anisotropy = 4;

    this.tireTexCache.set(tireClass, { map, bumpMap, emissiveMap });

    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: tireClass === 'suv' ? 0.032 : 0.022,
      emissive: new THREE.Color(accentColor),
      emissiveMap,
      emissiveIntensity: 0.55,
      roughness: 0.84,
      metalness: 0.08,
    });
    this.tireMatCache.set(tireClass, mat);
    this.sharedMaterials.push(mat);
    return mat;
  }

  private getRimMaterial(archetype: TrafficArchetype): THREE.MeshStandardMaterial {
    const key =
      archetype === 'sports-car'
        ? 'sport'
        : archetype === 'suv'
          ? 'suv'
          : archetype === 'bus' || archetype === 'truck'
            ? 'heavy'
            : 'silver';
    const existing = this.rimMatCache.get(key);
    if (existing) return existing;

    const mat = new THREE.MeshStandardMaterial({
      color:
        key === 'sport'
          ? 0x3b4252
          : key === 'suv'
            ? 0x2a313d
            : key === 'heavy'
              ? 0xb5bec9
              : 0xcbd5e1,
      roughness: key === 'heavy' ? 0.34 : key === 'sport' ? 0.22 : 0.2,
      metalness: key === 'heavy' ? 0.78 : 0.9,
      envMapIntensity: 1.25,
    });
    this.rimMatCache.set(key, mat);
    this.sharedMaterials.push(mat);
    return mat;
  }

  /**
   * Builds cached sculpted wheel geometries (rounded-shoulder LatheGeometry tire,
   * category-specific multi-spoke alloy rim, brake disc, and caliper).
   */
  private getWheelGeometries(
    radius: number,
    width: number,
    archetype: TrafficArchetype,
  ) {
    const key = `${archetype}_${radius.toFixed(3)}_${width.toFixed(3)}`;
    const cached = this.wheelGeoCache.get(key);
    if (cached) return cached;

    const rimR = radius * (archetype === 'sports-car' ? 0.68 : archetype === 'coupe' ? 0.66 : archetype === 'suv' ? 0.62 : 0.6);
    const hw = width * 0.5;

    // Sculpted tire cross-section profile rotated via LatheGeometry around Y,
    // then rotated around Z so axle aligns with X axis!
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(rimR, -hw * 0.92),
      new THREE.Vector2(rimR + (radius - rimR) * 0.58, -hw),
      new THREE.Vector2(radius * 0.96, -hw * 0.88),
      new THREE.Vector2(radius, -hw * 0.72),
      new THREE.Vector2(radius, hw * 0.72),
      new THREE.Vector2(radius * 0.96, hw * 0.88),
      new THREE.Vector2(rimR + (radius - rimR) * 0.58, hw),
      new THREE.Vector2(rimR, hw * 0.92),
    ];
    const tire = new THREE.LatheGeometry(profile, 22);
    // Flip UV axes so canvas Y (circumference) aligns with lathe wrap angle
    const uv = tire.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, v, u * 3.0);
    }
    tire.rotateZ(Math.PI / 2);
    tire.computeVertexNormals();

    // Multi-spoke alloy rim barrel + spokes + hub cap
    const rimParts: THREE.BufferGeometry[] = [];
    const outerBarrel = new THREE.TorusGeometry(rimR * 0.97, 0.022, 7, 18);
    outerBarrel.rotateY(Math.PI / 2);
    outerBarrel.translate(hw * 0.78, 0, 0);
    rimParts.push(outerBarrel);

    const innerBarrel = new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, width * 0.84, 16, 1, true);
    innerBarrel.rotateZ(Math.PI / 2);
    rimParts.push(innerBarrel);

    const hub = new THREE.CylinderGeometry(rimR * 0.28, rimR * 0.3, width * 0.86, 12);
    hub.rotateZ(Math.PI / 2);
    rimParts.push(hub);

    const spokeCount =
      archetype === 'sports-car'
        ? 5
        : archetype === 'coupe'
          ? 10
          : archetype === 'suv'
            ? 6
            : archetype === 'sedan'
              ? 7
              : 6;
    const isTwinSpoke = archetype === 'sports-car';
    for (let i = 0; i < spokeCount; i += 1) {
      const ang = (i / spokeCount) * Math.PI * 2;
      if (isTwinSpoke) {
        for (const offset of [-0.14, 0.14]) {
          const sp = new THREE.BoxGeometry(0.032, rimR * 0.74, rimR * 0.09);
          sp.translate(hw * 0.76, rimR * 0.54, 0);
          sp.rotateX(ang + offset);
          rimParts.push(sp);
        }
      } else if (archetype === 'bus' || archetype === 'truck' || archetype === 'delivery-van') {
        const sp = new THREE.BoxGeometry(0.038, rimR * 0.7, rimR * 0.19);
        sp.translate(hw * 0.68, rimR * 0.52, 0);
        sp.rotateX(ang);
        rimParts.push(sp);
      } else {
        const sp = new THREE.BoxGeometry(0.034, rimR * 0.74, rimR * (spokeCount >= 10 ? 0.08 : 0.13));
        sp.translate(hw * 0.74, rimR * 0.54, 0);
        sp.rotateX(ang);
        rimParts.push(sp);
      }
    }
    const rim = mergeNormalized(rimParts)!;

    // Visible drilled/machined steel brake disc + red caliper tucked behind spokes
    const disc = new THREE.CylinderGeometry(rimR * 0.72, rimR * 0.72, 0.028, 16);
    disc.rotateZ(Math.PI / 2);
    disc.translate(hw * 0.25, 0, 0);

    const caliper = new THREE.BoxGeometry(0.075, rimR * 0.34, rimR * 0.2);
    caliper.translate(hw * 0.3, rimR * 0.42, rimR * 0.36);

    const bundle = { tire, rim, disc, caliper };
    this.wheelGeoCache.set(key, bundle);
    this.sharedGeos.push(tire, rim, disc, caliper);
    return bundle;
  }

  private getTireClass(archetype: TrafficArchetype): TireClass {
    if (archetype === 'sports-car' || archetype === 'coupe') return 'sport';
    if (archetype === 'suv') return 'suv';
    if (archetype === 'bus' || archetype === 'truck' || archetype === 'delivery-van') return 'heavy';
    return 'street';
  }

  private buildWheelPivot(
    placement: WheelPlacement,
    archetype: TrafficArchetype,
  ): RotatingWheelHandle {
    const geos = this.getWheelGeometries(placement.radius, placement.width, archetype);
    const tireMat = this.getTireMaterial(this.getTireClass(archetype));
    const rimMat = this.getRimMaterial(archetype);

    const pivot = new THREE.Group();
    pivot.position.set(placement.x, placement.radius, placement.z);
    // Flip left-side wheels around Y so sculpted alloy spokes & disc face outward!
    if (placement.sideSign < 0) {
      pivot.rotation.y = Math.PI;
    }

    const tireMesh = new THREE.Mesh(geos.tire, tireMat);
    const rimMesh = new THREE.Mesh(geos.rim, rimMat);
    const discMesh = new THREE.Mesh(geos.disc, this.discMat);
    pivot.add(tireMesh, rimMesh, discMesh);

    if (archetype === 'sports-car' || archetype === 'coupe' || archetype === 'sedan' || archetype === 'suv') {
      const caliperMesh = new THREE.Mesh(geos.caliper, this.caliperMat);
      pivot.add(caliperMesh);
    }

    return { pivot, radius: placement.radius, spinSign: placement.sideSign };
  }

  private getShadowGeo(widthM: number, lengthM: number): THREE.BufferGeometry {
    const key = `${widthM.toFixed(2)}_${lengthM.toFixed(2)}`;
    let geo = this.shadowGeoCache.get(key);
    if (!geo) {
      geo = new THREE.PlaneGeometry(widthM * 1.24, lengthM * 1.12);
      geo.rotateX(-Math.PI / 2);
      this.shadowGeoCache.set(key, geo);
      this.sharedGeos.push(geo);
    }
    return geo;
  }

  /**
   * Builds a complete sculpted, multi-part realistic 3D traffic vehicle with
   * rotating wheels, tinted transparent windows, interior cabin, functional
   * headlights/tail-lights/brake-lights/indicators, and unique front/rear plates.
   */
  public buildVehicle(
    archetype: TrafficArchetype,
    paintHex: number,
  ): BuiltTrafficVehicle {
    const root = new THREE.Group();
    root.name = `Traffic_${archetype}`;

    const b = createEmptyBuckets();
    const wheels: WheelPlacement[] = [];

    let widthM = 1.88;
    let lengthM = 4.55;
    let heightM = 1.48;
    let frontPlatePos: [number, number, number] = [0, 0.42, -2.28];
    let rearPlatePos: [number, number, number] = [0, 0.62, 2.28];
    let plateScale = 1.0;

    if (archetype === 'sedan') {
      widthM = 1.88;
      lengthM = 4.55;
      heightM = 1.48;
      const hw = widthM * 0.5;
      const wheelR = 0.34;
      const arches = [
        { z: -1.42, r: wheelR + 0.06 },
        { z: 1.38, r: wheelR + 0.06 },
      ];

      // Lower sculpted sedan hull with curved hood, bumper, and wheel arches
      const lower = new THREE.Shape();
      traceLowerSillWithArches(lower, -2.22, 2.22, 0.22, arches);
      lower.quadraticCurveTo(2.26, 0.72, 2.16, 0.88);
      lower.lineTo(1.52, 0.94);
      lower.lineTo(-1.12, 0.92);
      lower.quadraticCurveTo(-1.86, 0.84, -2.18, 0.68);
      lower.quadraticCurveTo(-2.26, 0.46, -2.22, 0.26);
      b.body.push(extrudeSideProfile(lower, widthM * 0.95, 0.08, 0.06, 2, 8));

      // Tapered upper cabin greenhouse roof cap (narrower for realistic tumblehome)
      const roof = new THREE.Shape();
      roof.moveTo(-0.56, 1.38);
      roof.quadraticCurveTo(0.22, 1.5, 0.96, 1.36);
      roof.lineTo(0.92, 1.29);
      roof.quadraticCurveTo(0.22, 1.4, -0.52, 1.31);
      roof.closePath();
      b.body.push(extrudeSideProfile(roof, widthM * 0.76, 0.05, 0.04, 2, 8));

      // Sculpted A, B, C pillars framing the tinted glass
      for (const s of [-1, 1]) {
        b.body.push(bakedBox(0.065, 0.56, 0.1, s * 0.73, 1.13, -0.82, 0.76, 0, s * -0.14));
        b.trim.push(bakedBox(0.05, 0.48, 0.09, s * 0.75, 1.15, 0.14, 0, 0, s * -0.1));
        b.body.push(bakedBox(0.075, 0.54, 0.16, s * 0.73, 1.13, 1.18, -0.78, 0, s * -0.14));
      }

      // Transparent tinted glass greenhouse (windshield, rear window, side windows)
      const glassPts: [number, number][] = [
        [-1.08, 0.91],
        [-0.54, 1.36],
        [0.92, 1.35],
        [1.46, 0.92],
      ];
      b.glass.push(extrudeQuadStrip(glassPts, widthM * 0.74, 0.02));
      addCabinInterior(b, widthM, -0.72, 0.84, -0.1, 0.42, 0.78, 0.48);

      // Front bumper grille, lower air dam, chrome trim strip
      b.grille.push(bakedBox(widthM * 0.48, 0.24, 0.08, 0, 0.52, -2.23));
      b.chrome.push(bakedBox(widthM * 0.5, 0.032, 0.09, 0, 0.64, -2.23));
      b.chrome.push(bakedBox(widthM * 0.5, 0.026, 0.09, 0, 0.4, -2.23));
      b.trim.push(bakedBox(widthM * 0.82, 0.12, 0.12, 0, 0.28, -2.2));
      b.trim.push(bakedBox(widthM * 0.96, 0.08, 2.1, 0, 0.22, -0.02)); // side skirts

      // Rear trunk lip spoiler + diffuser + twin chrome exhaust tips
      b.body.push(bakedBox(widthM * 0.82, 0.055, 0.18, 0, 0.95, 2.14, 0.08, 0, 0));
      b.trim.push(bakedBox(widthM * 0.78, 0.15, 0.12, 0, 0.28, 2.2));
      for (const ex of [-0.52, 0.52]) {
        b.chrome.push(bakedCylinder(0.042, 0.042, 0.14, 10, ex, 0.26, 2.24, Math.PI / 2, 0, 0));
      }

      // Detailed LED headlights & front amber indicators
      for (const s of [-1, 1]) {
        b.trim.push(bakedBox(0.38, 0.14, 0.12, s * 0.66, 0.64, -2.18));
        b.headlight.push(bakedBox(0.32, 0.085, 0.13, s * 0.65, 0.64, -2.19));
        const blinkGeo = bakedBox(0.11, 0.065, 0.13, s * 0.82, 0.63, -2.17);
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(blinkGeo);
      }

      // Rear tail-light housings, running LED bar, dedicated brake lights & indicators
      b.trim.push(bakedBox(widthM * 0.88, 0.15, 0.08, 0, 0.76, 2.22));
      b.tailRun.push(bakedBox(widthM * 0.84, 0.036, 0.09, 0, 0.78, 2.23));
      for (const s of [-1, 1]) {
        b.brake.push(bakedBox(0.28, 0.062, 0.095, s * 0.64, 0.74, 2.23));
        const rBlink = bakedBox(0.13, 0.06, 0.095, s * 0.82, 0.74, 2.22);
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(rBlink);
      }
      // High-mount center CHMSL brake strip
      b.brake.push(bakedBox(0.46, 0.03, 0.05, 0, 0.96, 1.44));

      addSideMirrors(b, hw * 0.94, 0.96, -0.78);
      addDoorHandles(b, hw * 0.95, 0.82, [-0.18, 0.76]);
      addWheelArchLiners(b, hw * 0.95, arches);

      frontPlatePos = [0, 0.36, -2.265];
      rearPlatePos = [0, 0.56, 2.265];

      wheels.push(
        { x: -hw * 0.88, z: -1.42, radius: wheelR, width: 0.25, sideSign: -1 },
        { x: hw * 0.88, z: -1.42, radius: wheelR, width: 0.25, sideSign: 1 },
        { x: -hw * 0.88, z: 1.38, radius: wheelR, width: 0.26, sideSign: -1 },
        { x: hw * 0.88, z: 1.38, radius: wheelR, width: 0.26, sideSign: 1 },
      );
    } else if (archetype === 'coupe') {
      widthM = 1.88;
      lengthM = 4.32;
      heightM = 1.34;
      const hw = widthM * 0.5;
      const wheelR = 0.35;
      const arches = [
        { z: -1.32, r: wheelR + 0.06 },
        { z: 1.3, r: wheelR + 0.06 },
      ];

      // Sleek fastback coupe profile
      const lower = new THREE.Shape();
      traceLowerSillWithArches(lower, -2.12, 2.1, 0.19, arches);
      lower.quadraticCurveTo(2.14, 0.68, 2.02, 0.86);
      lower.lineTo(1.56, 0.9);
      lower.lineTo(-1.0, 0.86);
      lower.quadraticCurveTo(-1.76, 0.78, -2.08, 0.56);
      lower.quadraticCurveTo(-2.15, 0.36, -2.12, 0.22);
      b.body.push(extrudeSideProfile(lower, widthM * 0.96, 0.08, 0.06, 2, 8));

      // Sweeping fastback roofline
      const roof = new THREE.Shape();
      roof.moveTo(-0.36, 1.25);
      roof.quadraticCurveTo(0.32, 1.36, 1.18, 1.14);
      roof.lineTo(1.12, 1.07);
      roof.quadraticCurveTo(0.32, 1.26, -0.32, 1.18);
      roof.closePath();
      b.body.push(extrudeSideProfile(roof, widthM * 0.74, 0.05, 0.04, 2, 8));

      for (const s of [-1, 1]) {
        b.body.push(bakedBox(0.06, 0.56, 0.1, s * 0.72, 1.04, -0.68, 0.84, 0, s * -0.16));
        b.body.push(bakedBox(0.08, 0.48, 0.18, s * 0.72, 1.04, 1.26, -0.96, 0, s * -0.16));
      }

      b.glass.push(
        extrudeQuadStrip(
          [
            [-0.96, 0.85],
            [-0.36, 1.24],
            [1.06, 1.14],
            [1.62, 0.88],
          ],
          widthM * 0.72,
          0.02,
        ),
      );
      addCabinInterior(b, widthM, -0.64, 0.76, 0.02, 0.34, 0.82, 0.44);

      // Sport front splitter + wide aggressive grille + side vents
      b.trim.push(bakedBox(widthM * 0.98, 0.06, 0.32, 0, 0.19, -2.02));
      b.grille.push(bakedBox(widthM * 0.56, 0.24, 0.08, 0, 0.42, -2.11));
      b.trim.push(bakedBox(widthM * 0.98, 0.075, 1.98, 0, 0.19, 0));

      // Integrated ducktail lip + quad exhaust diffuser
      b.secondary.push(bakedBox(widthM * 0.84, 0.07, 0.22, 0, 0.89, 2.02, 0.2, 0, 0));
      b.trim.push(bakedBox(widthM * 0.8, 0.17, 0.14, 0, 0.26, 2.08));
      for (const ex of [-0.56, -0.44, 0.44, 0.56]) {
        b.chrome.push(bakedCylinder(0.036, 0.036, 0.14, 10, ex, 0.25, 2.14, Math.PI / 2, 0, 0));
      }

      // Sharp LED headlights + taillights
      for (const s of [-1, 1]) {
        b.trim.push(bakedBox(0.4, 0.12, 0.12, s * 0.65, 0.56, -2.06));
        b.headlight.push(bakedBox(0.34, 0.07, 0.13, s * 0.64, 0.56, -2.07));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.11, 0.055, 0.13, s * 0.82, 0.55, -2.05),
        );

        b.trim.push(bakedBox(0.44, 0.12, 0.08, s * 0.64, 0.72, 2.09));
        b.tailRun.push(bakedBox(0.36, 0.04, 0.09, s * 0.63, 0.74, 2.1));
        b.brake.push(bakedBox(0.28, 0.055, 0.095, s * 0.6, 0.69, 2.1));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.11, 0.055, 0.095, s * 0.81, 0.71, 2.09),
        );
      }
      b.brake.push(bakedBox(0.44, 0.03, 0.05, 0, 0.91, 1.56));

      addSideMirrors(b, hw * 0.95, 0.88, -0.62);
      addDoorHandles(b, hw * 0.96, 0.74, [0.16]);
      addWheelArchLiners(b, hw * 0.96, arches);

      frontPlatePos = [0, 0.34, -2.155];
      rearPlatePos = [0, 0.54, 2.14];

      wheels.push(
        { x: -hw * 0.89, z: -1.32, radius: wheelR, width: 0.27, sideSign: -1 },
        { x: hw * 0.89, z: -1.32, radius: wheelR, width: 0.27, sideSign: 1 },
        { x: -hw * 0.89, z: 1.3, radius: wheelR, width: 0.29, sideSign: -1 },
        { x: hw * 0.89, z: 1.3, radius: wheelR, width: 0.29, sideSign: 1 },
      );
    } else if (archetype === 'suv') {
      widthM = 2.02;
      lengthM = 4.72;
      heightM = 1.88;
      const hw = widthM * 0.5;
      const wheelR = 0.41;
      const arches = [
        { z: -1.46, r: wheelR + 0.07 },
        { z: 1.46, r: wheelR + 0.07 },
      ];

      // Muscular tall SUV lower hull
      const lower = new THREE.Shape();
      traceLowerSillWithArches(lower, -2.3, 2.3, 0.32, arches);
      lower.quadraticCurveTo(2.35, 0.88, 2.26, 1.12);
      lower.lineTo(1.88, 1.16);
      lower.lineTo(-1.12, 1.14);
      lower.quadraticCurveTo(-1.92, 1.1, -2.26, 0.96);
      lower.quadraticCurveTo(-2.34, 0.62, -2.3, 0.36);
      b.body.push(extrudeSideProfile(lower, widthM * 0.95, 0.09, 0.07, 2, 8));

      // Long SUV roof cap + tailgate spoiler
      const roof = new THREE.Shape();
      roof.moveTo(-0.78, 1.72);
      roof.quadraticCurveTo(0.45, 1.81, 1.82, 1.73);
      roof.lineTo(1.94, 1.66);
      roof.lineTo(-0.72, 1.64);
      roof.closePath();
      b.body.push(extrudeSideProfile(roof, widthM * 0.84, 0.06, 0.04, 2, 6));

      // Roof rails
      for (const s of [-1, 1]) {
        b.chrome.push(bakedBox(0.055, 0.055, 2.15, s * 0.72, 1.81, 0.56));
        b.trim.push(bakedBox(0.07, 0.08, 0.14, s * 0.72, 1.76, -0.44));
        b.trim.push(bakedBox(0.07, 0.08, 0.14, s * 0.72, 1.76, 1.56));
      }

      // A, B, C, D pillars
      for (const s of [-1, 1]) {
        b.body.push(bakedBox(0.08, 0.62, 0.12, s * 0.82, 1.42, -0.96, 0.52, 0, s * -0.09));
        b.trim.push(bakedBox(0.06, 0.56, 0.1, s * 0.84, 1.42, 0.04, 0, 0, s * -0.06));
        b.trim.push(bakedBox(0.06, 0.56, 0.12, s * 0.84, 1.42, 0.96, 0, 0, s * -0.06));
        b.body.push(bakedBox(0.09, 0.62, 0.16, s * 0.81, 1.42, 1.98, -0.34, 0, s * -0.09));
      }

      // Large wraparound tinted greenhouse
      b.glass.push(
        extrudeQuadStrip(
          [
            [-1.12, 1.12],
            [-0.76, 1.7],
            [1.82, 1.7],
            [2.12, 1.14],
          ],
          widthM * 0.82,
          0.02,
        ),
      );
      addCabinInterior(b, widthM, -0.78, 1.02, -0.14, 0.56, 0.86, 0.54);

      // Bold SUV grille, skid plates & cladding
      b.grille.push(bakedBox(widthM * 0.54, 0.34, 0.09, 0, 0.82, -2.31));
      for (const gy of [0.74, 0.84, 0.94]) {
        b.chrome.push(bakedBox(widthM * 0.5, 0.028, 0.11, 0, gy, -2.31));
      }
      b.chrome.push(bakedBox(widthM * 0.62, 0.14, 0.14, 0, 0.36, -2.28)); // front skid plate
      b.chrome.push(bakedBox(widthM * 0.64, 0.14, 0.14, 0, 0.38, 2.28)); // rear skid plate
      b.trim.push(bakedBox(widthM * 0.98, 0.14, 2.15, 0, 0.32, 0)); // lower cladding

      // Tailgate spoiler & dual exhaust
      b.body.push(bakedBox(widthM * 0.84, 0.075, 0.28, 0, 1.72, 1.98));
      for (const ex of [-0.62, 0.62]) {
        b.chrome.push(bakedCylinder(0.048, 0.048, 0.14, 10, ex, 0.36, 2.34, Math.PI / 2, 0, 0));
      }

      // LED headlights & tall SUV taillights
      for (const s of [-1, 1]) {
        b.trim.push(bakedBox(0.42, 0.16, 0.12, s * 0.72, 0.9, -2.26));
        b.headlight.push(bakedBox(0.35, 0.095, 0.13, s * 0.71, 0.9, -2.27));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.11, 0.08, 0.13, s * 0.88, 0.88, -2.25),
        );

        b.trim.push(bakedBox(0.34, 0.28, 0.1, s * 0.82, 1.0, 2.28));
        b.tailRun.push(bakedBox(0.28, 0.06, 0.11, s * 0.82, 1.08, 2.29));
        b.brake.push(bakedBox(0.28, 0.095, 0.11, s * 0.81, 0.98, 2.29));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.24, 0.055, 0.11, s * 0.82, 0.89, 2.29),
        );
      }
      b.brake.push(bakedBox(0.54, 0.036, 0.06, 0, 1.71, 2.1));

      addSideMirrors(b, hw * 0.95, 1.18, -0.88);
      addDoorHandles(b, hw * 0.95, 1.02, [-0.14, 0.82]);
      addWheelArchLiners(b, hw * 0.96, arches);

      frontPlatePos = [0, 0.56, -2.355];
      rearPlatePos = [0, 0.76, 2.345];

      wheels.push(
        { x: -hw * 0.88, z: -1.46, radius: wheelR, width: 0.28, sideSign: -1 },
        { x: hw * 0.88, z: -1.46, radius: wheelR, width: 0.28, sideSign: 1 },
        { x: -hw * 0.88, z: 1.46, radius: wheelR, width: 0.29, sideSign: -1 },
        { x: hw * 0.88, z: 1.46, radius: wheelR, width: 0.29, sideSign: 1 },
      );
    } else if (archetype === 'sports-car') {
      widthM = 2.02;
      lengthM = 4.46;
      heightM = 1.18;
      const hw = widthM * 0.5;
      const wheelR = 0.35;
      const arches = [
        { z: -1.36, r: wheelR + 0.055 },
        { z: 1.32, r: wheelR + 0.055 },
      ];

      // Low wide mid-engine supercar wedge hull
      const lower = new THREE.Shape();
      traceLowerSillWithArches(lower, -2.18, 2.18, 0.16, arches);
      lower.quadraticCurveTo(2.22, 0.56, 2.14, 0.76);
      lower.lineTo(1.62, 0.84);
      lower.lineTo(0.86, 0.82);
      lower.lineTo(-0.88, 0.74);
      lower.quadraticCurveTo(-1.74, 0.64, -2.14, 0.42);
      lower.quadraticCurveTo(-2.22, 0.24, -2.18, 0.18);
      b.body.push(extrudeSideProfile(lower, widthM * 0.96, 0.08, 0.055, 2, 10));

      // Teardrop fighter-jet roof canopy dome
      const roof = new THREE.Shape();
      roof.moveTo(-0.28, 1.1);
      roof.quadraticCurveTo(0.24, 1.19, 0.82, 1.06);
      roof.lineTo(1.16, 0.88);
      roof.lineTo(1.06, 0.82);
      roof.quadraticCurveTo(0.28, 1.1, -0.26, 1.03);
      roof.closePath();
      b.secondary.push(extrudeSideProfile(roof, widthM * 0.64, 0.04, 0.03, 2, 8));

      // Smoked canopy glass with interior cockpit visible
      b.glass.push(
        extrudeQuadStrip(
          [
            [-0.96, 0.72],
            [-0.28, 1.08],
            [0.78, 1.05],
            [1.46, 0.82],
          ],
          widthM * 0.68,
          0.025,
        ),
      );
      addCabinInterior(b, widthM * 0.9, -0.52, 0.68, 0.14, 0.28, null, 0.42);

      // Deep side air intake scoops behind doors
      for (const s of [-1, 1]) {
        b.grille.push(bakedBox(0.14, 0.34, 0.68, s * 0.94, 0.56, 0.72, 0, s * -0.1, 0));
        b.trim.push(bakedBox(0.06, 0.08, 0.76, s * 0.98, 0.38, 0.72));
      }

      // Carbon aero splitter + aggressive intake grille + rear diffuser
      b.trim.push(bakedBox(widthM * 1.02, 0.055, 0.42, 0, 0.15, -2.06));
      b.grille.push(bakedBox(widthM * 0.72, 0.2, 0.1, 0, 0.3, -2.17));
      b.trim.push(bakedBox(widthM * 0.99, 0.06, 2.02, 0, 0.16, 0));
      b.trim.push(bakedBox(widthM * 0.88, 0.2, 0.2, 0, 0.24, 2.15));
      for (const fx of [-0.52, -0.26, 0, 0.26, 0.52]) {
        b.trim.push(bakedBox(0.03, 0.18, 0.24, fx, 0.22, 2.16));
      }
      for (const ex of [-0.38, -0.14, 0.14, 0.38]) {
        b.chrome.push(bakedCylinder(0.04, 0.04, 0.14, 10, ex, 0.32, 2.22, Math.PI / 2, 0, 0));
      }

      // Sculpted swan-neck rear GT wing
      b.secondary.push(bakedBox(widthM * 0.98, 0.05, 0.32, 0, 1.04, 2.02, 0.12, 0, 0));
      for (const s of [-1, 1]) {
        b.trim.push(bakedBox(0.04, 0.16, 0.38, s * (widthM * 0.49), 1.03, 2.02));
        b.trim.push(bakedBox(0.045, 0.34, 0.18, s * 0.48, 0.9, 1.92, -0.18, 0, 0));
      }

      // Razor-sharp LED headlight blades & full-width supercar lightbar + brake pods
      for (const s of [-1, 1]) {
        b.trim.push(bakedBox(0.42, 0.09, 0.14, s * 0.72, 0.46, -2.1, 0.12, s * -0.16, 0));
        b.headlight.push(bakedBox(0.36, 0.055, 0.15, s * 0.71, 0.46, -2.12, 0.12, s * -0.16, 0));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.11, 0.048, 0.15, s * 0.89, 0.45, -2.08, 0.12, s * -0.18, 0),
        );
        b.brake.push(bakedBox(0.32, 0.068, 0.09, s * 0.64, 0.62, 2.18));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.14, 0.052, 0.09, s * 0.86, 0.62, 2.17),
        );
      }
      b.tailRun.push(bakedBox(widthM * 0.84, 0.036, 0.085, 0, 0.69, 2.18));

      addSideMirrors(b, hw * 0.95, 0.78, -0.58);
      addWheelArchLiners(b, hw * 0.96, arches);

      frontPlatePos = [0, 0.28, -2.23];
      rearPlatePos = [0, 0.48, 2.21];

      wheels.push(
        { x: -hw * 0.9, z: -1.36, radius: wheelR, width: 0.28, sideSign: -1 },
        { x: hw * 0.9, z: -1.36, radius: wheelR, width: 0.28, sideSign: 1 },
        { x: -hw * 0.9, z: 1.32, radius: wheelR, width: 0.32, sideSign: -1 },
        { x: hw * 0.9, z: 1.32, radius: wheelR, width: 0.32, sideSign: 1 },
      );
    } else if (archetype === 'delivery-van') {
      widthM = 2.08;
      lengthM = 5.45;
      heightM = 2.35;
      const hw = widthM * 0.5;
      const wheelR = 0.39;
      const arches = [
        { z: -1.78, r: wheelR + 0.06 },
        { z: 1.62, r: wheelR + 0.06 },
      ];

      // Modern aerodynamic European cargo van: open front cab greenhouse so interior shows through glass
      const bodyShape = new THREE.Shape();
      traceLowerSillWithArches(bodyShape, -2.66, 2.66, 0.28, arches);
      bodyShape.lineTo(2.68, 2.14);
      bodyShape.quadraticCurveTo(2.64, 2.32, 2.42, 2.34);
      bodyShape.lineTo(-0.82, 2.34);
      bodyShape.lineTo(-0.82, 1.28);
      bodyShape.lineTo(-2.54, 1.24);
      bodyShape.quadraticCurveTo(-2.72, 1.12, -2.72, 0.72);
      bodyShape.lineTo(-2.66, 0.32);
      b.body.push(extrudeSideProfile(bodyShape, widthM * 0.96, 0.07, 0.05, 2, 8));

      // Van cab roof cap + sloped A-pillars framing the windshield
      const cabRoof = new THREE.Shape();
      cabRoof.moveTo(-1.58, 2.04);
      cabRoof.quadraticCurveTo(-1.26, 2.33, -0.82, 2.34);
      cabRoof.lineTo(-0.82, 2.0);
      cabRoof.closePath();
      b.body.push(extrudeSideProfile(cabRoof, widthM * 0.92, 0.05, 0.04, 2, 6));
      for (const s of [-1, 1]) {
        b.body.push(bakedBox(0.085, 0.94, 0.11, s * (hw * 0.92), 1.66, -1.9, 0.76, 0, s * -0.05));
      }

      // Recessed cargo panel accents & sliding door seam + courier stripe
      for (const s of [-1, 1]) {
        b.stripe.push(bakedBox(0.025, 0.14, 3.3, s * (hw * 0.965), 0.98, 0.78));
        b.trim.push(bakedBox(0.022, 0.96, 0.025, s * (hw * 0.965), 1.32, -0.35)); // sliding door seam
        b.trim.push(bakedBox(0.024, 0.05, 3.1, s * (hw * 0.968), 0.62, 0.74)); // side bump molding
      }

      // Front cab tinted windshield & side windows with visible interior
      b.glass.push(
        extrudeQuadStrip(
          [
            [-2.24, 1.28],
            [-1.56, 2.04],
            [-0.82, 2.04],
            [-0.82, 1.28],
          ],
          widthM * 0.88,
          0.02,
        ),
      );
      addCabinInterior(b, widthM, -1.94, 1.18, -1.26, 0.68, null, 0.56);

      // Front grille & heavy bumper
      b.grille.push(bakedBox(widthM * 0.62, 0.36, 0.08, 0, 0.78, -2.7));
      b.trim.push(bakedBox(widthM * 0.98, 0.24, 0.18, 0, 0.44, -2.66));
      b.trim.push(bakedBox(widthM * 0.98, 0.22, 0.16, 0, 0.46, 2.66));

      // Rear twin cargo door seam & hinges
      b.trim.push(bakedBox(0.03, 1.56, 0.04, 0, 1.36, 2.67));
      for (const s of [-1, 1]) {
        b.chrome.push(bakedBox(0.08, 0.05, 0.04, s * 0.88, 1.76, 2.67));
        b.chrome.push(bakedBox(0.08, 0.05, 0.04, s * 0.88, 0.94, 2.67));
        b.headlight.push(bakedBox(0.34, 0.16, 0.1, s * 0.74, 0.88, -2.66));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.11, 0.12, 0.1, s * 0.94, 0.88, -2.64),
        );

        // Tall vertical van rear lamps
        b.trim.push(bakedBox(0.16, 0.54, 0.08, s * 0.92, 0.96, 2.66));
        b.tailRun.push(bakedBox(0.11, 0.18, 0.09, s * 0.92, 1.12, 2.67));
        b.brake.push(bakedBox(0.11, 0.18, 0.09, s * 0.92, 0.94, 2.67));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.11, 0.12, 0.09, s * 0.92, 0.77, 2.67),
        );
      }
      b.brake.push(bakedBox(0.46, 0.04, 0.05, 0, 2.26, 2.67));

      addSideMirrors(b, hw * 0.96, 1.54, -1.68, true);
      addDoorHandles(b, hw * 0.96, 1.1, [-1.1]);
      addWheelArchLiners(b, hw * 0.96, arches);

      frontPlatePos = [0, 0.44, -2.76];
      rearPlatePos = [-0.46, 0.72, 2.695];

      wheels.push(
        { x: -hw * 0.9, z: -1.78, radius: wheelR, width: 0.27, sideSign: -1 },
        { x: hw * 0.9, z: -1.78, radius: wheelR, width: 0.27, sideSign: 1 },
        { x: -hw * 0.9, z: 1.62, radius: wheelR, width: 0.29, sideSign: -1 },
        { x: hw * 0.9, z: 1.62, radius: wheelR, width: 0.29, sideSign: 1 },
      );
    } else if (archetype === 'bus') {
      widthM = 2.42;
      lengthM = 9.4;
      heightM = 3.22;
      const hw = widthM * 0.5;
      const wheelR = 0.49;
      const arches = [
        { z: -2.85, r: wheelR + 0.07 },
        { z: 2.75, r: wheelR + 0.07 },
      ];

      // Lower coach bus hull (below panoramic window bay) with wheel arches
      const lowerHull = new THREE.Shape();
      traceLowerSillWithArches(lowerHull, -4.64, 4.64, 0.36, arches);
      lowerHull.lineTo(4.68, 1.66);
      lowerHull.lineTo(-4.68, 1.66);
      lowerHull.lineTo(-4.68, 0.42);
      b.body.push(extrudeSideProfile(lowerHull, widthM * 0.96, 0.09, 0.06, 2, 8));

      // Upper sculpted coach roof cap (above panoramic glass bay)
      const roofCap = new THREE.Shape();
      roofCap.moveTo(-4.62, 2.72);
      roofCap.lineTo(4.64, 2.72);
      roofCap.quadraticCurveTo(4.6, 3.12, 4.28, 3.14);
      roofCap.lineTo(-4.18, 3.14);
      roofCap.quadraticCurveTo(-4.56, 3.12, -4.62, 2.72);
      roofCap.closePath();
      b.body.push(extrudeSideProfile(roofCap, widthM * 0.96, 0.08, 0.05, 2, 8));

      // Solid structural corner pillars + rear engine panel
      for (const s of [-1, 1]) {
        b.body.push(bakedBox(0.14, 1.12, 0.16, s * (hw * 0.93), 2.18, -4.58));
        b.body.push(bakedBox(0.16, 1.12, 0.24, s * (hw * 0.93), 2.18, 4.54));
      }

      // Sleek contrasting transit beltline stripe + roof HVAC aero pod
      b.stripe.push(bakedBox(widthM * 0.98, 0.22, 8.92, 0, 1.16, 0));
      b.cargo.push(bakedBox(widthM * 0.62, 0.28, 3.2, 0, 3.24, -0.35));
      b.trim.push(bakedBox(widthM * 0.64, 0.06, 3.24, 0, 3.12, -0.35));

      // Panoramic tinted glass bay (continuous flush coach windows + windshield)
      b.glass.push(bakedBox(widthM * 0.96, 1.08, 9.02, 0, 2.19, 0.0));
      // Window vertical mullions
      for (let mz = -3.4; mz <= 3.6; mz += 1.4) {
        b.trim.push(bakedBox(widthM * 0.975, 1.08, 0.09, 0, 2.19, mz));
      }
      // Subtle coach seats inside clearly visible through tinted glass
      addCabinInterior(b, widthM * 0.92, -4.15, 1.18, -3.5, 0.92, 3.4, 0.56, true);

      // Front destination display bar & bumper
      b.trim.push(bakedBox(widthM * 0.68, 0.24, 0.08, 0, 2.86, -4.66));
      b.grille.push(bakedBox(widthM * 0.56, 0.28, 0.08, 0, 0.86, -4.66));
      b.trim.push(bakedBox(widthM * 0.98, 0.26, 0.18, 0, 0.54, -4.63));
      b.trim.push(bakedBox(widthM * 0.98, 0.26, 0.18, 0, 0.54, 4.63));

      // LED headlights & rear coach cluster
      for (const s of [-1, 1]) {
        b.trim.push(bakedBox(0.46, 0.18, 0.1, s * 0.84, 0.84, -4.64));
        b.headlight.push(bakedBox(0.38, 0.11, 0.11, s * 0.82, 0.84, -4.65));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.14, 0.11, 0.11, s * 1.08, 0.84, -4.63),
        );

        b.trim.push(bakedBox(0.24, 0.66, 0.1, s * 0.98, 1.04, 4.65));
        b.tailRun.push(bakedBox(0.16, 0.2, 0.11, s * 0.98, 1.24, 4.66));
        b.brake.push(bakedBox(0.16, 0.22, 0.11, s * 0.98, 1.0, 4.66));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.16, 0.14, 0.11, s * 0.98, 0.79, 4.66),
        );
      }
      b.brake.push(bakedBox(0.76, 0.06, 0.06, 0, 2.94, 4.66));

      addSideMirrors(b, hw * 0.96, 2.15, -4.45, true);
      addWheelArchLiners(b, hw * 0.96, arches);

      frontPlatePos = [0, 0.54, -4.73];
      rearPlatePos = [0, 0.72, 4.69];
      plateScale = 1.15;

      wheels.push(
        { x: -hw * 0.9, z: -2.85, radius: wheelR, width: 0.31, sideSign: -1 },
        { x: hw * 0.9, z: -2.85, radius: wheelR, width: 0.31, sideSign: 1 },
        { x: -hw * 0.9, z: 2.75, radius: wheelR, width: 0.36, sideSign: -1 },
        { x: hw * 0.9, z: 2.75, radius: wheelR, width: 0.36, sideSign: 1 },
      );
    } else {
      // 'truck' — Detailed semi/box freight truck with sculpted aerodynamic cab + ribbed trailer
      widthM = 2.4;
      lengthM = 8.6;
      heightM = 3.45;
      const hw = widthM * 0.5;
      const wheelR = 0.5;
      const arches = [
        { z: -3.22, r: wheelR + 0.08 },
        { z: 1.95, r: wheelR + 0.08 },
        { z: 3.15, r: wheelR + 0.08 },
      ];

      // Lower tractor cab hull + rear sleeper wall (open windshield bay)
      const cab = new THREE.Shape();
      traceLowerSillWithArches(cab, -4.22, -1.9, 0.38, [arches[0]]);
      cab.lineTo(-1.9, 2.86);
      cab.quadraticCurveTo(-2.12, 3.04, -2.42, 2.6);
      cab.lineTo(-2.42, 1.72);
      cab.lineTo(-4.04, 1.56);
      cab.quadraticCurveTo(-4.26, 1.4, -4.26, 0.92);
      cab.lineTo(-4.22, 0.42);
      b.body.push(extrudeSideProfile(cab, widthM * 0.94, 0.08, 0.05, 2, 8));

      // Cab aero roof cap + A-pillars framing the windshield
      const cabRoof = new THREE.Shape();
      cabRoof.moveTo(-3.26, 2.42);
      cabRoof.quadraticCurveTo(-2.68, 3.05, -2.1, 3.08);
      cabRoof.lineTo(-2.1, 2.42);
      cabRoof.closePath();
      b.body.push(extrudeSideProfile(cabRoof, widthM * 0.92, 0.06, 0.04, 2, 6));
      for (const s of [-1, 1]) {
        b.body.push(bakedBox(0.095, 0.88, 0.12, s * (hw * 0.9), 2.04, -3.44, 0.62, 0, 0));
      }

      // Cab tinted windshield & side windows with visible cockpit interior
      b.glass.push(
        extrudeQuadStrip(
          [
            [-3.72, 1.7],
            [-3.18, 2.44],
            [-2.4, 2.44],
            [-2.4, 1.7],
          ],
          widthM * 0.88,
          0.02,
        ),
      );
      addCabinInterior(b, widthM * 0.88, -3.52, 1.52, -2.85, 1.04, null, 0.56);

      // Bold chrome grille, front bumper, sun visor, dual vertical exhaust stacks & fuel tanks
      b.grille.push(bakedBox(widthM * 0.56, 0.78, 0.1, 0, 1.08, -4.25));
      for (let gy = 0.78; gy <= 1.38; gy += 0.15) {
        b.chrome.push(bakedBox(widthM * 0.52, 0.036, 0.12, 0, gy, -4.25));
      }
      b.chrome.push(bakedBox(widthM * 0.98, 0.28, 0.2, 0, 0.54, -4.22));
      b.trim.push(bakedBox(widthM * 0.88, 0.14, 0.22, 0, 2.52, -3.22, 0.25, 0, 0));
      for (const s of [-1, 1]) {
        b.chrome.push(bakedCylinder(0.068, 0.068, 2.38, 10, s * 1.08, 2.15, -1.94));
        b.chrome.push(bakedCylinder(0.24, 0.24, 1.25, 12, s * 0.92, 0.62, -1.15, Math.PI / 2, 0, 0));
      }

      // Steel chassis rail + tandem trailer frame
      b.trim.push(bakedBox(widthM * 0.78, 0.24, 6.2, 0, 0.72, 1.05));
      b.trim.push(bakedBox(widthM * 0.92, 0.16, 0.16, 0, 0.44, 4.22)); // rear underride guard

      // Aerodynamic ribbed box cargo trailer
      const boxLen = 6.08;
      b.cargo.push(bakedBox(widthM * 0.99, 2.36, boxLen, 0, 2.18, 1.2));
      // Subtle vertical structural ribs along trailer sides
      for (let rz = -1.6; rz <= 3.9; rz += 0.68) {
        for (const s of [-1, 1]) {
          b.trim.push(bakedBox(0.024, 2.32, 0.055, s * (hw * 0.995), 2.18, rz));
        }
      }
      // Side logistics stripe & reflective dots
      for (const s of [-1, 1]) {
        b.stripe.push(bakedBox(0.03, 0.22, boxLen - 0.16, s * (hw * 0.995), 1.48, 1.2));
      }
      // Trailer rear frame & twin lock bars
      b.chrome.push(bakedBox(0.04, 2.18, 0.04, -0.22, 2.18, 4.25));
      b.chrome.push(bakedBox(0.04, 2.18, 0.04, 0.22, 2.18, 4.25));
      b.trim.push(bakedBox(0.03, 2.28, 0.03, 0, 2.18, 4.24));

      // Headlights, clearance lights, rear tail/brake/blinker bars
      for (const s of [-1, 1]) {
        b.trim.push(bakedBox(0.42, 0.18, 0.12, s * 0.86, 0.84, -4.22));
        b.headlight.push(bakedBox(0.34, 0.11, 0.13, s * 0.85, 0.84, -4.23));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.12, 0.11, 0.13, s * 1.07, 0.84, -4.21),
        );

        b.trim.push(bakedBox(0.48, 0.16, 0.09, s * 0.86, 0.72, 4.23));
        b.tailRun.push(bakedBox(0.18, 0.09, 0.1, s * 0.96, 0.72, 4.24));
        b.brake.push(bakedBox(0.22, 0.1, 0.1, s * 0.78, 0.72, 4.24));
        (s < 0 ? b.leftBlinker : b.rightBlinker).push(
          bakedBox(0.12, 0.1, 0.1, s * 1.08, 0.72, 4.24),
        );
      }
      b.tailRun.push(bakedBox(0.56, 0.055, 0.06, 0, 3.3, 4.24));

      addSideMirrors(b, hw * 0.95, 2.1, -3.22, true);
      addWheelArchLiners(b, hw * 0.95, [arches[0]]);

      frontPlatePos = [0, 0.54, -4.33];
      rearPlatePos = [0, 0.72, 4.265];
      plateScale = 1.18;

      wheels.push(
        { x: -hw * 0.9, z: -3.22, radius: wheelR, width: 0.31, sideSign: -1 },
        { x: hw * 0.9, z: -3.22, radius: wheelR, width: 0.31, sideSign: 1 },
        { x: -hw * 0.9, z: 1.95, radius: wheelR, width: 0.38, sideSign: -1 },
        { x: hw * 0.9, z: 1.95, radius: wheelR, width: 0.38, sideSign: 1 },
        { x: -hw * 0.9, z: 3.15, radius: wheelR, width: 0.38, sideSign: -1 },
        { x: hw * 0.9, z: 3.15, radius: wheelR, width: 0.38, sideSign: 1 },
      );
    }

    const bodyMat = this.getBodyMaterial(archetype, paintHex);
    const shadowCasterMeshes: THREE.Mesh[] = [];
    const addMerged = (
      geos: THREE.BufferGeometry[],
      mat: THREE.Material,
      castShadow = false,
      receiveShadow = false,
      renderOrder = 0,
    ): THREE.Mesh | null => {
      if (geos.length === 0) return null;
      const merged = mergeNormalized(geos);
      if (!merged) return null;
      this.sharedGeos.push(merged);
      const mesh = new THREE.Mesh(merged, mat);
      if (castShadow) shadowCasterMeshes.push(mesh);
      mesh.receiveShadow = receiveShadow;
      if (renderOrder !== 0) mesh.renderOrder = renderOrder;
      root.add(mesh);
      return mesh;
    };

    // Merge static geometry per material slot -> ultra-clean draw-call budget
    addMerged(b.body, bodyMat, true, true);
    addMerged(b.secondary, this.secondaryDarkMat, true, true);
    addMerged(b.cargo, this.cargoMat, true, true);
    addMerged(b.stripe, this.stripeMat, false, true);
    addMerged(b.trim, this.trimMat, false, true);
    addMerged(b.chrome, this.chromeMat);
    addMerged(b.grille, this.grilleMat);
    addMerged(b.interior, this.interiorMat);
    addMerged(b.headlight, this.headlightMat);
    addMerged(b.tailRun, this.tailRunMat);
    // Tinted glass renders after interior so depthWrite:false reveals cabin cleanly
    addMerged(b.glass, this.glassMat, false, false, 2);

    const brakeMeshes: THREE.Mesh[] = [];
    const brakeMesh = addMerged(b.brake, this.brakeOffMat);
    if (brakeMesh) brakeMeshes.push(brakeMesh);

    const leftBlinkerMeshes: THREE.Mesh[] = [];
    const leftMesh = addMerged(b.leftBlinker, this.blinkerOffMat);
    if (leftMesh) leftBlinkerMeshes.push(leftMesh);

    const rightBlinkerMeshes: THREE.Mesh[] = [];
    const rightMesh = addMerged(b.rightBlinker, this.blinkerOffMat);
    if (rightMesh) rightBlinkerMeshes.push(rightMesh);

    // Individually rotating wheel pivots (tire + alloy rim + disc + caliper)
    const wheelHandles: RotatingWheelHandle[] = [];
    for (let i = 0; i < wheels.length; i += 1) {
      const wh = this.buildWheelPivot(wheels[i], archetype);
      root.add(wh.pivot);
      wheelHandles.push(wh);
    }

    // Contact shadow grounding plane
    const shadowMesh = new THREE.Mesh(
      this.getShadowGeo(widthM, lengthM),
      this.shadowMat,
    );
    shadowMesh.position.y = 0.03;
    root.add(shadowMesh);

    // Subtle additive road headlight projection wash (cheap quad, zero PointLights!)
    const glowGeo = new THREE.PlaneGeometry(widthM * 1.45, 4.8);
    glowGeo.rotateX(-Math.PI / 2);
    this.sharedGeos.push(glowGeo);
    const nightGlowMesh = new THREE.Mesh(glowGeo, this.headlightGlowMat);
    nightGlowMesh.position.set(0, 0.045, -lengthM * 0.5 - 2.25);
    root.add(nightGlowMesh);
    this.nightGlowMeshes.push(nightGlowMesh);

    // Unique front & rear registration plates (strictly traffic vehicles ONLY)
    const plateNumber = this.generateUniquePlate();
    const plateAccent =
      archetype === 'sports-car'
        ? '#b91c1c'
        : archetype === 'bus'
          ? '#0f766e'
          : archetype === 'truck'
            ? '#334155'
            : '#1d4ed8';
    const plateTex = this.createPlateTexture(plateNumber, plateAccent);
    const plateMat = new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.34,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.sharedMaterials.push(plateMat);

    const plateW = 0.54 * plateScale;
    const plateH = 0.135 * plateScale;
    const plateGeo = new THREE.PlaneGeometry(plateW, plateH);
    this.sharedGeos.push(plateGeo);

    const frontPlate = new THREE.Mesh(plateGeo, plateMat);
    frontPlate.name = 'FrontNumberPlate';
    frontPlate.position.set(frontPlatePos[0], frontPlatePos[1], frontPlatePos[2]);
    frontPlate.rotation.y = Math.PI; // Facing -Z (visible in live rear-view mirrors!)
    root.add(frontPlate);

    const rearPlate = new THREE.Mesh(plateGeo, plateMat);
    rearPlate.name = 'RearNumberPlate';
    rearPlate.position.set(rearPlatePos[0], rearPlatePos[1], rearPlatePos[2]);
    root.add(rearPlate);

    return {
      group: root,
      archetype,
      widthM,
      lengthM,
      heightM,
      plateNumber,
      wheels: wheelHandles,
      brakeMeshes,
      leftBlinkerMeshes,
      rightBlinkerMeshes,
      nightGlowMesh,
      shadowCasterMeshes,
      plateTextures: [plateTex],
    };
  }

  public dispose(): void {
    this.contactShadowTexture.dispose();
    this.glowTexture.dispose();
    this.tireTexCache.forEach((set) => {
      set.map.dispose();
      set.bumpMap.dispose();
      set.emissiveMap.dispose();
    });
    this.tireTexCache.clear();

    const disposedGeos = new Set<THREE.BufferGeometry>();
    for (const g of this.sharedGeos) {
      if (!disposedGeos.has(g)) {
        disposedGeos.add(g);
        g.dispose();
      }
    }
    this.sharedGeos.length = 0;

    const disposedMats = new Set<THREE.Material>();
    for (const m of this.sharedMaterials) {
      if (!disposedMats.has(m)) {
        disposedMats.add(m);
        m.dispose();
      }
    }
    this.sharedMaterials.length = 0;

    this.bodyMatCache.clear();
    this.tireMatCache.clear();
    this.rimMatCache.clear();
    this.wheelGeoCache.clear();
    this.shadowGeoCache.clear();
    this.usedPlates.clear();
    this.nightGlowMeshes.length = 0;
  }
}
