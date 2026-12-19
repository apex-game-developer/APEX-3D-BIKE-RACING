import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine } from '../audio/AudioEngine';
import { InputController } from '../controls/InputController';
import { getBikeLightingAudioConfig } from '../data/bikeLightingAudioConfig';
import {
  DEFAULT_BIKE_CUSTOMIZATION,
  getCareerMissionById,
} from '../data/careerDatabase';
import { DEFAULT_UPGRADES, getMotorcycleById } from '../data/motorcycleDatabase';
import { CityEnvironment } from '../environment/CityEnvironment';
import { MotorcycleModelManager } from '../models/MotorcycleModels';
import { RearViewMirrorRenderer } from '../models/RearViewMirrorSystem';
import { RiderModelManager } from '../models/RiderModels';
import { MotorcyclePhysics } from '../physics/MotorcyclePhysics';
import { PolicePursuitSystem } from '../police/PolicePursuitSystem';
import { TrafficSystem } from '../traffic/TrafficSystem';
import { PerformanceDiagnostics } from './PerformanceDiagnostics';
import {
  isDismountModeAllowed,
  type ActiveMissionProgress,
  type AppScreen,
  type BikeCustomization,
  type BikeUpgradeLevels,
  type CameraMode,
  type CareerMission,
  type ControlInputState,
  type EnvironmentId,
  type GameMode,
  type GameSettings,
  type GraphicsQuality,
  type HeadlightBeamMode,
  type LoadingStageEvent,
  type MotorcycleSpec,
  type PerformanceStatsSnapshot,
  type PoliceChaseChallenge,
  type PoliceChaseSnapshot,
  type ResolvedGraphicsTier,
  type RiderActionState,
  type ShowroomCameraAngle,
  type TelemetrySnapshot,
  type TimeOfDay,
  type TurnSignalMode,
  type WeatherMode,
} from '../types/game';

const ACTION_PHASE_DURATIONS: Record<RiderActionState, number> = {
  RIDING: 0,
  STOPPING: 0.16,
  PARKING: 0.42,
  SIDE_STAND_DEPLOYING: 0.68,
  DISMOUNTING: 1.55,
  STANDING: 0,
  APPROACHING_BIKE: 0.8,
  MOUNTING: 1.35,
  SIDE_STAND_RETRACTING: 0.58,
  ENGINE_STARTING: 0.78,
};

function smoothstep01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

const ZEROED_RIDER_LOCKED_INPUT: ControlInputState = {
  throttle: 0,
  brake: 0,
  steer: 0,
  nitrous: false,
  wheelie: false,
  horn: false,
  ascend: false,
  descend: false,
  flightToggleRequested: false,
  stabiliseRequested: false,
  landRequested: false,
  shiftUpRequested: false,
  shiftDownRequested: false,
  cameraToggleRequested: false,
  headlightToggleRequested: false,
  beamModeToggleRequested: false,
  indicatorLeftToggleRequested: false,
  indicatorRightToggleRequested: false,
  hazardToggleRequested: false,
  pauseRequested: false,
  mountToggleRequested: false,
};

// Pre-allocated scratch vectors for zero-GC render loop
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 1.4, -30);

