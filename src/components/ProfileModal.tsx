import React, { useState } from 'react';
import {
  Award,
  Bike,
  Check,
  Cloud,
  Edit3,
  Flame,
  Gauge,
  LogOut,
  Medal,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  User,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ALL_CAREER_MISSIONS,
  computeChampionshipStanding,
} from '../data/careerDatabase';
import { RACING_MISSIONS } from '../data/missionsDatabase';
import { MOTORCYCLE_DATABASE } from '../data/motorcycleDatabase';
import {
  POLICE_CHALLENGE_BLUEPRINTS,
  POLICE_DIFFICULTY_ORDER,
} from '../data/policeChaseDatabase';
import { ALL_ACHIEVEMENTS } from '../missions/MissionProgressEngine';
import { xpForNextLevel } from '../progression/ProgressionStore';
import type { ProgressionSaveData } from '../types/game';

interface ProfileModalProps {
  progression: ProgressionSaveData;
  authUser?: FirebaseUser | null;
  onUpdateRiderName: (name: string) => void;
  onSignInWithGoogle?: () => void;
  onSwitchAccount?: () => void;
  onSignOut?: () => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  progression,
  authUser = null,
  onUpdateRiderName,
  onSignInWithGoogle,
  onSwitchAccount,
  onSignOut,
  onClose,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(progression.riderName);

  const standing = computeChampionshipStanding(
    progression.completedMissionIds,
    progression.missionMedals ?? {},
  );
  const nextXp = xpForNextLevel(progression.level);
  const xpPct = Math.min(100, Math.round((progression.xp / Math.max(1, nextXp)) * 100));
  const rec = progression.records;

