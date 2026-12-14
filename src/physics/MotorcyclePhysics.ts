import {
  DEFAULT_UPGRADES,
  getEffectivePerformance,
} from '../data/motorcycleDatabase';
import type {
  BikeUpgradeLevels,
  ControlInputState,
  EffectiveBikePerformance,
  MotorcycleSpec,
} from '../types/game';

export interface PhysicsState {
  speedMs: number;
  speedKmh: number;
  rpm: number;
  gear: number;
  leanAngleDeg: number;
  steerAngleDeg: number;
  pitchAngleDeg: number;
  wheelieAngleDeg: number;
  isWheelie: boolean;
  wheelSpinRad: number; // Front wheel cumulative angle (0..2PI) for legacy callers
  frontWheelSpinRad: number; // Exact front wheel angle synchronized to ground displacement / FRONT_TIRE_RADIUS_M
  rearWheelSpinRad: number; // Exact rear wheel angle synchronized to ground displacement / REAR_TIRE_RADIUS_M
  frontWheelAngularVelRadS: number; // Exact rad/s (strictly 0 when stopped)
  rearWheelAngularVelRadS: number; // Exact rad/s (strictly 0 when stopped)
  lateralPositionM: number;
  lateralVelocityMs: number;
  distanceM: number;
  nitrousCharge: number; // 0..100
  nitrousActive: boolean;
  shiftCooldown: number;
  suspensionCompression: number; // Overall sprung body heave (m, positive = down)
  frontSuspensionCompression: number; // Front USD fork vertical compression from static ride height (m, + = dive, - = rebound)
  rearSuspensionCompression: number; // Rear monoshock vertical compression from static ride height (m, + = squat, - = rebound)
  frontWheelLiftM: number; // Actual front tyre clearance above road surface (0 when grounded)
  frontGrounded: boolean;
  rearGrounded: boolean;
  longitudinalAccelMs2: number;
  brakeIntensity: number; // 0..1 for audio & visual brake cues
}

const AIR_DENSITY = 1.225;
const FRONTAL_AREA_M2 = 0.56;
const GRAVITY = 9.81;
const ROLLING_RESISTANCE = 0.016;
const ROAD_HALF_WIDTH_M = 8.4;
const ZERO_SPEED_EPSILON_MS = 0.08; // Static stiction deadband (~0.29 km/h) so stopped bike reaches exact 0.0 m/s
const TWO_PI = Math.PI * 2;

function wrapAngleRad(angle: number): number {
  const wrapped = angle % TWO_PI;
  return wrapped < 0 ? wrapped + TWO_PI : wrapped;
}

// Physically consistent superbike tyre & suspension geometry constants
export const FRONT_TIRE_RADIUS_M = 0.31;
export const REAR_TIRE_RADIUS_M = 0.32;
export const FRONT_MAX_COMPRESSION_M = 0.082; // 82 mm compression travel from static 1G sag
export const FRONT_MAX_EXTENSION_M = 0.032;   // 32 mm rebound droop before top-out stop
export const REAR_MAX_COMPRESSION_M = 0.062;  // 62 mm compression travel from static 1G sag
export const REAR_MAX_EXTENSION_M = 0.026;    // 26 mm rebound droop before top-out stop

export class MotorcyclePhysics {
  private spec: MotorcycleSpec;
  private perf: EffectiveBikePerformance;
  private autoTransmission = true;
  private wheelieElapsed = 0;
  private surfaceWet = false;
  private frontSuspVel = 0;
  private rearSuspVel = 0;
  private prevWheelieAngleDeg = 0;
  private smoothedLongAccel = 0;
  private roadRipplePhase = 0;
  private controlSensitivity = 1.0;

  public state: PhysicsState;

  constructor(
    spec: MotorcycleSpec,
    upgrades: BikeUpgradeLevels = DEFAULT_UPGRADES,
  ) {
    this.spec = spec;
    this.perf = getEffectivePerformance(spec, upgrades);
    this.state = this.createInitialState();
  }

