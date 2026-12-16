import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type VehicleArchetype =
  | 'sedan'
  | 'coupe'
  | 'suv'
  | 'sports-car'
  | 'delivery-van'
  | 'bus'
  | 'truck';

interface TrafficVehicleInstance {
  group: THREE.Group;
  archetype: VehicleArchetype;
  laneIndex: number;
  targetLaneIndex: number;
  laneChangeCooldown: number;
  signalLeadTimer: number;
  isChangingLane: boolean;
  speedMs: number;
  baseSpeedMs: number;
  widthM: number;
  lengthM: number;
  nearMissAwarded: boolean;
  overtakeAwarded: boolean;
  collisionCooldown: number;
  active: boolean;
  leftBlinkerMesh: THREE.Mesh;
  rightBlinkerMesh: THREE.Mesh;
  leftBlinkerOn: boolean;
  rightBlinkerOn: boolean;
  shadowCasterMeshes: THREE.Mesh[];
  shadowCastingActive: boolean;
}

export interface TrafficInteractionResult {
  nearMissTriggered: boolean;
  overtakesTriggered: number;
  collisionTriggered: boolean;
  collisionPushDir: number;
  proximityWarning: boolean;
}

export interface TrafficObstacle {
  x: number;
  z: number;
  widthM: number;
  lengthM: number;
  speedMs: number;
}

type MaterialSlot =
  | 'body'
  | 'glass'
  | 'trim'
  | 'tire'
  | 'rim'
  | 'headlight'
  | 'taillight'
  | 'shadow'
  | 'stripe'
  | 'cargo';

interface ArchetypeBlueprint {
  widthM: number;
  lengthM: number;
  blinkerGeo: THREE.BufferGeometry;
  blinkerX: number;
  blinkerY: number;
  blinkerZ: number;
  parts: {
    geo: THREE.BufferGeometry;
    slot: MaterialSlot;
    castShadow?: boolean;
    receiveShadow?: boolean;
  }[];
}

// 4 highway lanes (centered across 21m road deck)
const LANE_CENTERS_X = [-6.9, -2.35, 2.35, 6.9];

const VEHICLE_COLORS = [
  0x263242, // Slate Metallic
  0x9ca3af, // Titanium Silver
  0x181c24, // Obsidian Black
  0x991b1b, // Deep Burgundy
  0x1e3a5f, // Midnight Blue
  0xd1d5db, // Pearl White
  0x475569, // Graphite
];

const SPORTS_COLORS = [
  0xdc2626, // Racing Red
  0xf59e0b, // Solar Yellow
  0x2563eb, // Cobalt Blue
  0x10b981, // Emerald
  0xea580c, // Track Orange
];

const BUS_COLORS = [0x1d4ed8, 0x0f766e, 0xd97706];
const TRUCK_CAB_COLORS = [0x991b1b, 0x1e3a5f, 0x334155, 0x0f766e];
const DELIVERY_VAN_COLORS = [0xe2e8f0, 0xf8fafc, 0xfde68a, 0xbfdbfe];

function bakeBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (x !== 0 || y !== 0 || z !== 0) {
    geo.translate(x, y, z);
  }
  return geo;
}

function mergeSlotGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geos.length === 1) return geos[0];
  const merged = mergeGeometries(geos, false);
  for (let i = 0; i < geos.length; i += 1) {
    geos[i].dispose();
  }
  return merged;
}

export class TrafficSystem {
  public readonly group = new THREE.Group();
  private vehicles: TrafficVehicleInstance[] = [];
  private sharedMaterials: THREE.Material[] = [];
  private sharedGeometries: THREE.BufferGeometry[] = [];
  private headlightMaterials: THREE.MeshStandardMaterial[] = [];
  private taillightMaterials: THREE.MeshStandardMaterial[] = [];
  private contactShadowTexture: THREE.CanvasTexture;

  // Shared material library (cuts ~240 per-vehicle materials -> ~16 total)
  private glassMat!: THREE.MeshStandardMaterial;
  private trimMat!: THREE.MeshStandardMaterial;
  private tireMat!: THREE.MeshStandardMaterial;
  private rimMat!: THREE.MeshStandardMaterial;
  private headlightMat!: THREE.MeshStandardMaterial;
  private taillightMat!: THREE.MeshStandardMaterial;
  private shadowMat!: THREE.MeshBasicMaterial;
  private stripeMat!: THREE.MeshStandardMaterial;
  private cargoMat!: THREE.MeshStandardMaterial;
  private blinkerOffMat!: THREE.MeshStandardMaterial;
  private blinkerOnMat!: THREE.MeshStandardMaterial;
  private bodyMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private blueprintCache = new Map<VehicleArchetype, ArchetypeBlueprint>();

  // Pre-allocated scratch structures (zero per-frame GC)
  private readonly _interactionResult: TrafficInteractionResult = {
    nearMissTriggered: false,
    overtakesTriggered: 0,
    collisionTriggered: false,
    collisionPushDir: 1,
    proximityWarning: false,
  };
  private readonly _obstaclesBuffer: TrafficObstacle[] = [];
  private readonly _laneCandidates: number[] = [];

  private densityMultiplier = 1.0;
  private maxActiveCap = 24;
  private shadowsEnabled = true;
  private elapsedTime = 0;

  constructor(vehicleCount = 24) {
    this.group.name = 'TrafficVehiclePool';
    this.contactShadowTexture = this.createContactShadowTexture();
    this.initSharedMaterials();
    this.initPool(vehicleCount);
  }

