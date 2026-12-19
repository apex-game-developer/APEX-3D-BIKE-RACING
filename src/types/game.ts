export type AppScreen =
  | 'loading'
  | 'auth'
  | 'menu'
  | 'modes'
  | 'showroom'
  | 'career'
  | 'missions'
  | 'garage-hq'
  | 'police-chase'
  | 'racing';

export type GameMode =
  | 'free-ride'
  | 'quick-race'
  | 'career'
  | 'championship'
  | 'endless-highway'
  | 'time-trial'
  | 'highway-rush'
  | 'traffic-challenge'
  | 'wheelie-challenge'
  | 'police-chase';

export type RiderActionState =
  | 'RIDING'
  | 'STOPPING'
  | 'PARKING'
  | 'SIDE_STAND_DEPLOYING'
  | 'DISMOUNTING'
  | 'STANDING'
  | 'APPROACHING_BIKE'
  | 'MOUNTING'
  | 'SIDE_STAND_RETRACTING'
  | 'ENGINE_STARTING';

export function isDismountModeAllowed(mode: GameMode): boolean {
  return mode === 'free-ride' || mode === 'endless-highway';
}

export type TimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';

export type WeatherMode = 'clear' | 'rain' | 'fog' | 'wet';

export type ResolvedGraphicsTier = 'low' | 'medium' | 'high' | 'ultra';

export type GraphicsQuality = 'auto' | ResolvedGraphicsTier;

export type MedalTier = 'bronze' | 'silver' | 'gold';

export type HeadlightBeamMode = 'low' | 'high';

export type TurnSignalMode = 'off' | 'left' | 'right' | 'hazard';

export type ShowroomCameraAngle = 'hero' | 'front' | 'side' | 'rear' | 'cockpit';

export type EnvironmentId =
  | 'metropolitan'
  | 'neon-night'
  | 'mountain'
  | 'desert'
  | 'coastal'
  | 'rainy-urban'
  | 'futuristic';

export type CameraMode =
  | 'chase'
  | 'low-chase'
  | 'front'
  | 'side'
  | 'first-person';

export type BikeClass =
  | 'Supersport'
  | 'Superbike'
  | 'Streetfighter'
  | 'Hyperbike'
  | 'Premium Flying';

export type FlightPhase =
  | 'ground'
  | 'taking-off'
  | 'flying'
  | 'stabilizing'
  | 'landing';

export type ExhaustFinish = 'titanium' | 'carbon' | 'chrome' | 'burnt-blue';

export type VisualFxType = 'none' | 'nitro-flame' | 'underglow' | 'sparks';

export type FairingStyle =
  | 'vortex-aero'
  | 'split-winglet'
  | 'twin-duct'
  | 'naked-shroud'
  | 'teardrop-hyper'
  | 'shark-endurance'
  | 'stealth-faceted'
  | 'retro-halfcowl'
  | 'gp-monocoque'
  | 'sculpted-gt';

export type TankStyle =
  | 'sculpted-race'
  | 'deep-scallop'
  | 'angular-stealth'
  | 'muscular-naked'
  | 'long-hyper'
  | 'endurance-hump'
  | 'compact-track';

export type HeadlightStyle =
  | 'twin-blade'
  | 'v-fang'
  | 'cyclops-intake'
  | 'dual-halo'
  | 'stacked-projector'
  | 'wrap-visor'
  | 'triple-led'
  | 'split-brow';

export type TailStyle =
  | 'razor-gp'
  | 'aero-tunnel'
  | 'stubby-fighter'
  | 'dual-sport'
  | 'speed-fin'
  | 'monoposto-blade';

export type ExhaustStyle =
  | 'underslung-gp'
  | 'dual-undertail'
  | 'side-carbon-mega'
  | 'twin-symmetrical'
  | 'triple-shorty'
  | 'belly-slash'
  | 'high-titanium';

export type WheelSpokeStyle =
  | 'split-5y'
  | 'forged-10'
  | 'tri-blade'
  | 'turbine-6'
  | 'mesh-7';

export type SwingarmStyle = 'gull-double' | 'single-sided' | 'truss-braced';

export type FrameStyle = 'twin-spar-alu' | 'trellis-steel' | 'carbon-mono';

