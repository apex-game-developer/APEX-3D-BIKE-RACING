import * as THREE from 'three';
import type {
  BikeCustomization,
  BikeLivery,
  FlightPhase,
  HeadlightBeamMode,
  MotorcycleSpec,
  TurnSignalMode,
  WheelSpokeStyle,
} from '../types/game';
import {
  buildDetailedMotorcycle,
  type BuiltMotorcycleParts,
} from './MotorcycleGeometryBuilder';
import {
  updateBikeDashboard,
  updateDashboardCustomization,
} from './DigitalDashboardSystem';

export interface MotorcycleRigHandles extends BuiltMotorcycleParts {
  spec: MotorcycleSpec;
  livery: BikeLivery;
  customization?: BikeCustomization;
  activeRimStyle: WheelSpokeStyle;
  hasDetailedModel: boolean;
  roadLightPool?: THREE.Mesh;
}

const MAX_RIG_CACHE = 8;
const _hlWorldPos = new THREE.Vector3();
const _hlTargetPos = new THREE.Vector3();
const _batchNormalMatrix = new THREE.Matrix3();
const _batchPos = new THREE.Vector3();
const _batchNorm = new THREE.Vector3();

function collectProtectedObjects(obj: unknown, out: Set<THREE.Object3D>, visited: Set<unknown>): void {
  if (!obj || typeof obj !== 'object' || visited.has(obj)) return;
  visited.add(obj);
  if ((obj as THREE.Object3D).isObject3D) {
    out.add(obj as THREE.Object3D);
    return;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      collectProtectedObjects(obj[i], out, visited);
    }
    return;
  }
  const rec = obj as Record<string, unknown>;
  for (const key in rec) {
    if (Object.prototype.hasOwnProperty.call(rec, key)) {
      collectProtectedObjects(rec[key], out, visited);
    }
  }
}

/**
 * Lossless per-group static mesh batcher: merges sibling non-animated opaque meshes inside the
 * same parent Group when they share the exact same material instance, shadow flags, renderOrder,
 * frustumCulled flag, and attribute layout. Never crosses parent-child boundaries and never touches
 * referenced handle objects (wheels, mudguards, mirrors, dashboards, stands, lights, wings, etc.).
 */
function batchStaticRigMeshes(rig: BuiltMotorcycleParts): void {
  const protectedObjs = new Set<THREE.Object3D>();
  const visited = new Set<unknown>();
  // Protect all handles referenced by animations, lighting, mirrors, dashboard, branding, stand & flight systems
  for (const key of Object.keys(rig) as (keyof BuiltMotorcycleParts)[]) {
    if (key === 'materials' || key === 'kinematics' || key === 'lightingAudioConfig') continue;
    collectProtectedObjects(rig[key], protectedObjs, visited);
  }

  // Track geometry refcounts so we only dispose replaced geometries with zero remaining users
  const geoRefCounts = new Map<THREE.BufferGeometry, number>();
  rig.root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      geoRefCounts.set(m.geometry, (geoRefCounts.get(m.geometry) ?? 0) + 1);
    }
  });

  const groupsToScan: THREE.Object3D[] = [];
  rig.root.traverse((obj) => {
    if (obj.children.length >= 2) {
      groupsToScan.push(obj);
    }
  });

  for (let gIdx = 0; gIdx < groupsToScan.length; gIdx += 1) {
    const parent = groupsToScan[gIdx];
    const buckets = new Map<string, THREE.Mesh[]>();

    for (let cIdx = 0; cIdx < parent.children.length; cIdx += 1) {
      const child = parent.children[cIdx] as THREE.Mesh;
      if (!child.isMesh || (child as THREE.InstancedMesh).isInstancedMesh) continue;
      if (child.children.length > 0) continue;
      if (child.name !== '') continue;
      if (child.visible === false) continue;
      if (protectedObjs.has(child)) continue;
      if (child.userData && Object.keys(child.userData).length > 0) continue;
      if (Array.isArray(child.material) || !child.material) continue;
      const mat = child.material as THREE.Material;
      if (mat.transparent) continue;

      const geo = child.geometry;
      if (!geo) continue;
      const posAttr = geo.getAttribute('position');
      if (!posAttr || posAttr.itemSize !== 3) continue;

      child.updateMatrix();
      if (child.matrix.determinant() <= 0) continue;

      const normAttr = geo.getAttribute('normal');
      const uvAttr = geo.getAttribute('uv');
      const hasNorm = Boolean(normAttr && normAttr.itemSize === 3);
      const hasUv = Boolean(uvAttr && uvAttr.itemSize === 2);

      // Keep exact same attribute signature, material instance, and rendering state
      const bucketKey = `${mat.uuid}|${child.castShadow ? 1 : 0}|${child.receiveShadow ? 1 : 0}|${child.frustumCulled ? 1 : 0}|${child.renderOrder}|${hasNorm ? 1 : 0}|${hasUv ? 1 : 0}`;
      let list = buckets.get(bucketKey);
      if (!list) {
        list = [];
        buckets.set(bucketKey, list);
      }
      list.push(child);
    }

    buckets.forEach((meshes) => {
      if (meshes.length < 2) return;

      const sampleGeo = meshes[0].geometry;
      const hasNorm = Boolean(sampleGeo.getAttribute('normal'));
      const hasUv = Boolean(sampleGeo.getAttribute('uv'));

      let totalVerts = 0;
      let totalIndices = 0;
      for (let i = 0; i < meshes.length; i += 1) {
        const g = meshes[i].geometry;
        totalVerts += g.getAttribute('position').count;
        totalIndices += g.index ? g.index.count : g.getAttribute('position').count;
      }
      if (totalVerts === 0 || totalIndices === 0) return;

      const positions = new Float32Array(totalVerts * 3);
      const normals = hasNorm ? new Float32Array(totalVerts * 3) : null;
      const uvs = hasUv ? new Float32Array(totalVerts * 2) : null;
      const indices =
        totalVerts > 65535
          ? new Uint32Array(totalIndices)
          : new Uint16Array(totalIndices);

      let vOffset = 0;
      let iOffset = 0;

      for (let i = 0; i < meshes.length; i += 1) {
        const mesh = meshes[i];
        const geo = mesh.geometry;
        const posAttr = geo.getAttribute('position');
        const normAttr = normals ? geo.getAttribute('normal') : null;
        const uvAttr = uvs ? geo.getAttribute('uv') : null;
        const mat4 = mesh.matrix;
        const vCount = posAttr.count;

        if (normals) {
          _batchNormalMatrix.getNormalMatrix(mat4);
        }

        for (let v = 0; v < vCount; v += 1) {
          _batchPos.fromBufferAttribute(posAttr, v).applyMatrix4(mat4);
          const p3 = (vOffset + v) * 3;
          positions[p3] = _batchPos.x;
          positions[p3 + 1] = _batchPos.y;
          positions[p3 + 2] = _batchPos.z;

          if (normals && normAttr) {
            _batchNorm.fromBufferAttribute(normAttr, v).applyMatrix3(_batchNormalMatrix).normalize();
            normals[p3] = _batchNorm.x;
            normals[p3 + 1] = _batchNorm.y;
            normals[p3 + 2] = _batchNorm.z;
          }

          if (uvs && uvAttr) {
            const p2 = (vOffset + v) * 2;
            uvs[p2] = uvAttr.getX(v);
            uvs[p2 + 1] = uvAttr.getY(v);
          }
        }

        if (geo.index) {
          const idxArr = geo.index.array;
          for (let k = 0; k < idxArr.length; k += 1) {
            indices[iOffset + k] = idxArr[k] + vOffset;
          }
          iOffset += idxArr.length;
        } else {
          for (let k = 0; k < vCount; k += 1) {
            indices[iOffset + k] = vOffset + k;
          }
          iOffset += vCount;
        }

        vOffset += vCount;
      }

      const mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      if (normals) {
        mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      } else {
        mergedGeo.computeVertexNormals();
      }
      if (uvs) {
        mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }
      mergedGeo.setIndex(new THREE.BufferAttribute(indices, 1));
      mergedGeo.computeBoundingSphere();

      const first = meshes[0];
      const mergedMesh = new THREE.Mesh(mergedGeo, first.material);
      mergedMesh.castShadow = first.castShadow;
      mergedMesh.receiveShadow = first.receiveShadow;
      mergedMesh.frustumCulled = first.frustumCulled;
      mergedMesh.renderOrder = first.renderOrder;
      parent.add(mergedMesh);

      for (let i = 0; i < meshes.length; i += 1) {
        const oldMesh = meshes[i];
        const oldGeo = oldMesh.geometry;
        parent.remove(oldMesh);
        const left = (geoRefCounts.get(oldGeo) ?? 1) - 1;
        geoRefCounts.set(oldGeo, left);
        if (left <= 0) {
          oldGeo.dispose();
        }
      }
    });
  }
}

