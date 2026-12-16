import * as THREE from 'three';
import { POLICE_DIFFICULTY_CONFIGS } from '../data/policeChaseDatabase';
import type {
  PoliceChaseChallenge,
  PoliceChaseSnapshot,
  PoliceDifficultyConfig,
  PolicePursuitStatus,
  PoliceVehicleType,
} from '../types/game';
import {
  BuiltPoliceVehicle,
  PoliceVehicleFactory,
} from './PoliceVehicleFactory';

const LANE_CENTERS_X = [-6.9, -2.35, 2.35, 6.9];

export interface TrafficObstacle {
  x: number;
  z: number;
  widthM: number;
  lengthM: number;
  speedMs: number;
}

export interface PolicePursuitUpdateResult {
  collisionTriggered: boolean;
  collisionPushDir: number;
  wantedLevelIncreasedTo: number | null;
  statusChangedTo: PolicePursuitStatus | null;
  closestUnitDistanceM: number;
  sirenProximity01: number;
  snapshot: PoliceChaseSnapshot;
}

type PursuitRole = 'flank-left' | 'flank-right' | 'intercept' | 'tail';

interface PoliceUnitState {
  id: number;
  built: BuiltPoliceVehicle;
  archetype: PoliceVehicleType;
  unlockWantedLevel: number;
  role: PursuitRole;
  active: boolean;
  x: number;
  z: number;
  targetX: number;
  laneIndex: number;
  speedMs: number;
  maxSpeedMs: number;
  accelMs2: number;
  steerResponsiveness: number;
  wheelRadius: number;
  phaseOffset: number;
  collisionCooldown: number;
  repositionCooldown: number;
}

const ARCHETYPE_TUNING: Record<
  PoliceVehicleType,
  {
    maxSpeedMs: number;
    accelMs2: number;
    steerResponsiveness: number;
    wheelRadius: number;
  }
> = {
  'police-suv': {
    maxSpeedMs: 76, // ~274 km/h base
    accelMs2: 20,
    steerResponsiveness: 4.1,
    wheelRadius: 0.44,
  },
  'police-sports': {
    maxSpeedMs: 88, // ~317 km/h base
    accelMs2: 27,
    steerResponsiveness: 5.4,
    wheelRadius: 0.37,
  },
  'police-interceptor': {
    maxSpeedMs: 102, // ~367 km/h base
    accelMs2: 34,
    steerResponsiveness: 6.2,
    wheelRadius: 0.37,
  },
};

const UNIT_ROSTER: {
  archetype: PoliceVehicleType;
  unlockWantedLevel: number;
  role: PursuitRole;
}[] = [
  { archetype: 'police-suv', unlockWantedLevel: 1, role: 'flank-right' },
  { archetype: 'police-sports', unlockWantedLevel: 2, role: 'flank-left' },
  { archetype: 'police-sports', unlockWantedLevel: 3, role: 'intercept' },
  { archetype: 'police-interceptor', unlockWantedLevel: 4, role: 'flank-right' },
  { archetype: 'police-interceptor', unlockWantedLevel: 5, role: 'tail' },
];

export class PolicePursuitSystem {
  public readonly group = new THREE.Group();

  private factory: PoliceVehicleFactory;
  private units: PoliceUnitState[] = [];

  private activeChallenge: PoliceChaseChallenge | null = null;
  private difficultyConfig: PoliceDifficultyConfig = POLICE_DIFFICULTY_CONFIGS.normal;

  private elapsedTime = 0;
  private heatScore = 0;
  private wantedLevel = 1;
  private maxWantedReached = 1;
  private status: PolicePursuitStatus = 'pursuit';
  private bustedProgress = 0;
  private speedTargetMet = false;
  private collisions = 0;
  private warningBanner: string | null = null;
  private warningBannerTimer = 0;
  private strobeIntensity = 0;
  private closestUnitDistanceM = 120;

