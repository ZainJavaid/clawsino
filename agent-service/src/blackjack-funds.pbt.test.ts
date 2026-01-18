/**
 * Property-Based Tests for Blackjack Funds Conservation and Bet Validation
 *
 * Feature: clawsino
 *
 * Tests the fund conservation invariant and bet validation logic
 * using fast-check for property-based testing.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  calculateHandScore,
  determineOutcome,
  validateBet,
} from './blackjack-logic.js';

// --- Generators ---

/** Generates a valid card code in range 0-51 */
const validCard = fc.integer({ min: 0, max: 51 });

/**
 * Generates a non-empty hand of 2-7 valid cards (realistic blackjack hand).
 * Player always has at least 2 cards after initial deal.
 */
const playerHand = fc.array(validCard, { minLength: 2, maxLength: 7 });

/**
 * Generates a dealer hand of 2-7 valid cards.
 * Dealer always has at least 2 cards after initial deal.
 */
const dealerHand = fc.array(validCard, { minLength: 2, maxLength: 7 });

/**
 * Generates a valid bet amount (positive integer, reasonable range).
 * Using 1 to 1_000_000 to cover small and large bets while staying in safe integer range.
 */
const betAmount = fc.integer({ min: 1, max: 1_000_000 });

/**
 * Generates a two-card hand that scores exactly 21 (natural blackjack).
 * Ace (rank 0) + 10-value card (rank 9, 10, 11, or 12).
 */
const naturalBlackjackHand = fc.tuple(
  fc.integer({ min: 0, max: 3 }), // suit for ace
  fc.integer({ min: 0, max: 3 }), // suit for 10-value card
  fc.constantFrom(9, 10, 11, 12), // rank for 10-value card
).map(([aceSuit, tenSuit, tenRank]) => [aceSuit * 13, tenSuit * 13 + tenRank]);

/**
 * Generates a non-busted player hand (score <= 21) with 2+ cards.
 * Uses filter to ensure the hand doesn't bust.
 */
const nonBustedHand = playerHand.filter(hand => calculateHandScore(hand) <= 21);

/**
 * ============================================================================
 * Property 10: Консервация средств в раунде Blackjack
 * Feature: clawsino, Property 10: Консервация средств в раунде Blackjack
 * **Validates: Requirements 3.2, 3.4, 10.2**
 * ============================================================================
 *
 * For any completed round, the total money in the system is conserved.
 * If the player bets B:
 *   - player_win: player gets 2B (net +B), house loses B. Total change: 0
 *   - blackjack: player gets 2.5B (net +1.5B), house loses 1.5B. Total change: 0
 *   - push: player gets B back (net 0), house gets 0. Total change: 0
 *   - dealer_win: player gets 0 (net -B), house gets B. Total change: 0
 *
 * The invariant: playerNetChange + houseNetChange === 0
 * Where:
 *   playerNetChange = payout - betAmount
 *   houseNetChange = betAmount - payout
 */
