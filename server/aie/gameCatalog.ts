import type {
  AIEAchievementDef,
  AIEBikeCatalogEntry,
  AIEUpgradeCategoryEntry,
} from './types.ts';

export const AIE_ENGINE_NAME = 'APEX INTELLIGENCE ENGINE';
export const AIE_ENGINE_VERSION = 'aie-1.0';

/**
 * Authoritative upgrade stage costs mirroring src/data/motorcycleDatabase.ts.
 * Do not invent prices; keep synchronized with the game catalog.
 */
export const AIE_UPGRADE_COSTS: readonly number[] = [5500, 12500, 24000];
export const AIE_MAX_UPGRADE_STAGE = AIE_UPGRADE_COSTS.length;

export const AIE_UPGRADE_CATEGORIES: readonly AIEUpgradeCategoryEntry[] = [
  { key: 'engine', label: 'Engine Performance', shortLabel: 'Engine', effect: '+5.5% HP & +2.8% Top Speed per stage' },
  { key: 'acceleration', label: 'ECU & Acceleration', shortLabel: 'Accel', effect: '+6.5% Torque Delivery & faster 0–100' },
  { key: 'brakes', label: 'Carbon-Ceramic Brakes', shortLabel: 'Brakes', effect: '+7.5% Hydraulic Stopping Power' },
  { key: 'handling', label: 'Chassis & Handling', shortLabel: 'Handling', effect: '+5.5% Steering Agility & Aero Balance' },
  { key: 'suspension', label: 'Race Suspension', shortLabel: 'Suspension', effect: '+12% Damper Control & Stability' },
  { key: 'tires', label: 'Track Slick Tyres', shortLabel: 'Tyres', effect: '+5% Traction, Wet Grip & +1.6° Lean' },
  { key: 'exhaust', label: 'Titanium Exhaust', shortLabel: 'Exhaust', effect: '+3% HP, -3% Aero Drag & +1.6% Speed' },
  { key: 'gearbox', label: 'Close-Ratio Gearbox', shortLabel: 'Gearbox', effect: '-18% Shift Time & +3.5% Launch Pull' },
];

/**
 * Exact 23 motorcycles from src/data/motorcycleDatabase.ts.
 * Preserves every bike ID, class, horsepower, top speed, flight status, and price.
 */
