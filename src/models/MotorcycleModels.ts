import * as THREE from 'three';
import type {
  BikeCustomization,
  BikeLivery,
  HeadlightBeamMode,
  MotorcycleSpec,
  TurnSignalMode,
  WheelSpokeStyle,
} from '../types/game';
import {
  buildDetailedMotorcycle,
  type BuiltMotorcycleParts,
} from './MotorcycleGeometryBuilder';

export interface MotorcycleRigHandles extends BuiltMotorcycleParts {
  spec: MotorcycleSpec;
  livery: BikeLivery;
  customization?: BikeCustomization;
  activeRimStyle: WheelSpokeStyle;
  hasDetailedModel: boolean;
  roadLightPool?: THREE.Mesh;
}

export class MotorcycleModelManager {
  private activeRig: MotorcycleRigHandles | null = null;
  private sharedHeadlightPoolTex: THREE.CanvasTexture | null = null;

  public mountMotorcycleRig(
    parent: THREE.Object3D,
    spec: MotorcycleSpec,
    livery: BikeLivery,
    mode: 'showroom' | 'racing',
    customization?: BikeCustomization,
  ): MotorcycleRigHandles {
    this.unmountActiveRig();

    const built = buildDetailedMotorcycle(spec, livery, mode, customization);

    // On the expressway, road surface mesh sits at Y = 0.02; in showroom, turntable top is Y = 0.0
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

    parent.add(built.root);

    this.activeRig = {
      ...built,
      spec,
      livery,
      customization,
      activeRimStyle: customization?.rimStyle ?? spec.design.wheels,
      hasDetailedModel: true,
      roadLightPool,
    };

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
    const isSatin = livery.finish === 'satin';
    const isMetallic = livery.finish === 'metallic';
    const roughness = isSatin ? 0.34 : isMetallic ? 0.18 : 0.14;
    const metalness = isMetallic ? 0.72 : isSatin ? 0.38 : 0.32;
    const clearcoat = isSatin ? 0.25 : 1.0;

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

      this.activeRig.underglowMesh.visible = customization.visualFx === 'underglow';
      (
        this.activeRig.underglowMesh.material as THREE.MeshBasicMaterial
      ).color.set(effectivePrimary);
    }

    this.activeRig.livery = livery;
    this.activeRig.customization = customization;
    return true;
  }

  public updateVisualEffects(params: {
    nitrousActive: boolean;
    speedKmh: number;
    isDarkOrRain: boolean;
    elapsedSec: number;
    headlightsOn?: boolean;
    beamMode?: HeadlightBeamMode;
    brakeIntensity?: number;
    indicatorMode?: TurnSignalMode;
    indicatorBlinkOn?: boolean;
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

    // 1. Dynamic Front Headlight Beam (Off / Low Beam / High Beam) using centralized per-bike optics
    if (this.activeRig.headlightBeam) {
      this.activeRig.headlightBeam.visible = lightsOn;
      if (lightsOn) {
        const envScale = params.isDarkOrRain ? 4.8 : 1.7;
        this.activeRig.headlightBeam.intensity = beamProfile.intensity * envScale;
        this.activeRig.headlightBeam.angle = beamProfile.angle;
        this.activeRig.headlightBeam.penumbra = beamProfile.penumbra;
        this.activeRig.headlightBeam.distance = beamProfile.distance;
        this.activeRig.headlightBeam.target.position.set(
          0,
          beamProfile.targetY,
          this.activeRig.headlightBeam.position.z + beamProfile.targetZ,
        );
      }
    }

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
      this.activeRig.roadLightPool.visible = lightsOn;
      if (lightsOn) {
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

    // Underglow visibility
    this.activeRig.underglowMesh.visible = fx === 'underglow';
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
    } = params;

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

    // 1. Ground the rear tire's exact radial shoulder on `roadSurfaceY` at any lean angle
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

    this.activeRig.root.position.set(lateralPositionM, roadSurfaceY, 0);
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

    const targetFrontAxleWorldY = roadSurfaceY + frontEffR;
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

  public getActiveRig(): MotorcycleRigHandles | null {
    return this.activeRig;
  }

  private disposeMaterialSafely(material: THREE.Material | undefined): void {
    if (!material) return;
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
        val !== this.sharedHeadlightPoolTex
      ) {
        val.dispose();
      }
    }
    material.dispose();
  }

  public unmountActiveRig(): void {
    if (!this.activeRig) return;
    const root = this.activeRig.root;
    root.parent?.remove(root);
    const disposedMaterials = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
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
    this.activeRig = null;
  }

  public dispose(): void {
    this.unmountActiveRig();
    this.sharedHeadlightPoolTex?.dispose();
    this.sharedHeadlightPoolTex = null;
  }
}