export class MotorcycleModelManager {
  private activeRig: MotorcycleRigHandles | null = null;
  private rigCache = new Map<string, MotorcycleRigHandles>();
  private sharedHeadlightPoolTex: THREE.CanvasTexture | null = null;
  private mirrorGlassMaterials?: { left: THREE.Material; right: THREE.Material };
  private lowQualityLighting = false;

  public setMirrorGlassMaterials(mats: {
    left: THREE.Material;
    right: THREE.Material;
  }): void {
    this.mirrorGlassMaterials = mats;
  }

  public setLowQualityLighting(low: boolean): void {
    this.lowQualityLighting = low;
  }

  public setActiveRigVisible(visible: boolean): void {
    if (!this.activeRig) return;
    this.activeRig.root.visible = visible;
  }

  public mountMotorcycleRig(
    parent: THREE.Object3D,
    spec: MotorcycleSpec,
    livery: BikeLivery,
    mode: 'showroom' | 'racing',
    customization?: BikeCustomization,
  ): MotorcycleRigHandles {
    const desiredRim = customization?.rimStyle ?? spec.design.wheels;
    const cacheKey = `${spec.id}::${desiredRim}`;

    // Detach currently active rig cleanly without destroying cached geometry/materials
    if (this.activeRig) {
      this.activeRig.root.parent?.remove(this.activeRig.root);
      this.activeRig.root.visible = false;
      this.activeRig = null;
    }

    let rig = this.rigCache.get(cacheKey);
    if (rig) {
      // Refresh LRU ordering
      this.rigCache.delete(cacheKey);
      this.rigCache.set(cacheKey, rig);
      rig.root.visible = true;
      // On the expressway, road surface mesh sits at Y = 0.02; in showroom, turntable top is Y = 0.0
      rig.root.position.set(0, mode === 'racing' ? 0.02 : 0, 0);

      if (mode === 'racing' && !rig.roadLightPool) {
        const poolTex = this.getSharedHeadlightPoolTexture();
        const poolMat = new THREE.MeshBasicMaterial({
          map: poolTex,
          color: customization?.headlightColorHex || '#E8F4FF',
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const roadLightPool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 24), poolMat);
        roadLightPool.rotation.x = -Math.PI / 2;
        roadLightPool.position.set(0, 0.035, -13.2);
        roadLightPool.renderOrder = 2;
        rig.root.add(roadLightPool);
        rig.roadLightPool = roadLightPool;
      }

      parent.add(rig.root);
      this.activeRig = rig;
      this.updateAppearance(livery, customization);
    } else {
      // Evict oldest unused rig if cache reached capacity
      while (this.rigCache.size >= MAX_RIG_CACHE) {
        const oldestKey = this.rigCache.keys().next().value as string | undefined;
        if (!oldestKey) break;
        const oldestRig = this.rigCache.get(oldestKey);
        this.rigCache.delete(oldestKey);
        if (oldestRig) {
          this.disposeRigResources(oldestRig);
        }
      }

      const built = buildDetailedMotorcycle(
        spec,
        livery,
        mode,
        customization,
        this.mirrorGlassMaterials,
      );
      batchStaticRigMeshes(built);
      built.root.position.set(0, mode === 'racing' ? 0.02 : 0, 0);

      // Subtle additive road-projected headlight pool for clear night/fog/rain road illumination
      let roadLightPool: THREE.Mesh | undefined;
      if (mode === 'racing') {
        const poolTex = this.getSharedHeadlightPoolTexture();
        const poolMat = new THREE.MeshBasicMaterial({
          map: poolTex,
          color: customization?.headlightColorHex || '#E8F4FF',
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        roadLightPool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 24), poolMat);
        roadLightPool.rotation.x = -Math.PI / 2;
        roadLightPool.position.set(0, 0.035, -13.2);
        roadLightPool.renderOrder = 2;
        built.root.add(roadLightPool);
      }

      rig = {
        ...built,
        spec,
        livery,
        customization,
        activeRimStyle: desiredRim,
        hasDetailedModel: true,
        roadLightPool,
      };
      this.rigCache.set(cacheKey, rig);
      parent.add(rig.root);
      this.activeRig = rig;
    }

    if (mode === 'showroom') {
      if (this.activeRig.roadLightPool) {
        this.activeRig.roadLightPool.visible = false;
      }
      const stand = this.activeRig.sideStand;
      this.applyPhysicsTransform({
        lateralPositionM: 0,
        leanAngleDeg: stand ? stand.parkedLeanDeg : 7.5,
        steerAngleDeg: stand ? stand.parkedSteerDeg : 11,
        pitchAngleDeg: 0,
        wheelSpinRad: 0,
        suspensionCompression: 0,
        roadSurfaceY: 0,
        standDeploy01: 1,
      });
      this.updateVisualEffects({
        nitrousActive: false,
        nitrousCharge: 100,
        speedKmh: 0,
        rpm: 0,
        maxRpm: this.activeRig.spec.redlineRpm,
        gear: 1,
        maxGears: this.activeRig.spec.gearRatios.length,
        isNeutral: true,
        engineRunning: false,
        isDarkOrRain: false,
        elapsedSec: 0,
        headlightsOn: true,
        beamMode: 'low',
        brakeIntensity: 0,
        indicatorMode: 'off',
        indicatorBlinkOn: false,
        flightActive: false,
        flightDeploy01: 0,
        flightPhase: 'ground',
        altitudeM: 0,
        throttle: 0,
        isShowroom: true,
      });
    } else {
      // Reset parked/stand/flight transforms cleanly when reusing a rig from showroom in racing/menu
      this.applyPhysicsTransform({
        lateralPositionM: 0,
        leanAngleDeg: 0,
        steerAngleDeg: 0,
        pitchAngleDeg: 0,
        wheelSpinRad: 0,
        suspensionCompression: 0,
        roadSurfaceY: 0.02,
        altitudeM: 0,
        flightDeploy01: 0,
        standDeploy01: 0,
      });
    }

    return this.activeRig;
  }