  constructor() {
    this.group.name = 'PolicePursuitSystem';
    this.factory = new PoliceVehicleFactory();

    UNIT_ROSTER.forEach((entry, idx) => {
      const built = this.factory.buildVehicle(entry.archetype, idx);
      const tuning = ARCHETYPE_TUNING[entry.archetype];
      built.group.visible = false;
      this.group.add(built.group);

      this.units.push({
        id: idx,
        built,
        archetype: entry.archetype,
        unlockWantedLevel: entry.unlockWantedLevel,
        role: entry.role,
        active: false,
        x: LANE_CENTERS_X[idx % LANE_CENTERS_X.length],
        z: -210 - idx * 25,
        targetX: LANE_CENTERS_X[idx % LANE_CENTERS_X.length],
        laneIndex: idx % LANE_CENTERS_X.length,
        speedMs: 36,
        maxSpeedMs: tuning.maxSpeedMs,
        accelMs2: tuning.accelMs2,
        steerResponsiveness: tuning.steerResponsiveness,
        wheelRadius: tuning.wheelRadius,
        phaseOffset: idx * 1.17,
        collisionCooldown: 0,
        repositionCooldown: 0,
      });
    });

    this.group.visible = false;
  }

  public startChase(challenge: PoliceChaseChallenge): void {
    this.activeChallenge = challenge;
    this.difficultyConfig = POLICE_DIFFICULTY_CONFIGS[challenge.difficulty];
    this.elapsedTime = 0;
    this.heatScore = 0;
    this.wantedLevel = 1;
    this.maxWantedReached = 1;
    this.status = 'pursuit';
    this.bustedProgress = 0;
    this.speedTargetMet = !challenge.targetSpeedKmh;
    this.collisions = 0;
    this.warningBanner = 'PATROL UNIT IN PURSUIT — BREAK FREE';
    this.warningBannerTimer = 3.2;
    this.strobeIntensity = 0;
    this.closestUnitDistanceM = 95;

    // Reset all units cleanly off-field, then dispatch Wanted Level 1 SUV safely ahead/behind
    this.units.forEach((u, idx) => {
      u.active = false;
      u.built.group.visible = false;
      u.collisionCooldown = 0;
      u.repositionCooldown = 0;
      u.built.group.rotation.set(0, 0, 0);
      u.laneIndex = idx % LANE_CENTERS_X.length;
      u.x = LANE_CENTERS_X[u.laneIndex];
      u.targetX = u.x;
      u.z = -220 - idx * 30;
      u.speedMs = 34;
    });

    this.group.visible = true;
    // Dispatch initial Level 1 patrol SUV safely ahead on the highway so the player immediately sees flashing strobes approaching
    this.dispatchUnit(this.units[0], 'ahead', 34, []);
  }

  public stopChase(): void {
    this.activeChallenge = null;
    this.group.visible = false;
    this.strobeIntensity = 0;
    this.bustedProgress = 0;
    this.units.forEach((u) => {
      u.active = false;
      u.built.group.visible = false;
    });
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public getActiveUnitsDebug(): {
    id: number;
    archetype: PoliceVehicleType;
    x: number;
    z: number;
    speedMs: number;
    active: boolean;
  }[] {
    return this.units.map((u) => ({
      id: u.id,
      archetype: u.archetype,
      x: u.x,
      z: u.z,
      speedMs: u.speedMs,
      active: u.active,
    }));
  }

  /**
   * Finds a guaranteed safe spawn lane and longitudinal Z far from the player (|z| >= 46m)
   * and clear of all active traffic and other police vehicles.
   */
  private dispatchUnit(
    unit: PoliceUnitState,
    approach: 'ahead' | 'rear',
    playerSpeedMs: number,
    obstacles: readonly TrafficObstacle[],
  ): void {
    const baseZ =
      approach === 'ahead'
        ? -168 - Math.random() * 44
        : 48 + Math.random() * 18;

    let chosenLane = unit.id % LANE_CENTERS_X.length;
    let chosenZ = baseZ;

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidateLane = (unit.id + attempt) % LANE_CENTERS_X.length;
      const laneX = LANE_CENTERS_X[candidateLane];
      const offsetZ =
        approach === 'ahead'
          ? baseZ - attempt * 11
          : baseZ + attempt * 9;

      if (this.isPositionClear(laneX, offsetZ, unit.built.lengthM, unit.id, obstacles)) {
        chosenLane = candidateLane;
        chosenZ = offsetZ;
        break;
      }
    }

    // Hard safety guard: never spawn inside or close to the player at z = 0
    if (chosenZ > -46 && chosenZ < 46) {
      chosenZ = approach === 'ahead' ? -175 : 54;
    }

    unit.laneIndex = chosenLane;
    unit.x = LANE_CENTERS_X[chosenLane];
    unit.targetX = unit.x;
    unit.z = chosenZ;
    // Match realistic entry speed so unit rolls smoothly into pursuit formation
    unit.speedMs =
      approach === 'ahead'
        ? Math.max(24, Math.min(unit.maxSpeedMs * this.difficultyConfig.speedScale, playerSpeedMs * 0.78))
        : Math.min(
            unit.maxSpeedMs * this.difficultyConfig.speedScale,
            Math.max(36, playerSpeedMs + 14),
          );
    unit.built.group.position.set(unit.x, 0, unit.z);
    unit.built.group.rotation.set(0, 0, 0);
    unit.collisionCooldown = 0.6;
    unit.repositionCooldown = 3.5;
    unit.active = true;
    unit.built.group.visible = true;
  }

