/**
 * Property-Based Tests for Dice Logic
 *
 * Feature: clawsino
 *
 * Tests the pure dice functions ported from programs/dice/src/lib.rs
 * using fast-check for property-based testing.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateDiceParams, determineResult, calculatePayout, DiceDirection } from './dice-logic.js';

// --- Generators ---

/** Generates a valid target number in range 1-100 */
const validTarget = fc.integer({ min: 1, max: 100 });

/** Generates a VRF result number in range 1-100 */
const vrfResult = fc.integer({ min: 1, max: 100 });

/** Generates a dice direction */
const direction = fc.constantFrom<DiceDirection>('over', 'under');

/** Generates a valid bet amount (positive integer) */
const validBet = fc.integer({ min: 1, max: 1_000_000 });

/** Generates a house edge in basis points (0-10000) */
const houseEdge = fc.integer({ min: 0, max: 9999 });

/** Generates a valid target for 'over' direction (1-98) */
const validOverTarget = fc.integer({ min: 1, max: 98 });

/** Generates a valid target for 'under' direction (3-100) */
const validUnderTarget = fc.integer({ min: 3, max: 100 });

/**
 * ============================================================================
 * Property 12: Корректность определения результата Dice
 * Feature: clawsino, Property 12: Корректность определения результата Dice
 * **Validates: Requirements 4.1, 4.2**
 * ============================================================================
 */
describe('Property 12: Корректность определения результата Dice', () => {
  it('Over: wins if and only if vrfResult > target', () => {
    fc.assert(
      fc.property(validTarget, vrfResult, (target, vrf) => {
        const result = determineResult(target, 'over', vrf);
        expect(result).toBe(vrf > target);
      }),
      { numRuns: 200 },
    );
  });

  it('Under: wins if and only if vrfResult < target', () => {
    fc.assert(
      fc.property(validTarget, vrfResult, (target, vrf) => {
        const result = determineResult(target, 'under', vrf);
        expect(result).toBe(vrf < target);
      }),
      { numRuns: 200 },
    );
  });

  it('equal to target always loses for both directions', () => {
    fc.assert(
      fc.property(validTarget, (target) => {
        expect(determineResult(target, 'over', target)).toBe(false);
        expect(determineResult(target, 'under', target)).toBe(false);
      }),
      { numRuns: 200 },
    );
  });

  it('result is deterministic: same inputs always produce same output', () => {
    fc.assert(
      fc.property(validTarget, direction, vrfResult, (target, dir, vrf) => {
        const result1 = determineResult(target, dir, vrf);
        const result2 = determineResult(target, dir, vrf);
        expect(result1).toBe(result2);
      }),
      { numRuns: 200 },
    );
  });
});

/**
 * ============================================================================
 * Property 13: Корректность расчёта выплаты Dice
 * Feature: clawsino, Property 13: Корректность расчёта выплаты Dice
 * **Validates: Requirements 4.3**
 * ============================================================================
 */
describe('Property 13: Корректность расчёта выплаты Dice', () => {
  it('payout with 0 house edge equals floor(bet * 100 / winChance)', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          validOverTarget.map(t => ({ target: t, direction: 'over' as DiceDirection })),
          validUnderTarget.map(t => ({ target: t, direction: 'under' as DiceDirection })),
        ),
        validBet,
        ({ target, direction: dir }, bet) => {
          const winChance = dir === 'over' ? 100 - target : target - 1;
          const expected = Math.floor(bet * 100 / winChance);
          // With 0 house edge, edgeFactor = 10000
          // payout = floor(bet * 100 * 10000 / (winChance * 10000)) = floor(bet * 100 / winChance)
          const payout = calculatePayout(target, dir, bet, 0);
          expect(payout).toBe(expected);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('payout with house edge is always <= payout without house edge', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          validOverTarget.map(t => ({ target: t, direction: 'over' as DiceDirection })),
          validUnderTarget.map(t => ({ target: t, direction: 'under' as DiceDirection })),
        ),
        validBet,
        houseEdge,
        ({ target, direction: dir }, bet, edge) => {
          const payoutNoEdge = calculatePayout(target, dir, bet, 0);
          const payoutWithEdge = calculatePayout(target, dir, bet, edge);
          expect(payoutWithEdge).toBeLessThanOrEqual(payoutNoEdge);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('payout is always non-negative', () => {
    fc.assert(
      fc.property(validTarget, direction, validBet, houseEdge, (target, dir, bet, edge) => {
        const payout = calculatePayout(target, dir, bet, edge);
        expect(payout).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 200 },
    );
  });

  it('higher win probability leads to lower or equal payout multiplier', () => {
    // For 'over': lower target = higher win chance = lower payout
    // For 'under': higher target = higher win chance = lower payout
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 97 }),
        validBet,
        houseEdge,
        (target, bet, edge) => {
          // Compare target and target+1 for 'over'
          // target has winChance = 100 - target
          // target+1 has winChance = 100 - (target+1) = 99 - target
          // So target has higher winChance => lower payout
          const payoutLow = calculatePayout(target, 'over', bet, edge);
          const payoutHigh = calculatePayout(target + 1, 'over', bet, edge);
          expect(payoutLow).toBeLessThanOrEqual(payoutHigh);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('payout is 0 when winChance is 0', () => {
    // Over with target=100: winChance = 100 - 100 = 0
    fc.assert(
      fc.property(validBet, houseEdge, (bet, edge) => {
        expect(calculatePayout(100, 'over', bet, edge)).toBe(0);
      }),
      { numRuns: 100 },
    );

    // Under with target=1: winChance = 1 - 1 = 0
    fc.assert(
      fc.property(validBet, houseEdge, (bet, edge) => {
        expect(calculatePayout(1, 'under', bet, edge)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});

/**
 * ============================================================================
 * Property 14: Отклонение некорректных параметров Dice
 * Feature: clawsino, Property 14: Отклонение некорректных параметров Dice
 * **Validates: Requirements 4.4**
 * ============================================================================
 */
describe('Property 14: Отклонение некорректных параметров Dice', () => {
  it('target below 1 is always invalid for any direction', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1000, max: 0 }),
        direction,
        (target, dir) => {
          expect(validateDiceParams(target, dir)).toBe(false);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('target above 100 is always invalid for any direction', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 101, max: 1000 }),
        direction,
        (target, dir) => {
          expect(validateDiceParams(target, dir)).toBe(false);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('Over: target >= 99 is invalid', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 99, max: 100 }),
        (target) => {
          expect(validateDiceParams(target, 'over')).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Under: target <= 2 is invalid', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2 }),
        (target) => {
          expect(validateDiceParams(target, 'under')).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Over: valid params for target 1-98', () => {
    fc.assert(
      fc.property(validOverTarget, (target) => {
        expect(validateDiceParams(target, 'over')).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it('Under: valid params for target 3-100', () => {
    fc.assert(
      fc.property(validUnderTarget, (target) => {
        expect(validateDiceParams(target, 'under')).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});