export interface MotorcycleDesignDNA {
  fairing: FairingStyle;
  tank: TankStyle;
  headlight: HeadlightStyle;
  tail: TailStyle;
  exhaust: ExhaustStyle;
  wheels: WheelSpokeStyle;
  swingarm: SwingarmStyle;
  frame: FrameStyle;
  forkColorHex: string;
  caliperColorHex: string;
  frameColorHex: string;
  wheelbaseM: number;       // 1.38 .. 1.50
  frontTireWidthM: number;  // 0.115 .. 0.132 (medium-width front)
  rearTireWidthM: number;   // 0.175 .. 0.215 (moderately wider rear)
  seatHeightM: number;      // 0.80 .. 0.86
  handlebarWidthM: number;  // 0.64 .. 0.78
  handlebarHeightM: number; // 0.85 .. 1.00
  handlebarZ: number;       // -0.42 .. -0.30
  footpegY: number;         // 0.36 .. 0.44
  footpegZ: number;         // 0.14 .. 0.26
  hasWinglets: boolean;
  windscreenTint: number;
  noseLengthScale: number;  // 0.88 .. 1.15
  tailLengthScale: number;  // 0.82 .. 1.15
  tankWidthScale: number;   // 0.90 .. 1.16
  engineLayout: 'inline4' | 'v4' | 'vtwin' | 'triple' | 'supercharged4';
}

export interface BikeLivery {
  id: string;
  name: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  finish: 'gloss' | 'satin' | 'metallic';
}

export interface BikeCustomization {
  bodyColorHex: string | null; // null = use active livery primaryHex
  wheelColorHex: string;
  rimStyle: WheelSpokeStyle | null; // null = use bike factory design.wheels
  headlightColorHex: string;
  exhaustFinish: ExhaustFinish;
  riderSuitColorHex: string | null; // null = match bike primary color
  visualFx: VisualFxType;
}

export interface BikeAccelerationProfile {
  pickupSpeed1sKmh: number;      // Target velocity at t = 1.00s from 0 km/h standstill
  launchResponse: number;        // Throttle/clutch bite response rate (1/s)
  lowEndTorqueBias: number;      // Base torque curve floor at low RPM (0..1)
  torqueDeliverScale: number;    // Individual crank-to-wheel torque tuning multiplier
  rpmBuildRate: number;          // Engine RPM progression rate under throttle (1/s)
  launchClutchSlipRatio: number; // Launch clutch-slip RPM band fraction (0..1)
  shiftRpmFactor: number;        // Automatic upshift timing fraction of redlineRpm
  shiftCooldownSec: number;      // Gear-shift duration (seconds)
  launchGripG: number;           // Launch tire & chassis traction envelope (G)
  lowSpeedBoost: number;         // Low-speed drivetrain torque multiplication
  midSpeedGain: number;          // Midrange acceleration curve shaping
  highSpeedGain: number;         // High-speed acceleration curve shaping
}

export interface FlightBikeSpecs {
  hoverAltitudeM: number;
  minCruiseAltitudeM: number;
  maxAltitudeM: number;
  climbRateMs: number;
  descendRateMs: number;
  propulsionLabel: string;
  energySignatureHex: string;
}

export interface MotorcycleSpec {
  id: string;
  manufacturer: string;
  model: string;
  year: number;
  bikeClass: BikeClass;
  engineConfig: string;
  displacementCc: number;
  horsepower: number;
  torqueNm: number;
  wetWeightKg: number;
  topSpeedKmh: number;
  nosTopSpeedKmh?: number;
  nosPowerMultiplier?: number;
  isFlyingBike?: boolean;
  brakingCategory?: string;
  flightSpecs?: FlightBikeSpecs;
  zeroToHundredSec: number;
  redlineRpm: number;
  idleRpm: number;
  gearRatios: number[];
  finalDrive: number;
  dragCoefficient: number;
  brakeDecelMs2: number;
  maxLeanAngleDeg: number;
  steerResponsiveness: number;
  priceCredits: number;
  description: string;
  liveries: BikeLivery[];
  modelBlueprintId: string;
  enginePitchProfile:
    | 'inline4'
    | 'v4'
    | 'supercharged4'
    | 'photon-turbine'
    | 'plasma-v8'
    | 'quantum-hyperdrive';
  accelerationProfile: BikeAccelerationProfile;
  design: MotorcycleDesignDNA;
}

