/**
 * Property-Based Tests for Blackjack Logic
 *
 * Feature: clawsino
 *
 * Tests the pure blackjack functions ported from programs/blackjack/src/lib.rs
 * using fast-check for property-based testing.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { cardValue, calculateHandScore, shouldDealerHit } from './blackjack-logic.js';

// --- Generators ---

/** Generates a valid card code in range 0-51 */
const validCard = fc.integer({ min: 0, max: 51 });

/** Generates a hand of 0-10 valid cards (max realistic blackjack hand) */
const validHand = fc.array(validCard, { minLength: 0, maxLength: 10 });

/** Generates a non-empty hand of 1-10 valid cards */
const nonEmptyHand = fc.array(validCard, { minLength: 1, maxLength: 10 });

/** Generates a face card (J=10, Q=11, K=12 rank, any suit) */
const faceCard = fc.tuple(
  fc.integer({ min: 0, max: 3 }),   // suit
  fc.constantFrom(10, 11, 12),       // rank: J, Q, K
).map(([suit, rank]) => suit * 13 + rank);

/** Generates an ace card (rank 0, any suit) */
const aceCard = fc.integer({ min: 0, max: 3 }).map(suit => suit * 13);

/**
 * ============================================================================
 * Property 8: Корректность подсчёта очков Blackjack
 * Feature: clawsino, Property 8: Корректность подсчёта очков Blackjack
 * **Validates: Requirements 3.1**
 * ============================================================================
 */