  private getSharedHeadlightPoolTexture(): THREE.CanvasTexture {
    if (this.sharedHeadlightPoolTex) {
      return this.sharedHeadlightPoolTex;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 240, 8, 64, 150, 140);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      grad.addColorStop(0.28, 'rgba(235, 245, 255, 0.45)');
      grad.addColorStop(0.68, 'rgba(210, 232, 255, 0.14)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this.sharedHeadlightPoolTex = tex;
    return tex;
  }

  public updateAppearance(
    livery: BikeLivery,
    customization?: BikeCustomization,
  ): boolean {
    if (!this.activeRig) return false;

    // If rim spoke geometry changed, caller should remount the rig so new spoke geometry is built
    const desiredRim = customization?.rimStyle ?? this.activeRig.spec.design.wheels;
    if (desiredRim !== this.activeRig.activeRimStyle) {
      return false;
    }

    const mats = this.activeRig.materials;
    const isFlying = Boolean(this.activeRig.spec.isFlyingBike);
    const isTitan = this.activeRig.spec.id === 'titan-aero-x800';
    const isOmega = this.activeRig.spec.id === 'kestrel-omega-x1000';
    const isSatin = livery.finish === 'satin';
    const isMetallic = livery.finish === 'metallic';
    const roughness = isFlying
      ? isTitan
        ? 0.24
        : isOmega
          ? 0.12
          : 0.14
      : isSatin
        ? 0.34
        : isMetallic
          ? 0.18
          : 0.14;
    const metalness = isFlying
      ? isTitan
        ? 0.88
        : isOmega
          ? 0.54
          : 0.58
      : isMetallic
        ? 0.72
        : isSatin
          ? 0.38
          : 0.32;
    const clearcoat = isFlying
      ? isTitan
        ? 0.72
        : 1.0
      : isSatin
        ? 0.25
        : 1.0;

    const effectivePrimary = customization?.bodyColorHex || livery.primaryHex;
    mats.primaryPaint.color.set(effectivePrimary);
    mats.primaryPaint.roughness = roughness;
    mats.primaryPaint.metalness = metalness;
    mats.primaryPaint.clearcoat = clearcoat;

    mats.primaryDouble.color.set(effectivePrimary);
    mats.primaryDouble.roughness = roughness;
    mats.primaryDouble.metalness = metalness;
    mats.primaryDouble.clearcoat = clearcoat;

    mats.secondaryPaint.color.set(livery.secondaryHex);
    mats.accentPaint.color.set(livery.accentHex);

    if (customization) {
      mats.wheelRim.color.set(customization.wheelColorHex);
      mats.headlightLed.color.set(customization.headlightColorHex);
      mats.headlightLed.emissive.set(customization.headlightColorHex);
      mats.headlightGlow.color.set(customization.headlightColorHex);
      if (this.activeRig.headlightBeam) {
        this.activeRig.headlightBeam.color.set(customization.headlightColorHex);
      }
      if (this.activeRig.roadLightPool) {
        (
          this.activeRig.roadLightPool.material as THREE.MeshBasicMaterial
        ).color.set(customization.headlightColorHex);
      }

      if (customization.exhaustFinish === 'carbon') {
        mats.titaniumExhaust.color.setHex(0x1a1e26);
        mats.titaniumExhaust.roughness = 0.44;
        mats.titaniumExhaust.metalness = 0.35;
      } else if (customization.exhaustFinish === 'chrome') {
        mats.titaniumExhaust.color.setHex(0xe6edf7);
        mats.titaniumExhaust.roughness = 0.09;
        mats.titaniumExhaust.metalness = 0.98;
      } else if (customization.exhaustFinish === 'burnt-blue') {
        mats.titaniumExhaust.color.setHex(0x5c7cba);
        mats.titaniumExhaust.roughness = 0.18;
        mats.titaniumExhaust.metalness = 0.94;
      } else {
        mats.titaniumExhaust.color.setHex(0xa49b8f);
        mats.titaniumExhaust.roughness = 0.22;
        mats.titaniumExhaust.metalness = 0.92;
      }

      this.activeRig.underglowMesh.visible =
        isFlying || customization.visualFx === 'underglow';
      const underglowColor = isFlying
        ? customization.headlightColorHex ||
          this.activeRig.spec.flightSpecs?.energySignatureHex ||
          effectivePrimary
        : effectivePrimary;
      (
        this.activeRig.underglowMesh.material as THREE.MeshBasicMaterial
      ).color.set(underglowColor);
    }

    this.activeRig.livery = livery;
    this.activeRig.customization = customization;
    if (this.activeRig.mirrors?.ledAccentMat) {
      const mDesign = this.activeRig.mirrors.design;
      if (!mDesign.accentHexOverride) {
        const nextMirrorAccent =
          (this.activeRig.spec.isFlyingBike
            ? customization?.headlightColorHex
            : undefined) || livery.accentHex;
        this.activeRig.mirrors.ledAccentMat.color.set(nextMirrorAccent);
        this.activeRig.mirrors.ledAccentMat.emissive.set(nextMirrorAccent);
      }
    }
    updateDashboardCustomization(
      this.activeRig.dashboard,
      this.activeRig.spec,
      customization,
    );
    return true;
  }

  public updateVisualEffects(params: {
    nitrousActive: boolean;
    nitrousCharge?: number;
    speedKmh: number;
    rpm?: number;
    maxRpm?: number;
    gear?: number;
    maxGears?: number;
    isNeutral?: boolean;
    engineRunning?: boolean;
    isDarkOrRain: boolean;
    elapsedSec: number;
    headlightsOn?: boolean;
    beamMode?: HeadlightBeamMode;
    brakeIntensity?: number;
    indicatorMode?: TurnSignalMode;
    indicatorBlinkOn?: boolean;
    flightActive?: boolean;
    flightDeploy01?: number;
    flightPhase?: FlightPhase;
    altitudeM?: number;
    throttle?: number;
    isShowroom?: boolean;
  }): void {
    if (!this.activeRig) return;
    const fx = this.activeRig.customization?.visualFx ?? 'nitro-flame';
    const lightsOn = params.headlightsOn ?? true;
    const isHighBeam = (params.beamMode ?? 'low') === 'high';
    const brakeIntensity = THREE.MathUtils.clamp(params.brakeIntensity ?? 0, 0, 1);
    const indicatorMode: TurnSignalMode = params.indicatorMode ?? 'off';
    const blinkOn = params.indicatorBlinkOn ?? false;

    const cfg = this.activeRig.lightingAudioConfig;
    const beamProfile = isHighBeam ? cfg.headlight.highBeam : cfg.headlight.lowBeam;

    // 1. Front headlight optical LED lens & subtle additive lens glow (world SpotLight handled via syncExternalHeadlightSpot)
    // Note: SpotLight stays mounted in scene with visible = true and toggles intensity only to avoid GLSL shader recompilation.

    // Front headlight optical LED lens & subtle additive lens glow (clearly visible day & night)
    this.activeRig.materials.headlightLed.emissiveIntensity = !lightsOn
      ? cfg.headlight.offLensEmissive
      : params.isDarkOrRain
        ? beamProfile.lensEmissiveNight
        : beamProfile.lensEmissiveDay;

    const haloOpacity = !lightsOn
      ? 0
      : params.isDarkOrRain
        ? beamProfile.haloOpacityNight
        : beamProfile.haloOpacityDay;
    this.activeRig.materials.headlightGlow.opacity = haloOpacity;
    const haloScale = isHighBeam ? 1.24 : 1.0;
    for (const h of this.activeRig.headlightGlowMeshes) {
      h.visible = lightsOn;
      h.scale.setScalar(haloScale);
    }

    // Road-projected headlight beam pool
    if (this.activeRig.roadLightPool) {
      const showPool = lightsOn && !params.isShowroom;
      this.activeRig.roadLightPool.visible = showPool;
      if (showPool) {
        const poolMat = this.activeRig.roadLightPool
          .material as THREE.MeshBasicMaterial;
        poolMat.opacity = params.isDarkOrRain
          ? beamProfile.roadPoolOpacity
          : beamProfile.roadPoolOpacity * 0.24;
        this.activeRig.roadLightPool.scale.set(
          isHighBeam ? 1.48 : 1.04,
          isHighBeam ? 1.95 : 1.18,
          1,
        );
        this.activeRig.roadLightPool.position.z = isHighBeam ? -23.5 : -14.0;
      }
    }

    // 2. Rear LED Taillight + Brake Light Surge
    const tailBaseEmissive = lightsOn
      ? cfg.taillight.runningEmissive * (params.isDarkOrRain ? 1.25 : 1.0)
      : 0.75;
    const tailEmissive = THREE.MathUtils.lerp(
      tailBaseEmissive,
      cfg.taillight.brakeEmissive,
      brakeIntensity,
    );
    this.activeRig.materials.taillightLed.emissiveIntensity = tailEmissive;
    this.activeRig.materials.taillightGlow.opacity = THREE.MathUtils.lerp(
      lightsOn ? (params.isDarkOrRain ? 0.44 : 0.24) : 0.08,
      params.isDarkOrRain ? 0.92 : 0.68,
      brakeIntensity,
    );
    const brakeGlowScale = 1 + brakeIntensity * 0.48;
    this.activeRig.taillightGlowMesh.scale.set(brakeGlowScale, brakeGlowScale, 1);

    // 3. Synchronised Amber Side Indicators (Front-Left, Rear-Left, Front-Right, Rear-Right)
    const leftLit =
      blinkOn && (indicatorMode === 'left' || indicatorMode === 'hazard');
    const rightLit =
      blinkOn && (indicatorMode === 'right' || indicatorMode === 'hazard');

    const amberOnEmissive = params.isDarkOrRain ? 8.4 : 6.2;
    const amberOffEmissive = 0.14;
    const amberGlowOpacity = params.isDarkOrRain ? 0.88 : 0.62;

    this.activeRig.materials.indicatorLeftLed.emissiveIntensity = leftLit
      ? amberOnEmissive
      : amberOffEmissive;
    this.activeRig.materials.indicatorLeftGlow.opacity = leftLit
      ? amberGlowOpacity
      : 0;
    for (const g of this.activeRig.indicatorLeftGlows) {
      g.visible = leftLit;
    }

    this.activeRig.materials.indicatorRightLed.emissiveIntensity = rightLit
      ? amberOnEmissive
      : amberOffEmissive;
    this.activeRig.materials.indicatorRightGlow.opacity = rightLit
      ? amberGlowOpacity
      : 0;
    for (const g of this.activeRig.indicatorRightGlows) {
      g.visible = rightLit;
    }

    // Animated afterburner nitrous exhaust flame
    const showFlame =
      params.nitrousActive && (fx === 'nitro-flame' || fx === 'sparks');
    this.activeRig.nitroFlameGroup.visible = showFlame;
    if (showFlame) {
      const flicker = 0.86 + Math.sin(params.elapsedSec * 58) * 0.22;
      this.activeRig.nitroFlameGroup.scale.set(
        0.92 + Math.sin(params.elapsedSec * 42) * 0.12,
        0.92 + Math.cos(params.elapsedSec * 48) * 0.12,
        flicker,
      );
    }

    // Underglow visibility & ground compensation
    const altM = Math.max(0, params.altitudeM ?? 0);
    const flightDeploy = THREE.MathUtils.clamp(params.flightDeploy01 ?? 0, 0, 1);
    const isFlyingNow = Boolean(params.flightActive) || flightDeploy > 0.05;
    const isShowroom = Boolean(params.isShowroom);
    const isFlyingBike = Boolean(this.activeRig.spec.isFlyingBike);
    this.activeRig.underglowMesh.visible =
      fx === 'underglow' ||
      (isFlyingBike && (isFlyingNow || isShowroom || params.nitrousActive));
    this.activeRig.underglowMesh.position.y = 0.022 - altM;
    const underglowMat = this.activeRig.underglowMesh.material as THREE.MeshBasicMaterial;
    underglowMat.opacity = isFlyingNow
      ? 0.36
      : params.nitrousActive
        ? 0.34
        : isShowroom && isFlyingBike
          ? 0.22
          : fx === 'underglow'
            ? 0.4
            : 0.24;

    if (this.activeRig.roadLightPool) {
      this.activeRig.roadLightPool.position.y = 0.035 - altM;
    }

    // Futuristic Flying Superbike Pod Deployment, Thrusters & Illuminated Panels/Wheels/DRL/NOS
    const flightHandles = this.activeRig.flightAnimHandles;
    if (flightHandles) {
      for (const pod of flightHandles.pods) {
        pod.group.position.set(
          THREE.MathUtils.lerp(pod.retractedPos[0], pod.deployedPos[0], flightDeploy),
          THREE.MathUtils.lerp(pod.retractedPos[1], pod.deployedPos[1], flightDeploy),
          THREE.MathUtils.lerp(pod.retractedPos[2], pod.deployedPos[2], flightDeploy),
        );
        pod.group.rotation.set(
          THREE.MathUtils.lerp(pod.retractedRot[0], pod.deployedRot[0], flightDeploy),
          THREE.MathUtils.lerp(pod.retractedRot[1], pod.deployedRot[1], flightDeploy),
          THREE.MathUtils.lerp(pod.retractedRot[2], pod.deployedRot[2], flightDeploy),
        );
      }

      const topSpd = Math.max(400, this.activeRig.spec.topSpeedKmh);
      const speedFactor = Math.min(1, params.speedKmh / topSpd);
      const thrustDrive = Math.max(
        flightDeploy * 0.72,
        (params.throttle ?? 0) * 0.48 + speedFactor * 0.45,
        params.nitrousActive ? 1.15 : 0,
      );
      const pulse = 0.9 + Math.sin(params.elapsedSec * 44) * 0.14;
      const showPlumes = thrustDrive > 0.08;
      for (const cone of flightHandles.thrusterCones) {
        cone.visible = showPlumes;
        if (showPlumes) {
          const zLen = (0.35 + thrustDrive * 0.95) * pulse;
          const xyScale = 0.72 + thrustDrive * 0.45;
          cone.scale.set(xyScale, xyScale, zLen);
        }
      }
      for (const mat of flightHandles.thrusterMats) {
        mat.opacity = Math.min(0.95, 0.25 + thrustDrive * 0.62);
      }

      // HDR-balanced panel & wheel glow (capped <= 5.4 so detail & rider remain razor-clear)
      const baseGlow = params.isDarkOrRain ? 3.55 : isShowroom ? 3.05 : 2.75;
      const glowPulse = Math.min(
        5.4,
        baseGlow +
          flightDeploy * 1.1 +
          (params.nitrousActive ? 1.45 : 0) +
          Math.sin(params.elapsedSec * 4.8) * 0.24,
      );
      for (const mat of flightHandles.emissivePanelMats) {
        mat.emissiveIntensity = glowPulse;
      }
      for (const mat of flightHandles.wheelGlowMats) {
        mat.emissiveIntensity = Math.min(5.2, glowPulse * (0.92 + speedFactor * 0.3));
      }

      if (flightHandles.drlMats?.length) {
        const drlIntensity = lightsOn
          ? (params.isDarkOrRain ? 3.7 : isShowroom ? 3.25 : 2.8) +
            Math.sin(params.elapsedSec * 3.2) * 0.15
          : 1.05;
        for (const mat of flightHandles.drlMats) {
          mat.emissiveIntensity = drlIntensity;
        }
      }

      if (flightHandles.nosGlowMats?.length) {
        const nosIntensity = params.nitrousActive
          ? 4.75 + Math.sin(params.elapsedSec * 34) * 0.45
          : isShowroom
            ? 0.95 + Math.sin(params.elapsedSec * 2.8) * 0.18
            : 0.45 + speedFactor * 1.1;
        for (const mat of flightHandles.nosGlowMats) {
          mat.emissiveIntensity = nosIntensity;
        }
      }

      if (flightHandles.brakeRotorGlowMats?.length) {
        const rotorIdle = isShowroom ? 0.9 : params.isDarkOrRain ? 0.8 : 0.55;
        const rotorBrake =
          4.55 + Math.sin(params.elapsedSec * 26) * 0.35 * brakeIntensity;
        const rotorEmissive = THREE.MathUtils.lerp(
          rotorIdle,
          rotorBrake,
          brakeIntensity,
        );
        for (const mat of flightHandles.brakeRotorGlowMats) {
          mat.emissiveIntensity = rotorEmissive;
        }
      }

      if (flightHandles.brakeCaliperGlowMats?.length) {
        const caliperIdle = isShowroom ? 1.05 : params.isDarkOrRain ? 0.95 : 0.65;
        const caliperBrake =
          5.0 + Math.sin(params.elapsedSec * 30) * 0.3 * brakeIntensity;
        const caliperEmissive = THREE.MathUtils.lerp(
          caliperIdle,
          caliperBrake,
          brakeIntensity,
        );
        for (const mat of flightHandles.brakeCaliperGlowMats) {
          mat.emissiveIntensity = caliperEmissive;
        }
      }

      if (flightHandles.brakePulseMeshes?.length) {
        const showPulse = brakeIntensity > 0.03;
        const pulseOpacity =
          brakeIntensity * (0.72 + Math.sin(params.elapsedSec * 28) * 0.14);
        for (const pulseMesh of flightHandles.brakePulseMeshes) {
          pulseMesh.visible = showPulse;
          if (showPulse) {
            (pulseMesh.material as THREE.MeshBasicMaterial).opacity = Math.min(
              0.92,
              pulseOpacity,
            );
          }
        }
      }

      // Ground contact shadow stays pinned to road surface and scales down subtly with altitude
      const shadowScale = 1 / (1 + altM * 0.14);
      flightHandles.shadowMesh.position.y = 0.012 - altM;
      flightHandles.shadowMesh.scale.set(shadowScale, 1, shadowScale);
      (flightHandles.shadowMesh.material as THREE.MeshBasicMaterial).opacity =
        0.72 * Math.max(0.18, 1 - altM * 0.065);
    }

    // Subtle showroom/night glow on custom side-stand neon seams (only when deployed or energized)
    if (this.activeRig.sideStand?.emissiveMats.length) {
      const standGlow = 1.6 + Math.sin(params.elapsedSec * 4.5) * 0.35;
      for (const m of this.activeRig.sideStand.emissiveMats) {
        m.emissiveIntensity = standGlow;
      }
    }

    // Real-time 3D Digital LED Speedometer, Gear Indicator, RPM & Flight Telemetry
    if (this.activeRig.dashboard) {
      const spec = this.activeRig.spec;
      updateBikeDashboard(this.activeRig.dashboard, {
        speedKmh: params.speedKmh,
        rpm: params.rpm ?? 0,
        maxRpm: params.maxRpm ?? spec.redlineRpm,
        gear: params.gear ?? 1,
        maxGears: params.maxGears ?? spec.gearRatios.length,
        isNeutral: Boolean(params.isNeutral),
        engineRunning: params.engineRunning ?? !isShowroom,
        nitrousActive: params.nitrousActive,
        nitrousCharge: params.nitrousCharge ?? 100,
        headlightsOn: lightsOn,
        beamMode: params.beamMode ?? 'low',
        leftIndicatorOn: leftLit,
        rightIndicatorOn: rightLit,
        brakeIntensity,
        flightActive: isFlyingNow,
        flightPhase: params.flightPhase ?? (isFlyingNow ? 'flying' : 'ground'),
        altitudeM: altM,
      });
    }
  }

  /**
   * Computes exact vertical clearance from axle center down to the lowest point
   * on the radial sport-tire LatheGeometry profile when leaned at angle `leanRad`.
   */
  private computeLeanedTireEffectiveRadius(
    outerRadius: number,
    halfWidth: number,
    leanRad: number,
  ): number {
    const absLean = Math.abs(leanRad);
    if (absLean < 0.001) return outerRadius;

    const rimRadius = outerRadius * 0.69;
    const sidewallH = outerRadius - rimRadius;
    const cosPhi = Math.cos(absLean);
    const sinPhi = Math.sin(absLean);

    // Sample the inner tire shoulder profile matching buildWheelAssembly LatheGeometry exactly
    let maxDrop = outerRadius * cosPhi;
    const steps = 10;
    for (let i = 1; i <= steps; i += 1) {
      const a = (i / steps) * (Math.PI * 0.5);
      const x = Math.sin(a) * halfWidth;
      const r =
        rimRadius - 0.008 + Math.pow(Math.cos(a), 0.72) * (sidewallH + 0.008);
      const drop = r * cosPhi + x * sinPhi;
      if (drop > maxDrop) maxDrop = drop;
    }
    return maxDrop;
  }

  public applyPhysicsTransform(params: {
    lateralPositionM: number;
    leanAngleDeg: number;
    steerAngleDeg: number;
    pitchAngleDeg: number;
    wheelSpinRad: number;
    frontWheelSpinRad?: number;
    rearWheelSpinRad?: number;
    suspensionCompression: number;
    frontSuspensionCompression?: number;
    rearSuspensionCompression?: number;
    roadSurfaceY?: number;
    altitudeM?: number;
    hoverBobPhase?: number;
    flightDeploy01?: number;
    standDeploy01?: number;
  }): void {
    if (!this.activeRig) return;
    const {
      lateralPositionM,
      leanAngleDeg,
      steerAngleDeg,
      pitchAngleDeg,
      wheelSpinRad,
      frontWheelSpinRad,
      rearWheelSpinRad,
      suspensionCompression,
      frontSuspensionCompression,
      rearSuspensionCompression,
      roadSurfaceY = 0.02,
      altitudeM = 0,
      hoverBobPhase = 0,
      flightDeploy01 = 0,
      standDeploy01 = 0,
    } = params;

    const stand = this.activeRig.sideStand;
    if (stand) {
      // Strictly retracted during flight, hover, or any elevated racing state
      const effectiveStandDeploy =
        altitudeM > 0.05 || flightDeploy01 > 0.02
          ? 0
          : THREE.MathUtils.clamp(standDeploy01, 0, 1);
      stand.pivotGroup.quaternion.slerpQuaternions(
        stand.retractedQuat,
        stand.deployedQuat,
        effectiveStandDeploy,
      );
      stand.footplateGroup.quaternion.slerpQuaternions(
        stand.footRestQuat,
        stand.footLevelQuat,
        effectiveStandDeploy,
      );
    }

    const k = this.activeRig.kinematics;
    const leanRad = THREE.MathUtils.degToRad(leanAngleDeg);
    const steerRad = THREE.MathUtils.degToRad(steerAngleDeg);
    let pitchRad = THREE.MathUtils.degToRad(pitchAngleDeg);

    const rearComp = THREE.MathUtils.clamp(
      rearSuspensionCompression ?? suspensionCompression,
      -0.028,
      0.065,
    );
    // Keep frontComp read for clarity/fallback consistency (drives chassis pitch in MotorcyclePhysics)
    void frontSuspensionCompression;

    // 1. Ground the rear tire's exact radial shoulder on `roadSurfaceY` at any lean angle,
    // plus airborne altitude + micro anti-gravity hover float when in flight mode
    const hoverFloatM =
      altitudeM > 0.15 ? Math.sin(hoverBobPhase) * 0.045 * flightDeploy01 : 0;
    const effectiveBaseY = roadSurfaceY + Math.max(0, altitudeM) + hoverFloatM;

    const cosPhi = Math.cos(leanRad);
    const sinPhi = Math.sin(leanRad);
    const rearEffR = this.computeLeanedTireEffectiveRadius(
      k.rearRadius,
      k.rearTireHalfWidth,
      leanRad,
    );
    const frontEffR = this.computeLeanedTireEffectiveRadius(
      k.frontRadius,
      k.frontTireHalfWidth,
      leanRad,
    );
    const leanPivotY = Math.max(0, rearEffR - k.rearRadius * cosPhi);

    this.activeRig.root.position.set(lateralPositionM, effectiveBaseY, 0);
    this.activeRig.leanPivot.position.set(0, leanPivotY, 0);
    this.activeRig.leanPivot.rotation.z = leanRad;

    // 2. Sprung chassis squats/rebounds relative to grounded rear axle while rear wheel stays locked on road
    this.activeRig.bikeBody.position.set(
      0,
      -k.rearRadius - rearComp,
      -k.rearZ,
    );

    // Articulated rear swingarm pivots cleanly around frame pivot to stay dead-centered on rear axle hub
    const swingarmDxZ = k.rearZ - k.pivotZ;
    const restSwingAngle = Math.atan2(k.rearRadius - k.pivotY, swingarmDxZ);
    const liveSwingAngle = Math.atan2(
      k.rearRadius - k.pivotY + rearComp,
      swingarmDxZ,
    );
    this.activeRig.rearSwingarmPivot.rotation.x = -(
      liveSwingAngle - restSwingAngle
    );

    // 3. Exact closed-form telescopic USD front fork slider solution for front tyre road contact
    const MAX_FORK_COMP_M = 0.112; // 112 mm compression stroke along rake axis
    const MAX_FORK_REBOUND_M = 0.044; // 44 mm rebound droop along rake axis

    const cosRake = Math.cos(k.rakeRad);
    const sinRake = Math.sin(k.rakeRad);
    const cosSteer = Math.cos(steerRad);
    const sinSteer = Math.sin(steerRad);

    const evaluateFrontAxleWorldY = (
      pRad: number,
      deltaS: number,
    ): { worldY: number; dYdS: number } => {
      const cosP = Math.cos(pRad);
      const sinP = Math.sin(pRad);
      const effLen = k.forkLength - deltaS;

      const x2 = -effLen * sinRake * sinSteer;
      const y2 = k.steeringHeadY - k.rearRadius - rearComp - effLen * cosRake;
      const z2 = k.steeringHeadZ - k.rearZ - effLen * sinRake * cosSteer;

      const yLp = k.rearRadius + y2 * cosP - z2 * sinP;
      const worldY = roadSurfaceY + leanPivotY + x2 * sinPhi + yLp * cosPhi;
      const dYdS =
        sinRake * sinSteer * sinPhi +
        (cosRake * cosP - sinRake * cosSteer * sinP) * cosPhi;
      return { worldY, dYdS };
    };

    const targetFrontAxleWorldY = effectiveBaseY + frontEffR;
    const zeroEval = evaluateFrontAxleWorldY(pitchRad, 0);
    const safeDeriv = Math.max(0.25, zeroEval.dYdS);
    const rawSliderDelta = (targetFrontAxleWorldY - zeroEval.worldY) / safeDeriv;

    let forkSliderY = THREE.MathUtils.clamp(
      rawSliderDelta,
      -MAX_FORK_REBOUND_M,
      MAX_FORK_COMP_M,
    );

    // Hard anti-penetration floor safety guard:
    // If extreme combined braking + lean + impact ever bottoms the fork at MAX_FORK_COMP_M,
    // raise chassis pitch minimally so the front tyre NEVER dips below the road surface.
    const clampedEval = evaluateFrontAxleWorldY(pitchRad, forkSliderY);
    if (clampedEval.worldY < targetFrontAxleWorldY - 0.0005) {
      const deficitM = targetFrontAxleWorldY - clampedEval.worldY;
      pitchRad += Math.atan2(deficitM, k.wheelbaseM * Math.max(0.5, cosPhi));
      const correctedEval = evaluateFrontAxleWorldY(pitchRad, 0);
      forkSliderY = THREE.MathUtils.clamp(
        (targetFrontAxleWorldY - correctedEval.worldY) /
          Math.max(0.25, correctedEval.dYdS),
        -MAX_FORK_REBOUND_M,
        MAX_FORK_COMP_M,
      );
    }

    this.activeRig.wheeliePivot.rotation.x = pitchRad;
    this.activeRig.steeringPivot.rotation.y = steerRad;
    this.activeRig.frontForkSlider.position.y = forkSliderY;

    // Exact displacement-coupled wheel spin (front & rear independently wrapped to prevent wrap jump)
    const exactFrontSpin = frontWheelSpinRad ?? wheelSpinRad;
    const exactRearSpin =
      rearWheelSpinRad ?? wheelSpinRad * (k.frontRadius / k.rearRadius);
    this.activeRig.frontWheelSpin.rotation.x = -exactFrontSpin;
    this.activeRig.rearWheelSpin.rotation.x = -exactRearSpin;
  }

  /**
   * Synchronizes the single persistent scene headlight SpotLight with the active bike's
   * headlightMount without ever toggling `.visible` (prevents Three.js shader recompiles).
   */
  public syncExternalHeadlightSpot(
    spot: THREE.SpotLight,
    lightsOn: boolean,
    beamMode: HeadlightBeamMode,
    isDarkOrRain: boolean,
    isShowroom: boolean,
  ): void {
    spot.visible = true;
    const rig = this.activeRig;
    if (!rig || !rig.root.visible || isShowroom || !lightsOn || this.lowQualityLighting) {
      spot.intensity = 0;
      return;
    }

    const cfg = rig.lightingAudioConfig;
    const beamProfile =
      beamMode === 'high' ? cfg.headlight.highBeam : cfg.headlight.lowBeam;
    const envScale = isDarkOrRain ? 4.8 : 1.7;

    rig.root.updateMatrixWorld(true);
    rig.headlightMount.getWorldPosition(_hlWorldPos);
    _hlTargetPos.set(
      0,
      beamProfile.targetY,
      rig.headlightMount.position.z + beamProfile.targetZ,
    );
    rig.bikeBody.localToWorld(_hlTargetPos);

    spot.position.copy(_hlWorldPos);
    spot.target.position.copy(_hlTargetPos);
    spot.target.updateMatrixWorld();

    spot.color.set(
      rig.customization?.headlightColorHex || cfg.headlight.defaultLensHex,
    );
    spot.intensity = beamProfile.intensity * envScale;
    spot.angle = beamProfile.angle;
    spot.penumbra = beamProfile.penumbra;
    spot.distance = beamProfile.distance;
  }

  public getActiveRig(): MotorcycleRigHandles | null {
    return this.activeRig;
  }

  private disposeMaterialSafely(material: THREE.Material | undefined): void {
    if (!material) return;
    if ((material.userData as { __cachedSharedMat?: boolean } | undefined)?.__cachedSharedMat) {
      return;
    }
    const texKeys = [
      'map',
      'emissiveMap',
      'normalMap',
      'roughnessMap',
      'metalnessMap',
      'bumpMap',
      'alphaMap',
    ] as const;
    const rec = material as unknown as Record<string, unknown>;
    for (const key of texKeys) {
      const val = rec[key];
      if (
        val instanceof THREE.Texture &&
        val !== this.sharedHeadlightPoolTex &&
        !(val.userData as { __cachedSharedTex?: boolean } | undefined)?.__cachedSharedTex
      ) {
        val.dispose();
      }
    }
    material.dispose();
  }

  private disposeRigResources(rig: MotorcycleRigHandles): void {
    const root = rig.root;
    root.parent?.remove(root);
    const disposedMaterials = new Set<THREE.Material>();
    const disposedGeometries = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if ((obj.userData as { __managedByRider?: boolean } | undefined)?.__managedByRider) {
        return;
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeometries.has(mesh.geometry)) {
          disposedGeometries.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => {
            if (!disposedMaterials.has(m)) {
              disposedMaterials.add(m);
              this.disposeMaterialSafely(m);
            }
          });
        } else if (mesh.material && !disposedMaterials.has(mesh.material)) {
          disposedMaterials.add(mesh.material);
          this.disposeMaterialSafely(mesh.material);
        }
      }
    });
  }

  public unmountActiveRig(): void {
    if (!this.activeRig) return;
    this.activeRig.root.parent?.remove(this.activeRig.root);
    this.activeRig.root.visible = false;
    this.activeRig = null;
  }

  public getCachedRigCount(): number {
    return this.rigCache.size;
  }

  public dispose(): void {
    const active = this.activeRig;
    this.unmountActiveRig();
    this.rigCache.forEach((rig) => {
      this.disposeRigResources(rig);
    });
    this.rigCache.clear();
    if (active && active.root.parent) {
      this.disposeRigResources(active);
    }
    this.sharedHeadlightPoolTex?.dispose();
    this.sharedHeadlightPoolTex = null;
  }
}
