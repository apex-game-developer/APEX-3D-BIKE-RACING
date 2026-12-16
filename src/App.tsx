import { useCallback, useEffect, useRef, useState } from 'react';
import { CareerHub } from './components/CareerHub';
import { GameModeSelector } from './components/GameModeSelector';
import { GameplayHUD } from './components/GameplayHUD';
import { LoadingScreen } from './components/LoadingScreen';
import { MainMenu } from './components/MainMenu';
import { MissionsHub } from './components/MissionsHub';
import { PerformanceOverlay } from './components/PerformanceOverlay';
import { PoliceChaseHub } from './components/PoliceChaseHub';
import { ProfileModal } from './components/ProfileModal';
import { RewardCelebrationModal } from './components/RewardCelebrationModal';
import { RotateToLandscapeOverlay } from './components/RotateToLandscapeOverlay';
import { SettingsModal } from './components/SettingsModal';
import { ShowroomGarage } from './components/ShowroomGarage';
import { AudioEngine } from './audio/AudioEngine';
import type { TouchAction } from './controls/InputController';
import { getEnvironmentInfo } from './data/careerDatabase';
import { getMotorcycleById } from './data/motorcycleDatabase';
import { GameEngine } from './engine/GameEngine';
import {
  tryLockLandscapeOrientation,
  useViewportOrientation,
} from './hooks/useViewportOrientation';
import { ALL_ACHIEVEMENTS } from './missions/MissionProgressEngine';
import {
  ProgressionStore,
  xpForNextLevel,
} from './progression/ProgressionStore';
import type {
  AppScreen,
  BikeCustomization,
  BikeUpgradeLevels,
  CameraMode,
  CareerMission,
  EnvironmentId,
  GameMode,
  GameSettings,
  LiveMissionNotification,
  LoadingStageEvent,
  PerformanceStatsSnapshot,
  PoliceChaseChallenge,
  ProgressionSaveData,
  ResolvedGraphicsTier,
  RewardCelebrationPayload,
  RunSummary,
  ShowroomCameraAngle,
  TelemetrySnapshot,
  TimeOfDay,
  WeatherMode,
} from './types/game';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  speedKmh: 0,
  speedMs: 0,
  rpm: 1500,
  redlineRpm: 16200,
  gear: 1,
  maxGears: 6,
  leanAngleDeg: 0,
  pitchAngleDeg: 0,
  wheelieAngleDeg: 0,
  isWheelie: false,
  lateralPositionM: 0,
  distanceKm: 0,
  nitrousCharge: 100,
  nitrousActive: false,
  throttle: 0,
  brake: 0,
  overtakeCount: 0,
  nearMissCount: 0,
  nearMissCombo: 0,
  wheelieTimeSec: 0,
  bestWheelieStreakSec: 0,
  survivalStreakSec: 0,
  bestSurvivalStreakSec: 0,
  collisionCount: 0,
  score: 0,
  sessionTimeSec: 0,
  timeRemainingSec: null,
  topSpeedReachedKmh: 0,
  collisionWarning: false,
  isPaused: false,
  isFinished: false,
  environmentId: 'metropolitan',
  weather: 'clear',
  headlightsOn: true,
  beamMode: 'low',
  indicatorMode: 'off',
  indicatorBlinkOn: false,
  hornActive: false,
  isFlyingBike: false,
  flightActive: false,
  flightPhase: 'ground',
  altitudeM: 0,
  verticalSpeedMs: 0,
  nosTopSpeedKmh: 335,
  riderActionState: 'RIDING',
  isMountFeatureAllowed: false,
  canDismountBike: false,
  canMountBike: false,
  modeObjectiveText: null,
  modeProgressRatio: null,
  activeMission: null,
  policeChase: null,
};

interface SessionSyncCursor {
  distanceKm: number;
  overtakes: number;
  nearMisses: number;
  wheelieTimeSec: number;
  lastSyncMs: number;
  completedMissionIds: string[];
  completedDailyIds: string[];
  unlockedAchievementIds: string[];
}