export interface BikeUpgradeLevels {
  engine: number;       // 0..3 Engine Performance (HP & top speed)
  acceleration: number; // 0..3 ECU / Acceleration & torque delivery
  brakes: number;       // 0..3 Carbon-ceramic braking force
  handling: number;     // 0..3 Chassis & steering agility
  suspension: number;   // 0..3 Spring & damper stability
  tires: number;        // 0..3 Grip, wet traction & lean angle
  exhaust: number;      // 0..3 Titanium exhaust (power + aero/weight)
  gearbox: number;      // 0..3 Close-ratio gearbox & quickshifter
}

export interface EffectiveBikePerformance {
  topSpeedKmh: number;
  nosTopSpeedKmh: number;
  horsepower: number;
  zeroToHundredSec: number;
  accelerationRating: number; // 0..100
  handlingRating: number;     // 0..100
  brakingRating: number;      // 0..100
  topSpeedRating: number;     // 0..100
  tractionRating: number;     // 0..100
  suspensionRating: number;   // 0..100
  brakeDecelMs2: number;
  dragCoefficient: number;
  steerResponsiveness: number;
  maxLeanAngleDeg: number;
  torqueMultiplier: number;
  gripMultiplier: number;
  suspensionStiffnessScale: number;
  shiftCooldownScale: number;
}

export interface ControlInputState {
  throttle: number; // 0..1
  brake: number;    // 0..1
  steer: number;    // -1..1 (left negative, right positive)
  nitrous: boolean;
  wheelie: boolean;
  horn: boolean;
  ascend: boolean;
  descend: boolean;
  flightToggleRequested: boolean;
  stabiliseRequested: boolean;
  landRequested: boolean;
  shiftUpRequested: boolean;
  shiftDownRequested: boolean;
  cameraToggleRequested: boolean;
  headlightToggleRequested: boolean;
  beamModeToggleRequested: boolean;
  indicatorLeftToggleRequested: boolean;
  indicatorRightToggleRequested: boolean;
  hazardToggleRequested: boolean;
  mountToggleRequested: boolean;
  pauseRequested: boolean;
}

export type MissionObjectiveType =
  | 'distance'
  | 'top-speed'
  | 'overtake'
  | 'traffic-sprint'
  | 'clean-run'
  | 'wheelie'
  | 'survival';

export interface CareerMission {
  id: string;
  chapterId: string;
  indexInChapter: number;
  title: string;
  subtitle: string;
  objectiveType: MissionObjectiveType;
  objectiveLabel: string;
  targetValue: number; // km for distance/clean-run, km/h for top-speed, count for overtake/traffic-sprint
  secondaryTargetSpeedKmh?: number;
  timeLimitSec: number;
  trafficDensity: number; // 0.7 .. 1.65
  environmentId: EnvironmentId;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  rewardCredits: number;
  rewardXp: number;
  unlockBikeId?: string;
  maxCollisions?: number;
}

export interface CareerChapter {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  requiredCompletedMissions: number;
  rewardBikeId: string;
  missions: CareerMission[];
}

export interface CareerAchievement {
  id: string;
  title: string;
  description: string;
  rewardCredits: number;
  rewardXp: number;
}

export interface ActiveMissionProgress {
  missionId: string;
  title: string;
  objectiveLabel: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  progressRatio: number; // 0..1
  collisions: number;
  maxCollisions: number | null;
  status: 'active' | 'completed' | 'failed';
}

export type MissionDifficulty = 'easy' | 'medium' | 'hard';

export type RacingMissionType =
  | 'distance'
  | 'speed'
  | 'overtake'
  | 'near-miss'
  | 'wheelie'
  | 'survival'
  | 'traffic';

export type MissionTrackingMode = 'cumulative' | 'peak' | 'streak';

export interface RacingMissionDefinition {
  id: string;
  title: string;
  description: string;
  type: RacingMissionType;
  difficulty: MissionDifficulty;
  trackingMode: MissionTrackingMode;
  targetValue: number;
  unit: string;
  rewardCredits: number;
  difficultyBonusCredits: number;
  rewardXp: number;
}

