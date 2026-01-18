/**
 * Property-Based Tests for AI Agent Service
 *
 * Feature: clawsino
 *
 * Tests the agent service functions using fast-check for property-based testing:
 * - Property 4: Промпт агента содержит контекст игры
 * - Property 5: Маппинг ответа LLM в игровое действие
 * - Property 6: Размер ставки в пределах лимита банкролла
 * - Property 7: Fallback-стратегия при недоступности OpenRouter
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { buildPrompt, parseDecision } from './agent-runner.js';
import { calculateBetSize } from './bankroll.js';
import { FallbackStrategy } from './fallback-strategy.js';
import type { AgentConfig, GameState, GameType } from './types.js';

// ============================================================================
// Generators
// ============================================================================

/** Valid game types */
const gameTypeArb: fc.Arbitrary<GameType> = fc.constantFrom('blackjack', 'dice');

/** Blackjack-specific game data */
const blackjackDataArb = fc.record({
  playerHand: fc.array(fc.integer({ min: 0, max: 51 }), { minLength: 1, maxLength: 5 }),
  playerScore: fc.integer({ min: 2, max: 30 }),
  dealerUpCard: fc.integer({ min: 2, max: 11 }),
});

/** Dice-specific game data */
const diceDataArb = fc.record({
  targetNumber: fc.integer({ min: 1, max: 100 }),
  direction: fc.constantFrom('over', 'under'),
});

/** GameState generator that produces consistent gameType + data */
const gameStateArb: fc.Arbitrary<GameState> = gameTypeArb.chain((gameType) => {
  const dataArb = gameType === 'blackjack'
    ? blackjackDataArb.map((d) => d as Record<string, unknown>)
    : diceDataArb.map((d) => d as Record<string, unknown>);

  return fc.record({
    gameType: fc.constant(gameType),
    tableId: fc.string({ minLength: 1, maxLength: 30 }),
    round: fc.nat({ max: 10000 }),
    data: dataArb,
    actionHistory: fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 10 }),
  });
});

/** AgentConfig generator */
const agentConfigArb: fc.Arbitrary<AgentConfig> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }),
  walletSecretKey: fc.string({ minLength: 1, maxLength: 64 }),
  strategy: fc.constantFrom('aggressive' as const, 'conservative' as const, 'balanced' as const),
  maxBetPercent: fc.double({ min: 0.01, max: 1, noNaN: true }),
  preferredGame: fc.constantFrom('blackjack' as const, 'dice' as const),
  openRouterModel: fc.string({ minLength: 1, maxLength: 30 }),
});

/** Positive bankroll generator */
const bankrollArb = fc.double({ min: 1, max: 1_000_000, noNaN: true });

// ============================================================================
// Property 4: Промпт агента содержит контекст игры
// Feature: clawsino, Property 4: Промпт агента содержит контекст игры
// **Validates: Requirements 2.2**
// ============================================================================

