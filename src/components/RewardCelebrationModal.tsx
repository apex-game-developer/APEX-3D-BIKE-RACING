import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Award, CheckCircle2, Sparkles, Trophy, Zap } from 'lucide-react';
import { DIFFICULTY_LABELS } from '../data/missionsDatabase';
import type { RewardCelebrationPayload } from '../types/game';

interface RewardCelebrationModalProps {
  reward: RewardCelebrationPayload | null;
  onClose: () => void;
}

export const RewardCelebrationModal: React.FC<RewardCelebrationModalProps> = ({
  reward,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [displayCredits, setDisplayCredits] = useState(0);
  const [displayBonus, setDisplayBonus] = useState(0);
  const [displayXp, setDisplayXp] = useState(0);
  const [barPercent, setBarPercent] = useState(0);

  useEffect(() => {
    if (!reward) return;

    const totalBase = reward.creditsEarned;
    const totalBonus = reward.difficultyBonusCredits;
    const totalXp = reward.xpEarned;
    const targetPct = Math.min(
      100,
      Math.round((reward.newXp / Math.max(1, reward.nextLevelXp)) * 100),
    );
    const startPct =
      reward.newLevel > reward.previousLevel
        ? 0
        : Math.min(
            100,
            Math.round((reward.previousXp / Math.max(1, reward.nextLevelXp)) * 100),
          );

    if (prefersReducedMotion) {
      setDisplayCredits(totalBase);
      setDisplayBonus(totalBonus);
      setDisplayXp(totalXp);
      setBarPercent(targetPct);
      return;
    }

    setDisplayCredits(0);
    setDisplayBonus(0);
    setDisplayXp(0);
    setBarPercent(startPct);

    const startTime = performance.now();
    const durationMs = 760;
    let rafId = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Smooth cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayCredits(Math.round(totalBase * eased));
      setDisplayBonus(Math.round(totalBonus * eased));
      setDisplayXp(Math.round(totalXp * eased));
      setBarPercent(Math.round(startPct + (targetPct - startPct) * eased));
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [reward, prefersReducedMotion]);

  const leveledUp = reward ? reward.newLevel > reward.previousLevel : false;
  const sourceLabel =
    reward?.source === 'daily-challenge'
      ? 'Daily Challenge Reward'
      : reward?.source === 'career-mission'
        ? 'Career Mission Complete'
        : reward?.source === 'police-chase'
          ? 'Police Chase Escape Reward'
          : reward?.source === 'achievement'
            ? 'Special Achievement Reward'
            : 'Racing Mission Reward';

  return (
    <AnimatePresence>
      {reward && (
        <motion.div
          key="reward-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2.5 sm:p-4 hud-safe-inset"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reward-modal-title"
        >
          <motion.div
            key="reward-card"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.92, y: 18 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 10 }
            }
            transition={{
              duration: 0.28,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-lg border border-white/15 bg-[#0C1018] p-3.5 sm:p-5 md:p-6 shadow-2xl"
          >
            {/* Subtle top racing gold hairline accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(225,29,72,0) 0%, #E11D48 35%, #F59E0B 65%, rgba(245,158,11,0) 100%)',
              }}
            />

            {/* Header Crest + Title */}
            <div className="flex items-start gap-2.5 sm:gap-3.5">
              <motion.div
                initial={
                  prefersReducedMotion ? undefined : { scale: 0.65, rotate: -10 }
                }
                animate={
                  prefersReducedMotion ? undefined : { scale: 1, rotate: 0 }
                }
                transition={{
                  duration: 0.36,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex h-9 w-9 sm:h-11 sm:w-11 md:h-12 md:w-12 shrink-0 items-center justify-center rounded-md border border-[#F59E0B]/40 bg-[#1B150B] text-[#F59E0B]"
              >
                {reward.source === 'achievement' ? (
                  <Award className="h-5 w-5 md:h-6 md:w-6" />
                ) : (
                  <Trophy className="h-5 w-5 md:h-6 md:w-6" />
                )}
              </motion.div>

              <div className="min-w-0 flex-1">
                <p className="text-[10px] sm:text-xs font-medium text-[#F59E0B]">
                  {sourceLabel}
                  {reward.difficulty
                    ? ` · ${DIFFICULTY_LABELS[reward.difficulty]}`
                    : ''}
                </p>
                <h2
                  id="reward-modal-title"
                  className="font-display mt-0.5 text-base sm:text-xl md:text-2xl font-bold leading-tight text-white [text-wrap:balance]"
                >
                  {reward.title}
                </h2>
                <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400 leading-snug">
                  {reward.subtitle}
                </p>
              </div>
            </div>

            {/* Animated Reward Payout Breakdown */}
            <div className="mt-3 sm:mt-4 md:mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 border-y border-white/10 py-2.5 sm:py-3.5 md:py-4 font-mono-tabular">
              <div>
                <span className="block text-[10px] sm:text-[11px] text-slate-400">
                  Credits Awarded
                </span>
                <p className="mt-0.5 sm:mt-1 text-lg sm:text-xl md:text-2xl font-bold text-[#F59E0B]">
                  +{(displayCredits + displayBonus).toLocaleString()}{' '}
                  <span className="text-[11px] sm:text-xs font-semibold text-[#FBBF24]">CR</span>
                </p>
                {reward.difficultyBonusCredits > 0 && (
                  <p className="mt-0.5 text-[10px] sm:text-[11px] text-[#10B981]">
                    Includes +{displayBonus.toLocaleString()} CR{' '}
                    {reward.difficulty
                      ? DIFFICULTY_LABELS[reward.difficulty]
                      : ''}{' '}
                    Bonus
                  </p>
                )}
              </div>

              <div>
                <span className="block text-[10px] sm:text-[11px] text-slate-400">
                  Experience Earned
                </span>
                <p className="mt-0.5 sm:mt-1 text-lg sm:text-xl md:text-2xl font-bold text-white">
                  +{displayXp.toLocaleString()}{' '}
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-300">XP</span>
                </p>
                <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400">
                  Added to rider career
                </p>
              </div>
            </div>

            {/* Rider Level & Animated XP Progress Bar */}
            <div className="mt-2.5 sm:mt-3.5 md:mt-4">
              <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-mono-tabular">
                <span className="flex items-center gap-1.5 font-semibold text-white">
                  <Zap className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                  <span>
                    {leveledUp
                      ? `Level ${reward.previousLevel} → Level ${reward.newLevel}`
                      : `Rider Level ${reward.newLevel}`}
                  </span>
                </span>
                <span className="text-slate-400 whitespace-nowrap">
                  {reward.newXp.toLocaleString()} /{' '}
                  {reward.nextLevelXp.toLocaleString()} XP
                </span>
              </div>

              <div className="mt-1.5 sm:mt-2 h-1.5 sm:h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-[#F59E0B] transition-[width] duration-150"
                  style={{ width: `${barPercent}%` }}
                />
              </div>

              {leveledUp && (
                <div className="mt-2 flex items-center gap-2 rounded-md border border-[#F59E0B]/35 bg-[#1B1408] px-2.5 py-1.5 sm:px-3 sm:py-2 text-[11px] sm:text-xs text-[#FBBF24]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Level Up! You advanced to Rider Level {reward.newLevel}.
                  </span>
                </div>
              )}
            </div>

            {/* Secondary Achievement Unlock Banner */}
            {reward.unlockedAchievementTitles.length > 0 && (
              <div className="mt-2.5 sm:mt-3 rounded-md border border-[#10B981]/35 bg-[#0C1D17] px-3 py-2 text-[11px] sm:text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-[#34D399]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Special Achievement Unlocked</span>
                </p>
                <p className="mt-0.5 text-slate-200">
                  {reward.unlockedAchievementTitles.join(' · ')}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="mt-3 sm:mt-4 md:mt-5 flex h-9 sm:h-10 md:h-11 w-full items-center justify-center rounded-md bg-[#E11D48] text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#BE123C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
            >
              Continue
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