function createEmptySyncCursor(): SessionSyncCursor {
  return {
    distanceKm: 0,
    overtakes: 0,
    nearMisses: 0,
    wheelieTimeSec: 0,
    lastSyncMs: 0,
    completedMissionIds: [],
    completedDailyIds: [],
    unlockedAchievementIds: [],
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const storeRef = useRef<ProgressionStore | null>(null);
  const sessionSyncRef = useRef<SessionSyncCursor>(createEmptySyncCursor());
  const notificationTimerRef = useRef<number | null>(null);
  const [warmupRequested, setWarmupRequested] = useState(false);

  if (!storeRef.current) {
    storeRef.current = new ProgressionStore();
  }

  const [saveData, setSaveData] = useState<ProgressionSaveData>(() =>
    storeRef.current!.getSnapshot(),
  );
  const [screen, setScreen] = useState<AppScreen>('loading');
  const [loadingVisible, setLoadingVisible] = useState(true);
  const [loadingStage, setLoadingStage] = useState<LoadingStageEvent>({
    progress: 6,
    stageLabel: 'Booting Engine Architecture',
    detail: 'Preparing Three.js scene graph and procedural worlds',
    ready: false,
  });

  const [selectedMode, setSelectedMode] = useState<GameMode>('free-ride');
  const [activeMissionId, setActiveMissionId] = useState<string | undefined>(
    undefined,
  );
  const [activePoliceChallenge, setActivePoliceChallenge] =
    useState<PoliceChaseChallenge | null>(null);
  const [inspectedBikeId, setInspectedBikeId] = useState<string>(
    saveData.selectedBikeId,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [showroomInitialTab, setShowroomInitialTab] = useState<
    'catalog' | 'liveries' | 'customize' | 'upgrades'
  >('catalog');
  const [missionsInitialTab, setMissionsInitialTab] = useState<
    'missions' | 'daily' | 'achievements'
  >('missions');
  const [telemetry, setTelemetry] =
    useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [cameraMode, setCameraMode] = useState<CameraMode>(
    saveData.settings.cameraMode,
  );
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [liveNotification, setLiveNotification] =
    useState<LiveMissionNotification | null>(null);
  const [activeReward, setActiveReward] =
    useState<RewardCelebrationPayload | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [perfStats, setPerfStats] = useState<PerformanceStatsSnapshot | null>(null);
  const [resolvedGraphicsTier, setResolvedGraphicsTier] =
    useState<ResolvedGraphicsTier>('high');

  const viewport = useViewportOrientation();
  const autoPausedByPortraitRef = useRef(false);
  // Mandatory Landscape-Only Orientation across the entire game (including Startup Intro, Menu, Garage, Modes, Settings, Racing)
  const showPortraitGuard = viewport.shouldPromptLandscape;

  const showLiveNotification = useCallback((note: LiveMissionNotification) => {
    setLiveNotification(note);
    if (notificationTimerRef.current !== null) {
      window.clearTimeout(notificationTimerRef.current);
    }
    notificationTimerRef.current = window.setTimeout(() => {
      setLiveNotification(null);
      notificationTimerRef.current = null;
    }, 4200);
  }, []);

  // Subscribe to persistent progression updates
  useEffect(() => {
    const store = storeRef.current!;
    return store.subscribe((next) => {
      setSaveData(next);
    });
  }, []);

  // Cleanup notification timer on unmount
  useEffect(() => {
    return () => {
      if (notificationTimerRef.current !== null) {
        window.clearTimeout(notificationTimerRef.current);
      }
    };
  }, []);

  // Auto-enable touch controls & request best-effort landscape lock on first touch gesture
  useEffect(() => {
    if (!viewport.isTouchDevice) return;
    if (!storeRef.current!.getSnapshot().settings.showTouchControls) {
      storeRef.current!.updateSettings({ showTouchControls: true });
    }
    const handleFirstTouch = () => {
      tryLockLandscapeOrientation();
    };
    window.addEventListener('pointerdown', handleFirstTouch, {
      once: true,
      passive: true,
    });
    return () => {
      window.removeEventListener('pointerdown', handleFirstTouch);
    };
  }, [viewport.isTouchDevice]);

  // Automatically pause racing & release stuck touches when rotated to portrait,
  // and seamlessly resume when rotated back to landscape.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    if (showPortraitGuard) {
      engine.input.resetTouch();
      if (!telemetry.isPaused && !runSummary) {
        autoPausedByPortraitRef.current = true;
        engine.setPaused(true);
      }
    } else if (autoPausedByPortraitRef.current) {
      autoPausedByPortraitRef.current = false;
      if (screen === 'racing' && !runSummary && !settingsOpen) {
        engine.setPaused(false);
      }
    }
  }, [showPortraitGuard, screen, telemetry.isPaused, runSummary, settingsOpen]);

  // Lightweight zero-GPU AudioEngine created immediately so startup intro cues
  // and autoplay unlock work cleanly with zero WebGL main-thread blocking.
  useEffect(() => {
    const store = storeRef.current!;
    const initial = store.getSnapshot();
    const audio = new AudioEngine();
    audio.setSettings(initial.settings);
    audio.armAutoplayUnlock();
    audioRef.current = audio;

    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Defer heavy Three.js GameEngine construction & WebGL shader warmup until
  // after the 0.0s–3.5s logo reveal peak so the intro runs at a locked 60 FPS.
  useEffect(() => {
    if (!warmupRequested) return;
    const mountEl = canvasMountRef.current;
    const store = storeRef.current!;
    if (!mountEl || engineRef.current) return;

    let cancelled = false;
    let idleHandle: number | null = null;
    let timeoutHandle: number | null = null;

    const bootEngine = () => {
      if (cancelled || !canvasMountRef.current || engineRef.current) return;

      const initial = store.getSnapshot();
      const bike = getMotorcycleById(initial.selectedBikeId);
      const initialLivery =
        initial.selectedLiveries[bike.id] ?? bike.liveries[0].id;
      const initialUpgrades = store.getUpgradesForBike(bike.id);
      const initialCustom = store.getCustomizationForBike(bike.id);

      const engine = new GameEngine(
        canvasMountRef.current,
        bike.id,
        initialLivery,
        initialUpgrades,
        initial.settings,
        initialCustom,
        {
          onLoadingProgress: (event) => {
            if (cancelled) return;
            if (event.ready) {
              // Mount 3D menu expressway & render 1 warmup frame while keeping 60 FPS loop paused
              // until the 4.4s dissolve transition opens into the Main Menu.
              engine.setScreen('menu', { deferMusic: true });
              engine.renderWarmupFrame();
            }
            setLoadingStage(event);
          },
        onTelemetry: (snap) => {
          setTelemetry(snap);

          // Low-overhead live mission & daily challenge sync (~2 Hz or immediate on overtake/near-miss)
          if (!snap.isPaused && !snap.isFinished) {
            const cursor = sessionSyncRef.current;
            const nowMs = performance.now();
            const overtakeDelta = Math.max(
              0,
              snap.overtakeCount - cursor.overtakes,
            );
            const nearMissDelta = Math.max(
              0,
              snap.nearMissCount - cursor.nearMisses,
            );
            const intervalElapsed = nowMs - cursor.lastSyncMs >= 480;

            if (intervalElapsed || overtakeDelta > 0 || nearMissDelta > 0) {
              const distDelta = Math.max(0, snap.distanceKm - cursor.distanceKm);
              const wheelieDelta = Math.max(
                0,
                snap.wheelieTimeSec - cursor.wheelieTimeSec,
              );

              cursor.distanceKm = Math.max(cursor.distanceKm, snap.distanceKm);
              cursor.overtakes = Math.max(cursor.overtakes, snap.overtakeCount);
              cursor.nearMisses = Math.max(cursor.nearMisses, snap.nearMissCount);
              cursor.wheelieTimeSec = Math.max(
                cursor.wheelieTimeSec,
                snap.wheelieTimeSec,
              );
              cursor.lastSyncMs = nowMs;

              const result = store.applyLiveGameplayDelta(
                {
                  deltaDistanceKm: distDelta,
                  deltaOvertakes: overtakeDelta,
                  deltaNearMisses: nearMissDelta,
                  deltaWheelieSec: wheelieDelta,
                  peakSpeedKmh: snap.topSpeedReachedKmh,
                  bestWheelieStreakSec: snap.bestWheelieStreakSec,
                  bestSurvivalSec: snap.bestSurvivalStreakSec,
                },
                false,
              );

              if (result.newlyCompletedMissions.length > 0) {
                for (const m of result.newlyCompletedMissions) {
                  cursor.completedMissionIds.push(m.id);
                }
                const first = result.newlyCompletedMissions[0];
                engine.audio.playUiClick('confirm');
                showLiveNotification({
                  id: `rm-${first.id}-${nowMs}`,
                  kind: 'racing-mission',
                  title: `Mission Complete: ${first.title}`,
                  subtitle: 'Ready to collect',
                  rewardText: `+${(first.rewardCredits + first.difficultyBonusCredits).toLocaleString()} CR · +${first.rewardXp} XP`,
                });
              } else if (result.newlyCompletedDailies.length > 0) {
                for (const d of result.newlyCompletedDailies) {
                  cursor.completedDailyIds.push(d.id);
                }
                const first = result.newlyCompletedDailies[0];
                engine.audio.playUiClick('confirm');
                showLiveNotification({
                  id: `daily-${first.id}-${nowMs}`,
                  kind: 'daily-challenge',
                  title: `Daily Complete: ${first.title}`,
                  subtitle: 'Ready to collect',
                  rewardText: `+${first.rewardCredits.toLocaleString()} CR · +${first.rewardXp} XP`,
                });
              } else if (result.newlyUnlockedAchievements.length > 0) {
                for (const a of result.newlyUnlockedAchievements) {
                  cursor.unlockedAchievementIds.push(a.id);
                }
                const first = result.newlyUnlockedAchievements[0];
                engine.audio.playUiClick('confirm');
                showLiveNotification({
                  id: `ach-${first.id}-${nowMs}`,
                  kind: 'achievement',
                  title: `Achievement: ${first.title}`,
                  subtitle: 'Unlocked permanently',
                  rewardText: `+${first.rewardCredits.toLocaleString()} CR · +${first.rewardXp} XP`,
                });
              }
            }
          }
        },
        onRunFinished: (
          snap,
          finishedMode,
          missionId,
          missionSucceeded,
          policeChallenge,
        ) => {
          const cursor = sessionSyncRef.current;
          const prevSnap = store.getSnapshot();
          const prevLevel = prevSnap.level;
          const prevXp = prevSnap.xp;

          const unsyncedDelta = {
            deltaDistanceKm: Math.max(0, snap.distanceKm - cursor.distanceKm),
            deltaOvertakes: Math.max(0, snap.overtakeCount - cursor.overtakes),
            deltaNearMisses: Math.max(0, snap.nearMissCount - cursor.nearMisses),
            deltaWheelieSec: Math.max(
              0,
              snap.wheelieTimeSec - cursor.wheelieTimeSec,
            ),
            peakSpeedKmh: snap.topSpeedReachedKmh,
            bestWheelieStreakSec: snap.bestWheelieStreakSec,
            bestSurvivalSec: snap.bestSurvivalStreakSec,
          };

          const policeEscaped =
            finishedMode === 'police-chase'
              ? Boolean(missionSucceeded)
              : undefined;
          const policeMaxWantedLevel =
            finishedMode === 'police-chase'
              ? engine.police.getMaxWantedReached()
              : undefined;
          const policeDurationSec =
            finishedMode === 'police-chase'
              ? engine.police.getElapsedSec()
              : undefined;

          const isChallengeMode =
            finishedMode === 'quick-race' ||
            finishedMode === 'championship' ||
            finishedMode === 'traffic-challenge' ||
            finishedMode === 'wheelie-challenge';
          const modeChallengeSucceeded = isChallengeMode
            ? Boolean(missionSucceeded)
            : undefined;
          const modeChallengeSummary = isChallengeMode
            ? finishedMode === 'quick-race'
              ? modeChallengeSucceeded
                ? `Completed 4.5 km highway sprint in ${snap.sessionTimeSec.toFixed(1)}s.`
                : `Covered ${snap.distanceKm.toFixed(2)} / 4.50 km before time expired.`
              : finishedMode === 'championship'
                ? modeChallengeSucceeded
                  ? `Won Grand Prix Championship Cup (${snap.distanceKm.toFixed(2)} km · ${snap.overtakeCount} overtakes) with ${(snap.timeRemainingSec ?? 0).toFixed(1)}s remaining.`
                  : `Finished ${snap.distanceKm.toFixed(2)}/6.50 km and ${snap.overtakeCount}/12 overtakes before time ran out.`
                : finishedMode === 'traffic-challenge'
                  ? modeChallengeSucceeded
                    ? `Cleared ${snap.overtakeCount} highway overtakes with ${(snap.timeRemainingSec ?? 0).toFixed(1)}s to spare.`
                    : `Recorded ${snap.overtakeCount} / 18 target overtakes before the clock ran out.`
                  : modeChallengeSucceeded
                    ? `Held ${snap.wheelieTimeSec.toFixed(1)}s total wheelie time — challenge mastered.`
                    : `Held ${snap.wheelieTimeSec.toFixed(1)}s / 16.0s target wheelie duration.`
            : undefined;

          const summary = store.recordRun({
            mode: finishedMode,
            distanceKm: snap.distanceKm,
            topSpeedKmh: snap.topSpeedReachedKmh,
            overtakes: snap.overtakeCount,
            nearMisses: snap.nearMissCount,
            wheelieTimeSec: snap.wheelieTimeSec,
            bestWheelieStreakSec: snap.bestWheelieStreakSec,
            bestSurvivalSec: snap.bestSurvivalStreakSec,
            collisions: snap.collisionCount,
            timeRemainingSec: snap.timeRemainingSec ?? 0,
            score: snap.score,
            missionId,
            missionSucceeded,
            modeChallengeSucceeded,
            modeChallengeSummary,
            policeChallenge,
            policeEscaped,
            policeMaxWantedLevel,
            policeDurationSec,
            unsyncedDelta,
            sessionCompletedMissionIds: cursor.completedMissionIds,
            sessionCompletedDailyIds: cursor.completedDailyIds,
            sessionUnlockedAchievementIds: cursor.unlockedAchievementIds,
          });
          setRunSummary(summary);

          // Display professional reward animation upon completing a Career Mission or Police Chase Escape
          if (missionId && missionSucceeded && summary.missionTitle) {
            const nextSnap = store.getSnapshot();
            engine.audio.playUiClick('confirm');
            setActiveReward({
              source: 'career-mission',
              title: summary.missionTitle,
              subtitle: 'Career objective cleared with full podium payout.',
              creditsEarned: summary.creditsEarned,
              difficultyBonusCredits: 0,
              xpEarned: summary.xpEarned,
              previousLevel: prevLevel,
              newLevel: nextSnap.level,
              previousXp: prevXp,
              newXp: nextSnap.xp,
              nextLevelXp: xpForNextLevel(nextSnap.level),
              unlockedAchievementTitles: summary.unlockedAchievementIds.map(
                (id) => ALL_ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id,
              ),
            });
          } else if (
            finishedMode === 'police-chase' &&
            policeEscaped &&
            policeChallenge
          ) {
            const nextSnap = store.getSnapshot();
            setActiveReward({
              source: 'police-chase',
              title: policeChallenge.title,
              subtitle: `Evaded Wanted Level ${policeMaxWantedLevel ?? 1} pursuit across ${summary.distanceKm.toFixed(2)} km.`,
              creditsEarned: summary.creditsEarned,
              difficultyBonusCredits: 0,
              xpEarned: summary.xpEarned,
              previousLevel: prevLevel,
              newLevel: nextSnap.level,
              previousXp: prevXp,
              newXp: nextSnap.xp,
              nextLevelXp: xpForNextLevel(nextSnap.level),
              unlockedAchievementTitles: summary.unlockedAchievementIds.map(
                (id) => ALL_ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id,
              ),
            });
          } else if (
            finishedMode === 'championship' &&
            modeChallengeSucceeded
          ) {
            const nextSnap = store.getSnapshot();
            engine.audio.playUiClick('confirm');
            setActiveReward({
              source: 'career-mission',
              title: 'Superbike Championship Cup',
              subtitle: `Grand Prix podium secured across ${summary.distanceKm.toFixed(2)} km with ${summary.overtakes} clean overtakes.`,
              creditsEarned: summary.creditsEarned,
              difficultyBonusCredits: 6500,
              xpEarned: summary.xpEarned,
              previousLevel: prevLevel,
              newLevel: nextSnap.level,
              previousXp: prevXp,
              newXp: nextSnap.xp,
              nextLevelXp: xpForNextLevel(nextSnap.level),
              unlockedAchievementTitles: summary.unlockedAchievementIds.map(
                (id) => ALL_ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id,
              ),
            });
          }
        },
        onPauseToggle: (paused) => {
          if (paused) {
            store.flushProgressToStorage();
          }
        },
        onCameraModeChanged: (nextCam) => {
          setCameraMode(nextCam);
          store.updateSettings({ cameraMode: nextCam });
        },
        onContextLost: (lost) => {
          setContextLost(lost);
        },
        onPerformanceStats: (stats) => {
          setPerfStats(stats);
        },
        onGraphicsQualityResolved: (tier) => {
          setResolvedGraphicsTier(tier);
        },
      },
      {
        sharedAudio: audioRef.current ?? undefined,
        startRenderPaused: true,
      },
    );

      engineRef.current = engine;
      setResolvedGraphicsTier(engine.getEffectiveGraphicsTier());
      void engine.initialize();
    };

    const win = window as unknown as {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleHandle = win.requestIdleCallback(bootEngine, { timeout: 140 });
    } else {
      timeoutHandle = window.setTimeout(bootEngine, 16);
    }

    return () => {
      cancelled = true;
      if (idleHandle !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== null) {
        window.clearTimeout(timeoutHandle);
      }
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [warmupRequested, showLiveNotification]);

  const handleStartRace = useCallback(
    (
      mode: GameMode,
      overrideBikeId?: string,
      missionId?: string,
      policeChallenge?: PoliceChaseChallenge,
    ) => {
      const engine = engineRef.current;
      const store = storeRef.current!;
      store.ensureDailyChallengesFresh(true);

      if (overrideBikeId) {
        const currentSnap = store.getSnapshot();
        if (currentSnap.unlockedBikeIds.includes(overrideBikeId)) {
          store.selectBike(overrideBikeId);
        }
      }

      const snap = store.getSnapshot();
      const bike = getMotorcycleById(snap.selectedBikeId);
      const liveryId = snap.selectedLiveries[bike.id] ?? bike.liveries[0].id;
      const upgrades = store.getUpgradesForBike(bike.id);
      const customization = store.getCustomizationForBike(bike.id);

      sessionSyncRef.current = createEmptySyncCursor();
      setLiveNotification(null);
      engine?.audio.playUiClick('confirm');
      setSelectedMode(mode);
      setActiveMissionId(mode === 'career' ? missionId : undefined);
      setActivePoliceChallenge(
        mode === 'police-chase' ? policeChallenge ?? null : null,
      );
      setInspectedBikeId(bike.id);
      setRunSummary(null);
      setScreen('racing');
      if (viewport.isTouchDevice) {
        tryLockLandscapeOrientation();
      }
      engine?.setScreen('racing', {
        mode,
        missionId: mode === 'career' ? missionId : undefined,
        policeChallenge:
          mode === 'police-chase' ? policeChallenge : undefined,
        bikeId: bike.id,
        liveryId,
        customization,
        upgrades,
        autoTransmission: snap.settings.autoTransmission,
        environmentId: snap.settings.environmentId,
        timeOfDay: snap.settings.timeOfDay,
        weather: snap.settings.weather,
      });
    },
    [viewport.isTouchDevice],
  );

  const handleLaunchCareerMission = useCallback(
    (mission: CareerMission) => {
      handleStartRace('career', undefined, mission.id);
    },
    [handleStartRace],
  );

  const handleLaunchPoliceChase = useCallback(
    (challenge: PoliceChaseChallenge) => {
      handleStartRace('police-chase', undefined, undefined, challenge);
    },
    [handleStartRace],
  );

  const handleOpenModes = useCallback(() => {
    const engine = engineRef.current;
    const store = storeRef.current!;
    store.flushProgressToStorage();
    const snap = store.getSnapshot();
    engine?.audio.playUiClick('select');
    setRunSummary(null);
    setLiveNotification(null);
    setScreen('modes');
    engine?.setScreen('modes', {
      environmentId: snap.settings.environmentId,
      timeOfDay: snap.settings.timeOfDay,
      weather: snap.settings.weather,
    });
  }, []);

  const handleOpenPoliceChase = useCallback(() => {
    const engine = engineRef.current;
    const store = storeRef.current!;
    store.flushProgressToStorage();
    const snap = store.getSnapshot();
    engine?.audio.playUiClick('select');
    setRunSummary(null);
    setLiveNotification(null);
    setScreen('police-chase');
    engine?.setScreen('police-chase', {
      environmentId: snap.settings.environmentId,
      timeOfDay: snap.settings.timeOfDay,
      weather: snap.settings.weather,
    });
  }, []);

  const handleOpenMissions = useCallback(
    (tab: 'missions' | 'daily' | 'achievements' = 'missions') => {
      const engine = engineRef.current;
      const store = storeRef.current!;
      store.ensureDailyChallengesFresh(true);
      store.flushProgressToStorage();
      const snap = store.getSnapshot();
      engine?.audio.playUiClick('select');
      setRunSummary(null);
      setLiveNotification(null);
      setMissionsInitialTab(tab);
      setScreen('missions');
      engine?.setScreen('missions', {
        environmentId: snap.settings.environmentId,
        timeOfDay: snap.settings.timeOfDay,
        weather: snap.settings.weather,
      });
    },
    [],
  );

  const handleOpenCareer = useCallback(() => {
    const engine = engineRef.current;
    const store = storeRef.current!;
    store.flushProgressToStorage();
    const snap = store.getSnapshot();
    engine?.audio.playUiClick('select');
    setRunSummary(null);
    setLiveNotification(null);
    setScreen('career');
    engine?.setScreen('career', {
      environmentId: snap.settings.environmentId,
      timeOfDay: snap.settings.timeOfDay,
      weather: snap.settings.weather,
    });
  }, []);

  const handleOpenShowroom = useCallback(
    (tab: 'catalog' | 'liveries' | 'customize' | 'upgrades' = 'catalog') => {
      const engine = engineRef.current;
      const store = storeRef.current!;
      store.flushProgressToStorage();
      const snap = store.getSnapshot();
      const bike = getMotorcycleById(snap.selectedBikeId);
      const liveryId = snap.selectedLiveries[bike.id] ?? bike.liveries[0].id;
      const customization = store.getCustomizationForBike(bike.id);

      engine?.audio.playUiClick('select');
      setRunSummary(null);
      setLiveNotification(null);
      setShowroomInitialTab(tab);
      setInspectedBikeId(bike.id);
      setScreen('showroom');
      engine?.setScreen('showroom', { bikeId: bike.id, liveryId, customization });
    },
    [],
  );

  const handleBackToMenu = useCallback(() => {
    const engine = engineRef.current;
    const store = storeRef.current!;
    store.flushProgressToStorage();
    const snap = store.getSnapshot();
    const bike = getMotorcycleById(snap.selectedBikeId);
    const liveryId = snap.selectedLiveries[bike.id] ?? bike.liveries[0].id;
    const upgrades = store.getUpgradesForBike(bike.id);
    const customization = store.getCustomizationForBike(bike.id);

    engine?.audio.playUiClick('back');
    setRunSummary(null);
    setLiveNotification(null);
    setActiveMissionId(undefined);
    setInspectedBikeId(bike.id);
    setScreen('menu');
    engine?.setScreen('menu', {
      bikeId: bike.id,
      liveryId,
      customization,
      upgrades,
      autoTransmission: snap.settings.autoTransmission,
      environmentId: snap.settings.environmentId,
      timeOfDay: snap.settings.timeOfDay,
      weather: snap.settings.weather,
    });
  }, []);

  const handlePinMission = useCallback((missionId: string) => {
    storeRef.current!.setPinnedRacingMission(missionId);
    engineRef.current?.audio.playUiClick('select');
  }, []);

  const handleClaimMissionReward = useCallback((missionId: string) => {
    const payload = storeRef.current!.claimRacingMissionReward(missionId);
    if (payload) {
      engineRef.current?.audio.playUiClick('confirm');
      setActiveReward(payload);
    }
  }, []);

  const handleClaimDailyReward = useCallback((challengeId: string) => {
    const payload = storeRef.current!.claimDailyChallengeReward(challengeId);
    if (payload) {
      engineRef.current?.audio.playUiClick('confirm');
      setActiveReward(payload);
    }
  }, []);

  const handleInspectBike = useCallback((bikeId: string) => {
    const engine = engineRef.current;
    const store = storeRef.current!;
    const bike = getMotorcycleById(bikeId);

    if (store.getSnapshot().unlockedBikeIds.includes(bike.id)) {
      store.selectBike(bike.id);
    }

    const snap = store.getSnapshot();
    const liveryId = snap.selectedLiveries[bike.id] ?? bike.liveries[0].id;
    const customization = store.getCustomizationForBike(bike.id);

    engine?.audio.playUiClick('select');
    setInspectedBikeId(bike.id);
    engine?.updateShowroomPreview(bike.id, liveryId, customization);
  }, []);

  const handleSelectOrPurchaseBike = useCallback((bikeId: string) => {
    const engine = engineRef.current;
    const store = storeRef.current!;
    const res = store.purchaseBike(bikeId);
    if (res.ok) {
      engine?.audio.playUiClick('confirm');
      const snap = store.getSnapshot();
      const bike = getMotorcycleById(bikeId);
      const liveryId = snap.selectedLiveries[bike.id] ?? bike.liveries[0].id;
      const customization = store.getCustomizationForBike(bike.id);
      setInspectedBikeId(bike.id);
      engine?.updateShowroomPreview(bike.id, liveryId, customization);
    } else {
      engine?.audio.playUiClick('back');
    }
    return res;
  }, []);

  const handleSelectLivery = useCallback((bikeId: string, liveryId: string) => {
    const engine = engineRef.current;
    const store = storeRef.current!;
    store.setLivery(bikeId, liveryId);
    if (store.getSnapshot().unlockedBikeIds.includes(bikeId)) {
      store.selectBike(bikeId);
    }
    const customization = store.getCustomizationForBike(bikeId);
    engine?.audio.playUiClick('select');
    engine?.updateShowroomPreview(bikeId, liveryId, customization);
  }, []);

  const handleUpdateCustomization = useCallback(
    (bikeId: string, partial: Partial<BikeCustomization>) => {
      const engine = engineRef.current;
      const store = storeRef.current!;
      store.updateCustomization(bikeId, partial);
      const snap = store.getSnapshot();
      const bike = getMotorcycleById(bikeId);
      const liveryId = snap.selectedLiveries[bike.id] ?? bike.liveries[0].id;
      const updatedCustom = store.getCustomizationForBike(bike.id);
      engine?.audio.playUiClick('select');
      engine?.updateShowroomPreview(bike.id, liveryId, updatedCustom);
    },
    [],
  );

  const handlePurchaseUpgrade = useCallback(
    (bikeId: string, category: keyof BikeUpgradeLevels) => {
      const engine = engineRef.current;
      const store = storeRef.current!;
      const res = store.purchaseUpgrade(bikeId, category);
      engine?.audio.playUiClick(res.ok ? 'confirm' : 'back');
      return res;
    },
    [],
  );

  const handleUpdateSettings = useCallback(
    (partial: Partial<GameSettings>) => {
      const store = storeRef.current!;
      store.updateSettings(partial);
      const snap = store.getSnapshot();
      const upgrades = store.getUpgradesForBike(snap.selectedBikeId);
      engineRef.current?.applySettings(snap.settings, upgrades);
      if (partial.cameraMode) {
        setCameraMode(partial.cameraMode);
      }
      if (partial.showPerformanceMonitor === false) {
        setPerfStats(null);
      }
    },
    [],
  );

  const handleToggleMute = useCallback(() => {
    const store = storeRef.current!;
    const nextMuted = !store.getSnapshot().settings.muted;
    handleUpdateSettings({ muted: nextMuted });
    if (!nextMuted) {
      engineRef.current?.audio.ensureStarted();
    }
  }, [handleUpdateSettings]);

  const handleChangeEnvironment = useCallback(
    (environmentId: EnvironmentId) => {
      const info = getEnvironmentInfo(environmentId);
      engineRef.current?.audio.playUiClick('select');
      handleUpdateSettings({
        environmentId,
        timeOfDay: info.defaultTime,
        weather: info.defaultWeather,
      });
      engineRef.current?.setWorldPreset(
        environmentId,
        info.defaultTime,
        info.defaultWeather,
      );
    },
    [handleUpdateSettings],
  );

  const handleChangeTimeOfDay = useCallback(
    (timeOfDay: TimeOfDay) => {
      const snap = storeRef.current!.getSnapshot();
      engineRef.current?.audio.playUiClick('select');
      handleUpdateSettings({ timeOfDay });
      engineRef.current?.setWorldPreset(
        snap.settings.environmentId,
        timeOfDay,
        snap.settings.weather,
      );
    },
    [handleUpdateSettings],
  );

  const handleChangeWeather = useCallback(
    (weather: WeatherMode) => {
      const snap = storeRef.current!.getSnapshot();
      engineRef.current?.audio.playUiClick('select');
      handleUpdateSettings({ weather });
      engineRef.current?.setWorldPreset(
        snap.settings.environmentId,
        snap.settings.timeOfDay,
        weather,
      );
    },
    [handleUpdateSettings],
  );

  const handleResetProgress = useCallback(() => {
    const store = storeRef.current!;
    store.resetProgress();
    const snap = store.getSnapshot();
    setInspectedBikeId(snap.selectedBikeId);
    engineRef.current?.audio.playUiClick('back');
  }, []);

  const handleUpdateRiderName = useCallback((name: string) => {
    storeRef.current!.setRiderName(name);
    engineRef.current?.audio.playUiClick('confirm');
  }, []);

  const handleSelectCameraAngle = useCallback((angle: ShowroomCameraAngle) => {
    engineRef.current?.audio.playUiClick('select');
    engineRef.current?.setShowroomCameraAngle(angle);
  }, []);

  const handleTouchAction = useCallback(
    (action: TouchAction, active: boolean) => {
      engineRef.current?.input.setTouchAction(action, active);
    },
    [],
  );

  const activeBikeSpec = getMotorcycleById(saveData.selectedBikeId);
  const activeBikeUpgrades = saveData.upgrades[activeBikeSpec.id];

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-[#080A0F]">
      {/* Isolated Full-Viewport WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 h-full w-full"
        aria-label="Apex Velocity 3D live viewport"
      />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080A0F]/95 p-6 text-center">
          <div className="max-w-sm rounded-lg border border-white/12 bg-[#0D1119] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Graphics Context Restoring
            </h2>
            <p className="mt-2 text-xs text-slate-400">
              WebGL paused briefly. The 3D expressway viewport will resume
              automatically once graphics memory recovers.
            </p>
          </div>
        </div>
      )}

      {/* High-Impact 5.0-Second Cinematic Animated Logo Intro */}
      <LoadingScreen
        stage={loadingStage}
        visible={loadingVisible}
        paused={showPortraitGuard}
        onSpoolCue={() => {
          (engineRef.current?.audio ?? audioRef.current)?.playIntroSpool();
        }}
        onImpactCue={() => {
          (engineRef.current?.audio ?? audioRef.current)?.playIntroImpact();
        }}
        onWarmupStart={() => {
          setWarmupRequested(true);
        }}
        onDissolveStart={() => {
          engineRef.current?.setRenderPaused(false);
          setScreen('menu');
          (engineRef.current?.audio ?? audioRef.current)?.setMusicPlaying(
            true,
            'menu',
          );
        }}
        onComplete={() => {
          setLoadingVisible(false);
        }}
      />

      {/* Main Menu Overlay over Live 3D Expressway */}
      {screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          selectedMode={selectedMode}
          onSelectMode={(mode) => {
            engineRef.current?.audio.playUiClick('select');
            setSelectedMode(mode);
          }}
          onStartRace={(mode) => handleStartRace(mode)}
          onOpenModes={handleOpenModes}
          onOpenProfile={() => {
            engineRef.current?.audio.playUiClick('select');
            setProfileOpen(true);
          }}
          onOpenPoliceChase={handleOpenPoliceChase}
          onOpenMissions={handleOpenMissions}
          onOpenCareer={handleOpenCareer}
          onOpenShowroom={handleOpenShowroom}
          onOpenSettings={() => {
            engineRef.current?.audio.playUiClick('select');
            setSettingsOpen(true);
          }}
          onToggleMute={handleToggleMute}
          onChangeEnvironment={handleChangeEnvironment}
          onChangeTimeOfDay={handleChangeTimeOfDay}
          onChangeWeather={handleChangeWeather}
        />
      )}

      {/* Full 8-Mode Selection Screen */}
      {screen === 'modes' && (
        <GameModeSelector
          progression={saveData}
          onBack={handleBackToMenu}
          onSelectMode={(mode) => handleStartRace(mode)}
          onOpenCareer={handleOpenCareer}
          onOpenPoliceChase={handleOpenPoliceChase}
          onSelectEnvironment={handleChangeEnvironment}
          onSelectTimeOfDay={handleChangeTimeOfDay}
          onSelectWeather={handleChangeWeather}
        />
      )}

      {/* Police Chase Mode Hub (Difficulty & Escape Challenges) */}
      {screen === 'police-chase' && (
        <PoliceChaseHub
          saveData={saveData}
          onLaunchChase={handleLaunchPoliceChase}
          onOpenShowroom={() => handleOpenShowroom('catalog')}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {/* Racing Missions, Daily Challenges & Achievements Hub */}
      {screen === 'missions' && (
        <MissionsHub
          saveData={saveData}
          initialTab={missionsInitialTab}
          onPinMission={handlePinMission}
          onClaimMissionReward={handleClaimMissionReward}
          onClaimDailyReward={handleClaimDailyReward}
          onLaunchFreeRide={() =>
            handleStartRace(
              selectedMode === 'career' || selectedMode === 'police-chase'
                ? 'free-ride'
                : selectedMode,
            )
          }
          onOpenShowroom={() => handleOpenShowroom('catalog')}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {/* Career Mode Chapters, Missions & Achievements Hub */}
      {screen === 'career' && (
        <CareerHub
          saveData={saveData}
          onLaunchMission={handleLaunchCareerMission}
          onOpenShowroom={() => handleOpenShowroom('catalog')}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {/* Interactive 3D Showroom, Customization & Garage Pavilion */}
      {screen === 'showroom' && (
        <ShowroomGarage
          saveData={saveData}
          inspectedBikeId={inspectedBikeId}
          initialTab={showroomInitialTab}
          onInspectBike={handleInspectBike}
          onSelectOrPurchaseBike={handleSelectOrPurchaseBike}
          onSelectLivery={handleSelectLivery}
          onUpdateCustomization={handleUpdateCustomization}
          onPurchaseUpgrade={handlePurchaseUpgrade}
          onSelectCameraAngle={handleSelectCameraAngle}
          onLaunchRide={(bikeId) =>
            handleStartRace(
              selectedMode === 'career' || selectedMode === 'police-chase'
                ? 'free-ride'
                : selectedMode,
              bikeId,
            )
          }
          onBackToMenu={handleBackToMenu}
        />
      )}

      {/* Live Expressway Gameplay HUD */}
      {screen === 'racing' && (
        <GameplayHUD
          mode={selectedMode}
          bikeSpec={activeBikeSpec}
          bikeUpgrades={activeBikeUpgrades}
          telemetry={telemetry}
          saveData={saveData}
          settings={saveData.settings}
          cameraMode={cameraMode}
          runSummary={runSummary}
          liveNotification={liveNotification}
          onTogglePause={() => {
            autoPausedByPortraitRef.current = false;
            engineRef.current?.setPaused(!telemetry.isPaused);
          }}
          onToggleMute={handleToggleMute}
          onToggleHudVisible={() => {
            handleUpdateSettings({
              hudVisible: !(saveData.settings.hudVisible ?? true),
            });
          }}
          onOpenSettings={() => {
            engineRef.current?.audio.playUiClick('select');
            if (!telemetry.isPaused && !runSummary) {
              engineRef.current?.setPaused(true);
            }
            setSettingsOpen(true);
          }}
          onCycleCamera={() => {
            engineRef.current?.audio.playUiClick('select');
            engineRef.current?.cycleCameraMode();
          }}
          onToggleHeadlights={() => {
            engineRef.current?.audio.playUiClick('select');
            engineRef.current?.toggleHeadlights();
          }}
          onToggleBeamMode={() => {
            engineRef.current?.toggleBeamMode();
          }}
          onToggleIndicatorLeft={() => {
            engineRef.current?.toggleIndicatorLeft();
          }}
          onToggleIndicatorRight={() => {
            engineRef.current?.toggleIndicatorRight();
          }}
          onToggleHazard={() => {
            engineRef.current?.toggleHazardLights();
          }}
          onToggleTouchControls={() => {
            handleUpdateSettings({
              showTouchControls: !saveData.settings.showTouchControls,
            });
          }}
          onTouchAction={handleTouchAction}
          onToggleFlight={() => {
            engineRef.current?.triggerFlightToggle();
          }}
          onStabiliseFlight={() => {
            engineRef.current?.triggerStabiliseFlight();
          }}
          onLandFlight={() => {
            engineRef.current?.triggerLandFlight();
          }}
          onGetOffBike={() => {
            engineRef.current?.requestGetOffBike();
          }}
          onGetOnBike={() => {
            engineRef.current?.requestGetOnBike();
          }}
          onRestartRun={() =>
            handleStartRace(
              selectedMode,
              undefined,
              activeMissionId,
              activePoliceChallenge ?? undefined,
            )
          }
          onFinishAndSave={() => {
            engineRef.current?.finishCurrentRun();
          }}
          onReturnToMenu={handleBackToMenu}
          onOpenPoliceChase={handleOpenPoliceChase}
          onOpenCareer={handleOpenCareer}
          onOpenMissions={() => handleOpenMissions('missions')}
          onOpenShowroom={() => handleOpenShowroom('catalog')}
          onClaimMissionReward={handleClaimMissionReward}
          onClaimDailyReward={handleClaimDailyReward}
        />
      )}

      {/* Mandatory Landscape-Only Orientation Guard across the Entire App */}
      <RotateToLandscapeOverlay
        visible={showPortraitGuard}
        isRacing={screen === 'racing'}
        onExitToMenu={() => {
          autoPausedByPortraitRef.current = false;
          handleBackToMenu();
        }}
      />

      {/* Animated Reward Celebration Overlay */}
      <RewardCelebrationModal
        reward={activeReward}
        onClose={() => {
          engineRef.current?.audio.playUiClick('back');
          setActiveReward(null);
        }}
      />

      {/* Rider Profile & Career Statistics Modal */}
      {profileOpen && (
        <ProfileModal
          progression={saveData}
          onUpdateRiderName={handleUpdateRiderName}
          onClose={() => {
            engineRef.current?.audio.playUiClick('back');
            setProfileOpen(false);
          }}
        />
      )}

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={saveData.settings}
        effectiveGraphicsTier={resolvedGraphicsTier}
        onUpdateSettings={handleUpdateSettings}
        onResetProgress={handleResetProgress}
        onClose={() => {
          engineRef.current?.audio.playUiClick('back');
          setSettingsOpen(false);
        }}
      />

      {/* Optional Performance Monitor (disabled by default in Settings) */}
      <PerformanceOverlay
        stats={perfStats}
        visible={Boolean(saveData.settings.showPerformanceMonitor)}
      />
    </div>
  );
}
