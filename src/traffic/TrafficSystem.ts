import * as THREE from 'three';
import {
  TrafficVehicleBuilder,
  type RotatingWheelHandle,
  type TrafficArchetype,
} from './TrafficVehicleBuilder';

export type VehicleArchetype = TrafficArchetype;

interface TrafficVehicleInstance {
  group: THREE.Group;
  archetype: VehicleArchetype;
  plateNumber: string;
  plateTextures: THREE.CanvasTexture[];
  laneIndex: number;
  targetLaneIndex: number;
  laneChangeCooldown: number;
  signalLeadTimer: number;
  isChangingLane: boolean;
  speedMs: number;
  baseSpeedMs: number;
  widthM: number;
  lengthM: number;
  heightM: number;
  nearMissAwarded: boolean;
  overtakeAwarded: boolean;
  collisionCooldown: number;
  active: boolean;
  wheels: RotatingWheelHandle[];
  brakeMeshes: THREE.Mesh[];
  isBraking: boolean;
  brakeHoldTimer: number;
  leftBlinkerMeshes: THREE.Mesh[];
  rightBlinkerMeshes: THREE.Mesh[];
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

// 4 highway lanes (centered across 21m road deck)
const LANE_CENTERS_X = [-6.9, -2.35, 2.35, 6.9];

export class TrafficSystem {
  public readonly group = new THREE.Group();
  private readonly builder = new TrafficVehicleBuilder();
  private vehicles: TrafficVehicleInstance[] = [];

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
    this.initPool(vehicleCount);
  }

  private setVehicleBlinkers(
    v: TrafficVehicleInstance,
    leftOn: boolean,
    rightOn: boolean,
  ): void {
    if (v.leftBlinkerOn !== leftOn) {
      v.leftBlinkerOn = leftOn;
      const mat = leftOn ? this.builder.blinkerOnMat : this.builder.blinkerOffMat;
      for (let i = 0; i < v.leftBlinkerMeshes.length; i += 1) {
        v.leftBlinkerMeshes[i].material = mat;
      }
    }
    if (v.rightBlinkerOn !== rightOn) {
      v.rightBlinkerOn = rightOn;
      const mat = rightOn ? this.builder.blinkerOnMat : this.builder.blinkerOffMat;
      for (let i = 0; i < v.rightBlinkerMeshes.length; i += 1) {
        v.rightBlinkerMeshes[i].material = mat;
      }
    }
  }