  private isPositionClear(
    x: number,
    z: number,
    lengthM: number,
    ignoreUnitId: number,
    obstacles: readonly TrafficObstacle[],
  ): boolean {
    // Hard buffer around player motorcycle
    if (Math.abs(z) < 44) return false;

    for (let i = 0; i < obstacles.length; i += 1) {
      const obs = obstacles[i];
      if (Math.abs(obs.x - x) < 2.2) {
        const minGap = (lengthM + obs.lengthM) * 0.5 + 14;
        if (Math.abs(obs.z - z) < minGap) return false;
      }
    }

    for (let i = 0; i < this.units.length; i += 1) {
      const other = this.units[i];
      if (!other.active || other.id === ignoreUnitId) continue;
      if (Math.abs(other.x - x) < 2.2) {
        const minGap = (lengthM + other.built.lengthM) * 0.5 + 12;
        if (Math.abs(other.z - z) < minGap) return false;
      }
    }

    return true;
  }

  private computeTargetLaneIndex(
    unit: PoliceUnitState,
    playerLateralX: number,
    obstacles: readonly TrafficObstacle[],
  ): number {
    // Determine nearest highway lane to player
    let playerLane = 0;
    let bestDist = Infinity;
    for (let i = 0; i < LANE_CENTERS_X.length; i += 1) {
      const d = Math.abs(LANE_CENTERS_X[i] - playerLateralX);
      if (d < bestDist) {
        bestDist = d;
        playerLane = i;
      }
    }

    // Role-desired lane (flank units box adjacent lanes; tail follows player lane; intercept leads slightly offset)
    let desiredLane = playerLane;
    if (unit.role === 'flank-left') {
      desiredLane = playerLane > 0 ? playerLane - 1 : 1;
    } else if (unit.role === 'flank-right') {
      desiredLane = playerLane < LANE_CENTERS_X.length - 1 ? playerLane + 1 : 2;
    } else if (unit.role === 'intercept') {
      // Shift one lane away from player when directly in front to create thrilling high-speed weaving rather than unfair head-on brick wall
      desiredLane = playerLane >= 2 ? playerLane - 1 : playerLane + 1;
    }

    // Score each lane for obstacle safety + proximity to desiredLane
    let bestLane = unit.laneIndex;
    let lowestCost = Infinity;

    for (let lane = 0; lane < LANE_CENTERS_X.length; lane += 1) {
      const laneX = LANE_CENTERS_X[lane];
      let cost = Math.abs(lane - desiredLane) * 1.4;

      // Slight hysteresis to avoid jittering back and forth between equal lanes
      if (lane !== unit.laneIndex) {
        cost += 0.45;
      }

      // Check traffic vehicles in this lane
      for (let i = 0; i < obstacles.length; i += 1) {
        const obs = obstacles[i];
        if (Math.abs(obs.x - laneX) > 2.05) continue;

        // Forward is -Z, so obstacle ahead of unit has obs.z < unit.z
        const aheadDist = unit.z - obs.z - (unit.built.lengthM + obs.lengthM) * 0.5;
        const behindDist = obs.z - unit.z - (unit.built.lengthM + obs.lengthM) * 0.5;

        if (aheadDist > -4 && aheadDist < 48) {
          // Heavily penalize blocked lane ahead (scales higher the closer it is)
          const urgency = 1 - Math.max(0, aheadDist) / 48;
          cost += 12 + urgency * 28;
        } else if (behindDist >= -4 && behindDist < 10) {
          // Do not cut directly into a traffic car alongside us
          cost += 22;
        }
      }

      // Check other active police units so patrol cars keep formation and never overlap
      for (let i = 0; i < this.units.length; i += 1) {
        const other = this.units[i];
        if (!other.active || other.id === unit.id) continue;
        if (Math.abs(other.targetX - laneX) > 2.0) continue;

        const zDist = Math.abs(other.z - unit.z);
        const minGap = (unit.built.lengthM + other.built.lengthM) * 0.5 + 8;
        if (zDist < minGap) {
          cost += 26;
        }
      }

      // Avoid cutting straight across player's bike body if almost side-by-side
      if (Math.abs(unit.z) < 6.5 && Math.abs(laneX - playerLateralX) < 1.65) {
        cost += 14;
      }

      if (cost < lowestCost) {
        lowestCost = cost;
        bestLane = lane;
      }
    }

    return bestLane;
  }