describe('Property 8: Корректность подсчёта очков Blackjack', () => {
  it('score is always non-negative for any valid hand', () => {
    fc.assert(
      fc.property(validHand, (hand) => {
        const score = calculateHandScore(hand);
        expect(score).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 200 },
    );
  });

  it('score is bounded: never exceeds theoretical maximum', () => {
    // Max possible: 10 cards * 11 (all aces) = 110, but aces reduce.
    // Realistic max with ace reduction: e.g. 10 face cards = 100.
    // We just check it's within a reasonable bound.
    fc.assert(
      fc.property(validHand, (hand) => {
        const score = calculateHandScore(hand);
        // Max without any ace reduction: 10 cards * 11 = 110
        // But with ace reduction, the score is always reasonable.
        // The absolute max is 10 * 10 = 100 (all face cards, no aces).
        // With aces: 1 ace (11) + 9 face cards (90) = 101, but ace reduces to 1 => 91.
        // So score should never exceed hand.length * 11 (before reduction).
        expect(score).toBeLessThanOrEqual(hand.length * 11 || 0);
      }),
      { numRuns: 200 },
    );
  });

  it('empty hand has score 0', () => {
    const score = calculateHandScore([]);
    expect(score).toBe(0);
  });

  it('face cards (J/Q/K) always contribute exactly 10', () => {
    fc.assert(
      fc.property(faceCard, (card) => {
        expect(cardValue(card)).toBe(10);
      }),
      { numRuns: 100 },
    );
  });

  it('ace is valued at 11 by cardValue', () => {
    fc.assert(
      fc.property(aceCard, (card) => {
        expect(cardValue(card)).toBe(11);
      }),
      { numRuns: 100 },
    );
  });

  it('single ace hand scores 11', () => {
    fc.assert(
      fc.property(aceCard, (card) => {
        expect(calculateHandScore([card])).toBe(11);
      }),
      { numRuns: 100 },
    );
  });

  it('ace is reduced to 1 when hand would bust with ace as 11', () => {
    // Hand: ace + face card + face card = 11 + 10 + 10 = 31 -> reduce ace -> 1 + 10 + 10 = 21
    fc.assert(
      fc.property(aceCard, faceCard, faceCard, (ace, face1, face2) => {
        const score = calculateHandScore([ace, face1, face2]);
        expect(score).toBe(21);
      }),
      { numRuns: 100 },
    );
  });

  it('score with ace reduction never exceeds 21 when possible', () => {
    // For any hand with at least one ace, if the non-ace total is <= 10,
    // the ace should stay as 11 (total <= 21).
    fc.assert(
      fc.property(
        aceCard,
        fc.array(fc.integer({ min: 1, max: 8 }).map(rank => rank), { minLength: 0, maxLength: 1 }),
        (ace, smallCards) => {
          // smallCards have rank 1-8, value 2-9. Max one card: max value 9.
          // ace (11) + max 9 = 20 <= 21, so ace stays as 11.
          const hand = [ace, ...smallCards];
          const score = calculateHandScore(hand);
          const nonAceSum = smallCards.reduce((sum, rank) => sum + (rank + 1), 0);
          expect(score).toBe(11 + nonAceSum);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('cardValue returns correct values for all 52 cards', () => {
    fc.assert(
      fc.property(validCard, (card) => {
        const rank = card % 13;
        const value = cardValue(card);
        if (rank === 0) {
          expect(value).toBe(11); // Ace
        } else if (rank >= 1 && rank <= 8) {
          expect(value).toBe(rank + 1); // 2-9
        } else {
          expect(value).toBe(10); // 10, J, Q, K
        }
      }),
      { numRuns: 200 },
    );
  });

  it('adding a card never decreases score by more than allowed ace reductions', () => {
    // When adding a card, the score change depends on ace reductions.
    // Each ace reduction subtracts 10 from the total.
    // The added card contributes at least 2 (or 11 for ace, which may reduce to 1).
    // Key invariant: scoreAfter >= scoreBefore - 10 * (potential new ace reductions) + cardMinValue
    // Simplified: the score drop from adding a card is bounded by the number of
    // aces that get reduced (each reduces by 10), minus the card's contribution (at least 1).
    fc.assert(
      fc.property(validHand, validCard, (hand, newCard) => {
        const scoreBefore = calculateHandScore(hand);
        const scoreAfter = calculateHandScore([...hand, newCard]);

        // Count aces in original hand that are currently valued at 11
        // (i.e., aces that haven't been reduced yet)
        const acesInHand = hand.filter(c => c % 13 === 0).length;
        const newCardIsAce = newCard % 13 === 0;
        const totalAces = acesInHand + (newCardIsAce ? 1 : 0);

        // The maximum number of aces that could be reduced is totalAces
        // Each reduction subtracts 10, but the card adds at least 1
        // So: scoreAfter >= scoreBefore + 1 - 10 * maxNewReductions
        // But we can simplify: scoreAfter >= scoreBefore - 10 * totalAces + 1
        // This is a loose but always-true bound.
        expect(scoreAfter).toBeGreaterThanOrEqual(
          scoreBefore - 10 * totalAces + 1,
        );
      }),
      { numRuns: 200 },
    );
  });
});

/**
 * ============================================================================
 * Property 9: Дилер стоит на 17 и выше
 * Feature: clawsino, Property 9: Дилер стоит на 17 и выше
 * **Validates: Requirements 3.1**
 * ============================================================================
 */
describe('Property 9: Дилер стоит на 17 и выше', () => {
  it('dealer stands when score >= 17', () => {
    fc.assert(
      fc.property(validHand, (hand) => {
        const score = calculateHandScore(hand);
        if (score >= 17) {
          expect(shouldDealerHit(hand)).toBe(false);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('dealer hits when score < 17', () => {
    fc.assert(
      fc.property(validHand, (hand) => {
        const score = calculateHandScore(hand);
        if (score < 17) {
          expect(shouldDealerHit(hand)).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('shouldDealerHit is equivalent to calculateHandScore < 17', () => {
    fc.assert(
      fc.property(validHand, (hand) => {
        const score = calculateHandScore(hand);
        expect(shouldDealerHit(hand)).toBe(score < 17);
      }),
      { numRuns: 200 },
    );
  });

  it('dealer always stands on 17', () => {
    // Construct hands that score exactly 17: 10 + 7
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 3 }), // suit for 10-value card
        fc.integer({ min: 0, max: 3 }), // suit for 7-value card
        (suit1, suit2) => {
          // rank 9 = 10, rank 6 = 7
          const hand = [suit1 * 13 + 9, suit2 * 13 + 6];
          expect(calculateHandScore(hand)).toBe(17);
          expect(shouldDealerHit(hand)).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('dealer always stands on 18, 19, 20, 21', () => {
    // 10 + 8 = 18, 10 + 9 = 19, 10 + 10 = 20, Ace + 10 = 21
    const handsWithScores: Array<[number[], number]> = [
      [[9, 7], 18],   // 10 + 8
      [[9, 8], 19],   // 10 + 9
      [[9, 9 + 13], 20], // 10 + 10
      [[0, 12], 21],  // Ace + King
    ];
    for (const [hand, expectedScore] of handsWithScores) {
      expect(calculateHandScore(hand)).toBe(expectedScore);
      expect(shouldDealerHit(hand)).toBe(false);
    }
  });

  it('dealer always hits on scores 0-16', () => {
    // Generate hands with small cards that will have low scores
    fc.assert(
      fc.property(
        fc.array(
          // Cards with rank 1-5 (values 2-6), ensuring total stays < 17
          fc.integer({ min: 0, max: 3 }).chain(suit =>
            fc.integer({ min: 1, max: 5 }).map(rank => suit * 13 + rank)
          ),
          { minLength: 1, maxLength: 2 },
        ),
        (hand) => {
          const score = calculateHandScore(hand);
          // With 1-2 cards of value 2-6, max score = 12, always < 17
          if (score < 17) {
            expect(shouldDealerHit(hand)).toBe(true);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('dealer hits on empty hand (score 0)', () => {
    expect(shouldDealerHit([])).toBe(true);
  });

  it('dealer stands on soft 17 (Ace + 6)', () => {
    fc.assert(
      fc.property(
        aceCard,
        fc.integer({ min: 0, max: 3 }).map(suit => suit * 13 + 5), // rank 5 = value 6
        (ace, six) => {
          const hand = [ace, six];
          expect(calculateHandScore(hand)).toBe(17);
          expect(shouldDealerHit(hand)).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });
});