const SPEED_STREAK_COUNT = 72;
const SPARK_COUNT = 44;

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface GameEngineCallbacks {
  onLoadingProgress?: (event: LoadingStageEvent) => void;
  onTelemetry?: (snapshot: TelemetrySnapshot) => void;
  onRunFinished?: (
    snapshot: TelemetrySnapshot,
    mode: GameMode,
    missionId?: string,
    missionSucceeded?: boolean,
    policeChallenge?: PoliceChaseChallenge,
  ) => void;
  onPauseToggle?: (paused: boolean) => void;
  onCameraModeChanged?: (mode: CameraMode) => void;
  onContextLost?: (lost: boolean) => void;
  onPerformanceStats?: (stats: PerformanceStatsSnapshot) => void;
  onGraphicsQualityResolved?: (tier: ResolvedGraphicsTier) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private orbitControls: OrbitControls;
  private envTexture: THREE.Texture | null = null;

  // Lighting rig (visibility invariants prevent WebGL program recompilation freezes)
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private showroomSpot: THREE.SpotLight;
  private showroomRimLightA: THREE.SpotLight;
  private showroomRimLightB: THREE.SpotLight;
  private showroomUnderFill: THREE.PointLight;
  private headlightSpot: THREE.SpotLight;

  // Modular subsystems
  public readonly environment: CityEnvironment;
  public readonly traffic: TrafficSystem;
  public readonly police: PolicePursuitSystem;
  public readonly motorcycleModels: MotorcycleModelManager;
  public readonly riderModels: RiderModelManager;
  private mirrorRenderer: RearViewMirrorRenderer;
  public readonly physics: MotorcyclePhysics;
  public readonly input: InputController;
  public readonly audio: AudioEngine;
  public readonly perfDiagnostics: PerformanceDiagnostics;

  // High-speed 3D motion streaks & titanium rear-tire speed sparks
  private speedLines!: THREE.LineSegments;
  private speedLinePositions!: Float32Array;
  private speedLineMat!: THREE.LineBasicMaterial;
  private sparkLines!: THREE.LineSegments;
  private sparkPositions!: Float32Array;
  private sparkVelocities!: Float32Array;
  private sparkMat!: THREE.LineBasicMaterial;

  // Runtime state
  private screen: AppScreen = 'loading';
  private gameMode: GameMode = 'free-ride';
  private activeMission: CareerMission | null = null;
  private activePoliceChallenge: PoliceChaseChallenge | null = null;
  private latestPoliceSnapshot: PoliceChaseSnapshot | null = null;
  private environmentId: EnvironmentId = 'metropolitan';
  private timeOfDay: TimeOfDay = 'sunset';
  private weather: WeatherMode = 'clear';
  private cameraMode: CameraMode = 'chase';
  private configuredQuality: GraphicsQuality = 'auto';
  private effectiveQuality: ResolvedGraphicsTier = 'high';
  private isLikelyMobileDevice = false;
  private headlightsOn = true;
  private beamMode: HeadlightBeamMode = 'low';
  private indicatorMode: TurnSignalMode = 'off';
  private indicatorBlinkTimer = 0;
  private indicatorBlinkOn = false;
  private hornActive = false;
  private activeBikeId: string;
  private activeSpec: MotorcycleSpec;
  private activeLiveryId: string;
  private activeCustomization: BikeCustomization = { ...DEFAULT_BIKE_CUSTOMIZATION };

  // Smooth Showroom camera angle preset interpolation
  private showroomCamGoalPos = new THREE.Vector3(2.55, 1.25, 2.75);
  private showroomCamGoalTarget = new THREE.Vector3(0, 0.58, 0);
  private showroomCamLerpTimer = 0;

  private isPaused = false;
  private isFinished = false;
  private disposed = false;
  private contextLost = false;
  private renderPaused = false;
  private pausedSettledRendered = false;
  private tabHidden = false;
  private loopRunning = false;
  private ownsAudio = true;
  private frameId = 0;
  private lastTimestamp = 0;
  private menuElapsed = 0;
  private menuWheelSpinRad = 0;
  private vibrationEnabled = true;

  // Smart Auto-Quality hysteresis & optional Performance Monitor telemetry
  private autoScaleWarmupTimer = 2.0;
  private autoScaleWindowSec = 0;
  private autoScaleWindowFrames = 0;
  private autoScaleLowWindows = 0;
  private autoScaleHighSec = 0;
  private autoScaleCooldownSec = 0;

  private performanceMonitorEnabled = false;
  private perfMonitorIntervalSec = 0;
  private perfMonitorFrames = 0;
  private perfAvgFps = 60;

  // Gameplay session metrics
  private sessionTimeSec = 0;
  private timeRemainingSec: number | null = null;
  private overtakeCount = 0;
  private nearMissCount = 0;
  private nearMissCombo = 0;
  private nearMissComboTimer = 0;
  private wheelieTimeSec = 0;
  private currentWheelieStreakSec = 0;
  private bestWheelieStreakSec = 0;
  private survivalStreakSec = 0;
  private bestSurvivalStreakSec = 0;
  private collisionCount = 0;
  private score = 0;
  private topSpeedReachedKmh = 0;
  private collisionWarning = false;
  private telemetryAccumulator = 0;
  private cameraShake = 0;

  // Rider disembark / parking / remount state machine (strictly Free Ride & Endless Highway)
  private riderActionState: RiderActionState = 'RIDING';
  private actionPhaseElapsed = 0;
  private actionTotalElapsed = 0;
  private standDeploy01 = 0;
  private parkedLeanFactor = 0;
  private parkingStartLeanDeg = 0;
  private parkingStartSteerDeg = 0;
  private parkingStartPitchDeg = 0;
  private hasActiveRidingInput = false;
  private standSoundPlayed = false;
  private engineStartCuePlayed = false;
  private stepCueStage = 0;

  private resizeSettleTimer: number | null = null;
  private containerResizeObserver: ResizeObserver | null = null;
  private lastViewportWidth = 0;
  private lastViewportHeight = 0;
  private lastViewportDpr = 0;

  constructor(
    container: HTMLElement,
    initialBikeId: string,
    initialLiveryId: string,
    initialUpgrades: BikeUpgradeLevels,
    initialSettings: GameSettings,
    initialCustomization: BikeCustomization = DEFAULT_BIKE_CUSTOMIZATION,
    callbacks: GameEngineCallbacks = {},
    options?: {
      sharedAudio?: AudioEngine;
      startRenderPaused?: boolean;
    },
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.renderPaused = Boolean(options?.startRenderPaused);
    this.ownsAudio = !options?.sharedAudio;
    this.activeBikeId = initialBikeId;
    this.activeSpec = getMotorcycleById(initialBikeId);
    this.activeLiveryId = initialLiveryId;
    this.activeCustomization = { ...DEFAULT_BIKE_CUSTOMIZATION, ...initialCustomization };
    this.environmentId = initialSettings.environmentId ?? 'metropolitan';
    this.timeOfDay = initialSettings.timeOfDay ?? 'sunset';
    this.weather = initialSettings.weather ?? 'clear';
    this.cameraMode = initialSettings.cameraMode ?? 'chase';
    this.performanceMonitorEnabled = Boolean(initialSettings.showPerformanceMonitor);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.isLikelyMobileDevice =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent ?? ''));

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    const initialTargetDpr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(initialTargetDpr);
    this.lastViewportWidth = width;
    this.lastViewportHeight = height;
    this.lastViewportDpr = initialTargetDpr;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // Create background and fog instances once and mutate in-place to avoid Three.js fog program invalidation
    this.scene.background = new THREE.Color(0x0b1120);
    this.scene.fog = new THREE.FogExp2(0x0b1120, 0.0014);
    this.perfDiagnostics = new PerformanceDiagnostics();

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.14, 820);
    this.camera.position.set(5.2, 3.6, 12);
    this.camera.lookAt(0, 1.4, -30);

    // OrbitControls strictly active in Showroom Pavilion
    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.enabled = false;
    this.orbitControls.enablePan = false;
    this.orbitControls.enableDamping = !this.isSoftwareGl;
    this.orbitControls.dampingFactor = 0.06;
    this.orbitControls.minDistance = 1.85;
    this.orbitControls.maxDistance = 6.4;
    this.orbitControls.minPolarAngle = 0.25;
    this.orbitControls.maxPolarAngle = Math.PI * 0.48;
    this.orbitControls.target.set(0, 0.58, 0);
    // Cancel camera preset glide as soon as user manually drags OrbitControls
    this.orbitControls.addEventListener('start', () => {
      this.showroomCamLerpTimer = 0;
    });

    // Balanced 3-point + atmospheric lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x5c78a8, 0x1a1621, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffb38a, 2.1);
    this.keyLight.position.set(-65, 42, -90);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 220;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 28;
    this.keyLight.shadow.camera.bottom = -28;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7cb8ff, 0.95);
    this.rimLight.position.set(22, 16, 28);
    this.scene.add(this.rimLight);

    // Showroom + persistent headlight lights stay `.visible = true` permanently and modulate
    // `.intensity` (plus `shadow.autoUpdate` for showroomSpot) so Three.js WebGLPrograms
    // light counts remain invariant across menus, garage, and headlight toggles.
    this.showroomSpot = new THREE.SpotLight(
      0xfff5e8,
      0,
      24,
      Math.PI / 4,
      0.58,
      1.2,
    );
    this.showroomSpot.position.set(4.5, 6.0, 4.5);
    this.showroomSpot.target.position.set(0, 0.55, 0);
    this.showroomSpot.castShadow = !this.isSoftwareGl;
    this.showroomSpot.shadow.mapSize.set(1024, 1024);
    this.showroomSpot.shadow.camera.near = 1.5;
    this.showroomSpot.shadow.camera.far = 16;
    this.showroomSpot.shadow.bias = -0.0004;
    this.showroomSpot.shadow.autoUpdate = false;
    this.showroomSpot.visible = true;
    this.scene.add(this.showroomSpot);
    this.scene.add(this.showroomSpot.target);

    this.showroomRimLightA = new THREE.SpotLight(
      0x38bdf8,
      0,
      18,
      Math.PI / 3.4,
      0.7,
      1.2,
    );
    this.showroomRimLightA.position.set(-4.1, 2.75, 3.65);
    this.showroomRimLightA.target.position.set(0, 0.56, 0);
    this.showroomRimLightA.visible = true;
    this.scene.add(this.showroomRimLightA);
    this.scene.add(this.showroomRimLightA.target);

    this.showroomRimLightB = new THREE.SpotLight(
      0x93c5fd,
      0,
      18,
      Math.PI / 3.4,
      0.72,
      1.2,
    );
    this.showroomRimLightB.position.set(4.3, 2.5, -2.9);
    this.showroomRimLightB.target.position.set(0, 0.58, 0);
    this.showroomRimLightB.visible = true;
    this.scene.add(this.showroomRimLightB);
    this.scene.add(this.showroomRimLightB.target);

    this.showroomUnderFill = new THREE.PointLight(0x38bdf8, 0, 4.6, 1.6);
    this.showroomUnderFill.position.set(0, 0.24, 0);
    this.showroomUnderFill.visible = true;
    this.scene.add(this.showroomUnderFill);

    this.headlightSpot = new THREE.SpotLight(
      0xe8f4ff,
      0,
      140,
      Math.PI / 5.5,
      0.65,
      1.25,
    );
    this.headlightSpot.castShadow = false;
    this.headlightSpot.position.set(0, 0.72, -1.0);
    this.headlightSpot.target.position.set(0, 0.1, -18);
    this.headlightSpot.visible = true;
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightSpot.target);

    // Instantiate modular subsystems
    const maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.environment = new CityEnvironment(maxAnisotropy);
    this.traffic = new TrafficSystem(24);
    this.police = new PolicePursuitSystem();
    this.motorcycleModels = new MotorcycleModelManager();
    this.mirrorRenderer = new RearViewMirrorRenderer(
      this.effectiveQuality,
      this.isSoftwareGl,
      this.renderer,
    );
    this.motorcycleModels.setMirrorGlassMaterials(
      this.mirrorRenderer.getGlassMaterials(),
    );
    this.riderModels = new RiderModelManager();

    const spec = getMotorcycleById(initialBikeId);
    this.physics = new MotorcyclePhysics(spec, initialUpgrades);
    this.physics.configure(spec, initialUpgrades, initialSettings.autoTransmission);
    this.physics.setControlSensitivity(initialSettings.controlSensitivity ?? 1.0);
    this.vibrationEnabled = initialSettings.vibrationEnabled ?? true;
    this.physics.setSurfaceWetness(
      this.weather === 'rain' || this.weather === 'wet',
    );

    this.input = new InputController();
    this.audio = options?.sharedAudio ?? new AudioEngine();
    this.audio.setSettings(initialSettings);
    this.audio.setEngineProfile(spec.enginePitchProfile ?? spec.design.engineLayout);
    this.audio.setBikeHornConfig(getBikeLightingAudioConfig(spec).horn);
    this.audio.armAutoplayUnlock();

    this.scene.add(this.environment.highwayGroup);
    this.scene.add(this.environment.showroomGroup);
    this.scene.add(this.traffic.group);
    this.scene.add(this.police.group);

    this.initMotionEffects();
    this.applyGraphicsQuality(initialSettings.graphicsQuality ?? 'auto');

    this.environment.applyAtmosphere(
      this.timeOfDay,
      this.scene,
      this.keyLight,
      this.hemiLight,
      this.environmentId,
      this.weather,
    );
    this.traffic.setNightLighting(this.isDarkOrFogEnvironment());

    if (typeof ResizeObserver !== 'undefined') {
      this.containerResizeObserver = new ResizeObserver(this.handleResize);
      this.containerResizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleOrientationResize, {
      passive: true,
    });
    document.addEventListener('fullscreenchange', this.handleOrientationResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.visualViewport?.addEventListener('resize', this.handleResize, {
      passive: true,
    });
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost,
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );
  }

  private initMotionEffects(): void {
    // 1. Peripheral 3D high-speed wind streaks (zero-GC pre-allocated)
    this.speedLinePositions = new Float32Array(SPEED_STREAK_COUNT * 2 * 3);
    for (let i = 0; i < SPEED_STREAK_COUNT; i += 1) {
      this.resetSpeedStreak(i, 0);
    }
    const speedGeo = new THREE.BufferGeometry();
    speedGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.speedLinePositions, 3),
    );
    this.speedLineMat = new THREE.LineBasicMaterial({
      color: 0xe2f1ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.speedLines = new THREE.LineSegments(speedGeo, this.speedLineMat);
    this.speedLines.visible = false;
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);

    // 2. Titanium rear-tire high-speed spark particles
    this.sparkPositions = new Float32Array(SPARK_COUNT * 2 * 3);
    this.sparkVelocities = new Float32Array(SPARK_COUNT * 3);
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      this.resetSpark(i, 0);
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.sparkPositions, 3),
    );
    this.sparkMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkLines = new THREE.LineSegments(sparkGeo, this.sparkMat);
    this.sparkLines.visible = false;
    this.sparkLines.frustumCulled = false;
    this.scene.add(this.sparkLines);
  }

  private resetSpeedStreak(index: number, lateralX: number): void {
    const idx = index * 6;
    const angle = Math.random() * Math.PI * 2;
    const radius = 3.2 + Math.random() * 6.5;
    const x = lateralX + Math.cos(angle) * radius;
    const y = Math.max(0.45, 2.2 + Math.sin(angle) * radius * 0.55);
    const z = -10 - Math.random() * 48;
    this.speedLinePositions[idx] = x;
    this.speedLinePositions[idx + 1] = y;
    this.speedLinePositions[idx + 2] = z;
    this.speedLinePositions[idx + 3] = x;
    this.speedLinePositions[idx + 4] = y;
    this.speedLinePositions[idx + 5] = z + 2.4;
  }

  private resetSpark(index: number, lateralX: number): void {
    const idx = index * 6;
    const vIdx = index * 3;
    const sx = lateralX + (Math.random() - 0.5) * 0.25;
    const sy = 0.08 + Math.random() * 0.14;
    const sz = 0.72 + Math.random() * 0.2;
    this.sparkPositions[idx] = sx;
    this.sparkPositions[idx + 1] = sy;
    this.sparkPositions[idx + 2] = sz;
    this.sparkPositions[idx + 3] = sx;
    this.sparkPositions[idx + 4] = sy;
    this.sparkPositions[idx + 5] = sz + 0.15;

    this.sparkVelocities[vIdx] = (Math.random() - 0.5) * 3.4;
    this.sparkVelocities[vIdx + 1] = 1.4 + Math.random() * 2.8;
    this.sparkVelocities[vIdx + 2] = 6 + Math.random() * 9;
  }

  private updateMotionEffects(
    dt: number,
    speedMs: number,
    speedKmh: number,
    lateralX: number,
    nitrousActive: boolean,
    altitudeM = 0,
  ): void {
    const streakAlpha = THREE.MathUtils.clamp(
      (speedKmh - 185) / 150 + (nitrousActive ? 0.35 : 0),
      0,
      0.55,
    );
    this.speedLines.visible = streakAlpha > 0.03;
    this.speedLines.position.y = altitudeM;
    if (this.speedLines.visible) {
      this.speedLineMat.opacity = streakAlpha;
      this.speedLineMat.color.setHex(nitrousActive ? 0x38bdf8 : 0xe2f1ff);
      const streakLen = 1.8 + Math.min(7.5, speedMs * 0.055);
      const pos = this.speedLinePositions;
      for (let i = 0; i < SPEED_STREAK_COUNT; i += 1) {
        const idx = i * 6;
        pos[idx + 2] += speedMs * 1.45 * dt;
        pos[idx + 5] = pos[idx + 2] + streakLen;
        if (pos[idx + 2] > 8) {
          this.resetSpeedStreak(i, lateralX);
        }
      }
      (
        this.speedLines.geometry.attributes.position as THREE.BufferAttribute
      ).needsUpdate = true;
    }

    // Sparks active when visualFx === 'sparks' at high speed (>195 km/h) or briefly after impact
    const showSparks =
      (this.activeCustomization.visualFx === 'sparks' && speedKmh > 195) ||
      this.cameraShake > 0.15;
    this.sparkLines.visible = showSparks;
    if (showSparks) {
      const pos = this.sparkPositions;
      const vel = this.sparkVelocities;
      for (let i = 0; i < SPARK_COUNT; i += 1) {
        const idx = i * 6;
        const vIdx = i * 3;
        vel[vIdx + 1] -= 11.5 * dt;
        const nx = pos[idx] + vel[vIdx] * dt;
        const ny = pos[idx + 1] + vel[vIdx + 1] * dt;
        const nz = pos[idx + 2] + (vel[vIdx + 2] + speedMs * 0.12) * dt;

        if (ny < 0.03 || nz > 4.2) {
          this.resetSpark(i, lateralX);
        } else {
          pos[idx + 3] = pos[idx];
          pos[idx + 4] = pos[idx + 1];
          pos[idx + 5] = pos[idx + 2];
          pos[idx] = nx;
          pos[idx + 1] = ny;
          pos[idx + 2] = nz;
        }
      }
      (
        this.sparkLines.geometry.attributes.position as THREE.BufferAttribute
      ).needsUpdate = true;
    }
  }

  public async initialize(): Promise<void> {
    const emit = (
      progress: number,
      stageLabel: string,
      detail: string,
      ready = false,
    ) => {
      this.callbacks.onLoadingProgress?.({ progress, stageLabel, detail, ready });
    };

    const yieldIdle = (minDelayMs = 28) =>
      new Promise<void>((resolve) => {
        const win = window as unknown as {
          requestIdleCallback?: (
            cb: () => void,
            opts?: { timeout: number },
          ) => number;
        };
        if (typeof win.requestIdleCallback === 'function') {
          win.requestIdleCallback(
            () => {
              window.setTimeout(resolve, minDelayMs);
            },
            { timeout: 120 },
          );
        } else {
          window.setTimeout(resolve, Math.max(32, minDelayMs));
        }
      });

    emit(
      24,
      'Initializing WebGL Renderer',
      'Calibrating ACES Filmic tone mapping and PBR reflections',
    );
    await yieldIdle(24);
    if (this.disposed) return;

    emit(
      48,
      'Synthesizing Studio Reflections',
      'Building procedural RoomEnvironment PMREM lighting map',
    );
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();
    await yieldIdle(36);
    if (this.disposed) return;

    emit(
      72,
      'Constructing 7 Global Racing Corridors',
      'Loading Metropolitan, Neon Night, Alpine, Desert, Coastal, Rain & Futuristic worlds',
    );
    this.environment.setStageMode('highway');
    this.traffic.setVisible(true);
    await yieldIdle(36);
    if (this.disposed) return;

    emit(
      90,
      'Assembling Superbike, IK Rider & Traffic AI',
      'Pre-warming WebGL pipelines asynchronously',
    );
    // Pre-mount initial superbike + articulated rider so all PBR shaders compile asynchronously during load
    const initLivery =
      this.activeSpec.liveries.find((l) => l.id === this.activeLiveryId) ??
      this.activeSpec.liveries[0];
    const prewarmRig = this.motorcycleModels.mountMotorcycleRig(
      this.scene,
      this.activeSpec,
      initLivery,
      'racing',
      this.activeCustomization,
    );
    const prewarmSuitHex =
      this.activeCustomization.riderSuitColorHex ||
      this.activeCustomization.bodyColorHex ||
      initLivery.primaryHex;
    this.riderModels.mountToMotorcycle(prewarmRig, initLivery, prewarmSuitHex);
    this.motorcycleModels.syncExternalHeadlightSpot(
      this.headlightSpot,
      true,
      'low',
      this.isDarkOrFogEnvironment(),
      false,
    );

    this.input.attach();
    if (!this.isSoftwareGl) {
      const asyncRenderer = this.renderer as THREE.WebGLRenderer & {
        compileAsync?: (
          scene: THREE.Object3D,
          camera: THREE.Camera,
        ) => Promise<THREE.Object3D>;
      };
      if (typeof asyncRenderer.compileAsync === 'function') {
        try {
          await asyncRenderer.compileAsync(this.scene, this.camera);
        } catch {
          this.renderer.compile(this.scene, this.camera);
        }
      } else {
        this.renderer.compile(this.scene, this.camera);
      }
    }
    this.riderModels.unmount();
    await yieldIdle(24);
    if (this.disposed) return;

    emit(100, 'Engine Ready', 'Entering live highway telemetry feed', true);
    this.lastTimestamp = performance.now();
    if (!this.renderPaused) {
      this.startLoop();
    }
  }

  /**
   * Pauses or resumes the background 3D WebGL render loop cleanly so opaque
   * overlays (like the startup logo intro) experience zero GPU contention.
   */
  public setRenderPaused(paused: boolean): void {
    if (this.disposed) return;
    this.renderPaused = paused;
    if (paused) {
      this.loopRunning = false;
      window.cancelAnimationFrame(this.frameId);
      window.clearTimeout(this.frameId);
      this.frameId = 0;
    } else if (!this.loopRunning) {
      this.lastTimestamp = performance.now();
      this.startLoop();
    }
  }

  /**
   * Renders a single warmup frame (e.g. right before fading out the startup
   * overlay) so the initial Main Menu 3D showcase is immediately ready on GPU.
   */
  public renderWarmupFrame(): void {
    if (this.disposed || this.contextLost) return;
    this.update(0.016);
    this.renderer.render(this.scene, this.camera);
  }

  public setScreen(
    nextScreen: AppScreen,
    options?: {
      mode?: GameMode;
      missionId?: string;
      policeChallenge?: PoliceChaseChallenge;
      bikeId?: string;
      liveryId?: string;
      customization?: BikeCustomization;
      upgrades?: BikeUpgradeLevels;
      autoTransmission?: boolean;
      environmentId?: EnvironmentId;
      timeOfDay?: TimeOfDay;
      weather?: WeatherMode;
      deferMusic?: boolean;
    },
  ): void {
    const perfToken = this.perfDiagnostics.markActionStart(
      `setScreen:${nextScreen}`,
      this.renderer,
    );
    try {
      this.screen = nextScreen;
      this.pausedSettledRendered = false;
      this.autoScaleWarmupTimer = 2.0;
      this.autoScaleWindowSec = 0;
      this.autoScaleWindowFrames = 0;
      if (options?.bikeId) this.activeBikeId = options.bikeId;
      if (options?.liveryId) this.activeLiveryId = options.liveryId;
      if (options?.customization) {
        this.activeCustomization = {
          ...DEFAULT_BIKE_CUSTOMIZATION,
          ...options.customization,
        };
      }

      const mission =
        options?.mode === 'career' && options?.missionId
          ? getCareerMissionById(options.missionId) ?? null
          : null;
      this.activeMission = mission;

      const policeChallenge =
        options?.mode === 'police-chase' && options?.policeChallenge
          ? options.policeChallenge
          : null;
      this.activePoliceChallenge = policeChallenge;

      if (mission) {
        this.environmentId = mission.environmentId;
        this.timeOfDay = mission.timeOfDay;
        this.weather = mission.weather;
      } else if (policeChallenge) {
        this.environmentId = policeChallenge.environmentId;
        this.timeOfDay = policeChallenge.timeOfDay;
        this.weather = policeChallenge.weather;
      } else {
        if (options?.environmentId) this.environmentId = options.environmentId;
        if (options?.timeOfDay) this.timeOfDay = options.timeOfDay;
        if (options?.weather) this.weather = options.weather;
      }

      const spec = getMotorcycleById(this.activeBikeId);
      this.activeSpec = spec;
      const livery =
        spec.liveries.find((l) => l.id === this.activeLiveryId) ?? spec.liveries[0];

      if (options?.upgrades || nextScreen === 'racing') {
        this.physics.configure(
          spec,
          options?.upgrades ?? DEFAULT_UPGRADES,
          options?.autoTransmission ?? true,
        );
      }
      this.physics.setSurfaceWetness(
        this.weather === 'rain' || this.weather === 'wet',
      );
      this.audio.setEngineProfile(spec.enginePitchProfile ?? spec.design.engineLayout);
      this.audio.setBikeHornConfig(getBikeLightingAudioConfig(spec).horn);

      if (
        nextScreen === 'menu' ||
        nextScreen === 'modes' ||
        nextScreen === 'career' ||
        nextScreen === 'missions' ||
        nextScreen === 'police-chase'
      ) {
        this.orbitControls.enabled = false;
        this.environment.setStageMode('highway');
        this.environment.applyAtmosphere(
          this.timeOfDay,
          this.scene,
          this.keyLight,
          this.hemiLight,
          this.environmentId,
          this.weather,
        );
        this.traffic.setNightLighting(this.isDarkOrFogEnvironment());
        this.traffic.setDensityMultiplier(nextScreen === 'menu' ? 0.65 : 1.0);
        this.traffic.setVisible(true);
        this.police.stopChase();
        this.latestPoliceSnapshot = null;
        this.showroomSpot.intensity = 0;
        this.showroomSpot.shadow.autoUpdate = false;
        this.showroomRimLightA.intensity = 0;
        this.showroomRimLightB.intensity = 0;
        this.showroomUnderFill.intensity = 0;
        this.speedLines.visible = false;
        this.sparkLines.visible = false;
        this.riderModels.unmount();

        if (nextScreen === 'menu') {
          // Live 3D superbike showcase rolling smoothly down the center showcase lane
          this.motorcycleModels.mountMotorcycleRig(
            this.scene,
            spec,
            livery,
            'racing',
            this.activeCustomization,
          );
          this.headlightsOn = true;
          this.beamMode = this.isDarkOrFogEnvironment() ? 'high' : 'low';
          this.motorcycleModels.applyPhysicsTransform({
            lateralPositionM: 0,
            leanAngleDeg: 0,
            steerAngleDeg: 0,
            pitchAngleDeg: 0,
            wheelSpinRad: this.menuWheelSpinRad,
            frontWheelSpinRad: this.menuWheelSpinRad,
            rearWheelSpinRad: this.menuWheelSpinRad,
            suspensionCompression: 0,
            frontSuspensionCompression: 0,
            rearSuspensionCompression: 0,
          });
          this.motorcycleModels.updateVisualEffects({
            nitrousActive: false,
            nitrousCharge: 100,
            speedKmh: 58,
            rpm: Math.round(spec.redlineRpm * 0.42),
            maxRpm: spec.redlineRpm,
            gear: 2,
            maxGears: spec.gearRatios.length,
            isNeutral: false,
            engineRunning: true,
            isDarkOrRain: this.isDarkOrFogEnvironment(),
            elapsedSec: this.menuElapsed,
            headlightsOn: true,
            beamMode: this.beamMode,
            brakeIntensity: 0,
            indicatorMode: 'off',
            indicatorBlinkOn: false,
          });
          this.motorcycleModels.syncExternalHeadlightSpot(
            this.headlightSpot,
            true,
            this.beamMode,
            this.isDarkOrFogEnvironment(),
            false,
          );
          this.camera.fov = 44;
          this.camera.position.set(2.45, 1.14, -2.65);
          _currentLook.set(0.42, 0.44, 0.36);
          this.camera.lookAt(_currentLook);
        } else {
          // Hide showcase bike cleanly without disposing cached geometry/materials
          this.motorcycleModels.setActiveRigVisible(false);
          this.headlightSpot.intensity = 0;
          this.camera.fov = 60;
        }

        this.audio.setHornActive(false);
        this.audio.setPoliceSiren(false);
        this.audio.setEngineRunning(false);
        if (!options?.deferMusic) {
          this.audio.setMusicPlaying(true, 'menu');
        }
        this.hornActive = false;
        this.resetRiderActionState();
        this.isPaused = false;
        this.isFinished = false;
        this.camera.updateProjectionMatrix();
      } else if (nextScreen === 'showroom') {
        this.resetRiderActionState();
        this.environment.setStageMode('showroom');
        this.traffic.setVisible(false);
        this.police.stopChase();
        this.latestPoliceSnapshot = null;
        this.speedLines.visible = false;
        this.sparkLines.visible = false;
        this.audio.setPoliceSiren(false);
        this.audio.setEngineRunning(false);
        this.audio.setMusicPlaying(true, 'menu');
        this.isPaused = false;
        this.isFinished = false;

        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.setHex(0x070910);
        } else {
          this.scene.background = new THREE.Color(0x070910);
        }
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.setHex(0x070910);
          this.scene.fog.density = 0.02;
        } else {
          this.scene.fog = new THREE.FogExp2(0x070910, 0.02);
        }
        this.keyLight.position.set(7, 11, 8);
        this.hemiLight.color.setHex(0x9cb8e2);
        this.hemiLight.groundColor.setHex(0x161a24);
        this.hemiLight.intensity = 0.96;
        this.showroomSpot.shadow.autoUpdate = true;
        this.showroomSpot.shadow.needsUpdate = true;
        this.headlightSpot.intensity = 0;

        const accentHex = this.activeCustomization.bodyColorHex || livery.primaryHex;
        this.applyShowroomLightingTheme(spec.id, accentHex);
        this.riderModels.unmount();
        this.motorcycleModels.mountMotorcycleRig(
          this.environment.turntableGroup,
          spec,
          livery,
          'showroom',
          this.activeCustomization,
        );
        this.mirrorRenderer.invalidate();

        this.camera.fov = 38;
        this.camera.position.set(-2.55, 1.18, -2.55);
        this.orbitControls.target.set(0, 0.56, 0);
        this.orbitControls.enabled = true;
        this.orbitControls.update();
        this.camera.updateProjectionMatrix();
      } else if (nextScreen === 'racing') {
        this.orbitControls.enabled = false;
        this.gameMode = options?.mode ?? 'free-ride';
        this.environment.setStageMode('highway');
        this.environment.applyAtmosphere(
          this.timeOfDay,
          this.scene,
          this.keyLight,
          this.hemiLight,
          this.environmentId,
          this.weather,
        );

        // Configure dynamic traffic density per mode or career mission
        const trafficDensity = mission
          ? mission.trafficDensity
          : this.gameMode === 'traffic-challenge'
            ? 1.5
            : this.gameMode === 'highway-rush'
              ? 1.4
              : this.gameMode === 'championship'
                ? 1.32
                : this.gameMode === 'quick-race'
                  ? 1.2
                  : this.gameMode === 'police-chase'
                    ? 1.12
                    : this.gameMode === 'time-trial' ||
                        this.gameMode === 'endless-highway'
                      ? 1.1
                      : this.gameMode === 'wheelie-challenge'
                        ? 0.95
                        : 1.0;
        this.traffic.setNightLighting(this.isDarkOrFogEnvironment());
        this.traffic.setDensityMultiplier(trafficDensity);
        this.traffic.setVisible(true);
        this.traffic.resetForRun();
        this.showroomSpot.intensity = 0;
        this.showroomSpot.shadow.autoUpdate = false;
        this.showroomRimLightA.intensity = 0;
        this.showroomRimLightB.intensity = 0;
        this.showroomUnderFill.intensity = 0;

        // Auto-configure motorcycle headlights cleanly for night/fog/rain visibility
        this.headlightsOn = true;
        this.beamMode =
          this.timeOfDay === 'night' || this.weather === 'fog' ? 'high' : 'low';
        this.indicatorMode = 'off';
        this.indicatorBlinkTimer = 0;
        this.indicatorBlinkOn = false;
        this.hornActive = false;

        if (this.gameMode === 'police-chase' && policeChallenge) {
          this.police.startChase(policeChallenge);
          this.latestPoliceSnapshot = this.police.buildSnapshot(0, 0);
        } else {
          this.police.stopChase();
          this.latestPoliceSnapshot = null;
          this.audio.setPoliceSiren(false);
        }

        // Mount detailed 3D superbike + articulated 3D human rider with customizations
        const rig = this.motorcycleModels.mountMotorcycleRig(
          this.scene,
          spec,
          livery,
          'racing',
          this.activeCustomization,
        );
        this.mirrorRenderer.invalidate();
        const effectiveSuitHex =
          this.activeCustomization.riderSuitColorHex ||
          this.activeCustomization.bodyColorHex ||
          livery.primaryHex;
        this.riderModels.mountToMotorcycle(rig, livery, effectiveSuitHex);
        this.riderModels.setFirstPersonMode(this.cameraMode === 'first-person');

        this.physics.reset(true);
        this.resetRiderActionState();
        this.sessionTimeSec = 0;
        this.timeRemainingSec = mission
          ? mission.timeLimitSec
          : policeChallenge
            ? policeChallenge.timeLimitSec
            : this.gameMode === 'championship'
              ? 90
              : this.gameMode === 'quick-race'
                ? 70
                : this.gameMode === 'traffic-challenge'
                  ? 80
                  : this.gameMode === 'wheelie-challenge'
                    ? 75
                    : this.gameMode === 'time-trial'
                      ? 75
                      : null;
        this.overtakeCount = 0;
        this.nearMissCount = 0;
        this.nearMissCombo = 0;
        this.nearMissComboTimer = 0;
        this.wheelieTimeSec = 0;
        this.currentWheelieStreakSec = 0;
        this.bestWheelieStreakSec = 0;
        this.survivalStreakSec = 0;
        this.bestSurvivalStreakSec = 0;
        this.collisionCount = 0;
        this.score = 0;
        this.topSpeedReachedKmh = this.physics.state.speedKmh;
        this.collisionWarning = false;
        this.isPaused = false;
        this.isFinished = false;
        this.cameraShake = 0;

        const ps = this.physics.state;
        this.motorcycleModels.applyPhysicsTransform({
          lateralPositionM: ps.lateralPositionM,
          leanAngleDeg: ps.leanAngleDeg,
          steerAngleDeg: ps.steerAngleDeg,
          pitchAngleDeg: ps.pitchAngleDeg,
          wheelSpinRad: ps.wheelSpinRad,
          frontWheelSpinRad: ps.frontWheelSpinRad,
          rearWheelSpinRad: ps.rearWheelSpinRad,
          suspensionCompression: ps.suspensionCompression,
          frontSuspensionCompression: ps.frontSuspensionCompression,
          rearSuspensionCompression: ps.rearSuspensionCompression,
          standDeploy01: 0,
        });
        this.motorcycleModels.syncExternalHeadlightSpot(
          this.headlightSpot,
          this.headlightsOn,
          this.beamMode,
          this.isDarkOrFogEnvironment(),
          false,
        );
        this.riderModels.updatePosture(0.016, ps.speedKmh, ps.leanAngleDeg, 0, 0, 0);

        // Initialize camera cleanly based on current cameraMode
        this.snapCameraForRacing(ps.lateralPositionM);

        this.audio.ensureStarted();
        this.audio.setEngineRunning(true);
        this.audio.setMusicPlaying(true, 'race');
        this.emitTelemetryNow();
      }
    } finally {
      this.perfDiagnostics.markActionEnd(perfToken, this.renderer);
    }
  }

  private resetRiderActionState(): void {
    this.riderActionState = 'RIDING';
    this.actionPhaseElapsed = 0;
    this.actionTotalElapsed = 0;
    this.standDeploy01 = 0;
    this.parkedLeanFactor = 0;
    this.parkingStartLeanDeg = 0;
    this.parkingStartSteerDeg = 0;
    this.parkingStartPitchDeg = 0;
    this.hasActiveRidingInput = false;
    this.standSoundPlayed = false;
    this.engineStartCuePlayed = false;
    this.stepCueStage = 0;
  }

  private isBikeStableForDismount(): boolean {
    if (this.screen !== 'racing' || this.isPaused || this.isFinished) {
      return false;
    }
    if (!isDismountModeAllowed(this.gameMode)) {
      return false;
    }
    if (this.riderActionState !== 'RIDING') {
      return false;
    }
    const ps = this.physics.state;
    const isStopped = Math.abs(ps.speedMs) < 0.04 && Math.round(ps.speedKmh) === 0;
    const isUpright =
      Math.abs(ps.leanAngleDeg) < 2.8 &&
      Math.abs(ps.pitchAngleDeg) < 2.8 &&
      Math.abs(ps.lateralVelocityMs) < 0.16;
    const noWheelie = !ps.isWheelie && Math.abs(ps.wheelieAngleDeg) < 1.2;
    const isGrounded =
      !ps.flightActive &&
      ps.flightPhase === 'ground' &&
      ps.altitudeM <= 0.02 &&
      ps.flightDeploy01 <= 0.02;
    return isStopped && isUpright && noWheelie && isGrounded && !this.hasActiveRidingInput;
  }

  private shouldEngineAudioRun(): boolean {
    if (this.isPaused || this.isFinished) return false;
    if (this.riderActionState === 'RIDING' || this.riderActionState === 'STOPPING') {
      return true;
    }
    if (this.riderActionState === 'ENGINE_STARTING') {
      const dur = Math.max(0.01, ACTION_PHASE_DURATIONS.ENGINE_STARTING);
      return this.actionPhaseElapsed / dur >= 0.42;
    }
    return false;
  }

  public requestGetOffBike(): boolean {
    if (!this.isBikeStableForDismount()) {
      return false;
    }
    const ps = this.physics.state;
    ps.speedMs = 0;
    ps.speedKmh = 0;
    ps.lateralVelocityMs = 0;
    ps.frontWheelAngularVelRadS = 0;
    ps.rearWheelAngularVelRadS = 0;
    this.hornActive = false;
    this.audio.setHornActive(false);
    this.input.resetTouch();

    this.parkingStartLeanDeg = ps.leanAngleDeg;
    this.parkingStartSteerDeg = ps.steerAngleDeg;
    this.parkingStartPitchDeg = ps.pitchAngleDeg;
    this.standDeploy01 = 0;
    this.parkedLeanFactor = 0;
    this.actionPhaseElapsed = 0;
    this.actionTotalElapsed = 0;
    this.standSoundPlayed = false;
    this.engineStartCuePlayed = false;
    this.stepCueStage = 0;

    const needsSettle =
      Math.abs(ps.leanAngleDeg) > 0.25 ||
      Math.abs(ps.steerAngleDeg) > 0.6 ||
      Math.abs(ps.pitchAngleDeg) > 0.25;
    this.riderActionState = needsSettle ? 'STOPPING' : 'PARKING';
    if (!needsSettle) {
      this.audio.setEngineRunning(false);
    }
    this.audio.playUiClick('select');
    this.triggerHaptic(10);
    this.emitTelemetryNow();
    return true;
  }

  public requestGetOnBike(): boolean {
    if (this.screen !== 'racing' || this.isPaused || this.isFinished) {
      return false;
    }
    if (!isDismountModeAllowed(this.gameMode)) {
      return false;
    }
    if (this.riderActionState !== 'STANDING') {
      return false;
    }
    this.input.resetTouch();
    this.riderActionState = 'APPROACHING_BIKE';
    this.actionPhaseElapsed = 0;
    this.standSoundPlayed = false;
    this.engineStartCuePlayed = false;
    this.stepCueStage = 0;
    this.audio.playUiClick('select');
    this.triggerHaptic(10);
    this.emitTelemetryNow();
    return true;
  }

  private snapCameraForRacing(lateralX: number): void {
    if (this.cameraMode === 'first-person') {
      this.camera.fov = 68;
      this.camera.position.set(lateralX, 1.18, -0.04);
      _currentLook.set(lateralX, 0.96, -24);
    } else if (this.cameraMode === 'front') {
      this.camera.fov = 52;
      this.camera.position.set(lateralX, 1.02, -3.25);
      _currentLook.set(lateralX, 0.78, 0.35);
    } else if (this.cameraMode === 'side') {
      this.camera.fov = 52;
      this.camera.position.set(lateralX + 3.45, 1.12, 0.45);
      _currentLook.set(lateralX, 0.76, -0.35);
    } else {
      this.camera.fov = this.cameraMode === 'low-chase' ? 60 : 56;
      this.camera.position.set(
        lateralX,
        this.cameraMode === 'low-chase' ? 1.24 : 1.48,
        this.cameraMode === 'low-chase' ? 3.25 : 3.55,
      );
      _currentLook.set(lateralX, 0.48, -12.0);
    }
    this.camera.lookAt(_currentLook);
    this.camera.updateProjectionMatrix();
  }

  public updateShowroomPreview(
    bikeId: string,
    liveryId: string,
    customization?: BikeCustomization,
  ): void {
    const perfToken = this.perfDiagnostics.markActionStart(
      `showroomPreview:${bikeId}`,
      this.renderer,
    );
    try {
      this.activeBikeId = bikeId;
      this.activeLiveryId = liveryId;
      if (customization) {
        this.activeCustomization = { ...DEFAULT_BIKE_CUSTOMIZATION, ...customization };
      }
      const spec = getMotorcycleById(bikeId);
      this.activeSpec = spec;
      const livery =
        spec.liveries.find((l) => l.id === liveryId) ?? spec.liveries[0];

      const accentHex = this.activeCustomization.bodyColorHex || livery.primaryHex;
      this.applyShowroomLightingTheme(spec.id, accentHex);
      this.audio.setEngineProfile(spec.enginePitchProfile ?? spec.design.engineLayout);
      this.audio.setBikeHornConfig(getBikeLightingAudioConfig(spec).horn);

      if (this.screen === 'showroom') {
        const currentRig = this.motorcycleModels.getActiveRig();
        if (currentRig && currentRig.spec.id === spec.id) {
          const updatedInPlace = this.motorcycleModels.updateAppearance(
            livery,
            this.activeCustomization,
          );
          if (!updatedInPlace) {
            this.motorcycleModels.mountMotorcycleRig(
              this.environment.turntableGroup,
              spec,
              livery,
              'showroom',
              this.activeCustomization,
            );
          }
          this.mirrorRenderer.invalidate();
        } else {
          this.motorcycleModels.mountMotorcycleRig(
            this.environment.turntableGroup,
            spec,
            livery,
            'showroom',
            this.activeCustomization,
          );
          this.mirrorRenderer.invalidate();
        }
      }
    } finally {
      this.perfDiagnostics.markActionEnd(perfToken, this.renderer);
    }
  }

  private isDarkOrFogEnvironment(): boolean {
    return (
      this.timeOfDay === 'night' ||
      this.timeOfDay === 'sunset' ||
      this.weather === 'rain' ||
      this.weather === 'fog'
    );
  }

  private getEffectivePixelRatio(): number {
    if (this.isSoftwareGl || this.effectiveQuality === 'low') return 1;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (this.effectiveQuality === 'medium') return Math.min(dpr, 1.25);
    if (this.effectiveQuality === 'ultra') return Math.min(dpr, 2.0);
    return Math.min(dpr, 1.75);
  }

  private pickInitialAutoTier(): ResolvedGraphicsTier {
    if (this.isSoftwareGl) return 'low';
    const nav = (typeof navigator !== 'undefined' ? navigator : undefined) as
      | (Navigator & { deviceMemory?: number })
      | undefined;
    const mem = nav?.deviceMemory;
    const cores = nav?.hardwareConcurrency;

    if ((typeof mem === 'number' && mem <= 2) || (typeof cores === 'number' && cores <= 2)) {
      return 'low';
    }
    if (this.isLikelyMobileDevice) {
      if (typeof mem === 'number' && mem <= 4) return 'medium';
      if (typeof cores === 'number' && cores <= 4) return 'medium';
      return 'medium';
    }
    if (typeof cores === 'number' && cores <= 4) {
      return 'medium';
    }
    return 'high';
  }

  public getEffectiveGraphicsTier(): ResolvedGraphicsTier {
    return this.effectiveQuality;
  }

  public setPerformanceMonitorEnabled(enabled: boolean): void {
    this.performanceMonitorEnabled = enabled;
    this.perfMonitorIntervalSec = 0;
    this.perfMonitorFrames = 0;
    this.perfAvgFps = 60;
    if (enabled && !this.disposed) {
      this.emitPerformanceStatsNow(0.016);
    }
  }

  private triggerHaptic(pattern: number | number[]): void {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore if browser blocks vibration prior to user gesture
      }
    }
  }

  private applyShowroomLightingTheme(bikeId: string, fallbackHex: string): void {
    if (bikeId === 'apex-phantom-x600') {
      this.environment.setShowroomAccentColor('#0EA5E9', '#7DD3FC');
      this.showroomSpot.color.set('#ECF5FF');
      this.showroomSpot.intensity = 54;
      this.showroomRimLightA.color.set('#0EA5E9');
      this.showroomRimLightA.intensity = 42;
      this.showroomRimLightB.color.set('#93C5FD');
      this.showroomRimLightB.intensity = 30;
      this.showroomUnderFill.color.set('#0EA5E9');
      this.showroomUnderFill.intensity = 2.6;
      this.keyLight.color.set('#E6F1FF');
      this.keyLight.intensity = 1.65;
    } else if (bikeId === 'titan-aero-x800') {
      this.environment.setShowroomAccentColor('#FF2442', '#DCE6F5');
      this.showroomSpot.color.set('#F5F8FF');
      this.showroomSpot.intensity = 56;
      this.showroomRimLightA.color.set('#FF2442');
      this.showroomRimLightA.intensity = 44;
      this.showroomRimLightB.color.set('#E2E8F0');
      this.showroomRimLightB.intensity = 34;
      this.showroomUnderFill.color.set('#FF2442');
      this.showroomUnderFill.intensity = 2.5;
      this.keyLight.color.set('#EEF4FC');
      this.keyLight.intensity = 1.72;
    } else if (bikeId === 'kestrel-omega-x1000') {
      this.environment.setShowroomAccentColor('#A855F7', '#F6C84C');
      this.showroomSpot.color.set('#FFF2D4');
      this.showroomSpot.intensity = 60;
      this.showroomRimLightA.color.set('#F6C84C');
      this.showroomRimLightA.intensity = 48;
      this.showroomRimLightB.color.set('#A855F7');
      this.showroomRimLightB.intensity = 46;
      this.showroomUnderFill.color.set('#A855F7');
      this.showroomUnderFill.intensity = 3.1;
      this.keyLight.color.set('#FFECC4');
      this.keyLight.intensity = 1.78;
    } else {
      this.environment.setShowroomAccentColor(fallbackHex, '#93C5FD');
      this.showroomSpot.color.set('#FFF5E8');
      this.showroomSpot.intensity = 48;
      this.showroomRimLightA.color.set(fallbackHex);
      this.showroomRimLightA.intensity = 28;
      this.showroomRimLightB.color.set('#93C5FD');
      this.showroomRimLightB.intensity = 22;
      this.showroomUnderFill.color.set(fallbackHex);
      this.showroomUnderFill.intensity = 1.6;
      this.keyLight.color.set('#FFF2E2');
      this.keyLight.intensity = 1.85;
    }
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    const perfToken = this.perfDiagnostics.markActionStart(
      `applyQuality:${quality}`,
      this.renderer,
    );
    try {
      this.configuredQuality = quality;
      this.autoScaleLowWindows = 0;
      this.autoScaleHighSec = 0;
      this.autoScaleCooldownSec = 0;
      this.autoScaleWarmupTimer = 2.0;

      const resolvedTier: ResolvedGraphicsTier =
        quality === 'auto' ? this.pickInitialAutoTier() : quality;
      this.applyResolvedQualityTier(resolvedTier);
    } finally {
      this.perfDiagnostics.markActionEnd(perfToken, this.renderer);
    }
  }

  private applyResolvedQualityTier(tier: ResolvedGraphicsTier): void {
    this.effectiveQuality = tier;
    this.pausedSettledRendered = false;

    const targetDpr = this.getEffectivePixelRatio();
    this.renderer.setPixelRatio(targetDpr);
    this.lastViewportDpr = targetDpr;

    if (tier === 'low') {
      this.renderer.shadowMap.enabled = false;
      this.keyLight.castShadow = false;
      this.showroomSpot.castShadow = false;
      this.traffic.setShadowsEnabled(false);
      this.traffic.setMaxActiveCap(12);
      this.environment.setDetailLevel('low');
      this.environment.setRainParticleScale(0.3);
      this.motorcycleModels.setLowQualityLighting(true);
    } else if (tier === 'medium') {
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.keyLight.castShadow = !this.isSoftwareGl;
      this.showroomSpot.castShadow = !this.isSoftwareGl;
      if (!this.isSoftwareGl && this.keyLight.shadow.mapSize.width !== 512) {
        this.keyLight.shadow.mapSize.set(512, 512);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
      this.traffic.setShadowsEnabled(!this.isSoftwareGl);
      this.traffic.setMaxActiveCap(16);
      this.environment.setDetailLevel('medium');
      this.environment.setRainParticleScale(0.65);
      this.motorcycleModels.setLowQualityLighting(false);
    } else if (tier === 'ultra') {
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.keyLight.castShadow = !this.isSoftwareGl;
      this.showroomSpot.castShadow = !this.isSoftwareGl;
      if (!this.isSoftwareGl && this.keyLight.shadow.mapSize.width !== 2048) {
        this.keyLight.shadow.mapSize.set(2048, 2048);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
      this.traffic.setShadowsEnabled(!this.isSoftwareGl);
      this.traffic.setMaxActiveCap(26);
      this.environment.setDetailLevel('ultra');
      this.environment.setRainParticleScale(1.0);
      this.motorcycleModels.setLowQualityLighting(false);
    } else {
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.keyLight.castShadow = !this.isSoftwareGl;
      this.showroomSpot.castShadow = !this.isSoftwareGl;
      if (!this.isSoftwareGl && this.keyLight.shadow.mapSize.width !== 1024) {
        this.keyLight.shadow.mapSize.set(1024, 1024);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
      this.traffic.setShadowsEnabled(!this.isSoftwareGl);
      this.traffic.setMaxActiveCap(22);
      this.environment.setDetailLevel('high');
      this.environment.setRainParticleScale(1.0);
      this.motorcycleModels.setLowQualityLighting(false);
    }

    this.mirrorRenderer.setQualityTier(tier, this.isSoftwareGl);
    this.callbacks.onGraphicsQualityResolved?.(tier);
  }

  public setShowroomCameraAngle(angle: ShowroomCameraAngle): void {
    if (this.screen !== 'showroom') return;
    if (angle === 'front') {
      this.showroomCamGoalPos.set(0.35, 1.02, -3.1);
      this.showroomCamGoalTarget.set(0, 0.62, -0.1);
    } else if (angle === 'side') {
      this.showroomCamGoalPos.set(3.45, 0.96, 0.08);
      this.showroomCamGoalTarget.set(0, 0.6, 0);
    } else if (angle === 'rear') {
      this.showroomCamGoalPos.set(-0.55, 1.06, 3.15);
      this.showroomCamGoalTarget.set(0, 0.62, 0.1);
    } else if (angle === 'cockpit') {
      this.showroomCamGoalPos.set(0.24, 1.32, 0.52);
      this.showroomCamGoalTarget.set(-0.02, 0.92, -0.48);
    } else {
      // 'hero' front-left 3/4 showcase view framing nose optics, fairing branding, and custom side stand
      this.showroomCamGoalPos.set(-2.55, 1.18, -2.55);
      this.showroomCamGoalTarget.set(0, 0.56, 0);
    }
    this.showroomCamLerpTimer = 0.85;
  }

  public toggleHeadlights(): boolean {
    const perfToken = this.perfDiagnostics.markActionStart(
      'toggleHeadlights',
      this.renderer,
    );
    try {
      this.headlightsOn = !this.headlightsOn;
      this.pausedSettledRendered = false;
      if (this.screen === 'racing') {
        const ps = this.physics.state;
        const spec = this.activeSpec;
        const engineOn = this.shouldEngineAudioRun();
        this.motorcycleModels.updateVisualEffects({
          nitrousActive: ps.nitrousActive,
          nitrousCharge: ps.nitrousCharge,
          speedKmh: ps.speedKmh,
          rpm: ps.rpm,
          maxRpm: spec.redlineRpm,
          gear: ps.gear,
          maxGears: spec.gearRatios.length,
          isNeutral:
            this.riderActionState !== 'RIDING'
              ? !engineOn || ps.speedKmh < 0.5
              : ps.gear === 1 && ps.speedKmh < 0.5 && !ps.nitrousActive,
          engineRunning: engineOn,
          isDarkOrRain: this.isDarkOrFogEnvironment(),
          elapsedSec: this.sessionTimeSec,
          headlightsOn: this.headlightsOn,
          beamMode: this.beamMode,
          brakeIntensity: ps.brakeIntensity,
          indicatorMode: this.indicatorMode,
          indicatorBlinkOn: this.indicatorBlinkOn,
          flightActive: ps.flightActive,
          flightDeploy01: ps.flightDeploy01,
          flightPhase: ps.flightPhase,
          altitudeM: ps.altitudeM,
        });
      }
      this.motorcycleModels.syncExternalHeadlightSpot(
        this.headlightSpot,
        this.headlightsOn,
        this.beamMode,
        this.isDarkOrFogEnvironment(),
        this.screen === 'showroom',
      );
      this.audio.playUiClick('select');
      this.emitTelemetryNow();
      return this.headlightsOn;
    } finally {
      this.perfDiagnostics.markActionEnd(perfToken, this.renderer);
    }
  }

  public toggleBeamMode(): HeadlightBeamMode {
    const perfToken = this.perfDiagnostics.markActionStart(
      'toggleBeamMode',
      this.renderer,
    );
    try {
      if (!this.headlightsOn) {
        this.headlightsOn = true;
        this.beamMode = 'low';
      } else {
        this.beamMode = this.beamMode === 'low' ? 'high' : 'low';
      }
      this.pausedSettledRendered = false;
      if (this.screen === 'racing') {
        const ps = this.physics.state;
        const spec = this.activeSpec;
        const engineOn = this.shouldEngineAudioRun();
        this.motorcycleModels.updateVisualEffects({
          nitrousActive: ps.nitrousActive,
          nitrousCharge: ps.nitrousCharge,
          speedKmh: ps.speedKmh,
          rpm: ps.rpm,
          maxRpm: spec.redlineRpm,
          gear: ps.gear,
          maxGears: spec.gearRatios.length,
          isNeutral:
            this.riderActionState !== 'RIDING'
              ? !engineOn || ps.speedKmh < 0.5
              : ps.gear === 1 && ps.speedKmh < 0.5 && !ps.nitrousActive,
          engineRunning: engineOn,
          isDarkOrRain: this.isDarkOrFogEnvironment(),
          elapsedSec: this.sessionTimeSec,
          headlightsOn: this.headlightsOn,
          beamMode: this.beamMode,
          brakeIntensity: ps.brakeIntensity,
          indicatorMode: this.indicatorMode,
          indicatorBlinkOn: this.indicatorBlinkOn,
          flightActive: ps.flightActive,
          flightDeploy01: ps.flightDeploy01,
          flightPhase: ps.flightPhase,
          altitudeM: ps.altitudeM,
        });
      }
      this.motorcycleModels.syncExternalHeadlightSpot(
        this.headlightSpot,
        this.headlightsOn,
        this.beamMode,
        this.isDarkOrFogEnvironment(),
        this.screen === 'showroom',
      );
      this.audio.playUiClick('select');
      this.emitTelemetryNow();
      return this.beamMode;
    } finally {
      this.perfDiagnostics.markActionEnd(perfToken, this.renderer);
    }
  }

  public setIndicatorMode(nextMode: TurnSignalMode): TurnSignalMode {
    this.indicatorMode = nextMode;
    this.indicatorBlinkTimer = 0;
    this.indicatorBlinkOn = nextMode !== 'off';
    if (nextMode !== 'off') {
      this.audio.playIndicatorTick(true);
    } else {
      this.audio.playUiClick('back');
    }
    this.emitTelemetryNow();
    return this.indicatorMode;
  }

  public toggleIndicatorLeft(): TurnSignalMode {
    return this.setIndicatorMode(this.indicatorMode === 'left' ? 'off' : 'left');
  }

  public toggleIndicatorRight(): TurnSignalMode {
    return this.setIndicatorMode(
      this.indicatorMode === 'right' ? 'off' : 'right',
    );
  }

  public toggleHazardLights(): TurnSignalMode {
    return this.setIndicatorMode(
      this.indicatorMode === 'hazard' ? 'off' : 'hazard',
    );
  }

  public triggerFlightToggle(): void {
    this.input.triggerFlightToggle();
  }

  public triggerStabiliseFlight(): void {
    this.input.triggerStabilise();
  }

  public triggerLandFlight(): void {
    this.input.triggerLand();
  }

  public applySettings(
    settings: GameSettings,
    upgrades?: BikeUpgradeLevels,
  ): void {
    this.pausedSettledRendered = false;
    this.environmentId = settings.environmentId ?? this.environmentId;
    this.timeOfDay = settings.timeOfDay ?? this.timeOfDay;
    this.weather = settings.weather ?? this.weather;
    this.cameraMode = settings.cameraMode ?? 'chase';
    this.audio.setSettings(settings);
    this.physics.setControlSensitivity(settings.controlSensitivity ?? 1.0);
    this.vibrationEnabled = settings.vibrationEnabled ?? true;
    this.physics.setSurfaceWetness(
      this.weather === 'rain' || this.weather === 'wet',
    );
    if (
      settings.graphicsQuality &&
      settings.graphicsQuality !== this.configuredQuality
    ) {
      this.applyGraphicsQuality(settings.graphicsQuality);
    }
    const wantMonitor = Boolean(settings.showPerformanceMonitor);
    if (wantMonitor !== this.performanceMonitorEnabled) {
      this.setPerformanceMonitorEnabled(wantMonitor);
    }

    const spec = this.activeSpec;
    if (upgrades) {
      this.physics.configure(spec, upgrades, settings.autoTransmission);
    }

    if (this.screen === 'racing') {
      const fpAllowed =
        this.riderActionState === 'RIDING' ||
        (this.riderActionState === 'ENGINE_STARTING' &&
          this.actionPhaseElapsed / ACTION_PHASE_DURATIONS.ENGINE_STARTING > 0.72);
      this.riderModels.setFirstPersonMode(this.cameraMode === 'first-person' && fpAllowed);
    }

    if (
      this.screen === 'menu' ||
      this.screen === 'modes' ||
      this.screen === 'career' ||
      this.screen === 'missions' ||
      this.screen === 'police-chase' ||
      (this.screen === 'racing' && !this.activeMission && !this.activePoliceChallenge)
    ) {
      this.environment.applyAtmosphere(
        this.timeOfDay,
        this.scene,
        this.keyLight,
        this.hemiLight,
        this.environmentId,
        this.weather,
      );
      this.traffic.setNightLighting(this.isDarkOrFogEnvironment());
    }
  }

  public setWorldPreset(
    envId: EnvironmentId,
    timeOfDay: TimeOfDay,
    weather: WeatherMode,
  ): void {
    this.pausedSettledRendered = false;
    this.environmentId = envId;
    this.timeOfDay = timeOfDay;
    this.weather = weather;
    this.physics.setSurfaceWetness(weather === 'rain' || weather === 'wet');
    if (this.screen !== 'showroom') {
      this.environment.applyAtmosphere(
        timeOfDay,
        this.scene,
        this.keyLight,
        this.hemiLight,
        envId,
        weather,
      );
      this.traffic.setNightLighting(this.isDarkOrFogEnvironment());
    }
  }

  public setPaused(paused: boolean): void {
    if (this.screen !== 'racing' || this.isFinished) return;
    this.isPaused = paused;
    this.pausedSettledRendered = false;
    this.autoScaleWarmupTimer = Math.max(this.autoScaleWarmupTimer, 1.4);
    this.audio.setEngineRunning(!paused && this.shouldEngineAudioRun());
    this.audio.setMusicPlaying(true, paused ? 'menu' : 'race');
    if (paused) {
      this.audio.setHornActive(false);
      this.audio.setPoliceSiren(false);
      this.hornActive = false;
    }
    this.callbacks.onPauseToggle?.(paused);
    this.emitTelemetryNow();
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = [
      'chase',
      'low-chase',
      'front',
      'side',
      'first-person',
    ];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    if (this.screen === 'racing') {
      const fpAllowed =
        this.riderActionState === 'RIDING' ||
        (this.riderActionState === 'ENGINE_STARTING' &&
          this.actionPhaseElapsed / ACTION_PHASE_DURATIONS.ENGINE_STARTING > 0.72);
      this.riderModels.setFirstPersonMode(this.cameraMode === 'first-person' && fpAllowed);
    }
    this.mirrorRenderer.invalidate();
    this.callbacks.onCameraModeChanged?.(this.cameraMode);
    return this.cameraMode;
  }

  public finishCurrentRun(missionSucceeded?: boolean): TelemetrySnapshot {
    this.isFinished = true;
    this.isPaused = true;
    this.pausedSettledRendered = false;
    this.audio.setPoliceSiren(false);
    this.audio.setEngineRunning(false);
    this.audio.setMusicPlaying(true, 'menu');
    const snap = this.buildTelemetrySnapshot(0, 0, missionSucceeded);
    this.callbacks.onTelemetry?.(snap);
    this.callbacks.onRunFinished?.(
      snap,
      this.gameMode,
      this.activeMission?.id,
      missionSucceeded,
      this.activePoliceChallenge ?? undefined,
    );
    return snap;
  }

  private evaluateMissionProgress(
    forcedResult?: boolean,
  ): ActiveMissionProgress | null {
    const m = this.activeMission;
    if (!m) return null;

    const distKm = Number((this.physics.state.distanceM / 1000).toFixed(2));
    let currentValue = 0;
    let unit = '';
    if (m.objectiveType === 'distance' || m.objectiveType === 'clean-run') {
      currentValue = distKm;
      unit = 'km';
    } else if (m.objectiveType === 'top-speed') {
      currentValue = Math.round(this.topSpeedReachedKmh);
      unit = 'km/h';
    } else if (m.objectiveType === 'wheelie') {
      currentValue = Number(this.wheelieTimeSec.toFixed(1));
      unit = 's';
    } else if (m.objectiveType === 'survival') {
      currentValue = Number(this.bestSurvivalStreakSec.toFixed(1));
      unit = 's';
    } else {
      currentValue = this.nearMissCount;
      unit = 'passes';
    }

    const progressRatio = THREE.MathUtils.clamp(
      currentValue / Math.max(0.01, m.targetValue),
      0,
      1,
    );

    const exceededHits =
      typeof m.maxCollisions === 'number' &&
      this.collisionCount > m.maxCollisions;
    const reachedTarget = currentValue >= m.targetValue && !exceededHits;

    let status: 'active' | 'completed' | 'failed' = 'active';
    if (forcedResult === true || reachedTarget) {
      status = 'completed';
    } else if (forcedResult === false || exceededHits) {
      status = 'failed';
    }

    return {
      missionId: m.id,
      title: m.title,
      objectiveLabel: m.objectiveLabel,
      currentValue,
      targetValue: m.targetValue,
      unit,
      progressRatio,
      collisions: this.collisionCount,
      maxCollisions: typeof m.maxCollisions === 'number' ? m.maxCollisions : null,
      status,
    };
  }

  private startLoop(): void {
    if (this.disposed || this.renderPaused || this.tabHidden || this.loopRunning) return;
    this.loopRunning = true;

    const tick = (now?: number) => {
      if (this.disposed || this.renderPaused || this.tabHidden) {
        this.loopRunning = false;
        return;
      }

      const currentMs = typeof now === 'number' ? now : performance.now();
      const rawDt = Math.max((currentMs - this.lastTimestamp) / 1000, 0.001);
      const dt = Math.min(rawDt, 0.06);
      this.lastTimestamp = currentMs;
      this.perfDiagnostics.recordFrameDeltaMs(rawDt);

      if (!this.contextLost) {
        this.update(dt);
        const isStaticPausedRace =
          this.screen === 'racing' && (this.isPaused || this.isFinished);
        if (!isStaticPausedRace || !this.pausedSettledRendered) {
          this.updateRearViewMirrorsIfVisible();
          this.renderer.render(this.scene, this.camera);
          if (isStaticPausedRace) {
            this.pausedSettledRendered = true;
          } else {
            this.pausedSettledRendered = false;
          }
        }
        this.sampleAutoQuality(rawDt);
        this.samplePerformanceMonitor(rawDt);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(() => tick());
      } else {
        this.frameId = window.requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(() => tick());
    } else {
      this.frameId = window.requestAnimationFrame(tick);
    }
  }

  private sampleAutoQuality(rawDt: number): void {
    if (
      this.configuredQuality !== 'auto' ||
      this.isSoftwareGl ||
      this.screen === 'loading' ||
      this.isPaused ||
      this.isFinished ||
      this.renderPaused
    ) {
      return;
    }
    if (this.autoScaleWarmupTimer > 0) {
      this.autoScaleWarmupTimer = Math.max(0, this.autoScaleWarmupTimer - rawDt);
      return;
    }
    if (this.autoScaleCooldownSec > 0) {
      this.autoScaleCooldownSec = Math.max(0, this.autoScaleCooldownSec - rawDt);
    }

    this.autoScaleWindowSec += Math.min(rawDt, 0.25);
    this.autoScaleWindowFrames += 1;

    if (this.autoScaleWindowSec < 1.8) return;

    const avgFps = this.autoScaleWindowFrames / this.autoScaleWindowSec;
    const winSec = this.autoScaleWindowSec;
    this.autoScaleWindowSec = 0;
    this.autoScaleWindowFrames = 0;

    const downThreshold =
      this.effectiveQuality === 'ultra'
        ? 44
        : this.effectiveQuality === 'high'
          ? 40
          : this.effectiveQuality === 'medium'
            ? 32
            : 0;

    if (downThreshold > 0 && avgFps < downThreshold) {
      this.autoScaleLowWindows += 1;
      this.autoScaleHighSec = 0;
      if (this.autoScaleLowWindows >= 2) {
        const nextTier: ResolvedGraphicsTier =
          this.effectiveQuality === 'ultra'
            ? 'high'
            : this.effectiveQuality === 'high'
              ? 'medium'
              : 'low';
        this.autoScaleLowWindows = 0;
        this.autoScaleCooldownSec = 15;
        this.applyResolvedQualityTier(nextTier);
      }
      return;
    }

    this.autoScaleLowWindows = 0;
    const maxAutoTier: ResolvedGraphicsTier = this.isLikelyMobileDevice ? 'high' : 'ultra';
    if (
      avgFps >= 57 &&
      this.autoScaleCooldownSec <= 0 &&
      this.effectiveQuality !== maxAutoTier
    ) {
      this.autoScaleHighSec += winSec;
      if (this.autoScaleHighSec >= 6.0) {
        const nextTier: ResolvedGraphicsTier =
          this.effectiveQuality === 'low'
            ? 'medium'
            : this.effectiveQuality === 'medium'
              ? 'high'
              : 'ultra';
        this.autoScaleHighSec = 0;
        this.applyResolvedQualityTier(nextTier);
      }
    } else {
      this.autoScaleHighSec = 0;
    }
  }

  private samplePerformanceMonitor(rawDt: number): void {
    if (!this.performanceMonitorEnabled) return;
    this.perfMonitorIntervalSec += Math.min(rawDt, 0.5);
    this.perfMonitorFrames += 1;
    if (this.perfMonitorIntervalSec >= 0.4) {
      this.emitPerformanceStatsNow(this.perfMonitorIntervalSec / Math.max(1, this.perfMonitorFrames));
      this.perfMonitorIntervalSec = 0;
      this.perfMonitorFrames = 0;
    }
  }

  private emitPerformanceStatsNow(avgFrameSec: number): void {
    const fps = avgFrameSec > 0.0001 ? Math.min(240, Math.round(1 / avgFrameSec)) : 0;
    this.perfAvgFps = this.perfAvgFps * 0.72 + fps * 0.28;

    let activeObjectCount = 0;
    this.scene.traverseVisible(() => {
      activeObjectCount += 1;
    });

    const perfMem = (
      performance as unknown as { memory?: { usedJSHeapSize?: number } }
    ).memory;
    const approxMemoryMb =
      typeof perfMem?.usedJSHeapSize === 'number'
        ? Number((perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1))
        : null;

    this.callbacks.onPerformanceStats?.({
      currentFps: fps,
      avgFps: Math.round(this.perfAvgFps),
      frameTimeMs: Number((avgFrameSec * 1000).toFixed(1)),
      resolutionWidth: this.renderer.domElement.width,
      resolutionHeight: this.renderer.domElement.height,
      dpr: Number(this.renderer.getPixelRatio().toFixed(2)),
      configuredQuality: this.configuredQuality,
      effectiveQuality: this.effectiveQuality,
      activeTrafficCount: this.traffic.getActiveCount(),
      activeObjectCount,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      approxMemoryMb,
    });
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync
        ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
        : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    if (
      this.screen === 'loading' ||
      this.screen === 'menu' ||
      this.screen === 'modes' ||
      this.screen === 'career' ||
      this.screen === 'missions' ||
      this.screen === 'police-chase'
    ) {
      this.menuElapsed += dt;
      const isMenuShowcase =
        this.screen === 'menu' && this.motorcycleModels.getActiveRig() !== null;
      const cruiseSpeedMs = isMenuShowcase ? 16.5 : 42;
      this.environment.updateHighwayScroll(cruiseSpeedMs * dt);
      this.environment.updateWeather(dt, cruiseSpeedMs, 0);
      this.traffic.update(dt, cruiseSpeedMs, 0, false);

      if (isMenuShowcase) {
        const rig = this.motorcycleModels.getActiveRig()!;
        const frontR = Math.max(0.24, rig.kinematics.frontRadius);
        const rearR = Math.max(0.24, rig.kinematics.rearRadius);
        this.menuWheelSpinRad =
          (this.menuWheelSpinRad + (cruiseSpeedMs / frontR) * dt) %
          (Math.PI * 200);
        const rearSpin = this.menuWheelSpinRad * (frontR / rearR);
        const subtleLean = Math.sin(this.menuElapsed * 0.55) * 1.4;

        this.motorcycleModels.applyPhysicsTransform({
          lateralPositionM: 0,
          leanAngleDeg: subtleLean,
          steerAngleDeg: -subtleLean * 0.15,
          pitchAngleDeg: 0,
          wheelSpinRad: this.menuWheelSpinRad,
          frontWheelSpinRad: this.menuWheelSpinRad,
          rearWheelSpinRad: rearSpin,
          suspensionCompression: Math.sin(this.menuElapsed * 2.1) * 0.004,
          frontSuspensionCompression: Math.sin(this.menuElapsed * 2.1) * 0.003,
          rearSuspensionCompression: Math.sin(this.menuElapsed * 2.1 + 0.4) * 0.004,
        });
        this.motorcycleModels.updateVisualEffects({
          nitrousActive: false,
          nitrousCharge: 100,
          speedKmh: cruiseSpeedMs * 3.6,
          rpm: Math.round(rig.spec.redlineRpm * 0.42),
          maxRpm: rig.spec.redlineRpm,
          gear: 2,
          maxGears: rig.spec.gearRatios.length,
          isNeutral: false,
          engineRunning: true,
          isDarkOrRain: this.isDarkOrFogEnvironment(),
          elapsedSec: this.menuElapsed,
          headlightsOn: true,
          beamMode: this.isDarkOrFogEnvironment() ? 'high' : 'low',
          brakeIntensity: 0,
          indicatorMode: 'off',
          indicatorBlinkOn: false,
        });
        this.motorcycleModels.syncExternalHeadlightSpot(
          this.headlightSpot,
          true,
          this.isDarkOrFogEnvironment() ? 'high' : 'low',
          this.isDarkOrFogEnvironment(),
          false,
        );

        // Smooth cinematic 3/4 hero framing placing the superbike cleanly in center-right open viewport
        const aspect = this.camera.aspect || 16 / 9;
        const dist = aspect < 1.65 ? 3.85 : 3.5;
        const orbitAngle = 0.72 + Math.sin(this.menuElapsed * 0.22) * 0.22;
        _camTargetPos.set(
          Math.sin(orbitAngle) * dist,
          1.12 + Math.sin(this.menuElapsed * 0.35) * 0.06,
          -Math.cos(orbitAngle) * dist,
        );
        // Shift look target slightly toward camera-left so the bike sits cleanly right of the title column
        _camTargetLook.set(0.42, 0.44, 0.34);
      } else {
        this.headlightSpot.intensity = 0;
        const swayX = Math.sin(this.menuElapsed * 0.24) * 4.8;
        const swayY = 3.2 + Math.sin(this.menuElapsed * 0.36) * 0.55;
        _camTargetPos.set(swayX + 1.8, swayY, 10.5);
        _camTargetLook.set(swayX * 0.35 - 1.5, 1.55, -52);
      }

      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _camTargetPos.x,
        2.8,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _camTargetPos.y,
        2.8,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _camTargetPos.z,
        2.8,
        dt,
      );

      _currentLook.x = THREE.MathUtils.damp(
        _currentLook.x,
        _camTargetLook.x,
        3.2,
        dt,
      );
      _currentLook.y = THREE.MathUtils.damp(
        _currentLook.y,
        _camTargetLook.y,
        3.2,
        dt,
      );
      _currentLook.z = THREE.MathUtils.damp(
        _currentLook.z,
        _camTargetLook.z,
        3.2,
        dt,
      );
      this.camera.lookAt(_currentLook);
      return;
    }

    if (this.screen === 'showroom') {
      this.menuElapsed += dt;
      this.environment.updateShowroomTurntable(dt);
      this.motorcycleModels.updateVisualEffects({
        nitrousActive: false,
        nitrousCharge: 100,
        speedKmh: 0,
        rpm: 0,
        maxRpm: this.activeSpec.redlineRpm,
        gear: 1,
        maxGears: this.activeSpec.gearRatios.length,
        isNeutral: true,
        engineRunning: false,
        isDarkOrRain: false,
        elapsedSec: this.menuElapsed,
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
      if (this.showroomCamLerpTimer > 0) {
        this.showroomCamLerpTimer = Math.max(0, this.showroomCamLerpTimer - dt);
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.showroomCamGoalPos.x,
          6.5,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.showroomCamGoalPos.y,
          6.5,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.showroomCamGoalPos.z,
          6.5,
          dt,
        );
        this.orbitControls.target.x = THREE.MathUtils.damp(
          this.orbitControls.target.x,
          this.showroomCamGoalTarget.x,
          6.5,
          dt,
        );
        this.orbitControls.target.y = THREE.MathUtils.damp(
          this.orbitControls.target.y,
          this.showroomCamGoalTarget.y,
          6.5,
          dt,
        );
        this.orbitControls.target.z = THREE.MathUtils.damp(
          this.orbitControls.target.z,
          this.showroomCamGoalTarget.z,
          6.5,
          dt,
        );
      }
      this.orbitControls.update();
      return;
    }

    if (this.screen === 'racing') {
      const inputState = this.input.sample(dt);

      if (inputState.pauseRequested && !this.isFinished) {
        this.setPaused(!this.isPaused);
        return;
      }

      if (inputState.cameraToggleRequested && !this.isPaused) {
        this.cycleCameraMode();
      }
      if (inputState.headlightToggleRequested && !this.isPaused) {
        this.toggleHeadlights();
      }
      if (inputState.beamModeToggleRequested && !this.isPaused) {
        this.toggleBeamMode();
      }
      if (inputState.indicatorLeftToggleRequested && !this.isPaused) {
        this.toggleIndicatorLeft();
      }
      if (inputState.indicatorRightToggleRequested && !this.isPaused) {
        this.toggleIndicatorRight();
      }
      if (inputState.hazardToggleRequested && !this.isPaused) {
        this.toggleHazardLights();
      }

      if (this.isPaused || this.isFinished) {
        return;
      }

      this.hasActiveRidingInput =
        inputState.throttle >= 0.05 ||
        inputState.brake >= 0.05 ||
        Math.abs(inputState.steer) >= 0.05 ||
        inputState.wheelie ||
        inputState.nitrous ||
        inputState.ascend ||
        inputState.descend ||
        inputState.flightToggleRequested;

      if (inputState.mountToggleRequested) {
        if (this.riderActionState === 'RIDING') {
          this.requestGetOffBike();
        } else if (this.riderActionState === 'STANDING') {
          this.requestGetOnBike();
        }
      }

      // Synchronised amber turn-signal / hazard blink clock (1.45 Hz, 50% duty cycle)
      if (this.indicatorMode !== 'off') {
        const halfPeriodSec = 0.5 / 1.45; // ~0.345s ON, ~0.345s OFF
        this.indicatorBlinkTimer += dt;
        if (this.indicatorBlinkTimer >= halfPeriodSec) {
          this.indicatorBlinkTimer %= halfPeriodSec;
          this.indicatorBlinkOn = !this.indicatorBlinkOn;
          this.audio.playIndicatorTick(this.indicatorBlinkOn);
        }
      } else {
        this.indicatorBlinkTimer = 0;
        this.indicatorBlinkOn = false;
      }

      const spec = this.activeSpec;

      // If rider is parked / dismounting / standing / remounting, run the dedicated locked state machine
      if (this.riderActionState !== 'RIDING') {
        this.updateRiderActionSequence(dt, spec);
        return;
      }

      // Motorcycle Horn (H key or touch horn button)
      if (inputState.horn !== this.hornActive) {
        this.hornActive = inputState.horn;
        this.audio.setHornActive(this.hornActive);
      }

      const { shiftedUp, shiftedDown, flightPhaseChangedTo } = this.physics.step(
        dt,
        inputState,
      );
      if (shiftedUp) {
        this.audio.playGearShift(true);
        this.triggerHaptic(8);
      } else if (shiftedDown) {
        this.audio.playGearShift(false);
      }
      if (flightPhaseChangedTo === 'taking-off') {
        this.audio.playFlightCue('takeoff');
        this.triggerHaptic([12, 16, 18]);
      } else if (flightPhaseChangedTo === 'stabilizing') {
        this.audio.playFlightCue('stabilise');
        this.triggerHaptic(10);
      } else if (
        flightPhaseChangedTo === 'landing' ||
        flightPhaseChangedTo === 'ground'
      ) {
        this.audio.playFlightCue('land');
        this.triggerHaptic(12);
      }

      const ps = this.physics.state;
      this.sessionTimeSec += dt;

      if (ps.speedKmh > this.topSpeedReachedKmh) {
        this.topSpeedReachedKmh = ps.speedKmh;
      }

      // Live Wheelie duration tracking
      if (ps.isWheelie) {
        this.wheelieTimeSec += dt;
        this.currentWheelieStreakSec += dt;
        if (this.currentWheelieStreakSec > this.bestWheelieStreakSec) {
          this.bestWheelieStreakSec = this.currentWheelieStreakSec;
        }
      } else {
        this.currentWheelieStreakSec = 0;
      }

      // Live crash-free Survival streak tracking (counts when moving at highway pace >= 45 km/h)
      if (ps.speedKmh >= 45) {
        this.survivalStreakSec += dt;
        if (this.survivalStreakSec > this.bestSurvivalStreakSec) {
          this.bestSurvivalStreakSec = this.survivalStreakSec;
        }
      }

      const speedBonus =
        ps.speedKmh > 140 ? (ps.speedKmh - 100) * 0.45 : ps.speedKmh * 0.14;
      const wheelieBonus = ps.isWheelie ? 85 : 0;
      this.score +=
        (speedBonus + wheelieBonus) * dt * (1 + this.nearMissCombo * 0.25);

      if (this.nearMissComboTimer > 0) {
        this.nearMissComboTimer = Math.max(0, this.nearMissComboTimer - dt);
        if (this.nearMissComboTimer === 0) {
          this.nearMissCombo = 0;
        }
      }

      // Advance world, rain streaks, and traffic AI
      this.environment.updateHighwayScroll(ps.speedMs * dt);
      this.environment.updateWeather(dt, ps.speedMs, ps.lateralPositionM);
      const trafficResult = this.traffic.update(
        dt,
        ps.speedMs,
        ps.lateralPositionM,
        true,
        ps.altitudeM,
      );
      this.collisionWarning = trafficResult.proximityWarning;

      if (trafficResult.overtakesTriggered > 0) {
        this.overtakeCount += trafficResult.overtakesTriggered;
      }

      if (trafficResult.nearMissTriggered) {
        this.nearMissCount += 1;
        this.nearMissCombo = Math.min(10, this.nearMissCombo + 1);
        this.nearMissComboTimer = 4.5;
        this.score += 350 * this.nearMissCombo;
        this.physics.addNitrous(14);
        this.audio.playNearMiss();
        this.triggerHaptic(14);
      }

      if (trafficResult.collisionTriggered) {
        this.collisionCount += 1;
        this.survivalStreakSec = 0;
        this.physics.applyImpactSlowdown(trafficResult.collisionPushDir);
        this.nearMissCombo = 0;
        this.nearMissComboTimer = 0;
        this.cameraShake = 0.48;
        this.audio.playImpact();
        this.triggerHaptic([35, 25, 45]);
      }

      // Police Chase Mode pursuit update (intelligent AI, traffic avoidance, wanted escalation, siren audio)
      if (this.gameMode === 'police-chase' && this.activePoliceChallenge) {
        const policeResult = this.police.update(
          dt,
          ps.speedMs,
          ps.lateralPositionM,
          ps.distanceM / 1000,
          this.topSpeedReachedKmh,
          this.collisionCount,
          this.traffic.getActiveObstacles(),
          ps.altitudeM,
        );
        this.latestPoliceSnapshot = policeResult.snapshot;

        if (policeResult.collisionTriggered) {
          this.collisionCount += 1;
          this.survivalStreakSec = 0;
          this.physics.applyImpactSlowdown(policeResult.collisionPushDir);
          this.nearMissCombo = 0;
          this.nearMissComboTimer = 0;
          this.cameraShake = 0.56;
          this.audio.playImpact();
          this.triggerHaptic([40, 25, 55]);
        }

        if (policeResult.wantedLevelIncreasedTo !== null) {
          this.audio.playPoliceAlert('wanted-up');
          this.triggerHaptic([20, 30, 20]);
        }

        this.audio.setPoliceSiren(
          true,
          policeResult.sirenProximity01,
          policeResult.snapshot.wantedLevel,
        );

        if (policeResult.snapshot.status === 'escaped') {
          this.audio.playPoliceAlert('escaped');
          this.finishCurrentRun(true);
          return;
        }
        if (policeResult.snapshot.status === 'busted') {
          this.audio.playPoliceAlert('busted');
          this.finishCurrentRun(false);
          return;
        }
      }

      // Check Career Mission win/fail conditions
      if (this.activeMission) {
        const mp = this.evaluateMissionProgress();
        if (mp && mp.status === 'completed') {
          this.finishCurrentRun(true);
          return;
        }
        if (mp && mp.status === 'failed') {
          this.finishCurrentRun(false);
          return;
        }
      }

      // Check dedicated mode challenge win conditions (Quick Race, Championship, Traffic Challenge, Wheelie Challenge)
      if (!this.activeMission) {
        const distKmNow = ps.distanceM / 1000;
        if (this.gameMode === 'quick-race' && distKmNow >= 4.5) {
          this.finishCurrentRun(true);
          return;
        }
        if (
          this.gameMode === 'championship' &&
          distKmNow >= 6.5 &&
          this.overtakeCount >= 12
        ) {
          this.finishCurrentRun(true);
          return;
        }
        if (this.gameMode === 'traffic-challenge' && this.overtakeCount >= 18) {
          this.finishCurrentRun(true);
          return;
        }
        if (this.gameMode === 'wheelie-challenge' && this.wheelieTimeSec >= 16) {
          this.finishCurrentRun(true);
          return;
        }
      }

      if (this.timeRemainingSec !== null) {
        this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
        if (this.timeRemainingSec === 0) {
          if (this.gameMode === 'police-chase' && this.activePoliceChallenge) {
            this.audio.playPoliceAlert('busted');
            this.finishCurrentRun(false);
            return;
          }
          const isTimedChallenge =
            Boolean(this.activeMission) ||
            this.gameMode === 'quick-race' ||
            this.gameMode === 'championship' ||
            this.gameMode === 'traffic-challenge' ||
            this.gameMode === 'wheelie-challenge';
          this.finishCurrentRun(isTimedChallenge ? false : undefined);
          return;
        }
      }

      // Apply coordinated motorcycle + human rider transforms & real-time IK
      this.motorcycleModels.applyPhysicsTransform({
        lateralPositionM: ps.lateralPositionM,
        leanAngleDeg: ps.leanAngleDeg,
        steerAngleDeg: ps.steerAngleDeg,
        pitchAngleDeg: ps.pitchAngleDeg,
        wheelSpinRad: ps.wheelSpinRad,
        frontWheelSpinRad: ps.frontWheelSpinRad,
        rearWheelSpinRad: ps.rearWheelSpinRad,
        suspensionCompression: ps.suspensionCompression,
        frontSuspensionCompression: ps.frontSuspensionCompression,
        rearSuspensionCompression: ps.rearSuspensionCompression,
        altitudeM: ps.altitudeM,
        hoverBobPhase: ps.hoverBobPhase,
        flightDeploy01: ps.flightDeploy01,
      });

      this.motorcycleModels.updateVisualEffects({
        nitrousActive: ps.nitrousActive,
        nitrousCharge: ps.nitrousCharge,
        speedKmh: ps.speedKmh,
        rpm: ps.rpm,
        maxRpm: spec.redlineRpm,
        gear: ps.gear,
        maxGears: spec.gearRatios.length,
        isNeutral:
          ps.gear === 1 &&
          ps.speedKmh < 0.5 &&
          inputState.throttle < 0.05 &&
          !ps.nitrousActive,
        engineRunning: true,
        isDarkOrRain: this.isDarkOrFogEnvironment(),
        elapsedSec: this.sessionTimeSec,
        headlightsOn: this.headlightsOn,
        beamMode: this.beamMode,
        brakeIntensity: ps.brakeIntensity,
        indicatorMode: this.indicatorMode,
        indicatorBlinkOn: this.indicatorBlinkOn,
        flightActive: ps.flightActive,
        flightDeploy01: ps.flightDeploy01,
        flightPhase: ps.flightPhase,
        altitudeM: ps.altitudeM,
        throttle: inputState.throttle,
      });
      this.motorcycleModels.syncExternalHeadlightSpot(
        this.headlightSpot,
        this.headlightsOn,
        this.beamMode,
        this.isDarkOrFogEnvironment(),
        false,
      );

      this.riderModels.updatePosture(
        dt,
        ps.speedKmh,
        ps.leanAngleDeg,
        inputState.throttle,
        ps.wheelieAngleDeg,
        inputState.brake,
      );

      this.updateMotionEffects(
        dt,
        ps.speedMs,
        ps.speedKmh,
        ps.lateralPositionM,
        ps.nitrousActive,
        ps.altitudeM,
      );

      this.updateRacingCamera(
        dt,
        ps.lateralPositionM,
        ps.speedKmh,
        ps.leanAngleDeg,
        ps.wheelieAngleDeg,
        inputState.throttle,
        inputState.brake,
        ps.nitrousActive,
        ps.altitudeM,
        ps.flightDeploy01,
      );

      this.audio.updateTelemetry(
        ps.rpm,
        spec.redlineRpm,
        inputState.throttle,
        ps.speedKmh,
        ps.nitrousActive,
        ps.brakeIntensity,
        this.weather === 'rain' || this.weather === 'wet',
        ps.flightDeploy01,
        ps.altitudeM,
      );

      this.telemetryAccumulator += dt;
      if (this.telemetryAccumulator >= 0.05) {
        this.telemetryAccumulator = 0;
        this.emitTelemetryNow(inputState.throttle, inputState.brake);
      }
    }
  }

  private updateRiderActionSequence(
    dt: number,
    spec: ReturnType<typeof getMotorcycleById>,
  ): void {
    this.sessionTimeSec += dt;
    this.actionTotalElapsed += dt;
    this.actionPhaseElapsed += dt;

    if (this.hornActive) {
      this.hornActive = false;
      this.audio.setHornActive(false);
    }

    const ps = this.physics.state;
    // Keep physics safely locked upright & stationary on the ground during sequence
    this.physics.step(dt, ZEROED_RIDER_LOCKED_INPUT);
    ps.speedMs = 0;
    ps.speedKmh = 0;
    ps.lateralVelocityMs = 0;
    ps.frontWheelAngularVelRadS = 0;
    ps.rearWheelAngularVelRadS = 0;
    ps.wheelieAngleDeg = 0;
    ps.isWheelie = false;
    ps.flightActive = false;
    ps.flightPhase = 'ground';
    ps.altitudeM = 0;
    ps.flightDeploy01 = 0;
    ps.gear = 1;

    const advancePhase = (nextState: RiderActionState) => {
      this.riderActionState = nextState;
      this.actionPhaseElapsed = 0;
      this.standSoundPlayed = false;
      this.engineStartCuePlayed = false;
      this.stepCueStage = 0;
      this.emitTelemetryNow();
    };

    const duration = ACTION_PHASE_DURATIONS[this.riderActionState];
    let progress = duration > 0 ? THREE.MathUtils.clamp(this.actionPhaseElapsed / duration, 0, 1) : 1;

    if (this.riderActionState === 'STOPPING' && progress >= 1) {
      this.audio.setEngineRunning(false);
      this.audio.playUiClick('back');
      advancePhase('PARKING');
      progress = 0;
    } else if (this.riderActionState === 'PARKING' && progress >= 1) {
      advancePhase('SIDE_STAND_DEPLOYING');
      progress = 0;
    } else if (this.riderActionState === 'SIDE_STAND_DEPLOYING' && progress >= 1) {
      advancePhase('DISMOUNTING');
      progress = 0;
    } else if (this.riderActionState === 'DISMOUNTING' && progress >= 1) {
      advancePhase('STANDING');
      progress = 1;
    } else if (this.riderActionState === 'APPROACHING_BIKE' && progress >= 1) {
      advancePhase('MOUNTING');
      progress = 0;
    } else if (this.riderActionState === 'MOUNTING' && progress >= 1) {
      advancePhase('SIDE_STAND_RETRACTING');
      progress = 0;
    } else if (this.riderActionState === 'SIDE_STAND_RETRACTING' && progress >= 1) {
      advancePhase('ENGINE_STARTING');
      progress = 0;
    } else if (this.riderActionState === 'ENGINE_STARTING' && progress >= 1) {
      this.standDeploy01 = 0;
      this.parkedLeanFactor = 0;
      this.riderActionState = 'RIDING';
      this.actionPhaseElapsed = 0;
      this.riderModels.setFirstPersonMode(this.cameraMode === 'first-person');
      this.audio.setEngineRunning(true);
      this.emitTelemetryNow();
      return;
    }

    // Recompute progress for the current active phase
    const curDuration = ACTION_PHASE_DURATIONS[this.riderActionState];
    progress =
      curDuration > 0
        ? THREE.MathUtils.clamp(this.actionPhaseElapsed / curDuration, 0, 1)
        : 1;

    // Trigger sequence audio & compute bike lean / steer / custom side-stand deployment
    let bikeLeanDeg = 0;
    let bikeSteerDeg = 0;
    let bikePitchDeg = 0;
    let engineFlareRatio = 0;

    const rig = this.motorcycleModels.getActiveRig();
    const parkedLeanDeg = rig?.sideStand?.parkedLeanDeg ?? 7.6;
    const parkedSteerDeg = rig?.sideStand?.parkedSteerDeg ?? 12;

    if (this.riderActionState === 'STOPPING') {
      const k = 1 - smoothstep01(progress);
      bikeLeanDeg = this.parkingStartLeanDeg * k;
      bikeSteerDeg = this.parkingStartSteerDeg * k;
      bikePitchDeg = this.parkingStartPitchDeg * k;
      this.standDeploy01 = 0;
      this.parkedLeanFactor = 0;
      ps.rpm = spec.idleRpm;
    } else if (this.riderActionState === 'PARKING') {
      this.standDeploy01 = 0;
      this.parkedLeanFactor = 0;
      this.audio.setEngineRunning(false);
      ps.rpm = Math.round(spec.idleRpm * Math.max(0, 1 - progress * 1.4));
    } else if (this.riderActionState === 'SIDE_STAND_DEPLOYING') {
      // Phase 1 (0.12..0.58): Stand unfolds down cleanly; Phase 2 (0.45..1.0): bike settles onto stand
      this.standDeploy01 = smoothstep01((progress - 0.12) / 0.46);
      this.parkedLeanFactor = smoothstep01((progress - 0.45) / 0.55);
      if (!this.standSoundPlayed && progress >= 0.34) {
        this.standSoundPlayed = true;
        this.audio.playSideStandCue(true);
        this.triggerHaptic(12);
      }
      bikeLeanDeg = parkedLeanDeg * this.parkedLeanFactor;
      bikeSteerDeg = parkedSteerDeg * this.parkedLeanFactor;
      ps.rpm = 0;
    } else if (
      this.riderActionState === 'DISMOUNTING' ||
      this.riderActionState === 'STANDING' ||
      this.riderActionState === 'APPROACHING_BIKE' ||
      this.riderActionState === 'MOUNTING'
    ) {
      // Stand remains firmly deployed supporting the bike throughout dismount, idle standing, approach, and leg-over remount
      this.standDeploy01 = 1;
      this.parkedLeanFactor = 1;
      bikeLeanDeg = parkedLeanDeg;
      bikeSteerDeg = parkedSteerDeg;
      ps.rpm = 0;

      if (this.riderActionState === 'DISMOUNTING') {
        if (this.stepCueStage === 0 && progress >= 0.72) {
          this.stepCueStage = 1;
          this.audio.playFootstep();
        } else if (this.stepCueStage === 1 && progress >= 0.90) {
          this.stepCueStage = 2;
          this.audio.playFootstep();
        }
      } else if (this.riderActionState === 'APPROACHING_BIKE') {
        if (this.stepCueStage === 0 && progress >= 0.28) {
          this.stepCueStage = 1;
          this.audio.playFootstep();
        } else if (this.stepCueStage === 1 && progress >= 0.66) {
          this.stepCueStage = 2;
          this.audio.playFootstep();
        }
      }
    } else if (this.riderActionState === 'SIDE_STAND_RETRACTING') {
      // Rider is seated with boots on pegs -> bike lifts upright first, then stand snaps cleanly stowed
      this.parkedLeanFactor = 1 - smoothstep01(progress / 0.75);
      this.standDeploy01 = 1 - smoothstep01((progress - 0.16) / 0.8);
      if (!this.standSoundPlayed && progress >= 0.24) {
        this.standSoundPlayed = true;
        this.audio.playSideStandCue(false);
        this.triggerHaptic(10);
      }
      bikeLeanDeg = parkedLeanDeg * this.parkedLeanFactor;
      bikeSteerDeg = parkedSteerDeg * this.parkedLeanFactor;
      ps.rpm = 0;
    } else if (this.riderActionState === 'ENGINE_STARTING') {
      this.standDeploy01 = 0;
      this.parkedLeanFactor = 0;
      if (!this.engineStartCuePlayed) {
        this.engineStartCuePlayed = true;
        this.audio.playEngineStart();
        this.triggerHaptic([10, 14, 10]);
      }
      if (progress >= 0.42) {
        const flareT = (progress - 0.42) / 0.58;
        engineFlareRatio = Math.sin(Math.PI * flareT) * 0.42;
        ps.rpm = Math.round(spec.idleRpm + 2600 * Math.sin(Math.PI * flareT));
        this.audio.setEngineRunning(true);
        this.audio.updateTelemetry(
          ps.rpm,
          spec.redlineRpm,
          engineFlareRatio,
          0,
          false,
          0,
          this.weather === 'rain' || this.weather === 'wet',
          0,
          0,
        );
      } else {
        ps.rpm = Math.round(spec.idleRpm * 0.45 * progress);
      }
    }

    ps.leanAngleDeg = bikeLeanDeg;
    ps.steerAngleDeg = bikeSteerDeg;
    ps.pitchAngleDeg = bikePitchDeg;

    // Keep highway ambient traffic smoothly avoiding parked bike & standing rider
    this.environment.updateWeather(dt, 0, ps.lateralPositionM);
    this.traffic.update(dt, 0, ps.lateralPositionM, true, 0, ps.lateralPositionM);
    this.collisionWarning = false;

    this.motorcycleModels.applyPhysicsTransform({
      lateralPositionM: ps.lateralPositionM,
      leanAngleDeg: bikeLeanDeg,
      steerAngleDeg: bikeSteerDeg,
      pitchAngleDeg: bikePitchDeg,
      wheelSpinRad: ps.wheelSpinRad,
      frontWheelSpinRad: ps.frontWheelSpinRad,
      rearWheelSpinRad: ps.rearWheelSpinRad,
      suspensionCompression: 0,
      frontSuspensionCompression: 0,
      rearSuspensionCompression: 0,
      altitudeM: 0,
      hoverBobPhase: 0,
      flightDeploy01: 0,
      standDeploy01: this.standDeploy01,
    });

    const seqEngineRunning = this.shouldEngineAudioRun();
    this.motorcycleModels.updateVisualEffects({
      nitrousActive: false,
      nitrousCharge: ps.nitrousCharge,
      speedKmh: ps.speedKmh,
      rpm: seqEngineRunning ? ps.rpm : 0,
      maxRpm: spec.redlineRpm,
      gear: ps.gear,
      maxGears: spec.gearRatios.length,
      isNeutral: !seqEngineRunning || this.riderActionState !== 'ENGINE_STARTING' || ps.speedKmh < 0.5,
      engineRunning: seqEngineRunning,
      isDarkOrRain: this.isDarkOrFogEnvironment(),
      elapsedSec: this.sessionTimeSec,
      headlightsOn: this.headlightsOn,
      beamMode: this.beamMode,
      brakeIntensity: this.riderActionState === 'STOPPING' ? 0.65 : 0,
      indicatorMode: this.indicatorMode,
      indicatorBlinkOn: this.indicatorBlinkOn,
      flightActive: false,
      flightDeploy01: 0,
      flightPhase: 'ground',
      altitudeM: 0,
      throttle: engineFlareRatio,
    });
    this.motorcycleModels.syncExternalHeadlightSpot(
      this.headlightSpot,
      this.headlightsOn,
      this.beamMode,
      this.isDarkOrFogEnvironment(),
      false,
    );

    // Always render full articulated rider helmet/torso when out of cockpit or transitioning
    const fpAllowedNow =
      this.riderActionState === 'ENGINE_STARTING' && progress > 0.72;
    this.riderModels.setFirstPersonMode(
      this.cameraMode === 'first-person' && fpAllowedNow,
    );
    this.riderModels.updateActionSequence(
      this.riderActionState,
      progress,
      this.actionTotalElapsed,
      dt,
    );

    this.updateMotionEffects(dt, 0, 0, ps.lateralPositionM, false, 0);

    if (
      this.riderActionState === 'STOPPING' ||
      this.riderActionState === 'ENGINE_STARTING'
    ) {
      this.updateRacingCamera(
        dt,
        ps.lateralPositionM,
        0,
        bikeLeanDeg,
        0,
        0,
        0,
        false,
        0,
        0,
      );
    } else {
      this.updateDismountCamera(dt, ps.lateralPositionM);
    }

    this.telemetryAccumulator += dt;
    if (this.telemetryAccumulator >= 0.05) {
      this.telemetryAccumulator = 0;
      this.emitTelemetryNow(engineFlareRatio, 0);
    }
  }

  /**
   * Smooth cinematic front-left 3/4 camera framing the parked bike, custom side stand,
   * and standing rider while clamping away from left expressway barriers.
   */
  private updateDismountCamera(dt: number, lateralX: number): void {
    const nearLeftBarrier = lateralX < -5.8;
    const camX = nearLeftBarrier
      ? Math.max(-8.7, lateralX - 1.35)
      : lateralX - 2.35;
    const camZ = nearLeftBarrier ? -2.65 : -2.15;
    const camY = nearLeftBarrier ? 1.38 : 1.32;

    _camTargetPos.set(camX, camY, camZ);
    _camTargetLook.set(lateralX - 0.34, 0.88, 0.05);

    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      _camTargetPos.x,
      5.5,
      dt,
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      _camTargetPos.y,
      5.5,
      dt,
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      _camTargetPos.z,
      5.5,
      dt,
    );

    _currentLook.x = THREE.MathUtils.damp(
      _currentLook.x,
      _camTargetLook.x,
      6.5,
      dt,
    );
    _currentLook.y = THREE.MathUtils.damp(
      _currentLook.y,
      _camTargetLook.y,
      6.5,
      dt,
    );
    _currentLook.z = THREE.MathUtils.damp(
      _currentLook.z,
      _camTargetLook.z,
      6.5,
      dt,
    );
    this.camera.lookAt(_currentLook);

    const aspect = this.camera.aspect || 16 / 9;
    const targetFov = aspect < 1.55 ? 52 : 48;
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * 5-Camera Dynamic Racing System:
   * - chase: Hero third-person chase camera
   * - low-chase: Low, tight speed-focused chase camera
   * - front: Front-facing camera looking back at bike nose & leaning rider
   * - side: Dynamic side tracking camera showing full bike profile & wheelies
   * - first-person: Cockpit view positioned over the fuel tank & TFT dash
   */
  private updateRacingCamera(
    dt: number,
    lateralX: number,
    speedKmh: number,
    leanAngleDeg: number,
    wheelieAngleDeg: number,
    throttle: number,
    brake: number,
    nitrousActive: boolean,
    altitudeM = 0,
    flightDeploy01 = 0,
  ): void {
    const speedRatio = Math.min(1.45, speedKmh / 340);
    const wheelieNorm = THREE.MathUtils.clamp(wheelieAngleDeg / 28, 0, 1);

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    }
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.36;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.26;

    let baseFov = 56;
    let rollScale = 0.14;
    let posDamp = 10;
    let lookDamp = 12;

    if (this.cameraMode === 'first-person') {
      // Rider eye / cockpit position looking cleanly over the windscreen and handlebars
      const leanRad = THREE.MathUtils.degToRad(leanAngleDeg);
      const leanOffsetX = -Math.sin(leanRad) * 0.36;
      const tuckDropY = Math.min(1, speedRatio) * 0.09;
      _camTargetPos.set(
        lateralX + leanOffsetX + shakeX * 0.35,
        altitudeM + 1.19 - tuckDropY + wheelieNorm * 0.22 + shakeY * 0.35,
        -0.05,
      );
      _camTargetLook.set(
        lateralX + leanOffsetX * 1.4,
        altitudeM * 0.96 + 0.96 - tuckDropY * 0.4 + wheelieNorm * 0.55,
        -26,
      );
      baseFov = 68;
      rollScale = 0.52;
      posDamp = 18;
      lookDamp = 18;
    } else if (this.cameraMode === 'front') {
      // Front-facing cinematic view looking back at fairing, glowing LEDs, and rider
      _camTargetPos.set(
        lateralX + shakeX,
        altitudeM + 1.04 + wheelieNorm * 0.18 + shakeY,
        -3.25 - throttle * 0.18,
      );
      _camTargetLook.set(lateralX, altitudeM + 0.78 + wheelieNorm * 0.22, 0.45);
      baseFov = 52;
      rollScale = -0.1;
      posDamp = 11;
      lookDamp = 13;
    } else if (this.cameraMode === 'side') {
      // Dynamic side tracking camera showing full bike silhouette, suspension & wheelie angle
      const sideOffset = lateralX > 4.2 ? -3.45 : 3.45;
      _camTargetPos.set(
        lateralX + sideOffset + shakeX,
        altitudeM + 1.14 + wheelieNorm * 0.2 + shakeY,
        0.55 + throttle * 0.15,
      );
      _camTargetLook.set(lateralX, altitudeM + 0.74 + wheelieNorm * 0.18, -0.35);
      baseFov = 52;
      rollScale = 0.05;
      posDamp = 8.5;
      lookDamp = 11;
    } else {
      // Third-person 'chase' or 'low-chase' (pull back slightly when airborne wings deploy)
      const isLow = this.cameraMode === 'low-chase';
      const baseY = isLow ? 1.24 : 1.48;
      const baseZ = (isLow ? 3.25 : 3.55) + flightDeploy01 * 0.42;
      const lookY = isLow ? 0.5 : 0.48;
      const lookZ = isLow ? -13.0 : -12.0;
      baseFov = isLow ? 60 : 56;
      rollScale = isLow ? 0.2 : 0.14;

      const accelOffsetZ =
        throttle * 0.24 - brake * 0.22 + (nitrousActive ? 0.34 : 0);
      const wheelieOffsetZ = wheelieNorm * 0.52;
      const wheelieOffsetY = wheelieNorm * 0.2;
      const leanLagX = -THREE.MathUtils.clamp(leanAngleDeg / 55, -1, 1) * 0.28;

      _camTargetPos.set(
        lateralX + leanLagX + shakeX,
        altitudeM + baseY + wheelieOffsetY + flightDeploy01 * 0.16 + shakeY,
        baseZ + accelOffsetZ + wheelieOffsetZ,
      );
      _camTargetLook.set(
        lateralX,
        altitudeM * 0.92 + lookY + wheelieNorm * 0.34,
        lookZ,
      );
    }

    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      _camTargetPos.x,
      posDamp,
      dt,
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      _camTargetPos.y,
      posDamp,
      dt,
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      _camTargetPos.z,
      posDamp,
      dt,
    );

    _currentLook.x = THREE.MathUtils.damp(
      _currentLook.x,
      _camTargetLook.x,
      lookDamp,
      dt,
    );
    _currentLook.y = THREE.MathUtils.damp(
      _currentLook.y,
      _camTargetLook.y,
      lookDamp,
      dt,
    );
    _currentLook.z = THREE.MathUtils.damp(
      _currentLook.z,
      _camTargetLook.z,
      lookDamp,
      dt,
    );
    this.camera.lookAt(_currentLook);

    this.camera.rotation.z += THREE.MathUtils.degToRad(leanAngleDeg * rollScale);

    // Subtle aspect-ratio compensation so 16:9 stays identical while ultra-wide phones (20:9)
    // and 4:3 tablets both keep the full motorcycle & upcoming highway cleanly framed
    const aspect = this.camera.aspect || 16 / 9;
    const isCockpit = this.cameraMode === 'first-person';
    const aspectFovOffset =
      aspect > 1.88
        ? -Math.min(3.5, (aspect - 1.88) * 6.5)
        : aspect < 1.55
          ? Math.min(
              isCockpit ? 11.0 : 4.5,
              (1.55 - Math.max(0.65, aspect)) * (isCockpit ? 13 : 10),
            )
          : 0;
    const targetFov =
      baseFov +
      aspectFovOffset +
      Math.min(12.5, speedRatio * 7.5) +
      (nitrousActive ? 4.2 : 0);
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateRearViewMirrorsIfVisible(): void {
    const rig = this.motorcycleModels.getActiveRig();
    if (!rig || !rig.root.visible || !rig.mirrors) return;

    const isShowroom = this.screen === 'showroom';
    const isRacing = this.screen === 'racing';
    const isMenuShowcase =
      (this.screen === 'menu' ||
        this.screen === 'modes' ||
        this.screen === 'career' ||
        this.screen === 'missions' ||
        this.screen === 'police-chase') &&
      rig.root.visible;

    if (!isShowroom && !isRacing && !isMenuShowcase) return;
    if (isRacing && this.cameraMode === 'front') return;

    const highPriorityView = isRacing && this.cameraMode === 'first-person';
    this.mirrorRenderer.renderMirrors({
      renderer: this.renderer,
      scene: this.scene,
      bikeBody: rig.bikeBody,
      mirrorAssembly: rig.mirrors.mirrorGroup,
      leftGlassMesh: rig.mirrors.leftGlassMesh,
      rightGlassMesh: rig.mirrors.rightGlassMesh,
      riderObjectsToHide: [this.riderModels.getRiderRoot()],
      altitudeM: isRacing ? this.physics.state.altitudeM : 0,
      flightDeploy01: isRacing ? this.physics.state.flightDeploy01 : 0,
      tier: this.effectiveQuality,
      isSoftwareGl: this.isSoftwareGl,
      highPriorityView,
      isShowroom,
      isNightEnv: this.isDarkOrFogEnvironment(),
    });
  }

  private computeModeObjectiveOverlay(): {
    text: string | null;
    ratio: number | null;
  } {
    if (this.activeMission || this.gameMode === 'police-chase') {
      return { text: null, ratio: null };
    }
    const distKm = this.physics.state.distanceM / 1000;
    if (this.gameMode === 'championship') {
      const distProgress = Math.min(1, distKm / 6.5);
      const overtakeProgress = Math.min(1, this.overtakeCount / 12);
      return {
        text: `Championship Cup: ${distKm.toFixed(2)}/6.50 km · ${this.overtakeCount}/12 Overtakes`,
        ratio: (distProgress + overtakeProgress) * 0.5,
      };
    }
    if (this.gameMode === 'quick-race') {
      return {
        text: `Quick Race Sprint: ${distKm.toFixed(2)} / 4.50 km`,
        ratio: Math.min(1, distKm / 4.5),
      };
    }
    if (this.gameMode === 'traffic-challenge') {
      return {
        text: `Traffic Challenge: ${this.overtakeCount} / 18 Overtakes`,
        ratio: Math.min(1, this.overtakeCount / 18),
      };
    }
    if (this.gameMode === 'wheelie-challenge') {
      return {
        text: `Wheelie Challenge: ${this.wheelieTimeSec.toFixed(1)}s / 16.0s`,
        ratio: Math.min(1, this.wheelieTimeSec / 16),
      };
    }
    if (this.gameMode === 'endless-highway') {
      const tier = 1 + Math.floor(distKm / 2);
      return {
        text: `Endless Sector ${tier} · ${(1 + (tier - 1) * 0.15).toFixed(2)}x Multiplier`,
        ratio: Math.min(1, (distKm % 2) / 2),
      };
    }
    return { text: null, ratio: null };
  }

  private buildTelemetrySnapshot(
    throttle = 0,
    brake = 0,
    forcedMissionResult?: boolean,
  ): TelemetrySnapshot {
    const spec = this.activeSpec;
    const ps = this.physics.state;
    const modeObj = this.computeModeObjectiveOverlay();
    return {
      speedKmh: Math.round(ps.speedKmh),
      speedMs: ps.speedMs,
      rpm: Math.round(ps.rpm),
      redlineRpm: spec.redlineRpm,
      gear: ps.gear,
      isNeutral:
        this.riderActionState !== 'RIDING'
          ? !this.shouldEngineAudioRun() ||
            this.riderActionState !== 'ENGINE_STARTING' ||
            ps.speedKmh < 0.5
          : ps.gear === 1 &&
            ps.speedKmh < 0.5 &&
            throttle < 0.05 &&
            !ps.nitrousActive,
      maxGears: spec.gearRatios.length,
      leanAngleDeg: Number(ps.leanAngleDeg.toFixed(1)),
      pitchAngleDeg: Number(ps.pitchAngleDeg.toFixed(1)),
      wheelieAngleDeg: Number(ps.wheelieAngleDeg.toFixed(1)),
      isWheelie: ps.isWheelie,
      lateralPositionM: Number(ps.lateralPositionM.toFixed(2)),
      distanceKm: Number((ps.distanceM / 1000).toFixed(2)),
      nitrousCharge: Math.round(ps.nitrousCharge),
      nitrousActive: ps.nitrousActive,
      throttle,
      brake,
      overtakeCount: this.overtakeCount,
      nearMissCount: this.nearMissCount,
      nearMissCombo: this.nearMissCombo,
      wheelieTimeSec: Number(this.wheelieTimeSec.toFixed(2)),
      bestWheelieStreakSec: Number(this.bestWheelieStreakSec.toFixed(2)),
      survivalStreakSec: Number(this.survivalStreakSec.toFixed(1)),
      bestSurvivalStreakSec: Number(this.bestSurvivalStreakSec.toFixed(1)),
      collisionCount: this.collisionCount,
      score: Math.round(this.score),
      sessionTimeSec: this.sessionTimeSec,
      timeRemainingSec: this.timeRemainingSec,
      topSpeedReachedKmh: Math.round(this.topSpeedReachedKmh),
      collisionWarning: this.collisionWarning,
      isPaused: this.isPaused,
      isFinished: this.isFinished,
      headlightsOn: this.headlightsOn,
      beamMode: this.beamMode,
      indicatorMode: this.indicatorMode,
      indicatorBlinkOn: this.indicatorBlinkOn,
      hornActive: this.hornActive,
      isFlyingBike: Boolean(spec.isFlyingBike),
      flightActive: ps.flightActive,
      flightPhase: ps.flightPhase,
      altitudeM: Number(ps.altitudeM.toFixed(1)),
      verticalSpeedMs: Number(ps.verticalVelocityMs.toFixed(1)),
      nosTopSpeedKmh: spec.nosTopSpeedKmh ?? Math.round(spec.topSpeedKmh * 1.12),
      riderActionState: this.riderActionState,
      isMountFeatureAllowed: isDismountModeAllowed(this.gameMode),
      canDismountBike: this.isBikeStableForDismount(),
      canMountBike:
        this.screen === 'racing' &&
        !this.isPaused &&
        !this.isFinished &&
        isDismountModeAllowed(this.gameMode) &&
        this.riderActionState === 'STANDING',
      modeObjectiveText: modeObj.text,
      modeProgressRatio: modeObj.ratio,
      environmentId: this.environmentId,
      weather: this.weather,
      activeMission: this.evaluateMissionProgress(forcedMissionResult),
      policeChase:
        this.gameMode === 'police-chase' && this.activePoliceChallenge
          ? this.latestPoliceSnapshot ??
            this.police.buildSnapshot(
              ps.distanceM / 1000,
              this.topSpeedReachedKmh,
            )
          : null,
    };
  }

  private emitTelemetryNow(throttle = 0, brake = 0): void {
    this.callbacks.onTelemetry?.(this.buildTelemetrySnapshot(throttle, brake));
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const vv = window.visualViewport;
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(
      1,
      Math.round(rect.width || this.container.clientWidth || vv?.width || window.innerWidth),
    );
    const height = Math.max(
      1,
      Math.round(
        rect.height || this.container.clientHeight || vv?.height || window.innerHeight,
      ),
    );
    const targetDpr = this.getEffectivePixelRatio();

    // Avoid unnecessary WebGL backbuffer reallocations when dimensions and DPR have not changed
    if (
      width === this.lastViewportWidth &&
      height === this.lastViewportHeight &&
      Math.abs(targetDpr - this.lastViewportDpr) < 0.01
    ) {
      return;
    }

    this.lastViewportWidth = width;
    this.lastViewportHeight = height;
    this.lastViewportDpr = targetDpr;
    this.pausedSettledRendered = false;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.setSize(width, height, false);
  };

  private handleOrientationResize = (): void => {
    this.handleResize();
    if (this.resizeSettleTimer !== null) {
      window.clearTimeout(this.resizeSettleTimer);
    }
    this.resizeSettleTimer = window.setTimeout(() => {
      this.resizeSettleTimer = null;
      this.handleResize();
    }, 160);
  };

  private handleVisibilityChange = (): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.tabHidden = true;
      this.loopRunning = false;
      window.cancelAnimationFrame(this.frameId);
      window.clearTimeout(this.frameId);
      this.frameId = 0;
      this.input.resetTouch();
      this.audio.setHornActive(false);
      this.hornActive = false;
      if (this.screen === 'racing' && !this.isPaused && !this.isFinished) {
        this.setPaused(true);
      }
    } else {
      this.tabHidden = false;
      this.lastTimestamp = performance.now();
      this.autoScaleWarmupTimer = Math.max(this.autoScaleWarmupTimer, 1.5);
      this.pausedSettledRendered = false;
      if (!this.renderPaused && !this.loopRunning) {
        this.startLoop();
      }
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.pausedSettledRendered = false;
    this.callbacks.onContextLost?.(false);
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.resizeSettleTimer !== null) {
      window.clearTimeout(this.resizeSettleTimer);
      this.resizeSettleTimer = null;
    }
    this.containerResizeObserver?.disconnect();
    this.containerResizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationResize);
    document.removeEventListener('fullscreenchange', this.handleOrientationResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.handleContextLost,
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );

    this.speedLines.geometry.dispose();
    this.speedLineMat.dispose();
    this.sparkLines.geometry.dispose();
    this.sparkMat.dispose();

    this.input.detach();
    if (this.ownsAudio) {
      this.audio.dispose();
    }
    this.perfDiagnostics.dispose();
    this.orbitControls.dispose();
    this.environment.dispose();
    this.traffic.dispose();
    this.police.dispose();
    this.motorcycleModels.dispose();
    this.mirrorRenderer.dispose();
    this.riderModels.dispose();
    this.envTexture?.dispose();
    this.renderer.dispose();
  }
}