  private computeDesiredTargetZ(unit: PoliceUnitState): number {
    // Desired relative Z offset from player (remember: negative Z = ahead in camera view)
    const persistence = this.difficultyConfig.persistence;
    switch (unit.role) {
      case 'flank-right':
        return -9.5 + (persistence - 1) * 2.0; // -10.5 .. -7.5m visible beside/ahead
      case 'flank-left':
        return -13.5 + (persistence - 1) * 2.5;
      case 'intercept':
        return -25.0 + (persistence - 1) * 3.5;
      case 'tail':
        return 4.5 - (persistence - 1) * 1.2; // closes tight on rear flank
    }
  }

  private updateStrobeLights(unit: PoliceUnitState): void {
    const t = this.elapsedTime * 7.5 + unit.phaseOffset;
    const cycle = t % 2;
    const redPhase = cycle < 1;
    // Double-flash LED cadence within each half-cycle
    const sub = cycle % 1;
    const pulse =
      (sub < 0.22 || (sub > 0.34 && sub < 0.56)) ? 1.0 : 0.14;

    const redIntensity = redPhase ? 4.8 * pulse : 0.22;
    const blueIntensity = !redPhase ? 5.2 * pulse : 0.22;
    const whitePulse = sub > 0.58 && sub < 0.72 ? 4.2 : 0.25;

    for (const mat of unit.built.redLightMats) {
      mat.emissiveIntensity = redIntensity;
    }
    for (const mat of unit.built.blueLightMats) {
      mat.emissiveIntensity = blueIntensity;
    }
    unit.built.whiteStrobeMat.emissiveIntensity = whitePulse;

    unit.built.redHaloMat.opacity = redPhase ? 0.58 * pulse : 0.04;
    unit.built.blueHaloMat.opacity = !redPhase ? 0.62 * pulse : 0.04;

    unit.built.groundGlowMat.color.setHex(redPhase ? 0xff1e38 : 0x2563eb);
    unit.built.groundGlowMat.opacity = 0.24 * pulse;
  }