export interface DailyChallengeDefinition {
  id: string;
  title: string;
  description: string;
  type: RacingMissionType;
  difficulty: MissionDifficulty;
  trackingMode: MissionTrackingMode;
  targetValue: number;
  unit: string;
  rewardCredits: number;
  rewardXp: number;
}

export interface DailyChallengeState extends DailyChallengeDefinition {
  definitionId: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface DailyChallengesSave {
  dateKey: string;
  challenges: DailyChallengeState[];
}

export interface RewardCelebrationPayload {
  source:
    | 'racing-mission'
    | 'daily-challenge'
    | 'career-mission'
    | 'police-chase'
    | 'achievement';
  title: string;
  subtitle: string;
  difficulty?: MissionDifficulty;
  creditsEarned: number;
  difficultyBonusCredits: number;
  xpEarned: number;
  previousLevel: number;
  newLevel: number;
  previousXp: number;
  newXp: number;
  nextLevelXp: number;
  unlockedAchievementTitles: string[];
}

export type PoliceDifficulty = 'easy' | 'normal' | 'hard' | 'extreme';

export type PoliceVehicleType =
  | 'police-suv'
  | 'police-sports'
  | 'police-interceptor';

export type PolicePursuitStatus =
  | 'pursuit'
  | 'closing'
  | 'evading'
  | 'busted-warning'
  | 'escaped'
  | 'busted';

export interface PoliceDifficultyConfig {
  id: PoliceDifficulty;
  label: string;
  subtitle: string;
  speedScale: number;
  persistence: number;
  maxWantedLevel: number;
  escalationRate: number;
  distanceScale: number;
  timeScale: number;
  rewardMultiplier: number;
  maxCollisionsBonus: number;
}

export interface PoliceChaseChallenge {
  id: string; // `${blueprintId}:${difficulty}`
  blueprintId: string;
  difficulty: PoliceDifficulty;
  title: string;
  description: string;
  objectiveType:
    | 'escape-distance'
    | 'speed-escape'
    | 'survival-escape'
    | 'clean-escape'
    | 'full-breakout';
  objectiveSummary: string;
  targetDistanceKm: number;
  targetDurationSec: number;
  targetSpeedKmh?: number;
  maxCollisions?: number;
  timeLimitSec: number;
  rewardCredits: number;
  rewardXp: number;
  environmentId: EnvironmentId;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
}

export interface PoliceChaseSnapshot {
  challengeId: string;
  challengeTitle: string;
  difficulty: PoliceDifficulty;
  wantedLevel: number; // 1..5
  maxWantedLevel: number;
  status: PolicePursuitStatus;
  pursuingCount: number;
  escapeProgressRatio: number; // 0..1
  remainingDistanceKm: number;
  targetDistanceKm: number;
  survivalElapsedSec: number;
  targetDurationSec: number;
  speedTargetKmh: number | null;
  speedTargetMet: boolean;
  collisions: number;
  maxCollisions: number | null;
  bustedProgress: number; // 0..1
  closestUnitDistanceM: number;
  strobeIntensity: number; // 0..1 for subtle peripheral edge cue
  warningBanner: string | null;
}

export interface LiveMissionNotification {
  id: string;
  kind: 'racing-mission' | 'daily-challenge' | 'achievement' | 'police-alert';
  title: string;
  subtitle: string;
  rewardText: string;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  speedMs: number;
  rpm: number;
  redlineRpm: number;
  gear: number;
  isNeutral?: boolean;
  maxGears: number;
  leanAngleDeg: number;
  pitchAngleDeg: number;
  wheelieAngleDeg: number;
  isWheelie: boolean;
  lateralPositionM: number;
  distanceKm: number;
  nitrousCharge: number; // 0..100
  nitrousActive: boolean;
  throttle: number;
  brake: number;
  overtakeCount: number;
  nearMissCount: number;
  nearMissCombo: number;
  wheelieTimeSec: number;
  bestWheelieStreakSec: number;
  survivalStreakSec: number;
  bestSurvivalStreakSec: number;
  collisionCount: number;
  score: number;
  sessionTimeSec: number;
  timeRemainingSec: number | null;
  topSpeedReachedKmh: number;
  collisionWarning: boolean;
  isPaused: boolean;
  isFinished: boolean;
  headlightsOn: boolean;
  beamMode: HeadlightBeamMode;
  indicatorMode: TurnSignalMode;
  indicatorBlinkOn: boolean;
  hornActive: boolean;
  isFlyingBike: boolean;
  flightActive: boolean;
  flightPhase: FlightPhase;
  altitudeM: number;
  verticalSpeedMs: number;
  nosTopSpeedKmh: number;
  environmentId: EnvironmentId;
  weather: WeatherMode;
  riderActionState: RiderActionState;
  isMountFeatureAllowed: boolean;
  canDismountBike: boolean;
  canMountBike: boolean;
  modeObjectiveText: string | null;
  modeProgressRatio: number | null;
  activeMission: ActiveMissionProgress | null;
  policeChase: PoliceChaseSnapshot | null;
}

export interface GameSettings {
  masterVolume: number;      // 0..1
  engineVolume: number;      // 0..1
  hornVolume: number;        // 0..1
  sfxVolume: number;         // 0..1
  environmentVolume: number; // 0..1
  musicVolume: number;       // 0..1
  muted: boolean;
  units: 'kmh' | 'mph';
  environmentId: EnvironmentId;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  controlSensitivity: number; // 0.6..1.6
  hudVisible: boolean;
  vibrationEnabled: boolean;
  showTouchControls: boolean;
  autoTransmission: boolean;
  showPerformanceMonitor?: boolean;
}

export interface PerformanceStatsSnapshot {
  currentFps: number;
  avgFps: number;
  frameTimeMs: number;
  resolutionWidth: number;
  resolutionHeight: number;
  dpr: number;
  configuredQuality: GraphicsQuality;
  effectiveQuality: ResolvedGraphicsTier;
  activeTrafficCount: number;
  activeObjectCount: number;
  drawCalls: number;
  triangles: number;
  approxMemoryMb: number | null;
}

export interface CareerRecords {
  bestScore: number;
  bestTopSpeedKmh: number;
  longestRunKm: number;
  totalDistanceKm: number;
  totalOvertakes: number;
  totalNearMisses: number;
  totalWheelieSec: number;
  bestWheelieSec: number;
  bestSurvivalSec: number;
  runsCompleted: number;
}

export interface ProgressionSaveData {
  version: number;
  riderName: string;
  credits: number;
  xp: number;
  level: number;
  selectedBikeId: string;
  unlockedBikeIds: string[];
  selectedLiveries: Record<string, string>;
  customizations: Record<string, BikeCustomization>;
  upgrades: Record<string, BikeUpgradeLevels>;
  completedMissionIds: string[];
  missionMedals: Record<string, MedalTier>;
  unlockedAchievementIds: string[];
  pinnedRacingMissionId: string | null;
  racingMissionProgress: Record<string, number>;
  completedRacingMissionIds: string[];
  claimedRacingMissionIds: string[];
  completedPoliceChallengeIds: string[];
  dailyChallenges: DailyChallengesSave;
  records: CareerRecords;
  settings: GameSettings;
}

export interface LoadingStageEvent {
  progress: number; // 0..100
  stageLabel: string;
  detail: string;
  ready: boolean;
}

export interface RunSummary {
  mode: GameMode;
  distanceKm: number;
  topSpeedKmh: number;
  overtakes: number;
  nearMisses: number;
  wheelieTimeSec: number;
  bestSurvivalSec: number;
  score: number;
  creditsEarned: number;
  xpEarned: number;
  isNewBestScore: boolean;
  isNewTopSpeed: boolean;
  missionId?: string;
  missionTitle?: string;
  missionSucceeded?: boolean;
  medalEarned?: MedalTier;
  modeChallengeSucceeded?: boolean;
  modeChallengeSummary?: string;
  policeChallengeId?: string;
  policeChallengeTitle?: string;
  policeDifficulty?: PoliceDifficulty;
  policeEscaped?: boolean;
  policeMaxWantedLevel?: number;
  policeDurationSec?: number;
  unlockedBikeIds: string[];
  unlockedAchievementIds: string[];
  completedRacingMissionIds: string[];
  completedDailyChallengeIds: string[];
}
