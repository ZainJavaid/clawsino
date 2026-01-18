/**
 * Fallback Strategy for $CLAWSINO AI Agent Service.
 *
 * Provides a deterministic decision-making strategy used when
 * the OpenRouter API is unavailable or returns errors.
 *
 * Blackjack rules:
 * - Player score < 12: always hit
 * - Player score 12-16: hit if dealer up card >= 7, else stand
 * - Player score >= 17: always stand
 * - Never double down or split in fallback mode
 *
 * Dice rules:
 * - Always bet on Over 50 (50% chance, 2x payout)
 * - Conservative bet sizing
 */

import type { AgentDecision, GameState, Strategy } from './types.js';
import { calculateBetSize } from './bankroll.js';

/** Configuration for the FallbackStrategy */
export interface FallbackStrategyConfig {
  /** Maximum percentage of bankroll to bet (0-1). Default: 0.05 (5%) */
  maxBetPercent?: number;
  /** Minimum bet size. Default: 10 */
  minBet?: number;
}

const DEFAULT_MAX_BET_PERCENT = 0.05;
const DEFAULT_MIN_BET = 10;

/**
 * FallbackStrategy implements the Strategy interface with deterministic
 * decision logic for use when the LLM (OpenRouter) is unavailable.
 */
export class FallbackStrategy implements Strategy {
  private readonly maxBetPercent: number;
  private readonly minBet: number;

  constructor(config?: FallbackStrategyConfig) {
    this.maxBetPercent = config?.maxBetPercent ?? DEFAULT_MAX_BET_PERCENT;
    this.minBet = config?.minBet ?? DEFAULT_MIN_BET;
  }

  /**
   * Async wrapper around decideFallback for Strategy interface compatibility.
   */
  async decideBet(gameState: GameState, bankroll: number): Promise<AgentDecision> {
    return this.decideFallback(gameState, bankroll);
  }

  /**
   * Make a deterministic decision based on game state.
   * No LLM is used — pure rule-based logic.
   */
  decideFallback(gameState: GameState, bankroll: number): AgentDecision {
    if (gameState.gameType === 'blackjack') {
      return this.decideBlackjack(gameState, bankroll);
    }

    if (gameState.gameType === 'dice') {
      return this.decideDice(gameState, bankroll);
    }

    // Unknown game type — conservative stand/pass
    return {
      action: 'stand',
      reasoning: 'Fallback: unknown game type, defaulting to stand',
      confidence: 0.1,
    };
  }

  /**
   * Blackjack fallback decision logic.
   *
   * Basic strategy (simplified):
   * - Score < 12: always hit (safe, can't bust)
   * - Score 12-16: hit if dealer shows 7+, else stand
   * - Score >= 17: always stand
   * - Never double down or split
   */
  private decideBlackjack(gameState: GameState, bankroll: number): AgentDecision {
    const playerScore = typeof gameState.data.playerScore === 'number'
      ? gameState.data.playerScore
      : 0;

    const dealerUpCard = typeof gameState.data.dealerUpCard === 'number'
      ? gameState.data.dealerUpCard
      : 0;

    const betAmount = calculateBetSize(bankroll, this.maxBetPercent, this.minBet);

    if (playerScore < 12) {
      return {
        action: 'hit',
        reasoning: `Fallback: player score ${playerScore} < 12, always hit`,
        confidence: 0.7,
        betAmount,
      };
    }

    if (playerScore >= 17) {
      return {
        action: 'stand',
        reasoning: `Fallback: player score ${playerScore} >= 17, always stand`,
        confidence: 0.8,
        betAmount,
      };
    }

    // Score 12-16: depends on dealer up card
    if (dealerUpCard >= 7) {
      return {
        action: 'hit',
        reasoning: `Fallback: player score ${playerScore} (12-16), dealer shows ${dealerUpCard} >= 7, hit`,
        confidence: 0.6,
        betAmount,
      };
    }

    return {
      action: 'stand',
      reasoning: `Fallback: player score ${playerScore} (12-16), dealer shows ${dealerUpCard} < 7, stand`,
      confidence: 0.6,
      betAmount,
    };
  }

  /**
   * Dice fallback decision logic.
   *
   * Always bet on Over 50 (50% chance, 2x payout) with conservative sizing.
   */
  private decideDice(gameState: GameState, bankroll: number): AgentDecision {
    const betAmount = calculateBetSize(bankroll, this.maxBetPercent, this.minBet);

    return {
      action: 'bet',
      reasoning: 'Fallback: conservative dice strategy, bet Over 50 for 50% chance at 2x payout',
      confidence: 0.5,
      betAmount,
    };
  }
}