export const AIE_MOTORCYCLE_CATALOG: readonly AIEBikeCatalogEntry[] = [
  { id: 'vortex-r299', manufacturer: 'Vortex Moto Works', model: 'VORTEX R299', bikeClass: 'Superbike', horsepower: 205, topSpeedKmh: 299, priceCredits: 0, isFlyingBike: false, brakeDecelMs2: 15.9 },
  { id: 'apex-636-sprint', manufacturer: 'Kurogane Racing', model: 'APEX 636 SPRINT', bikeClass: 'Supersport', horsepower: 136, topSpeedKmh: 264, priceCredits: 12000, isFlyingBike: false, brakeDecelMs2: 15.1 },
  { id: 'kaze-675-triple', manufacturer: 'Albion Moto Works', model: 'KAZE 675 TRIPLE', bikeClass: 'Supersport', horsepower: 142, topSpeedKmh: 271, priceCredits: 16500, isFlyingBike: false, brakeDecelMs2: 15.6 },
  { id: 'strada-v2-890', manufacturer: 'Bellini Corse', model: 'STRADA V2 890', bikeClass: 'Supersport', horsepower: 158, topSpeedKmh: 278, priceCredits: 21000, isFlyingBike: false, brakeDecelMs2: 15.7 },
  { id: 'fury-1000-fighter', manufacturer: 'Kurogane Racing', model: 'FURY 1000 FIGHTER', bikeClass: 'Streetfighter', horsepower: 184, topSpeedKmh: 274, priceCredits: 25500, isFlyingBike: false, brakeDecelMs2: 15.7 },
  { id: 'brutale-v4-naked', manufacturer: 'Bellini Corse', model: 'BRUTALE V4 NAKED', bikeClass: 'Streetfighter', horsepower: 208, topSpeedKmh: 288, priceCredits: 32000, isFlyingBike: false, brakeDecelMs2: 16.3 },
  { id: 'venom-1290-torque', manufacturer: 'Alpen Motorsport', model: 'VENOM 1290 TORQUE', bikeClass: 'Streetfighter', horsepower: 192, topSpeedKmh: 285, priceCredits: 34500, isFlyingBike: false, brakeDecelMs2: 16.0 },
  { id: 'corsa-v4-stradale', manufacturer: 'Bellini Corse', model: 'CORSA V4 STRADALE', bikeClass: 'Superbike', horsepower: 218, topSpeedKmh: 308, priceCredits: 42000, isFlyingBike: false, brakeDecelMs2: 16.4 },
  { id: 'bavaria-m1000-apex', manufacturer: 'Bavaria Motorsport', model: 'BAVARIA M1000 APEX', bikeClass: 'Superbike', horsepower: 214, topSpeedKmh: 314, priceCredits: 47000, isFlyingBike: false, brakeDecelMs2: 16.5 },
  { id: 'raijin-r1m-factory', manufacturer: 'Akira Factory Works', model: 'RAIJIN R1M FACTORY', bikeClass: 'Superbike', horsepower: 210, topSpeedKmh: 306, priceCredits: 51000, isFlyingBike: false, brakeDecelMs2: 16.3 },
  { id: 'solaris-rsv-x', manufacturer: 'Noale Racing', model: 'SOLARIS RSV-X', bikeClass: 'Superbike', horsepower: 217, topSpeedKmh: 312, priceCredits: 54000, isFlyingBike: false, brakeDecelMs2: 16.4 },
  { id: 'phantom-zx10rr', manufacturer: 'Kurogane Heavy Ind.', model: 'PHANTOM ZX-10RR', bikeClass: 'Superbike', horsepower: 211, topSpeedKmh: 304, priceCredits: 56000, isFlyingBike: false, brakeDecelMs2: 16.1 },
  { id: 'valkyrie-1000-sp', manufacturer: 'Shinkansen Moto', model: 'VALKYRIE 1000 SP', bikeClass: 'Superbike', horsepower: 216, topSpeedKmh: 310, priceCredits: 59000, isFlyingBike: false, brakeDecelMs2: 16.4 },
  { id: 'monza-1199-evo', manufacturer: 'Bellini Corse', model: 'MONZA 1199 EVO', bikeClass: 'Superbike', horsepower: 222, topSpeedKmh: 318, priceCredits: 64000, isFlyingBike: false, brakeDecelMs2: 16.6 },
  { id: 'tempest-gt-1200', manufacturer: 'Bavaria Motorsport', model: 'TEMPEST GT-1200', bikeClass: 'Hyperbike', horsepower: 232, topSpeedKmh: 324, priceCredits: 71000, isFlyingBike: false, brakeDecelMs2: 15.6 },
  { id: 'falcon-1340-gtr', manufacturer: 'Shinkansen Moto', model: 'FALCON 1340 GT-R', bikeClass: 'Hyperbike', horsepower: 246, topSpeedKmh: 338, priceCredits: 79000, isFlyingBike: false, brakeDecelMs2: 15.5 },
  { id: 'spectre-h2-carbon', manufacturer: 'Kurogane Heavy Ind.', model: 'SPECTRE H2 CARBON', bikeClass: 'Hyperbike', horsepower: 268, topSpeedKmh: 354, priceCredits: 92000, isFlyingBike: false, brakeDecelMs2: 16.5 },
  { id: 'titan-v4r-corse', manufacturer: 'Bellini Corse', model: 'TITAN V4-R CORSE', bikeClass: 'Hyperbike', horsepower: 262, topSpeedKmh: 346, priceCredits: 104000, isFlyingBike: false, brakeDecelMs2: 17.0 },
  { id: 'hyperion-x-one', manufacturer: 'Hyperion Aero Division', model: 'HYPERION X-ONE', bikeClass: 'Hyperbike', horsepower: 288, topSpeedKmh: 366, priceCredits: 124000, isFlyingBike: false, brakeDecelMs2: 17.2 },
  { id: 'kestrel-h2r-apex', manufacturer: 'Kurogane Heavy Ind.', model: 'KESTREL H2R APEX', bikeClass: 'Hyperbike', horsepower: 318, topSpeedKmh: 386, priceCredits: 150000, isFlyingBike: false, brakeDecelMs2: 17.4 },
  { id: 'apex-phantom-x600', manufacturer: 'Apex Skunkworks Aero', model: 'APEX PHANTOM X-600', bikeClass: 'Premium Flying', horsepower: 840, topSpeedKmh: 600, priceCredits: 10000000, isFlyingBike: true, brakeDecelMs2: 24.5 },
  { id: 'titan-aero-x800', manufacturer: 'Titan Orbital Dynamics', model: 'TITAN AERO X-800', bikeClass: 'Premium Flying', horsepower: 1280, topSpeedKmh: 800, priceCredits: 15000000, isFlyingBike: true, brakeDecelMs2: 29.5 },
  { id: 'kestrel-omega-x1000', manufacturer: 'Kestrel Quantum Skunkworks', model: 'KESTREL OMEGA X-1000', bikeClass: 'Premium Flying', horsepower: 1980, topSpeedKmh: 1000, priceCredits: 20000000, isFlyingBike: true, brakeDecelMs2: 35.0 },
];