  const handleSaveName = () => {
    onUpdateRiderName(draftName);
    setEditingName(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4 hud-safe-inset">
      <div className="relative flex max-h-[86dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl sm:rounded-2xl border border-amber-500/30 bg-[#0B0F1A] text-white shadow-2xl">
        {/* Top Accent Strip */}
        <div className="h-1 w-full shrink-0 bg-gradient-to-r from-amber-500 via-sky-500 to-amber-400" />

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-2.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-400">
              <User className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.22em] text-amber-400 truncate">
                Superbike License & Profile
              </div>
              {editingName ? (
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveName();
                      if (e.key === 'Escape') {
                        setDraftName(progression.riderName);
                        setEditingName(false);
                      }
                    }}
                    autoFocus
                    className="rounded-lg border border-sky-500/60 bg-[#060911] px-2.5 py-1 text-sm font-bold text-white outline-none"
                  />
                  <button
                    onClick={handleSaveName}
                    className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-extrabold uppercase text-slate-950 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base sm:text-xl font-black uppercase tracking-wide text-white truncate">
                    {progression.riderName}
                  </h2>
                  <button
                    onClick={() => {
                      setDraftName(progression.riderName);
                      setEditingName(true);
                    }}
                    className="rounded-md border border-white/10 bg-white/5 p-1 text-slate-400 transition hover:border-amber-400/50 hover:text-amber-300 cursor-pointer shrink-0"
                    title="Edit Rider Name"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close profile"
            className="rounded-lg border border-white/15 bg-white/5 p-1.5 sm:p-2 text-slate-300 transition hover:border-white/30 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-3.5 sm:space-y-5 overflow-y-auto p-3.5 sm:p-6">
          {/* Account & Cloud Sync Panel */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/25 bg-[#0D1526] p-3.5">
            {authUser ? (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt={authUser.displayName ?? 'Player'}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full border border-sky-400/50 object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/15 text-sky-300">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      <Cloud className="h-3 w-3" />
                      <span>Google Account · Cloud Sync Active</span>
                    </div>
                    <div className="truncate text-sm font-bold text-white">
                      {authUser.displayName || progression.riderName}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {authUser.email}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {onSwitchAccount && (
                    <button
                      type="button"
                      onClick={onSwitchAccount}
                      className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-sky-400/50 hover:text-white cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Switch</span>
                    </button>
                  )}
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/20 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300">
                    <User className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Guest Mode · Local Storage Only
                    </div>
                    <div className="text-xs text-slate-300">
                      Sign in with Google to back up & sync your garage without losing progress.
                    </div>
                  </div>
                </div>
                {onSignInWithGoogle && (
                  <button
                    type="button"
                    onClick={onSignInWithGoogle}
                    className="flex items-center gap-1.5 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 transition hover:bg-[#38BDF8] cursor-pointer shrink-0"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Link Google Account</span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* Level, XP & Credits Banner */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#101625] p-4 md:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Rider Level
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-3xl font-black text-white">
                      LVL {progression.level}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                      {standing.rankTitle}
                    </span>
                  </div>
                </div>
                <div className="text-right font-mono text-xs text-slate-300">
                  {progression.xp.toLocaleString()} / {nextXp.toLocaleString()} XP
                </div>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-amber-400"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                Account Balance
              </div>
              <div className="font-mono text-2xl font-black text-amber-400">
                {progression.credits.toLocaleString()} CR
              </div>
              <div className="text-[11px] text-slate-300">
                {rec.runsCompleted} sessions completed
              </div>
            </div>
          </div>

          {/* Championship Standings & Medals */}
          <div className="rounded-xl border border-white/10 bg-[#101625] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <span className="text-xs font-black uppercase tracking-wider text-white">
                  World Superbike Championship Standings
                </span>
              </div>
              <span className="rounded border border-sky-500/35 bg-sky-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-300">
                RANK #{standing.rankPosition} · {standing.points} / {standing.maxPoints} PTS
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex items-center justify-between rounded-lg border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-amber-300">
                  <Medal className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase">Gold</span>
                </div>
                <span className="font-mono text-lg font-black text-amber-300">
                  {standing.goldCount}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-300/25 bg-slate-300/10 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-slate-200">
                  <Medal className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase">Silver</span>
                </div>
                <span className="font-mono text-lg font-black text-slate-100">
                  {standing.silverCount}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-orange-400/25 bg-orange-500/10 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-orange-300">
                  <Medal className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase">Bronze</span>
                </div>
                <span className="font-mono text-lg font-black text-orange-300">
                  {standing.bronzeCount}
                </span>
              </div>
            </div>
          </div>

          {/* Progression Milestones */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-[#0F1422] p-3.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Bike className="h-3.5 w-3.5 text-sky-400" />
                Garage Fleet
              </div>
              <div className="mt-1 font-mono text-xl font-black text-white">
                {progression.unlockedBikeIds.length}/{MOTORCYCLE_DATABASE.length}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0F1422] p-3.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                Career Events
              </div>
              <div className="mt-1 font-mono text-xl font-black text-white">
                {progression.completedMissionIds.length}/{ALL_CAREER_MISSIONS.length}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0F1422] p-3.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                Police Escapes
              </div>
              <div className="mt-1 font-mono text-xl font-black text-white">
                {progression.completedPoliceChallengeIds.length}/
                {POLICE_CHALLENGE_BLUEPRINTS.length * POLICE_DIFFICULTY_ORDER.length}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0F1422] p-3.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Award className="h-3.5 w-3.5 text-emerald-400" />
                Achievements
              </div>
              <div className="mt-1 font-mono text-xl font-black text-white">
                {progression.unlockedAchievementIds.length}/{ALL_ACHIEVEMENTS.length}
              </div>
            </div>
          </div>

          {/* Lifetime Telemetry Records */}
          <div className="rounded-xl border border-white/10 bg-[#101625] p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white">
              <Gauge className="h-4 w-4 text-sky-400" />
              Lifetime Telemetry Records
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-[#090D17] p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Top Speed
                </div>
                <div className="mt-0.5 font-mono text-lg font-black text-sky-300">
                  {rec.bestTopSpeedKmh} km/h
                </div>
              </div>
              <div className="rounded-lg bg-[#090D17] p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Best Score
                </div>
                <div className="mt-0.5 font-mono text-lg font-black text-amber-300">
                  {rec.bestScore.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-[#090D17] p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Total Distance
                </div>
                <div className="mt-0.5 font-mono text-lg font-black text-white">
                  {rec.totalDistanceKm.toFixed(1)} km
                </div>
              </div>
              <div className="rounded-lg bg-[#090D17] p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Longest Run
                </div>
                <div className="mt-0.5 font-mono text-lg font-black text-white">
                  {rec.longestRunKm.toFixed(2)} km
                </div>
              </div>
              <div className="rounded-lg bg-[#090D17] p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Overtakes
                </div>
                <div className="mt-0.5 font-mono text-lg font-black text-white">
                  {rec.totalOvertakes.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-[#090D17] p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Near Misses
                </div>
                <div className="mt-0.5 font-mono text-lg font-black text-white">
                  {rec.totalNearMisses.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-[#090D17] p-3">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
                  <Flame className="h-3 w-3 text-amber-400" />
                  Wheelie Total
                </div>
                <div className="mt-0.5 font-mono text-lg font-black text-white">
                  {rec.totalWheelieSec.toFixed(1)}s
                </div>
              </div>
              <div className="rounded-lg bg-[#090D17] p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Missions Cleared
                </div>
                <div className="mt-0.5 font-mono text-lg font-black text-emerald-300">
                  {progression.completedRacingMissionIds.length}/
                  {RACING_MISSIONS.length}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