  public update(
    dt: number,
    playerSpeedMs: number,
    playerLateralX: number,
    distanceKm: number,
    topSpeedReachedKmh: number,
    externalCollisions: number,
    obstacles: readonly TrafficObstacle[],
    playerAltitudeM = 0,
  ): PolicePursuitUpdateResult {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    const challenge = this.activeChallenge;

    if (!challenge) {
      return {
        collisionTriggered: false,
        collisionPushDir: 1,
        wantedLevelIncreasedTo: null,
        statusChangedTo: null,
        closestUnitDistanceM: 999,
        sirenProximity01: 0,
        snapshot: this.buildSnapshot(distanceKm, topSpeedReachedKmh),
      };
    }

    const prevStatus = this.status;
    let collisionTriggered = false;
    let collisionPushDir = 1;
    let wantedLevelIncreasedTo: number | null = null;

    this.elapsedTime += safeDt;
    if (this.warningBannerTimer > 0) {
      this.warningBannerTimer = Math.max(0, this.warningBannerTimer - safeDt);
      if (this.warningBannerTimer === 0) {
        this.warningBanner = null;
      }
    }

    // Track speed objective
    if (
      challenge.targetSpeedKmh &&
      topSpeedReachedKmh >= challenge.targetSpeedKmh
    ) {
      this.speedTargetMet = true;
    }

    // Track total collisions (traffic + police)
    this.collisions = Math.max(this.collisions, externalCollisions);

    // -----------------------------------------------------------------------
    // 1. 5-LEVEL WANTED ESCALATION
    // -----------------------------------------------------------------------
    const speedHeatBonus = playerSpeedMs > 52 ? 0.45 : playerSpeedMs > 36 ? 0.2 : 0;
    this.heatScore +=
      safeDt * (1.0 + speedHeatBonus) * this.difficultyConfig.escalationRate;

    const wantedThresholds = [0, 15, 32, 52, 74];
    let targetWanted = 1;
    for (let lvl = 5; lvl >= 1; lvl -= 1) {
      if (this.heatScore >= wantedThresholds[lvl - 1]) {
        targetWanted = lvl;
        break;
      }
    }
    targetWanted = Math.min(targetWanted, this.difficultyConfig.maxWantedLevel);

    if (targetWanted > this.wantedLevel) {
      this.wantedLevel = targetWanted;
      this.maxWantedReached = Math.max(this.maxWantedReached, this.wantedLevel);
      wantedLevelIncreasedTo = this.wantedLevel;

      const labels: Record<number, string> = {
        2: 'WANTED LEVEL 2 — SPORTS PATROL DISPATCHED',
        3: 'WANTED LEVEL 3 — COORDINATED PURSUIT UNITS',
        4: 'WANTED LEVEL 4 — INTERCEPTORS INBOUND',
        5: 'WANTED LEVEL 5 — MAXIMUM INTERCEPTOR DRAGNET',
      };
      this.warningBanner = labels[this.wantedLevel] ?? `WANTED LEVEL ${this.wantedLevel}`;
      this.warningBannerTimer = 3.8;
    }

    // Activate any newly unlocked units safely far away (never inside/beside player)
    for (let i = 0; i < this.units.length; i += 1) {
      const unit = this.units[i];
      if (!unit.active && unit.unlockWantedLevel <= this.wantedLevel) {
        const approach: 'ahead' | 'rear' =
          unit.role === 'tail' ? 'rear' : 'ahead';
        this.dispatchUnit(unit, approach, playerSpeedMs, obstacles);
      }
    }

    // -----------------------------------------------------------------------
    // 2. INTELLIGENT PURSUIT AI & TRAFFIC AVOIDANCE PER UNIT
    // -----------------------------------------------------------------------
    let closestDist = 999;
    let unitBoxedClose = false;

    for (let i = 0; i < this.units.length; i += 1) {
      const unit = this.units[i];
      if (!unit.active) continue;

      if (unit.collisionCooldown > 0) {
        unit.collisionCooldown = Math.max(0, unit.collisionCooldown - safeDt);
      }
      if (unit.repositionCooldown > 0) {
        unit.repositionCooldown = Math.max(0, unit.repositionCooldown - safeDt);
      }

      // Evaluate safest pursuit lane considering traffic & fellow units
      const chosenLane = this.computeTargetLaneIndex(unit, playerLateralX, obstacles);
      unit.laneIndex = chosenLane;
      unit.targetX = LANE_CENTERS_X[chosenLane];

      // Smooth lateral lane steering with yaw & subtle body roll
      const prevX = unit.x;
      unit.x = THREE.MathUtils.damp(
        unit.x,
        unit.targetX,
        unit.steerResponsiveness,
        safeDt,
      );
      const lateralVel = (unit.x - prevX) / safeDt;
      unit.built.group.rotation.y = THREE.MathUtils.clamp(
        -lateralVel * 0.036,
        -0.18,
        0.18,
      );
      unit.built.group.rotation.z = THREE.MathUtils.clamp(
        lateralVel * 0.012,
        -0.06,
        0.06,
      );

      // Compute adaptive pursuit speed based on target formation Z & difficulty
      const desiredZ = this.computeDesiredTargetZ(unit);
      // Remember: zError > 0 means unit is behind its desired spot (needs to go FASTER than player)
      const zError = unit.z - desiredZ;

      const effectiveMaxSpeed =
        unit.maxSpeedMs * this.difficultyConfig.speedScale;
      const persistenceBoost = 1 + (this.difficultyConfig.persistence - 1) * 0.65;
      const catchUpDelta = THREE.MathUtils.clamp(
        zError * 0.55 * persistenceBoost,
        -18,
        24 * persistenceBoost,
      );

      let desiredSpeedMs = THREE.MathUtils.clamp(
        playerSpeedMs + catchUpDelta,
        16,
        effectiveMaxSpeed,
      );

      // Traffic collision avoidance braking: if blocked directly ahead in current lane, match/slow below traffic
      for (let j = 0; j < obstacles.length; j += 1) {
        const obs = obstacles[j];
        if (Math.abs(obs.x - unit.x) > (unit.built.widthM + obs.widthM) * 0.46) {
          continue;
        }
        const gapAhead =
          unit.z - obs.z - (unit.built.lengthM + obs.lengthM) * 0.5;
        if (gapAhead > -1 && gapAhead < 24) {
          desiredSpeedMs = Math.min(desiredSpeedMs, Math.max(12, obs.speedMs - 1.2));
        }
      }

      // Avoid clipping into other police vehicles directly ahead
      for (let j = 0; j < this.units.length; j += 1) {
        const other = this.units[j];
        if (!other.active || other.id === unit.id) continue;
        if (Math.abs(other.x - unit.x) > 1.9) continue;
        const gapAhead =
          unit.z - other.z - (unit.built.lengthM + other.built.lengthM) * 0.5;
        if (gapAhead > -1 && gapAhead < 14) {
          desiredSpeedMs = Math.min(desiredSpeedMs, Math.max(14, other.speedMs - 1.0));
        }
      }

      // Smooth longitudinal acceleration / braking
      const maxAccelStep =
        (desiredSpeedMs >= unit.speedMs
          ? unit.accelMs2 * this.difficultyConfig.speedScale
          : 26) * safeDt;
      const speedDiff = desiredSpeedMs - unit.speedMs;
      unit.speedMs += THREE.MathUtils.clamp(speedDiff, -maxAccelStep, maxAccelStep);

      // Update relative Z position on highway (-Z is forward)
      unit.z += (playerSpeedMs - unit.speedMs) * safeDt;

      // Smooth recovery when unit falls very far behind (> 135m) — re-enters as a distant ahead intercept (z <= -195), NEVER beside player
      if (unit.z > 135 && unit.repositionCooldown === 0) {
        this.dispatchUnit(unit, 'ahead', playerSpeedMs, obstacles);
      } else if (unit.z < -260) {
        // Gently hold at highway horizon while slowing to let player catch up naturally
        unit.z = -260;
        unit.speedMs = Math.min(unit.speedMs, Math.max(18, playerSpeedMs * 0.72));
      }

      unit.built.group.position.set(unit.x, 0, unit.z);

      // Spin 4 wheels proportionally to road speed
      const wheelDelta = (unit.speedMs / unit.wheelRadius) * safeDt;
      for (let w = 0; w < unit.built.wheels.length; w += 1) {
        unit.built.wheels[w].rotation.x -= wheelDelta;
      }

      // Animate authentic flashing red & blue emergency lightbars
      this.updateStrobeLights(unit);

      // Track closest unit distance for siren audio & peripheral strobe cue
      const dx = playerLateralX - unit.x;
      const absDx = Math.abs(dx);
      const dist = Math.hypot(dx, unit.z);
      if (dist < closestDist) {
        closestDist = dist;
      }

      const flyingClearOfCruiser = playerAltitudeM >= 1.65;

      // Check close boxing for busted mechanic
      if (!flyingClearOfCruiser && Math.abs(unit.z) < 9.5 && absDx < 4.2) {
        unitBoxedClose = true;
      }

      // Player-Police collision check
      const hitHalfWidth = unit.built.widthM * 0.5 + 0.36;
      const hitHalfLength = unit.built.lengthM * 0.5 + 0.95;

      if (
        !flyingClearOfCruiser &&
        unit.collisionCooldown === 0 &&
        absDx < hitHalfWidth &&
        Math.abs(unit.z) < hitHalfLength
      ) {
        collisionTriggered = true;
        collisionPushDir = dx >= 0 ? 1 : -1;
        unit.collisionCooldown = 1.3;
        this.collisions += 1;
        this.heatScore += 4.5;
        // Slight recoil on the police unit too
        unit.speedMs = Math.max(14, unit.speedMs * 0.88);
      }
    }

    this.closestUnitDistanceM = closestDist;

    // Peripheral strobe intensity & siren proximity (0..1)
    const targetStrobe = THREE.MathUtils.clamp(1 - (closestDist - 8) / 48, 0, 1);
    this.strobeIntensity = THREE.MathUtils.damp(
      this.strobeIntensity,
      targetStrobe,
      5,
      safeDt,
    );

    // -----------------------------------------------------------------------
    // 3. BUSTED & ESCAPE OBJECTIVE EVALUATION
    // -----------------------------------------------------------------------
    const playerKmh = playerSpeedMs * 3.6;
    if (this.status !== 'escaped' && this.status !== 'busted') {
      // Check collision limit failure
      if (
        typeof challenge.maxCollisions === 'number' &&
        this.collisions > challenge.maxCollisions
      ) {
        this.status = 'busted';
        this.warningBanner = 'VEHICLE DISABLED — COLLISION LIMIT EXCEEDED';
        this.warningBannerTimer = 4.0;
      } else {
        // Busted buildup if player stalls/slows below 38 km/h right next to police
        if (playerKmh < 38 && unitBoxedClose) {
          this.bustedProgress = Math.min(1, this.bustedProgress + safeDt / 2.8);
          this.status = 'busted-warning';
          this.warningBanner = 'POLICE CLOSING IN — ACCELERATE TO ESCAPE!';
          this.warningBannerTimer = 0.6;
          if (this.bustedProgress >= 1) {
            this.status = 'busted';
            this.warningBanner = 'BUSTED — PURSUIT INTERCEPTED';
            this.warningBannerTimer = 4.0;
          }
        } else {
          this.bustedProgress = Math.max(0, this.bustedProgress - safeDt * 0.9);

          // Check Escape Victory!
          const distanceDone = distanceKm >= challenge.targetDistanceKm;
          const durationDone =
            challenge.targetDurationSec <= 0 ||
            this.elapsedTime >= challenge.targetDurationSec;
          const speedDone = !challenge.targetSpeedKmh || this.speedTargetMet;

          if (distanceDone && durationDone && speedDone) {
            this.status = 'escaped';
            this.warningBanner = 'PURSUIT EVADED — ESCAPE COMPLETE!';
            this.warningBannerTimer = 4.0;
          } else if (closestDist < 16) {
            this.status = 'closing';
          } else if (closestDist > 42 && playerKmh > 175) {
            this.status = 'evading';
          } else {
            this.status = 'pursuit';
          }
        }
      }
    }

    const statusChangedTo = this.status !== prevStatus ? this.status : null;
    const sirenProximity01 =
      this.status === 'escaped'
        ? 0
        : THREE.MathUtils.clamp(1 - (closestDist - 6) / 85, 0.14, 1);

    return {
      collisionTriggered,
      collisionPushDir,
      wantedLevelIncreasedTo,
      statusChangedTo,
      closestUnitDistanceM: closestDist,
      sirenProximity01,
      snapshot: this.buildSnapshot(distanceKm, topSpeedReachedKmh),
    };
  }