  private createInitialState(): PhysicsState {
    return {
      speedMs: 18, // Rolling start (~65 km/h) on expressway
      speedKmh: 64.8,
      rpm: this.spec.idleRpm + 2600,
      gear: 2,
      leanAngleDeg: 0,
      steerAngleDeg: 0,
      pitchAngleDeg: 0,
      wheelieAngleDeg: 0,
      isWheelie: false,
      wheelSpinRad: 0,
      frontWheelSpinRad: 0,
      rearWheelSpinRad: 0,
      frontWheelAngularVelRadS: 18 / FRONT_TIRE_RADIUS_M,
      rearWheelAngularVelRadS: 18 / REAR_TIRE_RADIUS_M,
      lateralPositionM: 2.0,
      lateralVelocityMs: 0,
      distanceM: 0,
      nitrousCharge: 100,
      nitrousActive: false,
      shiftCooldown: 0,
      suspensionCompression: 0,
      frontSuspensionCompression: 0,
      rearSuspensionCompression: 0,
      frontWheelLiftM: 0,
      frontGrounded: true,
      rearGrounded: true,
      longitudinalAccelMs2: 0,
      brakeIntensity: 0,
    };
  }

  public configure(
    spec: MotorcycleSpec,
    upgrades: BikeUpgradeLevels,
    autoTransmission: boolean,
  ): void {
    this.spec = spec;
    this.perf = getEffectivePerformance(spec, upgrades);
    this.autoTransmission = autoTransmission;
  }

  public setSurfaceWetness(isWet: boolean): void {
    this.surfaceWet = isWet;
  }

  public setControlSensitivity(sensitivity: number): void {
    this.controlSensitivity = Math.max(0.6, Math.min(1.6, sensitivity));
  }

  public reset(rollingStart = true): void {
    this.wheelieElapsed = 0;
    this.frontSuspVel = 0;
    this.rearSuspVel = 0;
    this.prevWheelieAngleDeg = 0;
    this.smoothedLongAccel = 0;
    this.roadRipplePhase = 0;
    this.state = this.createInitialState();
    if (!rollingStart) {
      this.state.speedMs = 0;
      this.state.speedKmh = 0;
      this.state.gear = 1;
      this.state.rpm = this.spec.idleRpm;
      this.state.frontWheelAngularVelRadS = 0;
      this.state.rearWheelAngularVelRadS = 0;
    }
  }

  public applyImpactSlowdown(lateralPushDir: number): void {
    this.state.speedMs = Math.max(12, this.state.speedMs * 0.54);
    this.state.speedKmh = this.state.speedMs * 3.6;
    this.state.frontWheelAngularVelRadS = this.state.speedMs / FRONT_TIRE_RADIUS_M;
    this.state.rearWheelAngularVelRadS = this.state.speedMs / REAR_TIRE_RADIUS_M;
    this.state.lateralVelocityMs = lateralPushDir * 5.2;
    this.state.nitrousActive = false;
    this.state.wheelieAngleDeg = 0;
    this.state.isWheelie = false;
    this.prevWheelieAngleDeg = 0;
    // Controlled damped impact impulse absorbed inside suspension travel (never penetrates road)
    this.frontSuspVel = Math.min(0.65, this.frontSuspVel + 0.42);
    this.rearSuspVel = Math.min(0.45, this.rearSuspVel + 0.24);
  }

  public addNitrous(amount: number): void {
    this.state.nitrousCharge = Math.min(100, this.state.nitrousCharge + amount);
  }

