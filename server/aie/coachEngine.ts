import type {
  AIECoachResponse,
  AIEPlayerAnalysis,
  ApexLanguagePlan,
  ApexLanguageProvider,
} from './types.ts';

function formatCr(value: number): string {
  return `${Math.max(0, Math.round(value)).toLocaleString('en-US')} CR`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickNonRepeating<T extends { id: string }>(
  candidates: T[],
  recentIds: string[],
  seedStr: string,
): T {
  const recentSet = new Set(recentIds.slice(-4));
  const fresh = candidates.filter((c) => !recentSet.has(c.id));
  const lastId = recentIds[recentIds.length - 1];
  const notLast =
    fresh.length > 0
      ? fresh
      : candidates.filter((c) => c.id !== lastId);
  const pool = notLast.length > 0 ? notLast : candidates;
  const idx = hashSeed(seedStr) % pool.length;
  return pool[idx];
}

export interface CoachDecision {
  recommendationType: AIECoachResponse['recommendationType'];
  targetId: string;
  targetLabel: string;
  affordabilityNote: string;
}

/**
 * Decides the single highest-value progression action for the player based on
 * real catalog prices, current credits, equipped bike, and upgrade state.
 * Never recommends an already-owned bike or treats an unaffordable purchase as ready.
 */
export function selectCoachDecision(analysis: AIEPlayerAnalysis): CoachDecision {
  const {
    bestUpgradeOpportunity: up,
    nextAffordableBike: buyBike,
    nextStretchBike: stretchBike,
    premiumFlyingTarget: flyingBike,
    hasCompletedAllBikes,
    hasZeroCredits,
    selectedBike,
  } = analysis;

  // 1. Complete collection endgame
  if (hasCompletedAllBikes) {
    if (up && up.affordableNow) {
      return {
        recommendationType: 'upgrade',
        targetId: `${up.bikeId}:${up.category}`,
        targetLabel: `${up.bikeModel} ${up.label} Stage ${up.nextStage}`,
        affordabilityNote: `Affordable now (${formatCr(up.costCredits)})`,
      };
    }
    return {
      recommendationType: 'endgame-mastery',
      targetId: selectedBike.id,
      targetLabel: `${selectedBike.model} Mastery`,
      affordabilityNote: hasZeroCredits
        ? '0 CR available — run high-tier missions'
        : `${formatCr(analysis.profile.credits)} available`,
    };
  }

  // 2. If the player can immediately afford a genuinely faster unowned superbike/hyperbike/flying bike
  if (buyBike && (buyBike.speedDeltaKmh >= 12 || buyBike.bike.isFlyingBike)) {
    return {
      recommendationType: 'buy-bike',
      targetId: buyBike.bike.id,
      targetLabel: buyBike.bike.model,
      affordabilityNote: `Affordable now (${formatCr(buyBike.bike.priceCredits)})`,
    };
  }

  // 3. If an affordable upgrade is available on the equipped bike, prioritize high-ROI tuning
  if (up && up.affordableNow) {
    return {
      recommendationType: 'upgrade',
      targetId: `${up.bikeId}:${up.category}`,
      targetLabel: `${up.label} Stage ${up.nextStage}`,
      affordabilityNote: `Affordable now (${formatCr(up.costCredits)})`,
    };
  }

  // 4. Player has zero or insufficient credits for the cheapest upgrade
  if (up && !up.affordableNow) {
    if (stretchBike && analysis.careerCompletionRatio < 0.75 && hasZeroCredits) {
      return {
        recommendationType: 'mission-push',
        targetId: stretchBike.bike.id,
        targetLabel: stretchBike.bike.model,
        affordabilityNote: `0 CR — save ${formatCr(up.costCredits)} for Stage ${up.nextStage} first`,
      };
    }
    return {
      recommendationType: 'save-for-upgrade',
      targetId: `${up.bikeId}:${up.category}`,
      targetLabel: `${up.label} Stage ${up.nextStage}`,
      affordabilityNote: `Need ${formatCr(up.shortfallCredits)} more (${formatCr(up.costCredits)} total)`,
    };
  }

  // 5. Equipped bike is fully upgraded -> guide toward next unowned stretch bike (or premium flying tier)
  const target = stretchBike ?? flyingBike;
  if (target) {
    return {
      recommendationType: 'save-for-bike',
      targetId: target.bike.id,
      targetLabel: target.bike.model,
      affordabilityNote: `Need ${formatCr(target.shortfallCredits)} more (${formatCr(target.bike.priceCredits)} total)`,
    };
  }

  return {
    recommendationType: 'mission-push',
    targetId: 'career-missions',
    targetLabel: 'Higher-value Career & Police missions',
    affordabilityNote: `${formatCr(analysis.profile.credits)} available`,
  };
}

/**
 * Independent, deterministic natural-language composition engine owned by AIE.
 * Composes strictly 2 grounded, motivating sentences using verified game data.
 * Designed behind ApexLanguageProvider so a separately hosted LLM can replace it later.
 */
export class LocalDeterministicCoachProvider implements ApexLanguageProvider {
  public readonly providerId = 'aie-deterministic-v1';
  public readonly isExternalModel = false;

  public async composeCoachAdvice(plan: ApexLanguagePlan): Promise<{
    sentenceOne: string;
    sentenceTwo: string;
    templateId: string;
  }> {
    const a = plan.analysis;
    const p = a.profile;
    const bike = a.selectedBike;
    const up = a.bestUpgradeOpportunity;
    const buyBike = a.nextAffordableBike;
    const stretchBike = a.nextStretchBike;
    const recType = plan.recommendationType ?? selectCoachDecision(a).recommendationType;

    let templates: { id: string; s1: string; s2: string }[] = [];

    if (recType === 'buy-bike' && buyBike) {
      const perfGain =
        buyBike.speedDeltaKmh > 0
          ? `adding +${buyBike.speedDeltaKmh} km/h top speed over your ${bike.model}`
          : `expanding your garage with a ${buyBike.bike.bikeClass} chassis`;
      templates = [
        {
          id: 'buy-bike-a',
          s1: `With ${formatCr(p.credits)} ready, unlocking the ${buyBike.bike.model} (${formatCr(buyBike.bike.priceCredits)}) is your strongest next step, ${perfGain}.`,
          s2: `Owning ${p.unlockedBikeCount} of ${p.totalBikeCount} bikes at Level ${p.level} puts you ahead of schedule, so pick it up in the Showroom before tackling higher-paying runs.`,
        },
        {
          id: 'buy-bike-b',
          s1: `Your balance of ${formatCr(p.credits)} fully covers the ${buyBike.bike.model} at ${formatCr(buyBike.bike.priceCredits)}, a ${buyBike.bike.topSpeedKmh} km/h ${buyBike.bike.bikeClass}.`,
          s2: `Stepping into a faster unowned machine makes Police Chase and Career payouts easier to clear while keeping your progression moving upward.`,
        },
      ];
    } else if (recType === 'upgrade' && up) {
      const stretchNote = stretchBike
        ? `while you build toward the ${stretchBike.bike.model} (${formatCr(stretchBike.bike.priceCredits)})`
        : `while you chase every remaining career medal`;
      templates = [
        {
          id: 'upgrade-a',
          s1: `Invest ${formatCr(up.costCredits)} from your ${formatCr(p.credits)} balance into ${up.label} Stage ${up.nextStage} for your ${bike.model}, which ${up.reasonTag}.`,
          s2: `Tuning your current ${bike.bikeClass} delivers immediate lap-time gains ${stretchNote}.`,
        },
        {
          id: 'upgrade-b',
          s1: `On your ${bike.model} (${a.totalUpgradeStagesOnSelected}/${a.maxUpgradeStagesPerBike} stages fitted), upgrading ${up.label} to Stage ${up.nextStage} for ${formatCr(up.costCredits)} is the smartest move right now.`,
          s2: `That targeted upgrade directly ${up.reasonTag}, helping you earn credits faster across highway missions and daily tasks.`,
        },
        {
          id: 'upgrade-c',
          s1: `With Level ${p.level} pacing and ${formatCr(p.credits)} on hand, prioritize ${up.label} Stage ${up.nextStage} (${formatCr(up.costCredits)}) on your ${bike.model}.`,
          s2: `Stronger performance keeps you clean in heavy traffic ${stretchNote}.`,
        },
      ];
    } else if (recType === 'save-for-upgrade' && up) {
      templates = [
        {
          id: 'save-up-a',
          s1: `Hold your progress and earn ${formatCr(up.shortfallCredits)} more to unlock ${up.label} Stage ${up.nextStage} (${formatCr(up.costCredits)}) on your ${bike.model}.`,
          s2: `At ${formatCr(p.credits)} and Level ${p.level}, clearing daily challenges and highway runs will fund that upgrade quickly because it ${up.reasonTag}.`,
        },
        {
          id: 'save-up-b',
          s1: `You are ${formatCr(up.shortfallCredits)} short of ${up.label} Stage ${up.nextStage} (${formatCr(up.costCredits)}) for your ${bike.model}, so keep stacking credits before spending.`,
          s2: `One or two clean Career or Police Escape runs will bridge that gap and give your ${bike.bikeClass} sharper control for tougher traffic.`,
        },
      ];
    } else if (recType === 'save-for-bike' && (stretchBike || a.premiumFlyingTarget)) {
      const target = stretchBike ?? a.premiumFlyingTarget!;
      const flyingTag = target.bike.isFlyingBike ? 'premium flying ' : '';
      templates = [
        {
          id: 'save-bike-a',
          s1: `Your ${bike.model} is already dialed in, so direct your ${formatCr(p.credits)} toward saving for the ${flyingTag}${target.bike.model} (${formatCr(target.bike.priceCredits)}).`,
          s2: `You still need ${formatCr(target.shortfallCredits)}, and stacking high-value Career events, Police Escapes, and daily tasks is the fastest route to that milestone.`,
        },
        {
          id: 'save-bike-b',
          s1: `With ${p.unlockedBikeCount}/${p.totalBikeCount} motorcycles owned, your next garage target is the ${target.bike.model} at ${formatCr(target.bike.priceCredits)} (${target.bike.topSpeedKmh} km/h).`,
          s2: `Keep compounding payouts from your ${formatCr(p.credits)} base to close the ${formatCr(target.shortfallCredits)} gap without wasting credits on low-impact switches.`,
        },
      ];
    } else if (recType === 'endgame-mastery') {
      templates = [
        {
          id: 'endgame-a',
          s1: `With all ${p.totalBikeCount} motorcycles unlocked in your fleet, focus on perfecting your ${bike.model} setups and finishing all ${p.totalCareerMissions} Career events.`,
          s2: `You have ${p.unlockedAchievementCount} of ${p.totalAchievements} achievements cleared at Level ${p.level}, so chase gold medals and clean high-speed streaks for legend status.`,
        },
        {
          id: 'endgame-b',
          s1: `Your garage already holds every single superbike and flying machine, putting your Level ${p.level} profile in the top tier.`,
          s2: `Keep pushing clean endurance runs and remaining achievement milestones to lock down 100% completion across Apex Velocity 3D.`,
        },
      ];
    } else {
      const nextTargetText = stretchBike
        ? `the ${stretchBike.bike.model} (${formatCr(stretchBike.bike.priceCredits)})`
        : 'your next performance stage';
      templates = [
        {
          id: 'mission-push-a',
          s1: `Start by completing active Career missions and Free Ride sessions on your ${bike.model} to build a bankroll above ${formatCr(p.credits)}.`,
          s2: `Consistent clean overtakes and daily challenge payouts are the quickest way to afford ${nextTargetText} and Level up past ${p.level}.`,
        },
        {
          id: 'mission-push-b',
          s1: `With ${formatCr(p.credits)} currently in your account, run Traffic or Career events right now to turn your ${bike.model} into a reliable credit earner.`,
          s2: `Once you clear a couple of clean runs, you will be ready for your first ${formatCr(5500)} upgrade stage and closer to ${nextTargetText}.`,
        },
      ];
    }

    const chosen = pickNonRepeating(
      templates,
      plan.recentTemplateIds,
      `${plan.deterministicSeed}:${recType}`,
    );

    return {
      sentenceOne: chosen.s1.trim(),
      sentenceTwo: chosen.s2.trim(),
      templateId: chosen.id,
    };
  }
}
