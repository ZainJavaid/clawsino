import { describe, it, expect } from 'vitest';
import { FallbackStrategy } from './fallback-strategy.js';
import type { GameState } from './types.js';

// --- Test helpers ---

function makeBlackjackState(playerScore: number, dealerUpCard: number): GameState {
  return {
    gameType: 'blackjack',
    tableId: 'table-bj-1',
    round: 1,
    data: {
      playerHand: [10, playerScore - 10],
      playerScore,
      dealerUpCard,
    },
    actionHistory: [],
  };
}

function makeDiceState(): GameState {
  return {
    gameType: 'dice',
    tableId: 'table-dice-1',
    round: 1,
    data: {
      targetNumber: 50,
      direction: 'over',
    },
    actionHistory: [],
  };
}

// --- FallbackStrategy tests ---

describe('FallbackStrategy', () => {
  describe('constructor', () => {
    it('should use default config when none provided', () => {
      const strategy = new FallbackStrategy();
      // Verify defaults by checking bet amount for a known bankroll
      const decision = strategy.decideFallback(makeDiceState(), 1000);
      // Default: 5% of 1000 = 50
      expect(decision.betAmount).toBe(50);
    });

    it('should accept custom config', () => {
      const strategy = new FallbackStrategy({ maxBetPercent: 0.1, minBet: 20 });
      const decision = strategy.decideFallback(makeDiceState(), 1000);
      // 10% of 1000 = 100
      expect(decision.betAmount).toBe(100);
    });
  });

  describe('decideBet (async wrapper)', () => {
    it('should return the same result as decideFallback', async () => {
      const strategy = new FallbackStrategy();
      const state = makeBlackjackState(15, 8);
      const bankroll = 1000;

      const asyncResult = await strategy.decideBet(state, bankroll);
      const syncResult = strategy.decideFallback(state, bankroll);

      expect(asyncResult).toEqual(syncResult);
    });
  });

  describe('blackjack decisions', () => {
    const strategy = new FallbackStrategy({ maxBetPercent: 0.1, minBet: 10 });

    describe('player score < 12: always hit', () => {
      it('should hit with score 5', () => {
        const decision = strategy.decideFallback(makeBlackjackState(5, 6), 1000);
        expect(decision.action).toBe('hit');
      });

      it('should hit with score 11', () => {
        const decision = strategy.decideFallback(makeBlackjackState(11, 10), 1000);
        expect(decision.action).toBe('hit');
      });

      it('should hit with score 8 regardless of dealer card', () => {
        const decision = strategy.decideFallback(makeBlackjackState(8, 2), 1000);
        expect(decision.action).toBe('hit');
      });
    });

    describe('player score 12-16: depends on dealer up card', () => {
      it('should hit with score 14 when dealer shows 7', () => {
        const decision = strategy.decideFallback(makeBlackjackState(14, 7), 1000);
        expect(decision.action).toBe('hit');
      });

      it('should hit with score 12 when dealer shows 10', () => {
        const decision = strategy.decideFallback(makeBlackjackState(12, 10), 1000);
        expect(decision.action).toBe('hit');
      });

      it('should stand with score 14 when dealer shows 6', () => {
        const decision = strategy.decideFallback(makeBlackjackState(14, 6), 1000);
        expect(decision.action).toBe('stand');
      });

      it('should stand with score 16 when dealer shows 2', () => {
        const decision = strategy.decideFallback(makeBlackjackState(16, 2), 1000);
        expect(decision.action).toBe('stand');
      });

      it('should hit with score 16 when dealer shows 7', () => {
        const decision = strategy.decideFallback(makeBlackjackState(16, 7), 1000);
        expect(decision.action).toBe('hit');
      });

      it('should stand with score 12 when dealer shows 6', () => {
        const decision = strategy.decideFallback(makeBlackjackState(12, 6), 1000);
        expect(decision.action).toBe('stand');
      });
    });

    describe('player score >= 17: always stand', () => {
      it('should stand with score 17', () => {
        const decision = strategy.decideFallback(makeBlackjackState(17, 10), 1000);
        expect(decision.action).toBe('stand');
      });

      it('should stand with score 20', () => {
        const decision = strategy.decideFallback(makeBlackjackState(20, 6), 1000);
        expect(decision.action).toBe('stand');
      });

      it('should stand with score 21', () => {
        const decision = strategy.decideFallback(makeBlackjackState(21, 5), 1000);
        expect(decision.action).toBe('stand');
      });
    });

    describe('never double down or split', () => {
      it('should never return double_down action', () => {
        // Test across a range of scores and dealer cards
        for (let score = 5; score <= 21; score++) {
          for (let dealer = 2; dealer <= 11; dealer++) {
            const decision = strategy.decideFallback(makeBlackjackState(score, dealer), 1000);
            expect(decision.action).not.toBe('double_down');
          }
        }
      });

      it('should never return split action', () => {
        for (let score = 5; score <= 21; score++) {
          for (let dealer = 2; dealer <= 11; dealer++) {
            const decision = strategy.decideFallback(makeBlackjackState(score, dealer), 1000);
            expect(decision.action).not.toBe('split');
          }
        }
      });
    });

    describe('bet amount in blackjack decisions', () => {
      it('should include betAmount in hit decisions', () => {
        const decision = strategy.decideFallback(makeBlackjackState(8, 5), 1000);
        expect(decision.betAmount).toBeDefined();
        expect(decision.betAmount).toBe(100); // 10% of 1000
      });

      it('should include betAmount in stand decisions', () => {
        const decision = strategy.decideFallback(makeBlackjackState(18, 5), 1000);
        expect(decision.betAmount).toBeDefined();
        expect(decision.betAmount).toBe(100);
      });
    });
  });

  describe('dice decisions', () => {
    const strategy = new FallbackStrategy({ maxBetPercent: 0.05, minBet: 10 });

    it('should always return bet action for dice', () => {
      const decision = strategy.decideFallback(makeDiceState(), 1000);
      expect(decision.action).toBe('bet');
    });

    it('should include betAmount for dice', () => {
      const decision = strategy.decideFallback(makeDiceState(), 1000);
      expect(decision.betAmount).toBeDefined();
      // 5% of 1000 = 50
      expect(decision.betAmount).toBe(50);
    });

    it('should include reasoning mentioning Over 50', () => {
      const decision = strategy.decideFallback(makeDiceState(), 1000);
      expect(decision.reasoning).toContain('Over 50');
    });

    it('should return 0 betAmount when bankroll is insufficient', () => {
      const decision = strategy.decideFallback(makeDiceState(), 5);
      expect(decision.betAmount).toBe(0);
    });
  });

  describe('unknown game type', () => {
    it('should default to stand for unknown game types', () => {
      const unknownState: GameState = {
        gameType: 'unknown' as any,
        tableId: 'table-1',
        round: 1,
        data: {},
        actionHistory: [],
      };
      const strategy = new FallbackStrategy();
      const decision = strategy.decideFallback(unknownState, 1000);
      expect(decision.action).toBe('stand');
      expect(decision.confidence).toBe(0.1);
    });
  });

  describe('edge cases with missing data', () => {
    it('should handle missing playerScore (defaults to 0, so hit)', () => {
      const state: GameState = {
        gameType: 'blackjack',
        tableId: 'table-1',
        round: 1,
        data: {},
        actionHistory: [],
      };
      const strategy = new FallbackStrategy();
      const decision = strategy.decideFallback(state, 1000);
      // playerScore defaults to 0, which is < 12, so hit
      expect(decision.action).toBe('hit');
    });

    it('should handle missing dealerUpCard (defaults to 0)', () => {
      const state: GameState = {
        gameType: 'blackjack',
        tableId: 'table-1',
        round: 1,
        data: { playerScore: 14 },
        actionHistory: [],
      };
      const strategy = new FallbackStrategy();
      const decision = strategy.decideFallback(state, 1000);
      // dealerUpCard defaults to 0, which is < 7, so stand
      expect(decision.action).toBe('stand');
    });
  });
});