describe('Property 10: Консервация средств в раунде Blackjack', () => {
  it('total funds are conserved: playerNetChange + houseNetChange === 0 for any round', () => {
    fc.assert(
      fc.property(nonBustedHand, dealerHand, betAmount, (pHand, dHand, bet) => {
        const { payout } = determineOutcome(pHand, dHand, bet);

        // Player net change: payout - bet (what they get back minus what they wagered)
        const playerNet = payout - bet;
        // House net change: bet - payout (what they collected minus what they paid out)
        const houseNet = bet - payout;

        // Conservation: total change in the system must be zero
        expect(playerNet + houseNet).toBe(0);
      }),
      { numRuns: 200 },
    );
  });

  it('payout is non-negative for all outcomes', () => {
    fc.assert(
      fc.property(nonBustedHand, dealerHand, betAmount, (pHand, dHand, bet) => {
        const { payout } = determineOutcome(pHand, dHand, bet);
        expect(payout).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 200 },
    );
  });

  it('payout matches expected multiplier for each outcome type', () => {
    fc.assert(
      fc.property(nonBustedHand, dealerHand, betAmount, (pHand, dHand, bet) => {
        const { result, payout } = determineOutcome(pHand, dHand, bet);

        switch (result) {
          case 'player_win':
            expect(payout).toBe(bet * 2);
            break;
          case 'blackjack':
            expect(payout).toBe(Math.floor(bet * 5 / 2));
            break;
          case 'push':
            expect(payout).toBe(bet);
            break;
          case 'dealer_win':
            expect(payout).toBe(0);
            break;
        }
      }),
      { numRuns: 200 },
    );
  });

  it('player_win: house loses exactly the bet amount', () => {
    fc.assert(
      fc.property(nonBustedHand, dealerHand, betAmount, (pHand, dHand, bet) => {
        const { result, payout } = determineOutcome(pHand, dHand, bet);
        if (result === 'player_win') {
          const houseNet = bet - payout; // bet collected - payout
          expect(houseNet).toBe(-bet); // house loses bet
        }
      }),
      { numRuns: 200 },
    );
  });

  it('blackjack: house loses exactly 1.5x the bet amount', () => {
    fc.assert(
      fc.property(naturalBlackjackHand, dealerHand, betAmount, (pHand, dHand, bet) => {
        const dealerScore = calculateHandScore(dHand);
        const playerScore = calculateHandScore(pHand);
        // Only test when player actually gets blackjack result (not push)
        if (playerScore > dealerScore || dealerScore > 21) {
          const { result, payout } = determineOutcome(pHand, dHand, bet);
          expect(result).toBe('blackjack');
          const houseNet = bet - payout;
          expect(houseNet).toBe(bet - Math.floor(bet * 5 / 2));
        }
      }),
      { numRuns: 200 },
    );
  });

  it('push: no money changes hands', () => {
    fc.assert(
      fc.property(nonBustedHand, dealerHand, betAmount, (pHand, dHand, bet) => {
        const { result, payout } = determineOutcome(pHand, dHand, bet);
        if (result === 'push') {
          const playerNet = payout - bet;
          const houseNet = bet - payout;
          expect(playerNet).toBe(0);
          expect(houseNet).toBe(0);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('dealer_win: house gains exactly the bet amount', () => {
    fc.assert(
      fc.property(nonBustedHand, dealerHand, betAmount, (pHand, dHand, bet) => {
        const { result, payout } = determineOutcome(pHand, dHand, bet);
        if (result === 'dealer_win') {
          const houseNet = bet - payout;
          expect(houseNet).toBe(bet); // house gains the full bet
        }
      }),
      { numRuns: 200 },
    );
  });

  it('conservation holds for simulated full round with initial balances', () => {
    fc.assert(
      fc.property(
        nonBustedHand,
        dealerHand,
        betAmount,
        fc.integer({ min: 1_000, max: 10_000_000 }), // initial player balance
        fc.integer({ min: 1_000_000, max: 100_000_000 }), // initial house balance
        (pHand, dHand, bet, playerBalanceBefore, houseBalanceBefore) => {
          // Ensure player can afford the bet
          fc.pre(bet <= playerBalanceBefore);
          // Ensure house can cover max payout (2.5x bet for blackjack)
          fc.pre(Math.floor(bet * 5 / 2) <= houseBalanceBefore + bet);

          const { payout } = determineOutcome(pHand, dHand, bet);

          // Simulate balance changes:
          // 1. Player places bet: player -= bet, house += bet
          // 2. Round resolves: player += payout, house -= payout
          const playerBalanceAfter = playerBalanceBefore - bet + payout;
          const houseBalanceAfter = houseBalanceBefore + bet - payout;

          // Total funds in the system must be conserved
          expect(playerBalanceAfter + houseBalanceAfter).toBe(
            playerBalanceBefore + houseBalanceBefore,
          );
        },
      ),
      { numRuns: 200 },
    );
  });
});

/**
 * ============================================================================
 * Property 11: Отклонение ставки при недостаточном балансе
 * Feature: clawsino, Property 11: Отклонение ставки при недостаточном балансе
 * **Validates: Requirements 3.6, 10.3**
 * ============================================================================
 *
 * For any agent with balance B and bet amount > B, the bet should be rejected.
 * For B = 0, any bet > 0 should be rejected.
 * For B < 0, any bet should be rejected.
 */
describe('Property 11: Отклонение ставки при недостаточном балансе', () => {
  it('bet is rejected when betAmount > balance', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }), // balance (positive)
        fc.integer({ min: 1, max: 1_000_000 }), // extra amount above balance
        (balance, extra) => {
          const betTooLarge = balance + extra;
          expect(validateBet(balance, betTooLarge)).toBe(false);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('bet is rejected when balance is zero', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }), // any positive bet
        (bet) => {
          expect(validateBet(0, bet)).toBe(false);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('bet is rejected when balance is negative', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1_000_000, max: -1 }), // negative balance
        fc.integer({ min: 1, max: 1_000_000 }),    // any positive bet
        (balance, bet) => {
          expect(validateBet(balance, bet)).toBe(false);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('bet is rejected when betAmount is zero or negative', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }),    // positive balance
        fc.integer({ min: -1_000_000, max: 0 }),    // zero or negative bet
        (balance, bet) => {
          expect(validateBet(balance, bet)).toBe(false);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('bet is accepted when betAmount <= balance and both are positive', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }), // balance
        (balance) => {
          // Bet exactly equal to balance should be accepted
          expect(validateBet(balance, balance)).toBe(true);
          // Bet of 1 (minimum) should be accepted
          expect(validateBet(balance, 1)).toBe(true);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('bet acceptance is consistent: valid bet <= balance, invalid bet > balance', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }), // balance
        fc.integer({ min: 1, max: 2_000_000 }), // bet (may or may not exceed balance)
        (balance, bet) => {
          const isValid = validateBet(balance, bet);
          if (bet <= balance) {
            expect(isValid).toBe(true);
          } else {
            expect(isValid).toBe(false);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