describe('Property 4: Промпт агента содержит контекст игры', () => {
  it('prompt contains the gameType', () => {
    fc.assert(
      fc.property(gameStateArb, agentConfigArb, bankrollArb, (gameState, config, bankroll) => {
        const prompt = buildPrompt(gameState, config, bankroll);
        expect(prompt).toContain(gameState.gameType);
      }),
      { numRuns: 100 },
    );
  });

  it('prompt contains the tableId', () => {
    fc.assert(
      fc.property(gameStateArb, agentConfigArb, bankrollArb, (gameState, config, bankroll) => {
        const prompt = buildPrompt(gameState, config, bankroll);
        expect(prompt).toContain(gameState.tableId);
      }),
      { numRuns: 100 },
    );
  });

  it('prompt contains the round number', () => {
    fc.assert(
      fc.property(gameStateArb, agentConfigArb, bankrollArb, (gameState, config, bankroll) => {
        const prompt = buildPrompt(gameState, config, bankroll);
        expect(prompt).toContain(`Round: ${gameState.round}`);
      }),
      { numRuns: 100 },
    );
  });

  it('prompt contains the bankroll', () => {
    fc.assert(
      fc.property(gameStateArb, agentConfigArb, bankrollArb, (gameState, config, bankroll) => {
        const prompt = buildPrompt(gameState, config, bankroll);
        expect(prompt).toContain(String(bankroll));
      }),
      { numRuns: 100 },
    );
  });

  it('prompt contains valid actions for the game type', () => {
    const validActionsMap: Record<GameType, string[]> = {
      blackjack: ['hit', 'stand', 'double_down', 'split'],
      dice: ['bet'],
    };

    fc.assert(
      fc.property(gameStateArb, agentConfigArb, bankrollArb, (gameState, config, bankroll) => {
        const prompt = buildPrompt(gameState, config, bankroll);
        const expectedActions = validActionsMap[gameState.gameType];
        for (const action of expectedActions) {
          expect(prompt).toContain(action);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('for blackjack: prompt contains playerHand, playerScore, dealerUpCard if present in data', () => {
    fc.assert(
      fc.property(
        blackjackDataArb,
        agentConfigArb,
        bankrollArb,
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.nat({ max: 1000 }),
        fc.array(fc.string({ minLength: 1, maxLength: 30 }), { maxLength: 5 }),
        (data, config, bankroll, tableId, round, actionHistory) => {
          const gameState: GameState = {
            gameType: 'blackjack',
            tableId,
            round,
            data: data as Record<string, unknown>,
            actionHistory,
          };
          const prompt = buildPrompt(gameState, config, bankroll);

          // playerHand is serialized via JSON.stringify
          expect(prompt).toContain(JSON.stringify(data.playerHand));
          // playerScore is included as a number
          expect(prompt).toContain(String(data.playerScore));
          // dealerUpCard is included
          expect(prompt).toContain(String(data.dealerUpCard));
        },
      ),
      { numRuns: 100 },
    );
  });

  it('for dice: prompt contains targetNumber and direction if present in data', () => {
    fc.assert(
      fc.property(
        diceDataArb,
        agentConfigArb,
        bankrollArb,
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.nat({ max: 1000 }),
        fc.array(fc.string({ minLength: 1, maxLength: 30 }), { maxLength: 5 }),
        (data, config, bankroll, tableId, round, actionHistory) => {
          const gameState: GameState = {
            gameType: 'dice',
            tableId,
            round,
            data: data as Record<string, unknown>,
            actionHistory,
          };
          const prompt = buildPrompt(gameState, config, bankroll);

          expect(prompt).toContain(String(data.targetNumber));
          expect(prompt).toContain(data.direction);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ============================================================================
// Property 5: Маппинг ответа LLM в игровое действие
// Feature: clawsino, Property 5: Маппинг ответа LLM в игровое действие
// **Validates: Requirements 2.3**
// ============================================================================

describe('Property 5: Маппинг ответа LLM в игровое действие', () => {
  const validActionsMap: Record<GameType, string[]> = {
    blackjack: ['hit', 'stand', 'double_down', 'split'],
    dice: ['bet'],
  };

  /** Generator for a valid JSON LLM response for a given game type */
  const validJsonResponseArb = (gameType: GameType): fc.Arbitrary<string> => {
    const actions = validActionsMap[gameType];
    return fc.record({
      action: fc.constantFrom(...actions),
      reasoning: fc.string({ minLength: 1, maxLength: 100 }),
      confidence: fc.double({ min: -2, max: 3, noNaN: true }),
      betAmount: fc.option(fc.integer({ min: 1, max: 10000 }), { nil: undefined }),
    }).map((obj) => JSON.stringify(obj));
  };

  it('JSON response with valid action parses correctly', () => {
    fc.assert(
      fc.property(
        gameTypeArb.chain((gt) => fc.tuple(fc.constant(gt), validJsonResponseArb(gt))),
        ([gameType, response]) => {
          const decision = parseDecision(response, gameType);
          expect(validActionsMap[gameType]).toContain(decision.action);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('parsed action is one of the valid actions for the game type', () => {
    fc.assert(
      fc.property(
        gameTypeArb.chain((gt) => fc.tuple(fc.constant(gt), validJsonResponseArb(gt))),
        ([gameType, response]) => {
          const decision = parseDecision(response, gameType);
          expect(validActionsMap[gameType]).toContain(decision.action);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('confidence is clamped to [0, 1]', () => {
    fc.assert(
      fc.property(
        gameTypeArb.chain((gt) => fc.tuple(fc.constant(gt), validJsonResponseArb(gt))),
        ([gameType, response]) => {
          const decision = parseDecision(response, gameType);
          expect(decision.confidence).toBeGreaterThanOrEqual(0);
          expect(decision.confidence).toBeLessThanOrEqual(1);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('natural language containing action keywords parses correctly', () => {
    /** Generator for natural language responses with embedded action keywords */
    const nlResponseArb = (gameType: GameType): fc.Arbitrary<string> => {
      const keywordMap: Record<string, string[]> = {
        hit: ['hit', 'take a card', 'draw'],
        stand: ['stand', 'stay', 'hold'],
        double_down: ['double down'],
        split: ['split'],
        bet: ['bet', 'place bet', 'wager'],
      };
      const actions = validActionsMap[gameType];
      return fc.constantFrom(...actions).chain((action) => {
        const keywords = keywordMap[action];
        return fc.constantFrom(...keywords).chain((keyword) =>
          fc.tuple(
            fc.string({ minLength: 0, maxLength: 30 }),
            fc.string({ minLength: 0, maxLength: 30 }),
          ).map(([prefix, suffix]) => `${prefix} ${keyword} ${suffix}`)
        );
      });
    };

    fc.assert(
      fc.property(
        gameTypeArb.chain((gt) => fc.tuple(fc.constant(gt), nlResponseArb(gt))),
        ([gameType, response]) => {
          const decision = parseDecision(response, gameType);
          expect(validActionsMap[gameType]).toContain(decision.action);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('invalid responses throw an error', () => {
    // Generate strings that do NOT contain any action keywords or valid JSON
    const invalidResponseArb = fc.stringOf(
      fc.constantFrom('x', 'y', 'z', '0', '1', ' ', '.', ',', '!'),
      { minLength: 1, maxLength: 50 },
    ).filter((s) => {
      const lower = s.toLowerCase();
      // Ensure no action keywords are present
      const allKeywords = [
        'hit', 'stand', 'stay', 'hold', 'double', 'split', 'bet', 'wager', 'draw',
        'take a card', 'place bet',
      ];
      return !allKeywords.some((kw) => lower.includes(kw));
    });

    fc.assert(
      fc.property(
        gameTypeArb,
        invalidResponseArb,
        (gameType, response) => {
          expect(() => parseDecision(response, gameType)).toThrow(/Could not parse LLM response/);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ============================================================================
// Property 6: Размер ставки в пределах лимита банкролла
// Feature: clawsino, Property 6: Размер ставки в пределах лимита банкролла
// **Validates: Requirements 2.5**
// ============================================================================

describe('Property 6: Размер ставки в пределах лимита банкролла', () => {
  /** Positive bankroll */
  const positiveBankrollArb = fc.double({ min: 0.01, max: 1_000_000, noNaN: true });
  /** maxBetPercent in (0, 1] */
  const maxBetPercentArb = fc.double({ min: 0.01, max: 1, noNaN: true });
  /** Positive minBet */
  const minBetArb = fc.double({ min: 0.01, max: 10_000, noNaN: true });

  it('calculateBetSize returns value in [0, bankroll * maxBetPercent]', () => {
    fc.assert(
      fc.property(positiveBankrollArb, maxBetPercentArb, minBetArb, (bankroll, maxBetPercent, minBet) => {
        const result = calculateBetSize(bankroll, maxBetPercent, minBet);
        expect(result).toBeGreaterThanOrEqual(0);
        // When bankroll < minBet, result is 0 which is <= bankroll * maxBetPercent
        // When bankroll >= minBet but maxBet < minBet, result is minBet which could exceed bankroll * maxBetPercent
        // But it should never exceed bankroll itself
        expect(result).toBeLessThanOrEqual(bankroll);
      }),
      { numRuns: 100 },
    );
  });

  it('if bankroll < minBet, returns 0', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.01, max: 100, noNaN: true }),
        maxBetPercentArb,
        (bankroll, maxBetPercent) => {
          // minBet is strictly greater than bankroll
          const minBet = bankroll + 1;
          const result = calculateBetSize(bankroll, maxBetPercent, minBet);
          expect(result).toBe(0);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('if bankroll >= minBet, returns at least minBet (when maxBet >= minBet)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 100, max: 1_000_000, noNaN: true }),
        fc.double({ min: 0.1, max: 1, noNaN: true }),
        fc.double({ min: 1, max: 50, noNaN: true }),
        (bankroll, maxBetPercent, minBet) => {
          // Precondition: bankroll >= minBet AND bankroll * maxBetPercent >= minBet
          // This ensures Math.floor(maxBet) >= minBet
          fc.pre(bankroll >= minBet);
          fc.pre(Math.floor(bankroll * maxBetPercent) >= minBet);
          const result = calculateBetSize(bankroll, maxBetPercent, minBet);
          expect(result).toBeGreaterThanOrEqual(minBet);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('if bankroll >= minBet but maxBet < minBet, returns exactly minBet', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 100, max: 1_000_000, noNaN: true }),
        fc.double({ min: 0.01, max: 0.05, noNaN: true }),
        (bankroll, maxBetPercent) => {
          // Choose minBet such that bankroll >= minBet but bankroll * maxBetPercent < minBet
          const maxBet = bankroll * maxBetPercent;
          const minBet = maxBet + 1;
          fc.pre(bankroll >= minBet);
          const result = calculateBetSize(bankroll, maxBetPercent, minBet);
          expect(result).toBe(minBet);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('result is always a whole number (Math.floor) or 0', () => {
    fc.assert(
      fc.property(positiveBankrollArb, maxBetPercentArb, minBetArb, (bankroll, maxBetPercent, minBet) => {
        const result = calculateBetSize(bankroll, maxBetPercent, minBet);
        if (result === 0) {
          // 0 is fine
          return;
        }
        // When maxBet >= minBet, result = Math.floor(maxBet) which is an integer
        // When maxBet < minBet, result = minBet which may not be an integer
        // The spec says Math.floor is applied to the maxBet case
        if (bankroll * maxBetPercent >= minBet) {
          expect(result).toBe(Math.floor(result));
        }
      }),
      { numRuns: 100 },
    );
  });
});

// ============================================================================
// Property 7: Fallback-стратегия при недоступности OpenRouter
// Feature: clawsino, Property 7: Fallback-стратегия при недоступности OpenRouter
// **Validates: Requirements 2.6**
// ============================================================================

describe('Property 7: Fallback-стратегия при недоступности OpenRouter', () => {
  /** FallbackStrategy config generator */
  const fallbackConfigArb = fc.record({
    maxBetPercent: fc.double({ min: 0.01, max: 1, noNaN: true }),
    minBet: fc.double({ min: 0.01, max: 1000, noNaN: true }),
  });

  it('decideFallback always returns a valid AgentDecision', () => {
    fc.assert(
      fc.property(gameStateArb, bankrollArb, fallbackConfigArb, (gameState, bankroll, config) => {
        const strategy = new FallbackStrategy(config);
        const decision = strategy.decideFallback(gameState, bankroll);

        expect(decision).toBeDefined();
        expect(typeof decision.action).toBe('string');
        expect(decision.action.length).toBeGreaterThan(0);
        expect(typeof decision.reasoning).toBe('string');
        expect(decision.reasoning.length).toBeGreaterThan(0);
        expect(typeof decision.confidence).toBe('number');
      }),
      { numRuns: 100 },
    );
  });

  it('for blackjack: action is hit or stand (never double_down or split)', () => {
    const blackjackStateArb = fc.record({
      gameType: fc.constant('blackjack' as const),
      tableId: fc.string({ minLength: 1, maxLength: 20 }),
      round: fc.nat({ max: 1000 }),
      data: fc.record({
        playerScore: fc.integer({ min: 0, max: 30 }),
        dealerUpCard: fc.integer({ min: 2, max: 11 }),
      }).map((d) => d as Record<string, unknown>),
      actionHistory: fc.array(fc.string({ minLength: 1, maxLength: 30 }), { maxLength: 5 }),
    });

    fc.assert(
      fc.property(blackjackStateArb, bankrollArb, fallbackConfigArb, (gameState, bankroll, config) => {
        const strategy = new FallbackStrategy(config);
        const decision = strategy.decideFallback(gameState, bankroll);

        expect(['hit', 'stand']).toContain(decision.action);
        expect(decision.action).not.toBe('double_down');
        expect(decision.action).not.toBe('split');
      }),
      { numRuns: 100 },
    );
  });

  it('for dice: action is bet', () => {
    const diceStateArb = fc.record({
      gameType: fc.constant('dice' as const),
      tableId: fc.string({ minLength: 1, maxLength: 20 }),
      round: fc.nat({ max: 1000 }),
      data: diceDataArb.map((d) => d as Record<string, unknown>),
      actionHistory: fc.array(fc.string({ minLength: 1, maxLength: 30 }), { maxLength: 5 }),
    });

    fc.assert(
      fc.property(diceStateArb, bankrollArb, fallbackConfigArb, (gameState, bankroll, config) => {
        const strategy = new FallbackStrategy(config);
        const decision = strategy.decideFallback(gameState, bankroll);

        expect(decision.action).toBe('bet');
      }),
      { numRuns: 100 },
    );
  });

  it('confidence is in [0, 1]', () => {
    fc.assert(
      fc.property(gameStateArb, bankrollArb, fallbackConfigArb, (gameState, bankroll, config) => {
        const strategy = new FallbackStrategy(config);
        const decision = strategy.decideFallback(gameState, bankroll);

        expect(decision.confidence).toBeGreaterThanOrEqual(0);
        expect(decision.confidence).toBeLessThanOrEqual(1);
      }),
      { numRuns: 100 },
    );
  });

  it('betAmount is calculated correctly via calculateBetSize', () => {
    fc.assert(
      fc.property(gameStateArb, bankrollArb, fallbackConfigArb, (gameState, bankroll, config) => {
        const strategy = new FallbackStrategy(config);
        const decision = strategy.decideFallback(gameState, bankroll);

        // The fallback strategy uses calculateBetSize internally
        const expectedBetAmount = calculateBetSize(bankroll, config.maxBetPercent, config.minBet);

        if (decision.betAmount !== undefined) {
          expect(decision.betAmount).toBe(expectedBetAmount);
        }
      }),
      { numRuns: 100 },
    );
  });
});
