import type { GameMode } from '../types/game';

export interface GameModeMeta {
  id: GameMode;
  title: string;
  tagline: string;
  description: string;
  objectiveSummary: string;
  rewardProfile: string;
  accentHex: string;
  gradientCss: string;
  hubRoute?: 'career' | 'police-chase';
  timeLimitSec?: number;
  targetDistanceKm?: number;
  targetOvertakes?: number;
  targetWheelieSec?: number;
  trafficDensity: number;
}

export const ALL_GAME_MODES: GameModeMeta[] = [
  {
    id: 'free-ride',
    title: 'Free Ride',
    tagline: 'Open Highway Telemetry',
    description:
      'Ride without timers across any of the 7 global racing corridors. Test upgrades, weather, and top velocity at your own pace.',
    objectiveSummary: 'Unlimited distance · Dynamic weather & traffic',
    rewardProfile: '1.0× CR & XP',
    accentHex: '#38BDF8',
    gradientCss:
      'linear-gradient(135deg, rgba(12,26,46,0.96) 0%, rgba(10,14,24,0.96) 55%, rgba(56,189,248,0.18) 100%)',
    trafficDensity: 1.0,
  },
  {
    id: 'quick-race',
    title: 'Quick Race',
    tagline: '4.5 km Expressway Sprint',
    description:
      'High-intensity point-to-point highway sprint. Clear 4.5 km before the 70-second clock expires to claim the sprint podium bonus.',
    objectiveSummary: 'Cover 4.5 km within 70 seconds',
    rewardProfile: '1.3× + 3,500 CR Sprint Bonus',
    accentHex: '#2563EB',
    gradientCss:
      'linear-gradient(135deg, rgba(12,22,48,0.96) 0%, rgba(10,14,24,0.96) 58%, rgba(37,99,235,0.24) 100%)',
    timeLimitSec: 70,
    targetDistanceKm: 4.5,
    trafficDensity: 1.15,
  },
  {
    id: 'career',
    title: 'Career Mode',
    tagline: '6 Chapters · 18 Pro Events',
    description:
      'Rise from Urban Qualifier to Apex World Legend. Earn Bronze, Silver, and Gold medals and unlock elite superbikes.',
    objectiveSummary: 'Bronze/Silver/Gold medals · Unlock superbikes',
    rewardProfile: '1.25× + Event Bounties',
    accentHex: '#F59E0B',
    gradientCss:
      'linear-gradient(135deg, rgba(34,24,10,0.96) 0%, rgba(12,15,24,0.96) 58%, rgba(245,158,11,0.22) 100%)',
    hubRoute: 'career',
    trafficDensity: 1.05,
  },
  {
    id: 'championship',
    title: 'Championship',
    tagline: 'Grand Prix Superbike Cup',
    description:
      'High-stakes flagship championship run. Cover 6.5 km and complete 12 highway overtakes inside 90 seconds to hoist the Cup.',
    objectiveSummary: '6.5 km + 12 overtakes in 90s',
    rewardProfile: '1.52× + 6,500 CR Cup Bonus',
    accentHex: '#FACC15',
    gradientCss:
      'linear-gradient(135deg, rgba(38,28,8,0.96) 0%, rgba(10,14,24,0.96) 58%, rgba(250,204,21,0.24) 100%)',
    timeLimitSec: 90,
    targetDistanceKm: 6.5,
    targetOvertakes: 12,
    trafficDensity: 1.32,
  },
  {
    id: 'endless-highway',
    title: 'Endless Highway',
    tagline: 'Non-Stop Endurance Marathon',
    description:
      'Push your endurance and top-end focus across an infinite highway with escalating distance multipliers and rolling traffic.',
    objectiveSummary: 'Survive & maximize distance multiplier',
    rewardProfile: '1.25× Distance Payout',
    accentHex: '#10B981',
    gradientCss:
      'linear-gradient(135deg, rgba(8,28,22,0.96) 0%, rgba(10,14,24,0.96) 58%, rgba(16,185,129,0.2) 100%)',
    trafficDensity: 1.18,
  },
  {
    id: 'time-trial',
    title: 'Time Trial',
    tagline: '75-Second Velocity Attack',
    description:
      'Pure against-the-clock superbike speed attack. Chain slipstream overtakes and nitrous boosts to set unbeatable records.',
    objectiveSummary: '75s clock · Maximize velocity & score',
    rewardProfile: '1.2× CR & XP',
    accentHex: '#0EA5E9',
    gradientCss:
      'linear-gradient(135deg, rgba(10,24,38,0.96) 0%, rgba(10,14,24,0.96) 58%, rgba(14,165,233,0.22) 100%)',
    timeLimitSec: 75,
    trafficDensity: 1.1,
  },
  {
    id: 'traffic-challenge',
    title: 'Traffic Challenge',
    tagline: 'Dense Multi-Class Gauntlet',
    description:
      'Slice through heavy multi-lane cars, SUVs, delivery vans, buses, and trucks. Complete 18 clean overtakes within 80 seconds.',
    objectiveSummary: '18 overtakes in 80s · Dense traffic',
    rewardProfile: '1.4× + 4,200 CR Clear Bonus',
    accentHex: '#EA580C',
    gradientCss:
      'linear-gradient(135deg, rgba(34,16,10,0.96) 0%, rgba(10,14,24,0.96) 58%, rgba(234,88,12,0.24) 100%)',
    timeLimitSec: 80,
    targetOvertakes: 18,
    trafficDensity: 1.5,
  },
  {
    id: 'wheelie-challenge',
    title: 'Wheelie Challenge',
    tagline: 'Precision Stunt Mastery',
    description:
      'Hold Left Shift or Wheelie pad to balance high-speed wheelies down the expressway. Hold 16 seconds total within 75 seconds.',
    objectiveSummary: '16s total wheelie time in 75s',
    rewardProfile: '1.35× + 4,000 CR Stunt Bonus',
    accentHex: '#E11D48',
    gradientCss:
      'linear-gradient(135deg, rgba(36,10,20,0.96) 0%, rgba(10,14,24,0.96) 58%, rgba(225,29,72,0.24) 100%)',
    timeLimitSec: 75,
    targetWheelieSec: 16,
    trafficDensity: 0.95,
  },
  {
    id: 'police-chase',
    title: 'Police Chase',
    tagline: '5-Level Interceptor Pursuit',
    description:
      'Outrun Police SUVs, Sports Patrols, and Hyper-Interceptors across four difficulty tiers. Break the perimeter before getting boxed in.',
    objectiveSummary: '5 Wanted levels · 4 difficulties · Escape bounties',
    rewardProfile: 'Up to 2.8× CR & XP',
    accentHex: '#3B82F6',
    gradientCss:
      'linear-gradient(135deg, rgba(10,18,38,0.96) 0%, rgba(24,10,16,0.96) 55%, rgba(59,130,246,0.26) 100%)',
    hubRoute: 'police-chase',
    trafficDensity: 1.12,
  },
];

export function getGameModeMeta(mode: GameMode): GameModeMeta {
  return ALL_GAME_MODES.find((m) => m.id === mode) ?? ALL_GAME_MODES[0];
}