  private initSharedMaterials(): void {
    this.glassMat = new THREE.MeshStandardMaterial({
      color: 0x0b1018,
      roughness: 0.08,
      metalness: 0.92,
    });
    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0x12151c,
      roughness: 0.78,
      metalness: 0.18,
    });
    this.tireMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.88,
      metalness: 0.06,
    });
    this.rimMat = new THREE.MeshStandardMaterial({
      color: 0xb8c2d1,
      roughness: 0.25,
      metalness: 0.88,
    });
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe6f2ff,
      emissiveIntensity: 3.1,
      roughness: 0.1,
    });
    this.taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1e38,
      emissive: 0xef4444,
      emissiveIntensity: 3.2,
      roughness: 0.15,
    });
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.stripeMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.34,
      metalness: 0.45,
    });
    this.cargoMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2eb,
      roughness: 0.48,
      metalness: 0.32,
    });
    this.blinkerOffMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      emissive: 0xf59e0b,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    this.blinkerOnMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      emissive: 0xf59e0b,
      emissiveIntensity: 3.8,
      roughness: 0.2,
    });

    this.headlightMaterials.push(this.headlightMat);
    this.taillightMaterials.push(this.taillightMat);
    this.sharedMaterials.push(
      this.glassMat,
      this.trimMat,
      this.tireMat,
      this.rimMat,
      this.headlightMat,
      this.taillightMat,
      this.shadowMat,
      this.stripeMat,
      this.cargoMat,
      this.blinkerOffMat,
      this.blinkerOnMat,
    );
  }

  private getBodyMaterial(
    archetype: VehicleArchetype,
    paintHex: number,
  ): THREE.MeshStandardMaterial {
    const isSports = archetype === 'sports-car';
    const key = `${isSports ? 'sp' : 'std'}_${paintHex}`;
    let mat = this.bodyMatCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: paintHex,
        roughness: isSports ? 0.16 : 0.28,
        metalness: isSports ? 0.78 : 0.65,
      });
      this.bodyMatCache.set(key, mat);
      this.sharedMaterials.push(mat);
    }
    return mat;
  }

  private getSlotMaterial(
    slot: MaterialSlot,
    bodyMat: THREE.MeshStandardMaterial,
  ): THREE.Material {
    switch (slot) {
      case 'body':
        return bodyMat;
      case 'glass':
        return this.glassMat;
      case 'trim':
        return this.trimMat;
      case 'tire':
        return this.tireMat;
      case 'rim':
        return this.rimMat;
      case 'headlight':
        return this.headlightMat;
      case 'taillight':
        return this.taillightMat;
      case 'shadow':
        return this.shadowMat;
      case 'stripe':
        return this.stripeMat;
      case 'cargo':
        return this.cargoMat;
    }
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
    grad.addColorStop(0, 'rgba(0,0,0,0.68)');
    grad.addColorStop(0.58, 'rgba(0,0,0,0.28)');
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

  private buildWheelGeometries(
    wheelRadius: number,
    tireWidth: number,
    wheelX: number,
    zCoords: number[],
  ): { tiresGeo: THREE.BufferGeometry; rimsGeo: THREE.BufferGeometry } {
    const tireGeos: THREE.BufferGeometry[] = [];
    const rimGeos: THREE.BufferGeometry[] = [];

    for (const wz of zCoords) {
      for (const wx of [-wheelX, wheelX]) {
        const tireGeo = new THREE.CylinderGeometry(
          wheelRadius,
          wheelRadius,
          tireWidth,
          14,
        );
        tireGeo.rotateZ(Math.PI / 2);
        tireGeo.translate(wx, wheelRadius, wz);
        tireGeos.push(tireGeo);

        const rimGeo = new THREE.CylinderGeometry(
          wheelRadius * 0.62,
          wheelRadius * 0.62,
          tireWidth + 0.015,
          10,
        );
        rimGeo.rotateZ(Math.PI / 2);
        rimGeo.translate(wx, wheelRadius, wz);
        rimGeos.push(rimGeo);
      }
    }

    return {
      tiresGeo: mergeSlotGeos(tireGeos),
      rimsGeo: mergeSlotGeos(rimGeos),
    };
  }

  private getOrCreateBlueprint(archetype: VehicleArchetype): ArchetypeBlueprint {
    const existing = this.blueprintCache.get(archetype);
    if (existing) return existing;

    const parts: ArchetypeBlueprint['parts'] = [];
    let widthM = 1.88;
    let lengthM = 4.55;
    let blinkerY = 0.78;

    const addShadow = (w: number, l: number) => {
      const sg = new THREE.PlaneGeometry(w, l);
      sg.rotateX(-Math.PI / 2);
      sg.translate(0, 0.04, 0);
      parts.push({ geo: sg, slot: 'shadow' });
    };

    if (archetype === 'sedan' || archetype === 'coupe' || archetype === 'suv') {
      const isSuv = archetype === 'suv';
      const isCoupe = archetype === 'coupe';
      widthM = isSuv ? 2.02 : 1.88;
      lengthM = isSuv ? 4.72 : isCoupe ? 4.32 : 4.55;
      const bodyHeight = isSuv ? 0.78 : isCoupe ? 0.54 : 0.62;
      const cabinHeight = isSuv ? 0.68 : isCoupe ? 0.44 : 0.52;
      const cabinLength = isSuv ? 2.75 : isCoupe ? 1.85 : 2.18;
      blinkerY = 0.78;

      addShadow(widthM * 1.28, lengthM * 1.18);

      const trimGeo = mergeSlotGeos([
        bakeBox(widthM * 0.98, 0.2, lengthM * 1.01, 0, 0.3, 0),
        bakeBox(widthM * 0.72, 0.14, 0.1, 0, 0.28, lengthM * 0.5 + 0.02),
      ]);
      parts.push({ geo: trimGeo, slot: 'trim' });

      const bodyGeo = mergeSlotGeos([
        bakeBox(widthM, bodyHeight, lengthM, 0, 0.36 + bodyHeight * 0.5, 0),
        bakeBox(
          widthM * 0.78,
          0.08,
          cabinLength * 0.86,
          0,
          0.36 + bodyHeight + cabinHeight * 0.88,
          isSuv ? 0.12 : 0.18,
        ),
      ]);
      parts.push({
        geo: bodyGeo,
        slot: 'body',
        castShadow: true,
        receiveShadow: true,
      });

      parts.push({
        geo: bakeBox(
          widthM * 0.82,
          cabinHeight,
          cabinLength,
          0,
          0.36 + bodyHeight + cabinHeight * 0.44,
          isSuv ? 0.12 : 0.18,
        ),
        slot: 'glass',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(0.42, 0.13, 0.08, -widthM * 0.32, 0.56, -lengthM * 0.5 - 0.02),
          bakeBox(0.42, 0.13, 0.08, widthM * 0.32, 0.56, -lengthM * 0.5 - 0.02),
        ]),
        slot: 'headlight',
      });

      parts.push({
        geo: bakeBox(widthM * 0.86, 0.11, 0.08, 0, 0.64, lengthM * 0.5 + 0.02),
        slot: 'taillight',
      });

      const wheels = this.buildWheelGeometries(
        isSuv ? 0.38 : 0.33,
        0.26,
        widthM * 0.48,
        [-lengthM * 0.31, lengthM * 0.31],
      );
      parts.push({ geo: wheels.tiresGeo, slot: 'tire' });
      parts.push({ geo: wheels.rimsGeo, slot: 'rim' });
    } else if (archetype === 'sports-car') {
      widthM = 2.02;
      lengthM = 4.46;
      blinkerY = 0.68;

      addShadow(widthM * 1.28, lengthM * 1.18);

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(widthM * 1.02, 0.14, lengthM * 1.03, 0, 0.22, 0),
          bakeBox(widthM * 0.94, 0.06, 0.28, 0, 0.98, lengthM * 0.44),
          bakeBox(0.06, 0.28, 0.2, -0.48, 0.82, lengthM * 0.42),
          bakeBox(0.06, 0.28, 0.2, 0.48, 0.82, lengthM * 0.42),
        ]),
        slot: 'trim',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(widthM, 0.48, lengthM, 0, 0.48, 0),
          bakeBox(widthM * 0.7, 0.06, 1.25, 0, 1.08, 0.08),
        ]),
        slot: 'body',
        castShadow: true,
      });

      parts.push({
        geo: bakeBox(widthM * 0.76, 0.38, 1.72, 0, 0.88, 0.06),
        slot: 'glass',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(0.46, 0.09, 0.08, -widthM * 0.34, 0.52, -lengthM * 0.5 - 0.02),
          bakeBox(0.46, 0.09, 0.08, widthM * 0.34, 0.52, -lengthM * 0.5 - 0.02),
        ]),
        slot: 'headlight',
      });

      parts.push({
        geo: bakeBox(widthM * 0.9, 0.09, 0.08, 0, 0.58, lengthM * 0.5 + 0.02),
        slot: 'taillight',
      });

      const wheels = this.buildWheelGeometries(
        0.32,
        0.3,
        widthM * 0.48,
        [-lengthM * 0.32, lengthM * 0.32],
      );
      parts.push({ geo: wheels.tiresGeo, slot: 'tire' });
      parts.push({ geo: wheels.rimsGeo, slot: 'rim' });
    } else if (archetype === 'delivery-van') {
      widthM = 2.08;
      lengthM = 5.45;
      blinkerY = 1.44;

      addShadow(widthM * 1.24, lengthM * 1.15);

      parts.push({
        geo: bakeBox(widthM * 0.98, 0.24, lengthM * 1.01, 0, 0.36, 0),
        slot: 'trim',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(widthM * 0.96, 0.96, 1.48, 0, 0.92, -lengthM * 0.5 + 0.78),
          bakeBox(widthM, 1.88, lengthM - 1.38, 0, 1.38, 0.68),
        ]),
        slot: 'body',
        castShadow: true,
        receiveShadow: true,
      });

      parts.push({
        geo: bakeBox(widthM * 0.9, 0.72, 1.18, 0, 1.62, -lengthM * 0.5 + 1.08),
        slot: 'glass',
      });

      parts.push({
        geo: bakeBox(widthM * 1.01, 0.22, lengthM - 1.5, 0, 1.18, 0.68),
        slot: 'stripe',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(0.4, 0.16, 0.08, -widthM * 0.34, 0.72, -lengthM * 0.5 - 0.02),
          bakeBox(0.4, 0.16, 0.08, widthM * 0.34, 0.72, -lengthM * 0.5 - 0.02),
        ]),
        slot: 'headlight',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(0.18, 0.62, 0.08, -widthM * 0.42, 1.02, lengthM * 0.5 + 0.02),
          bakeBox(0.18, 0.62, 0.08, widthM * 0.42, 1.02, lengthM * 0.5 + 0.02),
          bakeBox(0.64, 0.09, 0.08, 0, 2.24, lengthM * 0.5 + 0.02),
        ]),
        slot: 'taillight',
      });

      const wheels = this.buildWheelGeometries(
        0.39,
        0.28,
        widthM * 0.47,
        [-lengthM * 0.32, lengthM * 0.32],
      );
      parts.push({ geo: wheels.tiresGeo, slot: 'tire' });
      parts.push({ geo: wheels.rimsGeo, slot: 'rim' });
    } else if (archetype === 'bus') {
      widthM = 2.42;
      lengthM = 9.4;
      blinkerY = 1.38;

      addShadow(widthM * 1.24, lengthM * 1.12);

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(widthM, 1.12, lengthM, 0, 0.96, 0),
          bakeBox(widthM * 0.98, 0.42, lengthM * 0.99, 0, 2.76, 0),
        ]),
        slot: 'body',
        castShadow: true,
      });

      parts.push({
        geo: bakeBox(widthM * 1.005, 1.08, lengthM * 0.96, 0, 2.04, 0),
        slot: 'glass',
      });

      parts.push({
        geo: bakeBox(widthM * 0.62, 0.24, 3.6, 0, 3.08, 0.2),
        slot: 'trim',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(0.42, 0.18, 0.08, -widthM * 0.36, 0.72, -lengthM * 0.5 - 0.02),
          bakeBox(0.42, 0.18, 0.08, widthM * 0.36, 0.72, -lengthM * 0.5 - 0.02),
        ]),
        slot: 'headlight',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(0.32, 0.56, 0.08, -widthM * 0.4, 0.96, lengthM * 0.5 + 0.02),
          bakeBox(0.32, 0.56, 0.08, widthM * 0.4, 0.96, lengthM * 0.5 + 0.02),
          bakeBox(widthM * 0.72, 0.1, 0.08, 0, 2.78, lengthM * 0.5 + 0.02),
        ]),
        slot: 'taillight',
      });

      const wheels = this.buildWheelGeometries(
        0.48,
        0.34,
        widthM * 0.47,
        [-lengthM * 0.33, lengthM * 0.28, lengthM * 0.4],
      );
      parts.push({ geo: wheels.tiresGeo, slot: 'tire' });
      parts.push({ geo: wheels.rimsGeo, slot: 'rim' });
    } else {
      // truck
      widthM = 2.4;
      lengthM = 8.6;
      blinkerY = 0.96;

      addShadow(widthM * 1.24, lengthM * 1.12);

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(widthM * 0.86, 0.34, lengthM * 0.96, 0, 0.62, 0),
          bakeBox(widthM * 0.94, 0.24, 0.16, 0, 0.58, lengthM * 0.5 + 0.02),
        ]),
        slot: 'trim',
      });

      parts.push({
        geo: bakeBox(
          widthM * 0.94,
          2.05,
          2.25,
          0,
          1.66,
          -lengthM * 0.5 + 1.18,
        ),
        slot: 'body',
        castShadow: true,
      });

      parts.push({
        geo: bakeBox(
          widthM * 0.95,
          0.78,
          1.4,
          0,
          2.08,
          -lengthM * 0.5 + 0.78,
        ),
        slot: 'glass',
      });

      parts.push({
        geo: bakeBox(widthM, 2.55, 6.05, 0, 2.08, lengthM * 0.5 - 3.05),
        slot: 'cargo',
        castShadow: true,
        receiveShadow: true,
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(0.42, 0.18, 0.08, -widthM * 0.34, 0.88, -lengthM * 0.5 - 0.02),
          bakeBox(0.42, 0.18, 0.08, widthM * 0.34, 0.88, -lengthM * 0.5 - 0.02),
        ]),
        slot: 'headlight',
      });

      parts.push({
        geo: mergeSlotGeos([
          bakeBox(0.42, 0.18, 0.08, -widthM * 0.36, 0.68, lengthM * 0.5 + 0.06),
          bakeBox(0.42, 0.18, 0.08, widthM * 0.36, 0.68, lengthM * 0.5 + 0.06),
          bakeBox(widthM * 0.78, 0.1, 0.08, 0, 3.24, lengthM * 0.5 + 0.02),
        ]),
        slot: 'taillight',
      });

      const wheels = this.buildWheelGeometries(
        0.48,
        0.36,
        widthM * 0.46,
        [-lengthM * 0.36, lengthM * 0.18, lengthM * 0.36],
      );
      parts.push({ geo: wheels.tiresGeo, slot: 'tire' });
      parts.push({ geo: wheels.rimsGeo, slot: 'rim' });
    }

    const blinkerGeo = new THREE.BoxGeometry(0.24, 0.1, 0.09);
    this.sharedGeometries.push(blinkerGeo);
    for (let i = 0; i < parts.length; i += 1) {
      this.sharedGeometries.push(parts[i].geo);
    }

    const blueprint: ArchetypeBlueprint = {
      widthM,
      lengthM,
      blinkerGeo,
      blinkerX: widthM * 0.41,
      blinkerY,
      blinkerZ: lengthM * 0.5 + 0.03,
      parts,
    };
    this.blueprintCache.set(archetype, blueprint);
    return blueprint;
  }

  private buildCompositeVehicle(
    archetype: VehicleArchetype,
    paintHex: number,
  ): {
    group: THREE.Group;
    widthM: number;
    lengthM: number;
    leftBlinkerMesh: THREE.Mesh;
    rightBlinkerMesh: THREE.Mesh;
    shadowCasterMeshes: THREE.Mesh[];
  } {
    const root = new THREE.Group();
    const bp = this.getOrCreateBlueprint(archetype);
    const bodyMat = this.getBodyMaterial(archetype, paintHex);
    const shadowCasterMeshes: THREE.Mesh[] = [];

    for (let i = 0; i < bp.parts.length; i += 1) {
      const part = bp.parts[i];
      const mesh = new THREE.Mesh(part.geo, this.getSlotMaterial(part.slot, bodyMat));
      if (part.castShadow) {
        mesh.castShadow = this.shadowsEnabled;
        shadowCasterMeshes.push(mesh);
      }
      if (part.receiveShadow) {
        mesh.receiveShadow = true;
      }
      root.add(mesh);
    }

    const leftBlinkerMesh = new THREE.Mesh(bp.blinkerGeo, this.blinkerOffMat);
    leftBlinkerMesh.position.set(-bp.blinkerX, bp.blinkerY, bp.blinkerZ);
    root.add(leftBlinkerMesh);

    const rightBlinkerMesh = new THREE.Mesh(bp.blinkerGeo, this.blinkerOffMat);
    rightBlinkerMesh.position.set(bp.blinkerX, bp.blinkerY, bp.blinkerZ);
    root.add(rightBlinkerMesh);

    return {
      group: root,
      widthM: bp.widthM,
      lengthM: bp.lengthM,
      leftBlinkerMesh,
      rightBlinkerMesh,
      shadowCasterMeshes,
    };
  }

  private setVehicleBlinkers(
    v: TrafficVehicleInstance,
    leftOn: boolean,
    rightOn: boolean,
  ): void {
    if (v.leftBlinkerOn !== leftOn) {
      v.leftBlinkerOn = leftOn;
      v.leftBlinkerMesh.material = leftOn ? this.blinkerOnMat : this.blinkerOffMat;
    }
    if (v.rightBlinkerOn !== rightOn) {
      v.rightBlinkerOn = rightOn;
      v.rightBlinkerMesh.material = rightOn
        ? this.blinkerOnMat
        : this.blinkerOffMat;
    }
  }

  private pickSpeedForArchetype(
    archetype: VehicleArchetype,
    laneIndex: number,
  ): number {
    const isInner = laneIndex === 1 || laneIndex === 2;
    switch (archetype) {
      case 'sports-car':
        return (isInner ? 33 : 27) + Math.random() * 6;
      case 'coupe':
        return (isInner ? 28 : 23) + Math.random() * 6;
      case 'sedan':
        return (isInner ? 25 : 21) + Math.random() * 5;
      case 'suv':
        return (isInner ? 24 : 20) + Math.random() * 4.5;
      case 'delivery-van':
        return (isInner ? 22 : 19) + Math.random() * 4.0;
      case 'bus':
        return 17 + Math.random() * 3.5;
      case 'truck':
        return 16.5 + Math.random() * 3.5;
    }
  }

  private initPool(count: number): void {
    const pattern: VehicleArchetype[] = [
      'sedan',
      'suv',
      'sports-car',
      'delivery-van',
      'coupe',
      'truck',
      'sedan',
      'bus',
      'sports-car',
      'delivery-van',
      'suv',
      'coupe',
      'sedan',
      'truck',
    ];

    for (let i = 0; i < count; i += 1) {
      const archetype = pattern[i % pattern.length];
      let colorHex = VEHICLE_COLORS[i % VEHICLE_COLORS.length];
      if (archetype === 'sports-car') {
        colorHex = SPORTS_COLORS[i % SPORTS_COLORS.length];
      } else if (archetype === 'bus') {
        colorHex = BUS_COLORS[i % BUS_COLORS.length];
      } else if (archetype === 'truck') {
        colorHex = TRUCK_CAB_COLORS[i % TRUCK_CAB_COLORS.length];
      } else if (archetype === 'delivery-van') {
        colorHex = DELIVERY_VAN_COLORS[i % DELIVERY_VAN_COLORS.length];
      }

      const built = this.buildCompositeVehicle(archetype, colorHex);
      const isHeavy = archetype === 'bus' || archetype === 'truck';
      const laneIndex = isHeavy
        ? i % 2 === 0
          ? 0
          : 3
        : i % LANE_CENTERS_X.length;

      const baseSpeed = this.pickSpeedForArchetype(archetype, laneIndex);

      this.group.add(built.group);
      this.vehicles.push({
        group: built.group,
        archetype,
        laneIndex,
        targetLaneIndex: laneIndex,
        laneChangeCooldown: 3 + Math.random() * 7,
        signalLeadTimer: 0,
        isChangingLane: false,
        speedMs: baseSpeed,
        baseSpeedMs: baseSpeed,
        widthM: built.widthM,
        lengthM: built.lengthM,
        nearMissAwarded: false,
        overtakeAwarded: false,
        collisionCooldown: 0,
        active: true,
        leftBlinkerMesh: built.leftBlinkerMesh,
        rightBlinkerMesh: built.rightBlinkerMesh,
        leftBlinkerOn: false,
        rightBlinkerOn: false,
        shadowCasterMeshes: built.shadowCasterMeshes,
        shadowCastingActive: this.shadowsEnabled,
      });

      this._obstaclesBuffer.push({
        x: 0,
        z: 0,
        widthM: built.widthM,
        lengthM: built.lengthM,
        speedMs: baseSpeed,
      });
    }

    this.resetForRun();
  }

  public setDensityMultiplier(mult: number): void {
    this.densityMultiplier = THREE.MathUtils.clamp(mult, 0.55, 1.75);
  }

  public setMaxActiveCap(cap: number): void {
    this.maxActiveCap = Math.max(8, Math.min(this.vehicles.length, Math.round(cap)));
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.shadowsEnabled = enabled;
    if (!enabled) {
      for (let i = 0; i < this.vehicles.length; i += 1) {
        const v = this.vehicles[i];
        if (v.shadowCastingActive) {
          v.shadowCastingActive = false;
          for (let m = 0; m < v.shadowCasterMeshes.length; m += 1) {
            v.shadowCasterMeshes[m].castShadow = false;
          }
        }
      }
    }
  }

  public setNightLighting(isDarkOrFog: boolean): void {
    const headIntensity = isDarkOrFog ? 5.2 : 2.6;
    const tailIntensity = isDarkOrFog ? 4.8 : 2.8;
    for (let i = 0; i < this.headlightMaterials.length; i += 1) {
      this.headlightMaterials[i].emissiveIntensity = headIntensity;
    }
    for (let i = 0; i < this.taillightMaterials.length; i += 1) {
      this.taillightMaterials[i].emissiveIntensity = tailIntensity;
    }
  }

  private getTargetActiveCount(): number {
    // Dynamic traffic wave gently ebbs and flows (+/- 2 vehicles) over time
    const wave = Math.sin(this.elapsedTime * 0.14) * 2;
    const desired = Math.round(13 * this.densityMultiplier + wave);
    const maxCap = Math.min(this.vehicles.length, this.maxActiveCap);
    return Math.max(8, Math.min(maxCap, desired));
  }

  /**
   * Verifies that placing `candidate` at `(laneIdx, zPos)` never overlaps any active vehicle
   * and never spawns dangerously close to the player at z = 0.
   */
  private isSpotSafe(
    candidate: TrafficVehicleInstance,
    laneIdx: number,
    zPos: number,
    minBufferM = 20,
  ): boolean {
    if (zPos > -65 && zPos < 28) return false;

    for (let i = 0; i < this.vehicles.length; i += 1) {
      const other = this.vehicles[i];
      if (other === candidate || !other.active) continue;
      const sharesLane =
        other.laneIndex === laneIdx || other.targetLaneIndex === laneIdx;
      if (!sharesLane) continue;

      const minGap = (candidate.lengthM + other.lengthM) * 0.5 + minBufferM;
      if (Math.abs(other.group.position.z - zPos) < minGap) {
        return false;
      }
    }
    return true;
  }

  public resetForRun(): void {
    this.elapsedTime = 0;
    const activeTarget = this.getTargetActiveCount();

    const laneCursors = [-76, -94, -84, -102];

    for (let idx = 0; idx < this.vehicles.length; idx += 1) {
      const v = this.vehicles[idx];
      const isHeavy = v.archetype === 'bus' || v.archetype === 'truck';
      const laneIndex = isHeavy
        ? idx % 2 === 0
          ? 0
          : 3
        : idx % LANE_CENTERS_X.length;

      v.laneIndex = laneIndex;
      v.targetLaneIndex = laneIndex;
      v.isChangingLane = false;
      v.signalLeadTimer = 0;
      v.laneChangeCooldown = 4 + Math.random() * 8;
      this.setVehicleBlinkers(v, false, false);
      v.group.rotation.y = 0;
      v.baseSpeedMs = this.pickSpeedForArchetype(v.archetype, laneIndex);
      v.speedMs = v.baseSpeedMs;
      v.nearMissAwarded = false;
      v.overtakeAwarded = false;
      v.collisionCooldown = 0;

      const spacing = v.lengthM + 38 + Math.random() * 24;
      const zPos = laneCursors[laneIndex];
      laneCursors[laneIndex] -= spacing;

      v.group.position.set(LANE_CENTERS_X[laneIndex], 0, zPos);
      v.active = idx < activeTarget;
      v.group.visible = v.active;
      const shouldCastShadow =
        this.shadowsEnabled && v.active && zPos > -65 && zPos < 15;
      if (v.shadowCastingActive !== shouldCastShadow) {
        v.shadowCastingActive = shouldCastShadow;
        for (let m = 0; m < v.shadowCasterMeshes.length; m += 1) {
          v.shadowCasterMeshes[m].castShadow = shouldCastShadow;
        }
      }
    }
  }

  public update(
    dt: number,
    playerSpeedMs: number,
    playerLateralX: number,
    checkInteractions: boolean,
    playerAltitudeM = 0,
    parkedAvoidX: number | null = null,
  ): TrafficInteractionResult {
    const result = this._interactionResult;
    result.nearMissTriggered = false;
    result.overtakesTriggered = 0;
    result.collisionTriggered = false;
    result.collisionPushDir = 1;
    result.proximityWarning = false;

    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    this.elapsedTime += safeDt;

    const targetActive = this.getTargetActiveCount();
    const blinkOn = Math.floor(this.elapsedTime * 5.2) % 2 === 0;
    const dampFactor = 1 - Math.exp(-3.5 * safeDt);

    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];

      if (!v.active) {
        if (i < targetActive) {
          this.respawnAhead(v, true);
        }
        continue;
      }

      if (v.collisionCooldown > 0) {
        v.collisionCooldown = Math.max(0, v.collisionCooldown - safeDt);
      }

      let desiredSpeed = v.baseSpeedMs;
      for (let j = 0; j < this.vehicles.length; j += 1) {
        if (i === j) continue;
        const other = this.vehicles[j];
        if (!other.active) continue;
        const sameLane =
          other.laneIndex === v.targetLaneIndex ||
          other.targetLaneIndex === v.targetLaneIndex;
        if (!sameLane) continue;

        const gapAhead =
          v.group.position.z -
          other.group.position.z -
          (v.lengthM + other.lengthM) * 0.5;
        if (gapAhead > 0 && gapAhead < 24) {
          desiredSpeed = Math.min(
            desiredSpeed,
            Math.max(12, other.speedMs - 1.5),
          );
          if (v.laneChangeCooldown > 1.2) {
            v.laneChangeCooldown = 1.0;
          }
        }
      }
      v.speedMs += (desiredSpeed - v.speedMs) * dampFactor;

      if (parkedAvoidX !== null) {
        const dxToParked = Math.abs(v.group.position.x - parkedAvoidX);
        const safeWidth = v.widthM * 0.5 + 1.65;
        if (
          dxToParked < safeWidth &&
          v.group.position.z > -75 &&
          v.group.position.z < 18
        ) {
          let bestLane = v.targetLaneIndex;
          let bestSep = 0;
          for (let l = 0; l < LANE_CENTERS_X.length; l += 1) {
            const sep = Math.abs(LANE_CENTERS_X[l] - parkedAvoidX);
            if (sep > bestSep) {
              bestSep = sep;
              bestLane = l;
            }
          }
          if (v.targetLaneIndex !== bestLane) {
            v.targetLaneIndex = bestLane;
            v.isChangingLane = true;
            v.signalLeadTimer = 0;
          }
          const targetX = LANE_CENTERS_X[bestLane];
          v.group.position.x = THREE.MathUtils.damp(
            v.group.position.x,
            targetX,
            7.5,
            safeDt,
          );
          if (v.group.position.z > -12 && v.group.position.z < 12) {
            const pushSign = v.group.position.x >= parkedAvoidX ? 1 : -1;
            const minXSep = v.widthM * 0.5 + 1.55;
            if (Math.abs(v.group.position.x - parkedAvoidX) < minXSep) {
              v.group.position.x = THREE.MathUtils.damp(
                v.group.position.x,
                parkedAvoidX + pushSign * minXSep,
                14,
                safeDt,
              );
            }
          }
        }
      }

      const canChangeLanes = v.archetype !== 'bus' && v.archetype !== 'truck';
      if (canChangeLanes) {
        if (v.isChangingLane) {
          const dir = v.targetLaneIndex > v.laneIndex ? 1 : -1;
          this.setVehicleBlinkers(v, dir < 0 && blinkOn, dir > 0 && blinkOn);

          if (v.signalLeadTimer > 0) {
            v.signalLeadTimer = Math.max(0, v.signalLeadTimer - safeDt);
          } else {
            const targetX = LANE_CENTERS_X[v.targetLaneIndex];
            const prevX = v.group.position.x;
            v.group.position.x = THREE.MathUtils.damp(
              prevX,
              targetX,
              4.2,
              safeDt,
            );
            const lateralDelta = (v.group.position.x - prevX) / safeDt;
            v.group.rotation.y = THREE.MathUtils.clamp(
              -lateralDelta * 0.032,
              -0.14,
              0.14,
            );

            if (Math.abs(v.group.position.x - targetX) < 0.06) {
              v.group.position.x = targetX;
              v.group.rotation.y = 0;
              v.laneIndex = v.targetLaneIndex;
              v.isChangingLane = false;
              this.setVehicleBlinkers(v, false, false);
              v.laneChangeCooldown = 5 + Math.random() * 8;
            }
          }
        } else {
          v.laneChangeCooldown -= safeDt;
          if (
            v.laneChangeCooldown <= 0 &&
            v.group.position.z < -48 &&
            v.group.position.z > -260
          ) {
            const candidates = this._laneCandidates;
            candidates.length = 0;
            if (v.laneIndex > 0) candidates.push(v.laneIndex - 1);
            if (v.laneIndex < LANE_CENTERS_X.length - 1)
              candidates.push(v.laneIndex + 1);
            const nextLane =
              candidates.length > 0
                ? candidates[Math.floor(Math.random() * candidates.length)]
                : undefined;

            if (
              nextLane !== undefined &&
              this.isSpotSafe(v, nextLane, v.group.position.z, 22)
            ) {
              v.targetLaneIndex = nextLane;
              v.isChangingLane = true;
              v.signalLeadTimer = 0.65;
            } else {
              v.laneChangeCooldown = 2.5 + Math.random() * 4;
            }
          }
        }
      }

      const relativeDeltaZ = (playerSpeedMs - v.speedMs) * safeDt;
      v.group.position.z += relativeDeltaZ;

      if (v.group.position.z > 42) {
        if (i >= targetActive) {
          v.active = false;
          v.group.visible = false;
          continue;
        }
        this.respawnAhead(v, false);
      } else if (v.group.position.z < -520) {
        this.respawnAhead(v, false);
      }

      // Distance-gate real-time shadows cleanly so distant cars don't tax the shadow pass
      const zNow = v.group.position.z;
      const shouldCastShadow =
        this.shadowsEnabled && zNow > -65 && zNow < 15;
      if (v.shadowCastingActive !== shouldCastShadow) {
        v.shadowCastingActive = shouldCastShadow;
        for (let m = 0; m < v.shadowCasterMeshes.length; m += 1) {
          v.shadowCasterMeshes[m].castShadow = shouldCastShadow;
        }
      }

      if (!checkInteractions) continue;

      const dx = playerLateralX - v.group.position.x;
      const absDx = Math.abs(dx);
      const dz = zNow;

      const hitHalfWidth = v.widthM * 0.5 + 0.36;
      const hitHalfLength = v.lengthM * 0.5 + 0.95;
      const vHeightM =
        v.archetype === 'truck'
          ? 3.45
          : v.archetype === 'bus'
            ? 3.25
            : v.archetype === 'delivery-van'
              ? 2.35
              : v.archetype === 'suv'
                ? 1.9
                : 1.55;
      const flyingClear = playerAltitudeM >= vHeightM - 0.1;

      if (
        !flyingClear &&
        v.collisionCooldown === 0 &&
        absDx < hitHalfWidth &&
        Math.abs(dz) < hitHalfLength
      ) {
        result.collisionTriggered = true;
        result.collisionPushDir = dx >= 0 ? 1 : -1;
        v.collisionCooldown = 1.25;
        v.nearMissAwarded = true;
        v.overtakeAwarded = true;
      } else {
        if (
          !flyingClear &&
          dz < -hitHalfLength &&
          dz > -30 &&
          absDx < hitHalfWidth + 0.38 &&
          playerSpeedMs > v.speedMs + 8
        ) {
          result.proximityWarning = true;
        }

        if (
          !v.overtakeAwarded &&
          dz > hitHalfLength &&
          dz < 14 &&
          playerSpeedMs > v.speedMs + 2
        ) {
          v.overtakeAwarded = true;
          result.overtakesTriggered += 1;
        }

        if (
          !flyingClear &&
          !v.nearMissAwarded &&
          dz > 0.6 &&
          dz < 7.2 &&
          absDx >= hitHalfWidth &&
          absDx < hitHalfWidth + 1.45 &&
          playerSpeedMs > 27.8
        ) {
          v.nearMissAwarded = true;
          result.nearMissTriggered = true;
        }
      }
    }

    return result;
  }

  private respawnAhead(v: TrafficVehicleInstance, activating: boolean): void {
    const isHeavy = v.archetype === 'bus' || v.archetype === 'truck';
    const laneCount = isHeavy ? 2 : 4;

    let chosenLane = isHeavy
      ? Math.random() < 0.5
        ? 0
        : 3
      : Math.floor(Math.random() * 4);
    let chosenZ = -310 - Math.random() * 90;

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const idxOffset = (attempt + Math.floor(Math.random() * laneCount)) % laneCount;
      const testLane = isHeavy ? (idxOffset === 0 ? 0 : 3) : idxOffset;
      let furthestZ = -265;
      for (let i = 0; i < this.vehicles.length; i += 1) {
        const other = this.vehicles[i];
        if (
          other !== v &&
          other.active &&
          (other.laneIndex === testLane || other.targetLaneIndex === testLane)
        ) {
          if (other.group.position.z < furthestZ) {
            furthestZ = other.group.position.z;
          }
        }
      }
      const candidateZ =
        Math.min(-295, furthestZ - (v.lengthM + 34)) - Math.random() * 48;
      if (this.isSpotSafe(v, testLane, candidateZ, 22)) {
        chosenLane = testLane;
        chosenZ = candidateZ;
        break;
      }
    }

    v.laneIndex = chosenLane;
    v.targetLaneIndex = chosenLane;
    v.isChangingLane = false;
    v.signalLeadTimer = 0;
    this.setVehicleBlinkers(v, false, false);
    v.group.rotation.y = 0;
    v.baseSpeedMs = this.pickSpeedForArchetype(v.archetype, chosenLane);
    v.speedMs = v.baseSpeedMs;
    v.group.position.set(LANE_CENTERS_X[chosenLane], 0, chosenZ);
    v.nearMissAwarded = false;
    v.overtakeAwarded = false;
    v.collisionCooldown = 0;
    if (activating) {
      v.active = true;
      v.group.visible = true;
    }
    if (v.shadowCastingActive) {
      v.shadowCastingActive = false;
      for (let m = 0; m < v.shadowCasterMeshes.length; m += 1) {
        v.shadowCasterMeshes[m].castShadow = false;
      }
    }
  }

  public getActiveObstacles(): readonly TrafficObstacle[] {
    let activeCount = 0;
    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];
      if (!v.active) continue;
      let slot = this._obstaclesBuffer[activeCount];
      if (!slot) {
        slot = {
          x: v.group.position.x,
          z: v.group.position.z,
          widthM: v.widthM,
          lengthM: v.lengthM,
          speedMs: v.speedMs,
        };
        this._obstaclesBuffer[activeCount] = slot;
      } else {
        slot.x = v.group.position.x;
        slot.z = v.group.position.z;
        slot.widthM = v.widthM;
        slot.lengthM = v.lengthM;
        slot.speedMs = v.speedMs;
      }
      activeCount += 1;
    }
    this._obstaclesBuffer.length = activeCount;
    return this._obstaclesBuffer;
  }

  public getActiveCount(): number {
    let active = 0;
    for (let i = 0; i < this.vehicles.length; i += 1) {
      if (this.vehicles[i].active) active += 1;
    }
    return active;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public getVehicleSummary(): {
    total: number;
    active: number;
    archetypes: Record<VehicleArchetype, number>;
  } {
    const archetypes: Record<VehicleArchetype, number> = {
      sedan: 0,
      coupe: 0,
      suv: 0,
      'sports-car': 0,
      'delivery-van': 0,
      bus: 0,
      truck: 0,
    };
    let active = 0;
    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];
      archetypes[v.archetype] += 1;
      if (v.active) active += 1;
    }
    return { total: this.vehicles.length, active, archetypes };
  }

  public dispose(): void {
    this.contactShadowTexture.dispose();
    const disposedGeos = new Set<THREE.BufferGeometry>();
    for (let i = 0; i < this.sharedGeometries.length; i += 1) {
      const g = this.sharedGeometries[i];
      if (!disposedGeos.has(g)) {
        disposedGeos.add(g);
        g.dispose();
      }
    }
    const disposedMats = new Set<THREE.Material>();
    for (let i = 0; i < this.sharedMaterials.length; i += 1) {
      const m = this.sharedMaterials[i];
      if (!disposedMats.has(m)) {
        disposedMats.add(m);
        m.dispose();
      }
    }
    this.bodyMatCache.clear();
    this.blueprintCache.clear();
    this.vehicles = [];
  }
}
