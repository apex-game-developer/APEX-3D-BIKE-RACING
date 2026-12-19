import { recommendNextAchievement } from './achievementRecommender.ts';
import { generateDailyChallenge } from './challengeGenerator.ts';
import {
  LocalDeterministicCoachProvider,
  selectCoachDecision,
} from './coachEngine.ts';
import { AIE_ENGINE_NAME, AIE_ENGINE_VERSION } from './gameCatalog.ts';
import { analyzePlayerState, parsePlayerDocument } from './playerAnalyzer.ts';
import type {
  AIEAchievementRecommendation,
  AIECoachResponse,
  AIEDailyChallengeRecord,
  AIEParsedPlayerProfile,
  AIEPlayerAnalysis,
  ApexLanguageProvider,
} from './types.ts';

/**
 * APEX INTELLIGENCE ENGINE (AIE)
 *
 * Independent, application-owned backend intelligence orchestrator.
 * Uses ZERO Gemini or external generative AI APIs.
 * Designed around ApexLanguageProvider so a separately trained self-hosted
 * language model can be integrated later without altering endpoints or UI.
 */
export class ApexIntelligenceEngine {
  private readonly provider: ApexLanguageProvider;

  constructor(provider?: ApexLanguageProvider) {
    this.provider = provider ?? new LocalDeterministicCoachProvider();
  }

  public getInfo() {
    return {
      name: AIE_ENGINE_NAME,
      version: AIE_ENGINE_VERSION,
      providerId: this.provider.providerId,
      isExternalModel: this.provider.isExternalModel,
      usesGemini: false,
    };
  }

  public parseAndAnalyze(
    uid: string,
    rawPlayerDoc: Record<string, unknown> | null | undefined,
  ): { profile: AIEParsedPlayerProfile; analysis: AIEPlayerAnalysis } {
    const profile = parsePlayerDocument(uid, rawPlayerDoc);
    const analysis = analyzePlayerState(profile);
    return { profile, analysis };
  }

  public async generateCoachAdvice(params: {
    profile: AIEParsedPlayerProfile;
    analysis: AIEPlayerAnalysis;
    recentTemplateIds: string[];
    rateLimitRemaining: number;
    nonce?: number;
    now?: Date;
  }): Promise<AIECoachResponse> {
    const now = params.now ?? new Date();
    const decision = selectCoachDecision(params.analysis);
    const seed = `${params.profile.uid}:${now.toISOString().slice(0, 16)}:${params.recentTemplateIds.length}:${params.nonce ?? 0}`;

    const composed = await this.provider.composeCoachAdvice({
      kind: 'coach-advice',
      analysis: params.analysis,
      recommendationType: decision.recommendationType,
      recentTemplateIds: params.recentTemplateIds,
      deterministicSeed: seed,
    });

    const entryId = `coach-${now.getTime()}-${Math.abs(seed.length * 97)}`;
    const advice = `${composed.sentenceOne} ${composed.sentenceTwo}`.trim();

    return {
      entryId,
      advice,
      recommendationType: decision.recommendationType,
      targetId: decision.targetId,
      targetLabel: decision.targetLabel,
      templateId: composed.templateId,
      engineName: AIE_ENGINE_NAME,
      engineVersion: AIE_ENGINE_VERSION,
      providerId: this.provider.providerId,
      generatedAtIso: now.toISOString(),
      analysisSnapshot: {
        archetype: params.analysis.archetype,
        level: params.analysis.profile.level,
        credits: params.analysis.profile.credits,
        selectedBikeModel: params.analysis.selectedBike.model,
        unlockedBikeCount: params.analysis.profile.unlockedBikeCount,
        affordabilityNote: decision.affordabilityNote,
      },
      rateLimitRemaining: params.rateLimitRemaining,
    };
  }

  public createDailyChallenge(params: {
    profile: AIEParsedPlayerProfile;
    analysis: AIEPlayerAnalysis;
    recentHistory: Pick<AIEDailyChallengeRecord, 'category' | 'title' | 'dateKey'>[];
    now?: Date;
    variantNonce?: number;
  }): AIEDailyChallengeRecord {
    return generateDailyChallenge(params);
  }

  public getAchievementRecommendation(
    profile: AIEParsedPlayerProfile,
  ): AIEAchievementRecommendation {
    return recommendNextAchievement(profile);
  }
}

export const defaultAIEEngine = new ApexIntelligenceEngine();