  private setVehicleBraking(v: TrafficVehicleInstance, braking: boolean): void {
    if (v.isBraking !== braking) {
      v.isBraking = braking;
      const mat = braking ? this.builder.brakeOnMat : this.builder.brakeOffMat;
      for (let i = 0; i < v.brakeMeshes.length; i += 1) {
        v.brakeMeshes[i].material = mat;
      }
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
      const paintHex = this.builder.pickPaintHex(archetype, i);
      const built = this.builder.buildVehicle(archetype, paintHex);

      const isHeavy = archetype === 'bus' || archetype === 'truck';
      const laneIndex = isHeavy
        ? i % 2 === 0
          ? 0
          : 3
        : i % LANE_CENTERS_X.length;
      const baseSpeed = this.pickSpeedForArchetype(archetype, laneIndex);

      for (let m = 0; m < built.shadowCasterMeshes.length; m += 1) {
        built.shadowCasterMeshes[m].castShadow = this.shadowsEnabled;
      }

      this.group.add(built.group);
      this.vehicles.push({
        group: built.group,
        archetype,
        plateNumber: built.plateNumber,
        plateTextures: built.plateTextures,
        laneIndex,
        targetLaneIndex: laneIndex,
        laneChangeCooldown: 3 + Math.random() * 7,
        signalLeadTimer: 0,
        isChangingLane: false,
        speedMs: baseSpeed,
        baseSpeedMs: baseSpeed,
        widthM: built.widthM,
        lengthM: built.lengthM,
        heightM: built.heightM,
        nearMissAwarded: false,
        overtakeAwarded: false,
        collisionCooldown: 0,
        active: true,
        wheels: built.wheels,
        brakeMeshes: built.brakeMeshes,
        isBraking: false,
        brakeHoldTimer: 0,
        leftBlinkerMeshes: built.leftBlinkerMeshes,
        rightBlinkerMeshes: built.rightBlinkerMeshes,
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
    this.builder.setNightLighting(isDarkOrFog);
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
      this.setVehicleBraking(v, false);
      v.brakeHoldTimer = 0;
      v.group.rotation.y = 0;
      v.baseSpeedMs = this.pickSpeedForArchetype(v.archetype, laneIndex);
      v.speedMs = v.baseSpeedMs;
      v.nearMissAwarded = false;
      v.overtakeAwarded = false;
      v.collisionCooldown = 0;

      const spacing = v.lengthM + 38 + Math.random() * 24;
      let zPos: number;
      let finalLane = laneIndex;
      if (idx === 1) {
        finalLane = 0; // Left outer expressway lane behind left mirror
        zPos = 22;
      } else if (idx === 2) {
        finalLane = 3; // Right outer expressway lane behind right mirror
        zPos = 38;
      } else if (idx === 4) {
        finalLane = 1; // Left inner lane cruising slightly behind
        zPos = 62;
      } else {
        zPos = laneCursors[laneIndex];
        laneCursors[laneIndex] -= spacing;
      }

      v.laneIndex = finalLane;
      v.targetLaneIndex = finalLane;
      v.baseSpeedMs = this.pickSpeedForArchetype(v.archetype, finalLane);
      v.speedMs = v.baseSpeedMs;
      v.group.position.set(LANE_CENTERS_X[finalLane], 0, zPos);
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

      const prevSpeedMs = v.speedMs;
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

      // Prevent faster approaching rear traffic from colliding blindly into a slow/stopped player
      let forcedBrake = false;
      if (
        parkedAvoidX === null &&
        playerAltitudeM < 1.5 &&
        v.group.position.z > 1.8 &&
        v.group.position.z < 28 &&
        v.speedMs > playerSpeedMs + 0.5 &&
        Math.abs(v.group.position.x - playerLateralX) < v.widthM * 0.5 + 1.25
      ) {
        if (!v.isChangingLane && canChangeLanes) {
          const leftLane = v.laneIndex - 1;
          const rightLane = v.laneIndex + 1;
          let passLane: number | undefined;
          if (leftLane >= 0 && Math.abs(LANE_CENTERS_X[leftLane] - playerLateralX) > 2.0) {
            passLane = leftLane;
          } else if (
            rightLane < LANE_CENTERS_X.length &&
            Math.abs(LANE_CENTERS_X[rightLane] - playerLateralX) > 2.0
          ) {
            passLane = rightLane;
          }
          if (passLane !== undefined) {
            v.targetLaneIndex = passLane;
            v.isChangingLane = true;
            v.signalLeadTimer = 0.25;
          }
        }
        v.speedMs = Math.min(v.speedMs, Math.max(0, playerSpeedMs));
        forcedBrake = true;
      }

      // Authentic deceleration-linked brake light activation with short hysteresis
      const decelRate = (prevSpeedMs - v.speedMs) / safeDt;
      const activelySlowing =
        forcedBrake ||
        decelRate > 0.75 ||
        desiredSpeed < v.speedMs - 1.1 ||
        v.speedMs < v.baseSpeedMs - 2.4;
      if (activelySlowing) {
        v.brakeHoldTimer = 0.28;
      } else if (v.brakeHoldTimer > 0) {
        v.brakeHoldTimer = Math.max(0, v.brakeHoldTimer - safeDt);
      }
      this.setVehicleBraking(v, v.brakeHoldTimer > 0);

      // Drive each individual wheel pivot rotation from real road speed
      const travelDist = v.speedMs * safeDt;
      for (let w = 0; w < v.wheels.length; w += 1) {
        const wh = v.wheels[w];
        wh.pivot.rotation.x -= (travelDist / wh.radius) * wh.spinSign;
      }

      const relativeDeltaZ = (playerSpeedMs - v.speedMs) * safeDt;
      v.group.position.z += relativeDeltaZ;

      if (v.group.position.z > 92) {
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
      const flyingClear = playerAltitudeM >= v.heightM - 0.1;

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
    this.setVehicleBraking(v, false);
    v.brakeHoldTimer = 0;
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
    uniquePlates: number;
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
    const plateSet = new Set<string>();
    let active = 0;
    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];
      archetypes[v.archetype] += 1;
      plateSet.add(v.plateNumber);
      if (v.active) active += 1;
    }
    return {
      total: this.vehicles.length,
      active,
      uniquePlates: plateSet.size,
      archetypes,
    };
  }

  public dispose(): void {
    for (let i = 0; i < this.vehicles.length; i += 1) {
      const texs = this.vehicles[i].plateTextures;
      for (let t = 0; t < texs.length; t += 1) {
        texs[t].dispose();
      }
    }
    this.builder.dispose();
    this.vehicles = [];
  }
}