export const AIE_TOTAL_CAREER_MISSIONS = 18;
export const AIE_TOTAL_RACING_MISSIONS = 21;
export const AIE_CHAPTER_1_MISSION_IDS = ['m-1-1', 'm-1-2', 'm-1-3'] as const;

export const AIE_CAREER_MISSION_IDS = [
  'm-1-1', 'm-1-2', 'm-1-3',
  'm-2-1', 'm-2-2', 'm-2-3',
  'm-3-1', 'm-3-2', 'm-3-3',
  'm-4-1', 'm-4-2', 'm-4-3',
  'm-5-1', 'm-5-2', 'm-5-3',
  'm-6-1', 'm-6-2', 'm-6-3',
] as const;

/**
 * Exact 17 real achievements and evaluation thresholds matching ProgressionStore.ts.
 */
export const AIE_ACHIEVEMENTS: readonly AIEAchievementDef[] = [
  { id: 'ach-first-ride', title: 'First Ride', description: 'Complete your first highway session.', rewardCredits: 2000, rewardXp: 200, metric: 'runsCompleted', targetValue: 1, unit: 'run', trackableProgress: true },
  { id: 'ach-speed-250', title: 'Subsonic Rider', description: 'Reach 250 km/h on any motorcycle.', rewardCredits: 3000, rewardXp: 350, metric: 'bestTopSpeedKmh', targetValue: 250, unit: 'km/h', trackableProgress: true },
  { id: 'ach-speed-demon', title: 'Speed Demon', description: 'Reach 280 km/h on any expressway run.', rewardCredits: 5500, rewardXp: 600, metric: 'bestTopSpeedKmh', targetValue: 280, unit: 'km/h', trackableProgress: true },
  { id: 'ach-speed-300', title: '300 KM/H Club', description: 'Break the legendary 300 km/h barrier.', rewardCredits: 7500, rewardXp: 800, metric: 'bestTopSpeedKmh', targetValue: 300, unit: 'km/h', trackableProgress: true },
  { id: 'ach-speed-360', title: 'Hyperbike Velocity', description: 'Exceed 360 km/h with boost or hyperbike aero.', rewardCredits: 15000, rewardXp: 1500, metric: 'bestTopSpeedKmh', targetValue: 360, unit: 'km/h', trackableProgress: true },
  { id: 'ach-nearmiss-10', title: 'Thread the Needle', description: 'Accumulate 10 career near-miss overtakes.', rewardCredits: 3500, rewardXp: 400, metric: 'totalNearMisses', targetValue: 10, unit: 'near misses', trackableProgress: true },
  { id: 'ach-overtaking-expert', title: 'Overtaking Expert', description: 'Complete 50 clean traffic overtakes across your career.', rewardCredits: 6500, rewardXp: 700, metric: 'totalOvertakes', targetValue: 50, unit: 'overtakes', trackableProgress: true },
  { id: 'ach-nearmiss-50', title: 'Phantom Passer', description: 'Accumulate 50 career near-miss overtakes.', rewardCredits: 10000, rewardXp: 1100, metric: 'totalNearMisses', targetValue: 50, unit: 'near misses', trackableProgress: true },
  { id: 'ach-wheelie-master', title: 'Wheelie Master', description: 'Accumulate 30 seconds of wheelie ride time.', rewardCredits: 7000, rewardXp: 750, metric: 'totalWheelieSec', targetValue: 30, unit: 's', trackableProgress: true },
  { id: 'ach-highway-survivor', title: 'Highway Survivor', description: 'Survive 90 continuous seconds in traffic without crashing.', rewardCredits: 8500, rewardXp: 900, metric: 'bestSurvivalSec', targetValue: 90, unit: 's', trackableProgress: true },
  { id: 'ach-dist-25', title: 'Grand Tourer', description: 'Cover 25 total kilometers across all runs.', rewardCredits: 5000, rewardXp: 600, metric: 'totalDistanceKm', targetValue: 25, unit: 'km', trackableProgress: true },
  { id: 'ach-dist-100', title: 'Endurance Veteran', description: 'Cover 100 total kilometers across all runs.', rewardCredits: 16000, rewardXp: 1800, metric: 'totalDistanceKm', targetValue: 100, unit: 'km', trackableProgress: true },
  { id: 'ach-collector-3', title: 'Paddock Collector', description: 'Own 3 or more superbikes in your garage.', rewardCredits: 6000, rewardXp: 700, metric: 'unlockedBikeCount', targetValue: 3, unit: 'bikes', trackableProgress: true },
  { id: 'ach-collector-8', title: 'Factory Fleet', description: 'Own 8 or more superbikes in your garage.', rewardCredits: 20000, rewardXp: 2200, metric: 'unlockedBikeCount', targetValue: 8, unit: 'bikes', trackableProgress: true },
  { id: 'ach-chapter-1', title: 'Urban Qualifier Complete', description: 'Complete all 3 missions in Career Chapter 1.', rewardCredits: 8000, rewardXp: 900, metric: 'chapter1Missions', targetValue: 3, unit: 'missions', trackableProgress: true },
  { id: 'ach-legendary-rider', title: 'Legendary Rider', description: 'Complete 10 Racing Missions or reach Rider Level 10.', rewardCredits: 25000, rewardXp: 2500, metric: 'legendaryDual', targetValue: 10, unit: 'lvl/missions', trackableProgress: true },
  { id: 'ach-career-master', title: 'Superbike Legend', description: 'Complete all 18 Career Championship events.', rewardCredits: 50000, rewardXp: 5000, metric: 'allCareerMissions', targetValue: 18, unit: 'events', trackableProgress: true },
];

export function findBikeInCatalog(bikeId: string): AIEBikeCatalogEntry {
  return (
    AIE_MOTORCYCLE_CATALOG.find((b) => b.id === bikeId) ??
    AIE_MOTORCYCLE_CATALOG[0]
  );
}

export function xpRequiredForLevel(level: number): number {
  return Math.round(1000 * Math.pow(1.26, Math.max(0, level - 1)));
}

export function getUtcDateKey(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getUtcMidnightExpiryIso(dateKey: string): string {
  const parsed = new Date(`${dateKey}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date();
    fallback.setUTCHours(24, 0, 0, 0);
    return fallback.toISOString();
  }
  parsed.setUTCDate(parsed.getUTCDate() + 1);
  return parsed.toISOString();
}