  public step(
    dt: number,
    input: ControlInputState,
    roadSlopeRad = 0,
  ): { shiftedUp: boolean; shiftedDown: boolean } {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    const s = this.state;

    let shiftedUp = false;
    let shiftedDown = false;

    if (s.shiftCooldown > 0) {
      s.shiftCooldown = Math.max(0, s.shiftCooldown - safeDt);
    }

    // Class-specific handling characteristics
    const classAgility =
      this.spec.bikeClass === 'Supersport'
        ? 1.08
        : this.spec.bikeClass === 'Streetfighter'
          ? 1.05
          : this.spec.bikeClass === 'Hyperbike'
            ? 0.94
            : 1.0;

    const wetGripFactor = this.surfaceWet ? 0.9 : 1.0;

    // Nitrous logic
    const canBoost =
      input.nitrous &&
      s.nitrousCharge > 1.5 &&
      input.throttle > 0.25 &&
      input.brake < 0.1;

    s.nitrousActive = canBoost;
    if (canBoost) {
      s.nitrousCharge = Math.max(0, s.nitrousCharge - 24 * safeDt);
    } else if (s.speedKmh > 120) {
      s.nitrousCharge = Math.min(100, s.nitrousCharge + 3.4 * safeDt);
    }

    // Manual shift requests
    const maxGears = this.spec.gearRatios.length;
    if (!this.autoTransmission) {
      if (input.shiftUpRequested && s.gear < maxGears && s.shiftCooldown === 0) {
        s.gear += 1;
        s.shiftCooldown = 0.16 * this.perf.shiftCooldownScale;
        shiftedUp = true;
      } else if (
        input.shiftDownRequested &&
        s.gear > 1 &&
        s.shiftCooldown === 0
      ) {
        s.gear -= 1;
        s.shiftCooldown = 0.16 * this.perf.shiftCooldownScale;
        shiftedDown = true;
      }
    }

    // Speed targets per gear
    const topSpeedMs =
      (this.perf.topSpeedKmh / 3.6) * (s.nitrousActive ? 1.12 : 1.0);
    const gearIndex = Math.max(0, Math.min(maxGears - 1, s.gear - 1));
    const currentRatio = this.spec.gearRatios[gearIndex];
    const topGearRatio = this.spec.gearRatios[maxGears - 1];
    const gearMaxSpeedMs = topSpeedMs * (topGearRatio / currentRatio);

    // Torque delivery curve tailored to engine layout
    const rpmNorm = Math.max(
      0,
      Math.min(
        1,
        (s.rpm - this.spec.idleRpm) /
          Math.max(1000, this.spec.redlineRpm - this.spec.idleRpm),
      ),
    );
    const lowEndBias =
      this.spec.design.engineLayout === 'vtwin' ||
      this.spec.design.engineLayout === 'triple'
        ? 0.72
        : 0.62;
    const torqueCurve =
      lowEndBias +
      (1 - lowEndBias) * Math.sin(Math.min(1, rpmNorm * 1.15) * Math.PI * 0.85);

    // Longitudinal forces
    const totalMassKg = this.spec.wetWeightKg + 74;
    const peakPowerWatts =
      this.perf.horsepower * 745.7 * (s.nitrousActive ? 1.32 : 1.0);
    const effectiveSpeedForForce = Math.max(10.5, s.speedMs);
    const rawDriveForce =
      (peakPowerWatts / effectiveSpeedForForce) *
      torqueCurve *
      this.perf.torqueMultiplier *
      (0.86 + 0.14 * (currentRatio / topGearRatio));

    const maxTireForce =
      totalMassKg * GRAVITY * 1.28 * this.perf.gripMultiplier * wetGripFactor;
    // Ride-by-wire ECU brake override: applying brake cleanly cuts throttle drive
    // so simultaneous Brake + Gas decelerates predictably to 0 km/h and resumes when brake is released.
    const effectiveThrottle = input.brake > 0.08 ? 0 : input.throttle;
    const driveForce =
      Math.min(rawDriveForce, maxTireForce) * effectiveThrottle;

    // Aerodynamic drag, rolling resistance, slope gravity, engine braking & hydraulic disc braking
    const speedDir = s.speedMs > 1e-4 ? 1 : s.speedMs < -1e-4 ? -1 : 0;
    const absSpeedMs = Math.abs(s.speedMs);
    const dragForce =
      speedDir *
      0.5 *
      AIR_DENSITY *
      this.perf.dragCoefficient *
      FRONTAL_AREA_M2 *
      absSpeedMs *
      absSpeedMs;
    // Continuous rolling resistance opposing motion all the way down to exact 0 m/s
    const rollingForce =
      speedDir !== 0 ? speedDir * totalMassKg * GRAVITY * ROLLING_RESISTANCE : 0;
    const slopeGravityForce = totalMassKg * GRAVITY * Math.sin(roadSlopeRad);
    // Smooth engine braking when off-throttle, fading linearly to 0 right at 0 m/s (no dead-zone gap)
    const engineBrakeForce =
      effectiveThrottle < 0.05 && s.speedMs > 0
        ? Math.min(1, s.speedMs / 1.2) * 210 + s.speedMs * 6.4
        : 0;

    // Smooth progressive brake ramp: stays active whenever brake lever is pulled
    // so brake light & hydraulic clamping remain responsive all the way to full stop
    const targetBrake = input.brake;
    s.brakeIntensity +=
      (targetBrake - s.brakeIntensity) * (1 - Math.exp(-15 * safeDt));
    const brakeForce =
      speedDir !== 0
        ? speedDir *
          totalMassKg *
          this.perf.brakeDecelMs2 *
          wetGripFactor *
          s.brakeIntensity
        : 0;

    let netAccelMs2 =
      (driveForce -
        dragForce -
        rollingForce -
        slopeGravityForce -
        engineBrakeForce -
        brakeForce) /
      totalMassKg;

    if (s.speedMs >= topSpeedMs && netAccelMs2 > 0) {
      netAccelMs2 *= 0.05;
    }

    const prevSpeedMs = s.speedMs;
    let nextSpeedMs = prevSpeedMs + netAccelMs2 * safeDt;

    // Prevent braking or friction from reversing a forward-moving bike past 0
    if (prevSpeedMs > 0 && nextSpeedMs < 0) {
      nextSpeedMs = 0;
    } else if (prevSpeedMs < 0 && nextSpeedMs > 0 && effectiveThrottle < 0.02) {
      nextSpeedMs = 0;
    }

    // Static tyre stiction / brake hold: when off throttle (or braking) inside the stop deadband,
    // lock cleanly to exact 0.0 m/s so neither chassis nor wheels creep.
    if (
      effectiveThrottle < 0.02 &&
      (Math.abs(nextSpeedMs) < ZERO_SPEED_EPSILON_MS ||
        (prevSpeedMs === 0 && input.brake > 0.05))
    ) {
      nextSpeedMs = 0;
    }
    // Hold stationary on gentle slopes when parked with no throttle
    if (
      prevSpeedMs === 0 &&
      effectiveThrottle < 0.02 &&
      Math.abs(nextSpeedMs) < 0.15
    ) {
      nextSpeedMs = 0;
    }

    s.speedMs = Math.max(-10, Math.min(topSpeedMs * 1.02, nextSpeedMs));

    // Actual realized longitudinal acceleration (strictly 0 when stopped)
    const realizedAccelMs2 = (s.speedMs - prevSpeedMs) / safeDt;
    s.longitudinalAccelMs2 = realizedAccelMs2;

    s.speedKmh = s.speedMs * 3.6;

    // Exact displacement-coupled wheel rotation:
    // Δθ = Δdistance / R_tyre (supports forward & backward motion; strictly 0 when stationary)
    const isCompletelyStopped =
      Math.abs(s.speedMs) < 1e-5 && Math.abs(prevSpeedMs) < 1e-5;
    const deltaDistanceM = isCompletelyStopped
      ? 0
      : ((prevSpeedMs + s.speedMs) * 0.5) * safeDt;

    s.distanceM += Math.max(0, deltaDistanceM);

    if (isCompletelyStopped || deltaDistanceM === 0) {
      s.frontWheelAngularVelRadS = 0;
      s.rearWheelAngularVelRadS = 0;
    } else {
      s.frontWheelSpinRad = wrapAngleRad(
        s.frontWheelSpinRad + deltaDistanceM / FRONT_TIRE_RADIUS_M,
      );
      s.rearWheelSpinRad = wrapAngleRad(
        s.rearWheelSpinRad + deltaDistanceM / REAR_TIRE_RADIUS_M,
      );
      s.wheelSpinRad = s.frontWheelSpinRad;
      s.frontWheelAngularVelRadS = s.speedMs / FRONT_TIRE_RADIUS_M;
      s.rearWheelAngularVelRadS = s.speedMs / REAR_TIRE_RADIUS_M;
    }

    // RPM mapping (settles cleanly to true idleRpm when stopped)
    const gearSpeedFraction = Math.min(
      1.02,
      Math.abs(s.speedMs) / Math.max(8, gearMaxSpeedMs),
    );
    const rpmLoadFloor = input.throttle > 0.02 ? input.throttle * 0.16 : 0;
    const targetRpm =
      this.spec.idleRpm +
      (this.spec.redlineRpm - this.spec.idleRpm) *
        Math.max(rpmLoadFloor, Math.pow(gearSpeedFraction, 0.88));
    s.rpm += (targetRpm - s.rpm) * (1 - Math.exp(-16 * safeDt));

    // Automatic transmission shifting
    if (this.autoTransmission && s.shiftCooldown === 0) {
      if (
        s.rpm > this.spec.redlineRpm * 0.93 &&
        s.gear < maxGears &&
        input.throttle > 0.2
      ) {
        s.gear += 1;
        s.shiftCooldown = 0.2 * this.perf.shiftCooldownScale;
        s.rpm *= 0.77;
        shiftedUp = true;
      } else if (
        s.gear > 1 &&
        s.rpm < this.spec.redlineRpm * 0.44 &&
        s.speedMs < gearMaxSpeedMs * 0.56
      ) {
        s.gear -= 1;
        s.shiftCooldown = 0.22 * this.perf.shiftCooldownScale;
        s.rpm = Math.min(this.spec.redlineRpm * 0.85, s.rpm * 1.26);
        shiftedDown = true;
      }
    }

    // Deliberate Wheelie physics ONLY — normal or full acceleration never lifts the front tyre
    const manualWheeliePossible =
      input.wheelie && input.brake < 0.15 && s.speedKmh > 24;

    let targetWheelieDeg = 0;
    if (manualWheeliePossible) {
      this.wheelieElapsed += safeDt;
      const balanceWave = Math.sin(this.wheelieElapsed * 3.6) * 1.5;
      const throttleFactor = 0.68 + 0.32 * input.throttle;
      targetWheelieDeg = Math.min(28, 24 * throttleFactor + balanceWave);
    } else {
      this.wheelieElapsed = 0;
    }

    const wheelieLambda = targetWheelieDeg > s.wheelieAngleDeg ? 5.6 : 7.8;
    const prevWheelieDeg = this.prevWheelieAngleDeg;
    s.wheelieAngleDeg +=
      (targetWheelieDeg - s.wheelieAngleDeg) *
      (1 - Math.exp(-wheelieLambda * safeDt));
    if (s.wheelieAngleDeg < 0.18 && targetWheelieDeg === 0) {
      // Smooth front-wheel touchdown impulse absorbed cleanly by front fork
      if (prevWheelieDeg >= 0.18) {
        this.frontSuspVel += Math.min(0.45, prevWheelieDeg * 0.055);
      }
      s.wheelieAngleDeg = 0;
    }
    this.prevWheelieAngleDeg = s.wheelieAngleDeg;
    s.isWheelie = s.wheelieAngleDeg > 6.0;

    // Counter-steering & lean dynamics
    const speedAuthority = Math.min(1, s.speedMs / 12);
    const highSpeedStability = 1 - Math.min(0.28, (s.speedKmh / 420) * 0.28);
    const wheelieLeanDamp = s.isWheelie ? 0.58 : 1.0;

    const targetLean =
      -input.steer *
      this.perf.maxLeanAngleDeg *
      0.66 *
      speedAuthority *
      highSpeedStability *
      wheelieLeanDamp *
      (this.surfaceWet ? 0.92 : 1.0);
    const leanLambda =
      8.8 *
      this.perf.steerResponsiveness *
      classAgility *
      (0.75 + 0.25 * this.controlSensitivity);
    s.leanAngleDeg +=
      (targetLean - s.leanAngleDeg) * (1 - Math.exp(-leanLambda * safeDt));

    const targetSteerAngle = -input.steer * (s.speedKmh < 40 ? 16 : 7.5);
    s.steerAngleDeg +=
      (targetSteerAngle - s.steerAngleDeg) * (1 - Math.exp(-12 * safeDt));

    // Lateral velocity driven by lean + forward pace + user control sensitivity
    const wheelieSteerFactor = s.isWheelie ? 0.72 : 1.0;
    const targetLateralVel =
      input.steer *
      (8.2 + Math.min(6.4, s.speedMs * 0.085)) *
      this.perf.steerResponsiveness *
      this.controlSensitivity *
      classAgility *
      wetGripFactor *
      speedAuthority *
      wheelieSteerFactor;
    const lateralLambda =
      (this.surfaceWet ? 8.8 : 11.2) * (0.9 + 0.1 * this.perf.gripMultiplier);
    s.lateralVelocityMs +=
      (targetLateralVel - s.lateralVelocityMs) *
      (1 - Math.exp(-lateralLambda * safeDt));
    s.lateralPositionM += s.lateralVelocityMs * safeDt;

    // Soft guardrail boundary containment
    if (s.lateralPositionM < -ROAD_HALF_WIDTH_M) {
      s.lateralPositionM = -ROAD_HALF_WIDTH_M;
      s.lateralVelocityMs = Math.max(0, s.lateralVelocityMs * -0.25);
      s.leanAngleDeg *= 0.5;
    } else if (s.lateralPositionM > ROAD_HALF_WIDTH_M) {
      s.lateralPositionM = ROAD_HALF_WIDTH_M;
      s.lateralVelocityMs = Math.min(0, s.lateralVelocityMs * -0.25);
      s.leanAngleDeg *= 0.5;
    }

    // =========================================================================
    // PHYSICALLY CONSISTENT 2-WHEEL WEIGHT TRANSFER & SPRING-DAMPER SUSPENSION
    // =========================================================================
    // Smooth realized longitudinal acceleration to prevent frame-to-frame jitter
    this.smoothedLongAccel +=
      (realizedAccelMs2 - this.smoothedLongAccel) *
      (1 - Math.exp(-15 * safeDt));

    const wheelbaseM = this.spec.design.wheelbaseM;
    const comHeightM = 0.54 + (this.spec.design.seatHeightM - 0.82) * 0.35;
    const suspScale = this.perf.suspensionStiffnessScale;
    const suspSqrt = Math.sqrt(suspScale);

    // Newtonian longitudinal load transfer: ΔFz = (M * ax * h_CoM) / L
    // Negative ax (braking) shifts weight forward (+front, -rear).
    // Positive ax (acceleration) shifts weight rearward (-front, +rear).
    const loadTransferN =
      (totalMassKg * this.smoothedLongAccel * comHeightM) / wheelbaseM;

    // Subtle high-speed aero downforce (keeps chassis planted at 200-350 km/h)
    const speedSq = s.speedMs * s.speedMs;
    const frontAeroDownforceN = 0.022 * speedSq;
    const rearAeroDownforceN = 0.028 * speedSq;

    // Subtle road expansion-joint micro-excitation (absorbed inside suspension while wheels stay grounded)
    this.roadRipplePhase += s.speedMs * safeDt * 0.32;
    const rippleAmpN = Math.min(48, s.speedMs * 0.85);
    const frontRippleN = Math.sin(this.roadRipplePhase) * rippleAmpN;
    const rearRippleN =
      Math.sin(this.roadRipplePhase - 0.55) * rippleAmpN * 0.85;

    // Cornering lean reduces vertical brake-dive slightly (trail-braking stability)
    const leanCos = Math.cos((s.leanAngleDeg * Math.PI) / 180);

    // Front USD Fork spring & damper parameters (real superbike wheel rate ~19 kN/m)
    const frontMassKg = totalMassKg * 0.51;
    const frontSpringK = 19200 * suspScale;
    const frontDamperC = 2 * 0.74 * Math.sqrt(frontSpringK * frontMassKg);

    // Rear Monoshock spring & damper parameters (wheel rate ~24.5 kN/m with ~32% anti-squat geometry)
    const rearMassKg = totalMassKg * 0.49;
    const rearSpringK = 24500 * suspScale;
    const rearDamperC = 2 * 0.76 * Math.sqrt(rearSpringK * rearMassKg);

    // Compute dynamic external load delta on front & rear wheels relative to static 1G ride height
    let frontDeltaLoadN =
      -loadTransferN * (loadTransferN < 0 ? 0.92 * leanCos + 0.08 : 0.82) +
      frontAeroDownforceN +
      frontRippleN;

    // Anti-squat chain pull reduces rear squat under acceleration (~0.68 factor)
    const rearTransferScale = loadTransferN > 0 ? 0.68 : 0.62;
    let rearDeltaLoadN =
      loadTransferN * rearTransferScale + rearAeroDownforceN + rearRippleN;

    // During an intentional wheelie, the front tyre is unloaded (fork extends smoothly to droop stop)
    // and full bike weight transfers to the rear shock
    if (s.wheelieAngleDeg > 0.5) {
      const wheelieBlend = Math.min(1, s.wheelieAngleDeg / 8);
      const staticFrontWeightN = frontMassKg * GRAVITY;
      frontDeltaLoadN =
        frontDeltaLoadN * (1 - wheelieBlend) +
        -staticFrontWeightN * 0.55 * wheelieBlend;
      rearDeltaLoadN += staticFrontWeightN * 0.34 * wheelieBlend;
    }

    // Progressive hydraulic bump-stop & top-out spring forces prevent harsh clipping
    const computeStopForce = (
      comp: number,
      maxComp: number,
      maxExt: number,
      baseK: number,
    ): number => {
      const bumpStart = maxComp * 0.78;
      const topOutStart = -maxExt * 0.72;
      if (comp > bumpStart) {
        const excess = comp - bumpStart;
        return -excess * baseK * 3.8;
      }
      if (comp < topOutStart) {
        const excess = topOutStart - comp;
        return excess * baseK * 4.5;
      }
      return 0;
    };

    // Sub-stepped semi-implicit Euler integration (2 substeps for unconditional spring stability)
    const subSteps = 2;
    const subDt = safeDt / subSteps;
    for (let stepIdx = 0; stepIdx < subSteps; stepIdx += 1) {
      // Front fork spring-damper
      const frontStopN = computeStopForce(
        s.frontSuspensionCompression,
        FRONT_MAX_COMPRESSION_M,
        FRONT_MAX_EXTENSION_M,
        frontSpringK,
      );
      const frontNetN =
        frontDeltaLoadN -
        s.frontSuspensionCompression * frontSpringK -
        this.frontSuspVel * frontDamperC +
        frontStopN;
      this.frontSuspVel += (frontNetN / frontMassKg) * subDt;
      s.frontSuspensionCompression += this.frontSuspVel * subDt;

      if (s.frontSuspensionCompression > FRONT_MAX_COMPRESSION_M) {
        s.frontSuspensionCompression = FRONT_MAX_COMPRESSION_M;
        if (this.frontSuspVel > 0) this.frontSuspVel *= -0.1;
      } else if (s.frontSuspensionCompression < -FRONT_MAX_EXTENSION_M) {
        s.frontSuspensionCompression = -FRONT_MAX_EXTENSION_M;
        if (this.frontSuspVel < 0) this.frontSuspVel *= -0.1;
      }

      // Rear monoshock spring-damper
      const rearStopN = computeStopForce(
        s.rearSuspensionCompression,
        REAR_MAX_COMPRESSION_M,
        REAR_MAX_EXTENSION_M,
        rearSpringK,
      );
      const rearNetN =
        rearDeltaLoadN -
        s.rearSuspensionCompression * rearSpringK -
        this.rearSuspVel * rearDamperC +
        rearStopN;
      this.rearSuspVel += (rearNetN / rearMassKg) * subDt;
      s.rearSuspensionCompression += this.rearSuspVel * subDt;

      if (s.rearSuspensionCompression > REAR_MAX_COMPRESSION_M) {
        s.rearSuspensionCompression = REAR_MAX_COMPRESSION_M;
        if (this.rearSuspVel > 0) this.rearSuspVel *= -0.1;
      } else if (s.rearSuspensionCompression < -REAR_MAX_EXTENSION_M) {
        s.rearSuspensionCompression = -REAR_MAX_EXTENSION_M;
        if (this.rearSuspVel < 0) this.rearSuspVel *= -0.1;
      }
    }

    // Chassis pitch is derived DIRECTLY from real front vs rear suspension displacement!
    // Positive pitch = nose up (rear squat > front dive); Negative pitch = nose down (front brake dive).
    const suspensionPitchDeg =
      (Math.atan2(
        s.rearSuspensionCompression - s.frontSuspensionCompression,
        wheelbaseM,
      ) *
        180) /
      Math.PI;

    // Clamp suspension-only pitch cleanly to physically realistic range, then add deliberate wheelie & road slope
    const clampedSuspPitchDeg = Math.max(
      -4.2 / suspSqrt,
      Math.min(3.4 / suspSqrt, suspensionPitchDeg),
    );
    const roadSlopeDeg = (roadSlopeRad * 180) / Math.PI;
    s.pitchAngleDeg =
      roadSlopeDeg + clampedSuspPitchDeg + s.wheelieAngleDeg;

    // Average chassis heave & wheel road-contact state
    s.suspensionCompression =
      (s.frontSuspensionCompression + s.rearSuspensionCompression) * 0.5;
    s.rearGrounded = true;
    if (s.wheelieAngleDeg > 0.2) {
      const wheelieRad = (s.wheelieAngleDeg * Math.PI) / 180;
      s.frontWheelLiftM = Math.max(
        0,
        wheelbaseM * Math.sin(wheelieRad) - FRONT_MAX_EXTENSION_M,
      );
      s.frontGrounded = s.frontWheelLiftM <= 0.002;
    } else {
      s.frontWheelLiftM = 0;
      s.frontGrounded = true;
    }

    return { shiftedUp, shiftedDown };
  }
}
