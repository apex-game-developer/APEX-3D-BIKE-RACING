import {
  DEFAULT_UPGRADES,
  getEffectivePerformance,
} from '../data/motorcycleDatabase';
import type {
  BikeUpgradeLevels,
  ControlInputState,
  EffectiveBikePerformance,
  FlightPhase,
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
  flightActive: boolean;
  flightPhase: FlightPhase;
  altitudeM: number;
  targetAltitudeM: number;
  verticalVelocityMs: number;
  flightDeploy01: number; // 0 = road mode, 1 = flight propulsion pods deployed
  hoverBobPhase: number;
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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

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
  private launchEngagement = 1.0;
  private adaptiveBrakeActive = false;
  private adaptiveBrakeStartSpeedMs = 0;
  private adaptiveBrakeElapsedSec = 0;
  private adaptiveBrakeTargetTimeSec = 0;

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
      flightActive: false,
      flightPhase: 'ground',
      altitudeM: 0,
      targetAltitudeM: 0,
      verticalVelocityMs: 0,
      flightDeploy01: 0,
      hoverBobPhase: 0,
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
    this.launchEngagement = rollingStart ? 1.0 : 0.0;
    this.adaptiveBrakeActive = false;
    this.adaptiveBrakeStartSpeedMs = 0;
    this.adaptiveBrakeElapsedSec = 0;
    this.adaptiveBrakeTargetTimeSec = 0;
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
  ): {
    shiftedUp: boolean;
    shiftedDown: boolean;
    flightPhaseChangedTo: FlightPhase | null;
  } {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    const s = this.state;
    const ap = this.spec.accelerationProfile;
    const isFlyingBike = Boolean(this.spec.isFlyingBike);
    const flightSpecs = this.spec.flightSpecs ?? {
      hoverAltitudeM: 2.6,
      minCruiseAltitudeM: 1.15,
      maxAltitudeM: 16.0,
      climbRateMs: 6.5,
      descendRateMs: 5.5,
      propulsionLabel: 'Hybrid Plasma Lift',
      energySignatureHex: '#38BDF8',
    };

    let shiftedUp = false;
    let shiftedDown = false;
    const prevFlightPhase = s.flightPhase;

    // -------------------------------------------------------------------------
    // GENUINE FLYING SUPERBIKE SYSTEM (FLIGHT ON/OFF, ASCEND, DESCEND, STABILISE, LAND)
    // -------------------------------------------------------------------------
    if (isFlyingBike) {
      if (input.flightToggleRequested) {
        if (!s.flightActive || s.flightPhase === 'landing') {
          s.flightActive = true;
          s.flightPhase = 'taking-off';
          s.targetAltitudeM = Math.max(
            s.altitudeM + 0.6,
            flightSpecs.hoverAltitudeM,
          );
          s.wheelieAngleDeg = 0;
          s.isWheelie = false;
        } else {
          s.flightPhase = 'landing';
          s.targetAltitudeM = 0;
        }
      }

      if (input.landRequested && (s.flightActive || s.altitudeM > 0.02)) {
        s.flightPhase = 'landing';
        s.targetAltitudeM = 0;
      }

      if (input.stabiliseRequested && s.flightActive && s.flightPhase !== 'landing') {
        s.flightPhase = 'stabilizing';
        s.targetAltitudeM = Math.max(flightSpecs.minCruiseAltitudeM, s.altitudeM);
        s.verticalVelocityMs *= 0.2;
      }

      if (input.ascend) {
        if (!s.flightActive || s.flightPhase === 'landing') {
          s.flightActive = true;
          s.flightPhase = 'taking-off';
          s.targetAltitudeM = Math.max(s.altitudeM + 1.2, flightSpecs.hoverAltitudeM);
        } else {
          if (s.flightPhase === 'stabilizing') s.flightPhase = 'flying';
          s.targetAltitudeM = Math.min(
            flightSpecs.maxAltitudeM,
            s.targetAltitudeM + flightSpecs.climbRateMs * safeDt,
          );
        }
      }

      if (input.descend && s.flightActive && s.flightPhase !== 'landing') {
        if (s.flightPhase === 'stabilizing') s.flightPhase = 'flying';
        s.targetAltitudeM = Math.max(
          flightSpecs.minCruiseAltitudeM,
          s.targetAltitudeM - flightSpecs.descendRateMs * safeDt,
        );
      }

      // Integrate vertical altitude & velocity smoothly
      if (s.flightPhase === 'taking-off') {
        const altErr = s.targetAltitudeM - s.altitudeM;
        const desiredVz = Math.min(flightSpecs.climbRateMs * 1.15, Math.max(1.4, altErr * 3.4));
        s.verticalVelocityMs += (desiredVz - s.verticalVelocityMs) * (1 - Math.exp(-7.5 * safeDt));
        s.altitudeM += s.verticalVelocityMs * safeDt;
        if (s.altitudeM >= s.targetAltitudeM - 0.12) {
          s.flightPhase = 'flying';
        }
      } else if (s.flightPhase === 'flying' || s.flightPhase === 'stabilizing') {
        const altErr = s.targetAltitudeM - s.altitudeM;
        const springLambda = s.flightPhase === 'stabilizing' ? 11.5 : 6.2;
        const desiredVz = Math.max(
          -flightSpecs.descendRateMs * 1.1,
          Math.min(flightSpecs.climbRateMs * 1.1, altErr * 3.8),
        );
        s.verticalVelocityMs +=
          (desiredVz - s.verticalVelocityMs) * (1 - Math.exp(-springLambda * safeDt));
        s.altitudeM = Math.max(
          flightSpecs.minCruiseAltitudeM * 0.65,
          Math.min(flightSpecs.maxAltitudeM, s.altitudeM + s.verticalVelocityMs * safeDt),
        );
        if (s.flightPhase === 'stabilizing' && Math.abs(altErr) < 0.06 && Math.abs(s.verticalVelocityMs) < 0.12) {
          s.flightPhase = 'flying';
        }
      } else if (s.flightPhase === 'landing') {
        const flareScale = s.altitudeM < 0.85 ? Math.max(0.32, s.altitudeM / 0.85) : 1.0;
        const desiredVz = -Math.max(1.1, flightSpecs.descendRateMs * 0.92 * flareScale);
        s.verticalVelocityMs += (desiredVz - s.verticalVelocityMs) * (1 - Math.exp(-8.0 * safeDt));
        s.altitudeM += s.verticalVelocityMs * safeDt;
        if (s.altitudeM <= 0.015) {
          s.altitudeM = 0;
          s.targetAltitudeM = 0;
          s.verticalVelocityMs = 0;
          s.flightActive = false;
          s.flightPhase = 'ground';
          // Cushioned landing suspension absorption (clamped safely above ground)
          this.frontSuspVel += 0.28;
          this.rearSuspVel += 0.24;
        }
      } else {
        s.altitudeM = 0;
        s.targetAltitudeM = 0;
        s.verticalVelocityMs = 0;
        s.flightActive = false;
      }

      const deployTarget =
        s.flightActive && s.flightPhase !== 'landing'
          ? 1
          : s.flightPhase === 'landing'
            ? Math.min(1, s.altitudeM / 1.1)
            : 0;
      s.flightDeploy01 +=
        (deployTarget - s.flightDeploy01) * (1 - Math.exp(-6.5 * safeDt));
      s.hoverBobPhase = (s.hoverBobPhase + safeDt * 2.8) % TWO_PI;
    } else {
      s.flightActive = false;
      s.flightPhase = 'ground';
      s.altitudeM = 0;
      s.targetAltitudeM = 0;
      s.verticalVelocityMs = 0;
      s.flightDeploy01 = 0;
    }

    const isAirborne = s.altitudeM > 0.05;
    const flightPhaseChangedTo =
      s.flightPhase !== prevFlightPhase ? s.flightPhase : null;

    // Class-specific handling characteristics
    const classAgility =
      this.spec.bikeClass === 'Supersport'
        ? 1.08
        : this.spec.bikeClass === 'Streetfighter'
          ? 1.05
          : this.spec.bikeClass === 'Hyperbike'
            ? 0.94
            : this.spec.bikeClass === 'Premium Flying'
              ? 1.08
              : 1.0;

    const wetGripFactor = isAirborne ? 1.0 : this.surfaceWet ? 0.9 : 1.0;
    const maxGears = this.spec.gearRatios.length;

    // Handle discrete manual shift requests once per frame
    if (!this.autoTransmission) {
      if (input.shiftUpRequested && s.gear < maxGears && s.shiftCooldown === 0) {
        s.gear += 1;
        s.shiftCooldown = ap.shiftCooldownSec * 0.85 * this.perf.shiftCooldownScale;
        shiftedUp = true;
      } else if (
        input.shiftDownRequested &&
        s.gear > 1 &&
        s.shiftCooldown === 0
      ) {
        s.gear -= 1;
        s.shiftCooldown = ap.shiftCooldownSec * 0.85 * this.perf.shiftCooldownScale;
        shiftedDown = true;
      }
    }

    // Sub-step longitudinal drivetrain, RPM, gear shifts, and wheel rotation for
    // frame-rate-independent acceleration accuracy across 30/60/120 Hz timesteps
    const MAX_LONG_SUBSTEP = 1 / 120;
    const longSubSteps = Math.max(1, Math.ceil(safeDt / MAX_LONG_SUBSTEP));
    const subDt = safeDt / longSubSteps;
    const stepStartSpeedMs = s.speedMs;
    const totalMassKg = this.spec.wetWeightKg + 74;
    // On the 3 premium flying bikes, ANY brake input takes immediate priority over throttle and NOS
    const effectiveThrottle =
      isFlyingBike && input.brake > 0.01
        ? 0
        : input.brake > 0.08
          ? 0
          : input.throttle;
    const targetBrake = Math.max(0, Math.min(1, input.brake));

    // Bike-specific Smart Adaptive Arcade Braking parameters exclusively for the 3 flying bikes
    // Hierarchy: KESTREL OMEGA X-1000 (<= 3.0s) > TITAN AERO X-800 (<= 3.5s) > APEX PHANTOM X-600 (<= 4.0s)
    const flyingBrakeProfile = isFlyingBike
      ? this.spec.id === 'kestrel-omega-x1000'
        ? { capStopTimeSec: 2.55, lowSpeedFloorDecel: 58 }
        : this.spec.id === 'titan-aero-x800'
          ? { capStopTimeSec: 3.05, lowSpeedFloorDecel: 45 }
          : { capStopTimeSec: 3.55, lowSpeedFloorDecel: 34 }
      : null;

    if (!isFlyingBike || targetBrake <= 0.02 || s.speedMs <= 0) {
      this.adaptiveBrakeActive = false;
      this.adaptiveBrakeStartSpeedMs = 0;
      this.adaptiveBrakeElapsedSec = 0;
      this.adaptiveBrakeTargetTimeSec = 0;
    }

    let stepStopped = true;

    for (let i = 0; i < longSubSteps; i += 1) {
      if (s.shiftCooldown > 0) {
        s.shiftCooldown = Math.max(0, s.shiftCooldown - subDt);
      }

      // Nitrous logic (cancelled immediately when braking on flying bikes)
      const canBoost =
        input.nitrous &&
        s.nitrousCharge > 1.5 &&
        effectiveThrottle > 0.25 &&
        (isFlyingBike ? targetBrake <= 0.01 : targetBrake < 0.1);

      s.nitrousActive = canBoost;
      if (canBoost) {
        const drainRate = isFlyingBike ? 7.5 : 24;
        s.nitrousCharge = Math.max(0, s.nitrousCharge - drainRate * subDt);
      } else if (s.speedKmh > 120 || isAirborne) {
        const rechargeRate = isFlyingBike ? 8.2 : 3.4;
        s.nitrousCharge = Math.min(100, s.nitrousCharge + rechargeRate * subDt);
      }

      // Smooth launch clutch/throttle engagement envelope
      if (effectiveThrottle > 0.05) {
        this.launchEngagement +=
          (1 - this.launchEngagement) * (1 - Math.exp(-ap.launchResponse * subDt));
      } else if (s.speedMs < 0.25) {
        this.launchEngagement = 0;
      } else {
        this.launchEngagement +=
          (0.85 - this.launchEngagement) * (1 - Math.exp(-10 * subDt));
      }

      // Speed targets per gear (per-bike NOS top speed support for flying superbikes)
      const nosSpeedMultiplier = this.spec.nosTopSpeedKmh
        ? this.perf.nosTopSpeedKmh / Math.max(1, this.perf.topSpeedKmh)
        : 1.12;
      const normalTopSpeedMs = this.perf.topSpeedKmh / 3.6;
      const topSpeedMs =
        normalTopSpeedMs * (s.nitrousActive ? nosSpeedMultiplier : 1.0);
      const gearIndex = Math.max(0, Math.min(maxGears - 1, s.gear - 1));
      const currentRatio = this.spec.gearRatios[gearIndex];
      const topGearRatio = this.spec.gearRatios[maxGears - 1];
      const gearMaxSpeedMs = topSpeedMs * (topGearRatio / currentRatio);

      // Torque delivery curve tailored to each motorcycle's RPM band & layout
      const rpmNorm = Math.max(
        0,
        Math.min(
          1,
          (s.rpm - this.spec.idleRpm) /
            Math.max(1000, this.spec.redlineRpm - this.spec.idleRpm),
        ),
      );
      const torqueCurve =
        ap.lowEndTorqueBias +
        (1 - ap.lowEndTorqueBias) *
          Math.sin(Math.min(1, rpmNorm * 1.14) * Math.PI * 0.85);

      // Low-speed mechanical wheel torque vs mid/high-speed aero/power regime
      const nosPowerScale = s.nitrousActive
        ? (this.spec.nosPowerMultiplier ?? 1.32)
        : 1.0;
      const crankTorqueNm =
        this.spec.torqueNm *
        ap.torqueDeliverScale *
        torqueCurve *
        this.perf.torqueMultiplier *
        nosPowerScale;
      const lowSpeedWheelForceN =
        ((crankTorqueNm *
          currentRatio *
          this.spec.finalDrive *
          ap.lowSpeedBoost) /
          REAR_TIRE_RADIUS_M) *
        this.launchEngagement;

      const peakPowerWatts = this.perf.horsepower * 745.7 * nosPowerScale;
      const topSpeedFrac = Math.min(
        1,
        Math.max(0, s.speedMs) / Math.max(20, topSpeedMs),
      );
      const speedShapeGain =
        ap.midSpeedGain +
        (ap.highSpeedGain - ap.midSpeedGain) *
          Math.min(1, Math.max(0, (topSpeedFrac - 0.35) / 0.55));
      const powerWheelForceN =
        (peakPowerWatts / Math.max(12.0, s.speedMs)) *
        torqueCurve *
        this.perf.torqueMultiplier *
        (0.86 + 0.14 * (currentRatio / topGearRatio)) *
        speedShapeGain;

      const launchZoneSpeedMs = isFlyingBike
        ? Math.max(18, (ap.pickupSpeed1sKmh / 3.6) * 1.12)
        : Math.max(18, Math.min(40, (ap.pickupSpeed1sKmh / 3.6) * 1.12));
      const powerBlend = smoothstep(
        launchZoneSpeedMs * 0.55,
        launchZoneSpeedMs * 1.35,
        s.speedMs,
      );
      const rawDriveForce =
        lowSpeedWheelForceN * (1 - powerBlend) + powerWheelForceN * powerBlend;

      // Progressive traction envelope from launch grip to high-speed road/propulsion grip
      const highSpeedGripG = isFlyingBike
        ? Math.max(2.4, ap.launchGripG * 0.72)
        : Math.max(1.28, ap.launchGripG * 0.65);
      const currentGripG =
        ap.launchGripG + (highSpeedGripG - ap.launchGripG) * powerBlend;
      const maxTireForce =
        totalMassKg * GRAVITY * currentGripG * this.perf.gripMultiplier * wetGripFactor;

      // Cut positive propulsion if exceeding current active top speed (enables smooth post-NOS bleed-down)
      const overActiveTopFrac = s.speedMs > topSpeedMs ? 0 : 1;
      // Flying bikes with active NOS engage vector-plasma thrusters, lifting aerodynamic thrust above mechanical tire friction
      const cappedDriveForce =
        isFlyingBike && s.nitrousActive
          ? rawDriveForce
          : Math.min(rawDriveForce, maxTireForce);
      const driveForce =
        cappedDriveForce * effectiveThrottle * overActiveTopFrac;

      // Aerodynamic drag, rolling resistance, slope gravity, engine braking & hydraulic/electronic disc braking
      const speedDir = s.speedMs > 1e-4 ? 1 : s.speedMs < -1e-4 ? -1 : 0;
      const absSpeedMs = Math.abs(s.speedMs);
      const aeroFlightScale = isAirborne ? 0.94 : 1.0;
      const dragForce =
        speedDir *
        0.5 *
        AIR_DENSITY *
        this.perf.dragCoefficient *
        aeroFlightScale *
        FRONTAL_AREA_M2 *
        absSpeedMs *
        absSpeedMs;
      const rollingForce =
        !isAirborne && speedDir !== 0
          ? speedDir * totalMassKg * GRAVITY * ROLLING_RESISTANCE
          : 0;
      const slopeGravityForce = isAirborne
        ? 0
        : totalMassKg * GRAVITY * Math.sin(roadSlopeRad);
      const engineBrakeForce =
        effectiveThrottle < 0.05 && s.speedMs > 0
          ? Math.min(1, s.speedMs / 1.2) * 210 + s.speedMs * 6.4
          : 0;
      // Controlled aerodynamic plasma bleed-back when coming down from NOS speeds (e.g. 2000 -> 1000 km/h)
      const nosBleedForce =
        isFlyingBike && !s.nitrousActive && s.speedMs > normalTopSpeedMs
          ? totalMassKg * Math.min(34, (s.speedMs - normalTopSpeedMs) * 0.45 + 6.5)
          : 0;

      const brakeRampRate = isFlyingBike ? 42 : 26;
      s.brakeIntensity +=
        (targetBrake - s.brakeIntensity) * (1 - Math.exp(-brakeRampRate * subDt));

      let effectiveStandardDecelMs2 = this.perf.brakeDecelMs2;
      if (!isFlyingBike && targetBrake > 0.02) {
        const highSpeedBrakeAssist = 1 + Math.min(0.14, (s.speedMs / 95) * 0.14);
        const tractionCapMs2 =
          GRAVITY * 1.92 * this.perf.gripMultiplier * wetGripFactor;
        effectiveStandardDecelMs2 = Math.min(
          tractionCapMs2,
          effectiveStandardDecelMs2 * highSpeedBrakeAssist,
        );
      }

      let brakeForce =
        speedDir !== 0
          ? speedDir *
            totalMassKg *
            effectiveStandardDecelMs2 *
            wetGripFactor *
            s.brakeIntensity
          : 0;

      if (flyingBrakeProfile && targetBrake > 0.02 && speedDir > 0) {
        if (!this.adaptiveBrakeActive) {
          this.adaptiveBrakeActive = true;
          this.adaptiveBrakeStartSpeedMs = Math.max(0.01, s.speedMs);
          this.adaptiveBrakeElapsedSec = 0;
          const nosRefMs =
            (this.spec.nosTopSpeedKmh ?? this.perf.nosTopSpeedKmh) / 3.6;
          const upgradeRatio =
            this.perf.brakeDecelMs2 / Math.max(1, this.spec.brakeDecelMs2);
          const upgradeTimeScale = Math.max(
            0.9,
            1 - Math.max(0, upgradeRatio - 1) * 0.25,
          );
          const cappedMaxTime = flyingBrakeProfile.capStopTimeSec * upgradeTimeScale;
          const curveTime =
            cappedMaxTime *
            Math.sqrt(Math.max(0.0005, s.speedMs / Math.max(1, nosRefMs)));
          const lowSpeedFloorTime =
            s.speedMs / (flyingBrakeProfile.lowSpeedFloorDecel / upgradeTimeScale);
          this.adaptiveBrakeTargetTimeSec = Math.max(
            0.02,
            Math.min(cappedMaxTime, curveTime, lowSpeedFloorTime),
          );
        } else {
          this.adaptiveBrakeElapsedSec += subDt * Math.max(0.25, targetBrake);
        }

        const totalTargetTime = Math.max(0.02, this.adaptiveBrakeTargetTimeSec);
        const tau = Math.max(
          0,
          Math.min(1, this.adaptiveBrakeElapsedSec / totalTargetTime),
        );
        // Smooth S-tapered arcade curve: confident initial bite easing gently into 0 km/h
        const curveWeight = (1.24 - 0.48 * tau * tau) / 1.08;
        const baseCurveDecel =
          (this.adaptiveBrakeStartSpeedMs / totalTargetTime) * curveWeight;

        // Closed-loop remaining-time guard so full braking hits exact 0 km/h inside target window
        const remainingTime = Math.max(
          0.03,
          totalTargetTime - this.adaptiveBrakeElapsedSec,
        );
        const closedLoopMinDecel =
          targetBrake >= 0.85 ? s.speedMs / remainingTime : 0;

        const desiredTotalDecelMs2 =
          Math.max(baseCurveDecel, closedLoopMinDecel) * s.brakeIntensity;
        const passiveDecelMs2 =
          (dragForce +
            rollingForce +
            slopeGravityForce +
            engineBrakeForce +
            nosBleedForce) /
          totalMassKg;
        const activeBrakeDecelMs2 = Math.max(
          0,
          desiredTotalDecelMs2 - passiveDecelMs2,
        );
        brakeForce = totalMassKg * activeBrakeDecelMs2;
      }

      let netAccelMs2 =
        (driveForce -
          dragForce -
          rollingForce -
          slopeGravityForce -
          engineBrakeForce -
          nosBleedForce -
          brakeForce) /
        totalMassKg;

      // Smooth electronic top-speed limiter preserving exact rated maximum velocity
      if (netAccelMs2 > 0) {
        const ratioToTop = s.speedMs / topSpeedMs;
        if (ratioToTop >= 1.0) {
          netAccelMs2 = 0;
        } else if (ratioToTop > 0.965) {
          const taper = Math.max(0, (1.002 - ratioToTop) / 0.037);
          netAccelMs2 *= Math.min(1, taper);
        }
      }

      const prevSubSpeedMs = s.speedMs;
      let nextSpeedMs = prevSubSpeedMs + netAccelMs2 * subDt;

      // Prevent braking or friction from reversing a forward-moving bike past 0
      if (prevSubSpeedMs > 0 && nextSpeedMs < 0) {
        nextSpeedMs = 0;
      } else if (prevSubSpeedMs < 0 && nextSpeedMs > 0 && effectiveThrottle < 0.02) {
        nextSpeedMs = 0;
      }

      // Static tyre stiction / zero-speed brake lock
      const stopEpsilon =
        isFlyingBike && targetBrake > 0.05 ? 0.22 : ZERO_SPEED_EPSILON_MS;
      if (
        effectiveThrottle < 0.02 &&
        (Math.abs(nextSpeedMs) < stopEpsilon ||
          (prevSubSpeedMs === 0 && input.brake > 0.05))
      ) {
        nextSpeedMs = 0;
      }
      if (
        prevSubSpeedMs === 0 &&
        effectiveThrottle < 0.02 &&
        Math.abs(nextSpeedMs) < 0.15
      ) {
        nextSpeedMs = 0;
      }

      const upperBoundMs =
        prevSubSpeedMs > topSpeedMs
          ? Math.max(topSpeedMs, prevSubSpeedMs)
          : topSpeedMs;
      s.speedMs = Math.max(-10, Math.min(upperBoundMs, nextSpeedMs));
      s.speedKmh = s.speedMs === 0 ? 0 : s.speedMs * 3.6;
      if (s.speedMs === 0) {
        this.adaptiveBrakeActive = false;
      }

      // Exact displacement-coupled wheel rotation per substep
      const subStopped =
        Math.abs(s.speedMs) < 1e-5 && Math.abs(prevSubSpeedMs) < 1e-5;
      const subDeltaDistanceM = subStopped
        ? 0
        : (prevSubSpeedMs + s.speedMs) * 0.5 * subDt;

      if (!subStopped && subDeltaDistanceM !== 0) {
        stepStopped = false;
        s.distanceM += Math.max(0, subDeltaDistanceM);
        // When airborne in flight mode, wheels gently coast/idle instead of spinning at 2000 km/h ground sync
        const wheelSpinScale = isAirborne ? Math.max(0.08, 1 - s.flightDeploy01 * 0.92) : 1.0;
        s.frontWheelSpinRad = wrapAngleRad(
          s.frontWheelSpinRad + (subDeltaDistanceM * wheelSpinScale) / FRONT_TIRE_RADIUS_M,
        );
        s.rearWheelSpinRad = wrapAngleRad(
          s.rearWheelSpinRad + (subDeltaDistanceM * wheelSpinScale) / REAR_TIRE_RADIUS_M,
        );
        s.wheelSpinRad = s.frontWheelSpinRad;
      }

      // RPM mapping with smooth clutch-slip launch into wheel-coupled gearing
      const gearSpeedFraction = Math.min(
        1.02,
        Math.abs(s.speedMs) / Math.max(6, gearMaxSpeedMs),
      );
      const slipWeight = Math.max(
        0,
        1 - s.speedMs / Math.max(14, gearMaxSpeedMs * 0.42),
      );
      const rpmLoadFloor =
        effectiveThrottle > 0.02
          ? effectiveThrottle * (0.16 + ap.launchClutchSlipRatio * slipWeight)
          : 0;
      const targetRpm =
        this.spec.idleRpm +
        (this.spec.redlineRpm - this.spec.idleRpm) *
          Math.max(rpmLoadFloor, Math.pow(gearSpeedFraction, 0.86));
      const rpmRate = effectiveThrottle > 0.05 ? ap.rpmBuildRate : 14;
      s.rpm += (targetRpm - s.rpm) * (1 - Math.exp(-rpmRate * subDt));

      // Automatic transmission shifting using each bike's shift timing
      if (this.autoTransmission && s.shiftCooldown === 0) {
        if (
          s.rpm > this.spec.redlineRpm * ap.shiftRpmFactor &&
          s.gear < maxGears &&
          effectiveThrottle > 0.2
        ) {
          s.gear += 1;
          s.shiftCooldown = ap.shiftCooldownSec * this.perf.shiftCooldownScale;
          s.rpm *= 0.77;
          shiftedUp = true;
        } else if (
          s.gear > 1 &&
          ((isFlyingBike && targetBrake > 0.2 && s.speedMs < gearMaxSpeedMs * 0.72) ||
            (!isFlyingBike &&
              targetBrake > 0.25 &&
              s.rpm < this.spec.redlineRpm * 0.52 &&
              s.speedMs < gearMaxSpeedMs * 0.62) ||
            (s.rpm < this.spec.redlineRpm * 0.44 && s.speedMs < gearMaxSpeedMs * 0.56))
        ) {
          s.gear -= 1;
          s.shiftCooldown =
            (isFlyingBike && targetBrake > 0.2
              ? 0.03
              : !isFlyingBike && targetBrake > 0.25
                ? 0.045
                : ap.shiftCooldownSec * 1.1) * this.perf.shiftCooldownScale;
          s.rpm = Math.min(this.spec.redlineRpm * 0.85, s.rpm * 1.26);
          shiftedDown = true;
        }
      }
    }

    // Actual realized longitudinal acceleration (strictly 0 when stopped)
    const realizedAccelMs2 =
      stepStopped && s.speedMs === 0 ? 0 : (s.speedMs - stepStartSpeedMs) / safeDt;
    s.longitudinalAccelMs2 = realizedAccelMs2;

    if (stepStopped && Math.abs(s.speedMs) < 1e-5) {
      s.speedMs = 0;
      s.speedKmh = 0;
      s.frontWheelAngularVelRadS = 0;
      s.rearWheelAngularVelRadS = 0;
    } else {
      s.frontWheelAngularVelRadS = s.speedMs / FRONT_TIRE_RADIUS_M;
      s.rearWheelAngularVelRadS = s.speedMs / REAR_TIRE_RADIUS_M;
    }

    // Deliberate Wheelie physics ONLY — disabled while airborne in flight mode
    const manualWheeliePossible =
      !isAirborne && input.wheelie && input.brake < 0.15 && s.speedKmh > 24;

    let targetWheelieDeg = 0;
    if (manualWheeliePossible) {
      this.wheelieElapsed += safeDt;
      const balanceWave = Math.sin(this.wheelieElapsed * 3.6) * 1.5;
      const throttleFactor = 0.68 + 0.32 * effectiveThrottle;
      targetWheelieDeg = Math.min(28, 24 * throttleFactor + balanceWave);
    } else {
      this.wheelieElapsed = 0;
    }

    const wheelieLambda =
      targetWheelieDeg > s.wheelieAngleDeg
        ? 5.6
        : isFlyingBike && targetBrake > 0.05
          ? 16.0
          : !isFlyingBike && targetBrake > 0.05
            ? 12.5
            : 7.8;
    const prevWheelieDeg = this.prevWheelieAngleDeg;
    s.wheelieAngleDeg +=
      (targetWheelieDeg - s.wheelieAngleDeg) *
      (1 - Math.exp(-wheelieLambda * safeDt));
    if (s.wheelieAngleDeg < 0.18 && targetWheelieDeg === 0) {
      if (!isAirborne && prevWheelieDeg >= 0.18) {
        this.frontSuspVel += Math.min(0.45, prevWheelieDeg * 0.055);
      }
      s.wheelieAngleDeg = 0;
    }
    this.prevWheelieAngleDeg = s.wheelieAngleDeg;
    s.isWheelie = !isAirborne && s.wheelieAngleDeg > 6.0;

    // Counter-steering & lean dynamics (smooth aerial banking when airborne)
    const speedAuthority = isAirborne ? 1.0 : Math.min(1, s.speedMs / 12);
    const highSpeedStability = isFlyingBike
      ? 1 - Math.min(0.24, (s.speedKmh / 1400) * 0.24)
      : 1 - Math.min(0.28, (s.speedKmh / 420) * 0.28);
    const wheelieLeanDamp = s.isWheelie ? 0.58 : 1.0;

    const targetLean =
      -input.steer *
      this.perf.maxLeanAngleDeg *
      (isAirborne ? 0.52 : 0.66) *
      speedAuthority *
      highSpeedStability *
      wheelieLeanDamp *
      (this.surfaceWet && !isAirborne ? 0.92 : 1.0);
    const leanLambda =
      (s.flightPhase === 'stabilizing' ? 12.5 : 8.8) *
      this.perf.steerResponsiveness *
      classAgility *
      (0.75 + 0.25 * this.controlSensitivity);
    s.leanAngleDeg +=
      (targetLean - s.leanAngleDeg) * (1 - Math.exp(-leanLambda * safeDt));

    const targetSteerAngle = isAirborne
      ? -input.steer * 4.5
      : -input.steer * (s.speedKmh < 40 ? 16 : 7.5);
    s.steerAngleDeg +=
      (targetSteerAngle - s.steerAngleDeg) * (1 - Math.exp(-12 * safeDt));

    // Lateral velocity driven by lean + forward pace + user control sensitivity
    const wheelieSteerFactor = s.isWheelie ? 0.72 : 1.0;
    const flightLateralBoost = isAirborne ? 1.25 : 1.0;
    const speedLateralAdd = isFlyingBike
      ? Math.min(11.5, s.speedMs * 0.042)
      : Math.min(6.4, s.speedMs * 0.085);
    const targetLateralVel =
      input.steer *
      (8.2 + speedLateralAdd) *
      this.perf.steerResponsiveness *
      this.controlSensitivity *
      classAgility *
      wetGripFactor *
      speedAuthority *
      wheelieSteerFactor *
      flightLateralBoost;
    const lateralLambda =
      (this.surfaceWet && !isAirborne ? 8.8 : 11.2) *
      (0.9 + 0.1 * this.perf.gripMultiplier);
    s.lateralVelocityMs +=
      (targetLateralVel - s.lateralVelocityMs) *
      (1 - Math.exp(-lateralLambda * safeDt));
    s.lateralPositionM += s.lateralVelocityMs * safeDt;

    // Soft guardrail / airspace corridor boundary containment
    const activeHalfWidth = isAirborne ? ROAD_HALF_WIDTH_M + 0.8 : ROAD_HALF_WIDTH_M;
    if (s.lateralPositionM < -activeHalfWidth) {
      s.lateralPositionM = -activeHalfWidth;
      s.lateralVelocityMs = Math.max(0, s.lateralVelocityMs * -0.25);
      s.leanAngleDeg *= 0.5;
    } else if (s.lateralPositionM > activeHalfWidth) {
      s.lateralPositionM = activeHalfWidth;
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
    // For the 3 flying bikes, electronic anti-dive caps chassis load-transfer during high-G stops
    // so suspension dives smoothly without violent bottoming, rebound, or tire penetration.
    const suspAccelMs2 = isFlyingBike
      ? Math.max(-13.8, Math.min(18.5, this.smoothedLongAccel))
      : Math.max(-15.0, Math.min(20.0, this.smoothedLongAccel));
    const loadTransferN =
      (totalMassKg * suspAccelMs2 * comHeightM) / wheelbaseM;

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
    const suspSubSteps = 2;
    const suspSubDt = safeDt / suspSubSteps;
    for (let stepIdx = 0; stepIdx < suspSubSteps; stepIdx += 1) {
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
      this.frontSuspVel += (frontNetN / frontMassKg) * suspSubDt;
      s.frontSuspensionCompression += this.frontSuspVel * suspSubDt;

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
      this.rearSuspVel += (rearNetN / rearMassKg) * suspSubDt;
      s.rearSuspensionCompression += this.rearSuspVel * suspSubDt;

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
    if (isAirborne) {
      // Smooth aerodynamic climb/dive pitch during flight
      const climbPitchDeg = Math.max(
        -9,
        Math.min(11, s.verticalVelocityMs * 1.45),
      );
      const thrustPitchDeg = Math.max(
        -2.5,
        Math.min(2.8, realizedAccelMs2 * 0.055),
      );
      const targetFlightPitch =
        s.flightPhase === 'stabilizing' ? 0 : climbPitchDeg + thrustPitchDeg;
      s.pitchAngleDeg +=
        (targetFlightPitch - s.pitchAngleDeg) * (1 - Math.exp(-8.5 * safeDt));
      s.suspensionCompression = 0;
      s.frontSuspensionCompression *= Math.exp(-8 * safeDt);
      s.rearSuspensionCompression *= Math.exp(-8 * safeDt);
      s.frontWheelLiftM = s.altitudeM;
      s.frontGrounded = false;
      s.rearGrounded = false;
    } else {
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
    }

    return { shiftedUp, shiftedDown, flightPhaseChangedTo };
  }
}