  public buildSnapshot(
    distanceKm: number,
    topSpeedReachedKmh: number,
  ): PoliceChaseSnapshot {
    const challenge = this.activeChallenge;
    if (!challenge) {
      return {
        challengeId: '',
        challengeTitle: '',
        difficulty: 'normal',
        wantedLevel: 1,
        maxWantedLevel: 4,
        status: 'pursuit',
        pursuingCount: 0,
        escapeProgressRatio: 0,
        remainingDistanceKm: 0,
        targetDistanceKm: 1,
        survivalElapsedSec: 0,
        targetDurationSec: 0,
        speedTargetKmh: null,
        speedTargetMet: true,
        collisions: 0,
        maxCollisions: null,
        bustedProgress: 0,
        closestUnitDistanceM: 999,
        strobeIntensity: 0,
        warningBanner: null,
      };
    }

    const distRatio = THREE.MathUtils.clamp(
      distanceKm / Math.max(0.1, challenge.targetDistanceKm),
      0,
      1,
    );
    const ratios: number[] = [distRatio];

    if (challenge.targetDurationSec > 0) {
      ratios.push(
        THREE.MathUtils.clamp(
          this.elapsedTime / challenge.targetDurationSec,
          0,
          1,
        ),
      );
    }
    if (challenge.targetSpeedKmh) {
      const speedMet =
        this.speedTargetMet || topSpeedReachedKmh >= challenge.targetSpeedKmh;
      ratios.push(
        speedMet
          ? 1
          : THREE.MathUtils.clamp(
              topSpeedReachedKmh / challenge.targetSpeedKmh,
              0,
              0.95,
            ),
      );
    }

    const escapeProgressRatio =
      this.status === 'escaped'
        ? 1
        : ratios.reduce((acc, r) => acc + r, 0) / ratios.length;

    let pursuingCount = 0;
    for (let i = 0; i < this.units.length; i += 1) {
      if (this.units[i].active) pursuingCount += 1;
    }

    return {
      challengeId: challenge.id,
      challengeTitle: challenge.title,
      difficulty: challenge.difficulty,
      wantedLevel: this.wantedLevel,
      maxWantedLevel: this.difficultyConfig.maxWantedLevel,
      status: this.status,
      pursuingCount,
      escapeProgressRatio,
      remainingDistanceKm: Math.max(0, challenge.targetDistanceKm - distanceKm),
      targetDistanceKm: challenge.targetDistanceKm,
      survivalElapsedSec: this.elapsedTime,
      targetDurationSec: challenge.targetDurationSec,
      speedTargetKmh: challenge.targetSpeedKmh ?? null,
      speedTargetMet:
        this.speedTargetMet ||
        !challenge.targetSpeedKmh ||
        topSpeedReachedKmh >= challenge.targetSpeedKmh,
      collisions: this.collisions,
      maxCollisions:
        typeof challenge.maxCollisions === 'number'
          ? challenge.maxCollisions
          : null,
      bustedProgress: this.bustedProgress,
      closestUnitDistanceM: this.closestUnitDistanceM,
      strobeIntensity: this.strobeIntensity,
      warningBanner: this.warningBanner,
    };
  }

  public getMaxWantedReached(): number {
    return this.maxWantedReached;
  }

  public getElapsedSec(): number {
    return this.elapsedTime;
  }

  public dispose(): void {
    this.stopChase();
    this.factory.dispose();
    this.units = [];
  }
}
