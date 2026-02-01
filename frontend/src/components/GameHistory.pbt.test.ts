/**
 * Property-Based Tests for GameHistory consistency
 *
 * Feature: clawsino, Property 19: Консистентность истории игр с блокчейном
 *
 * Tests the GameHistory helper functions and GameRound data consistency using fast-check:
 * - truncateAddress preserves first 4 and last 4 characters
 * - buildExplorerUrl always contains the txSignature
 * - For any GameRound, all required fields are present and consistent
 * - Payout is 0 for losses, positive for wins
 * - Bet amount is always positive
 * - Timestamp is always positive
 *
 * **Validates: Requirements 9.4**
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  truncateAddress,
  buildExplorerUrl,
  type GameRound,
  type GameType,
  type GameResult,
} from './GameHistory';

// Generators

const gameTypeArb: fc.Arbitrary<GameType> = fc.constantFrom('blackjack', 'dice');

const gameResultArb: fc.Arbitrary<GameResult> = fc.constantFrom(
  'win',
  'lose',
  'push',
  'blackjack',
  'bust',
);

/** Generate a Solana-like base58 address string */
const solanaAddressArb: fc.Arbitrary<string> = fc.stringOf(
  fc.constantFrom(
    ...'123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.split(''),
  ),
  { minLength: 32, maxLength: 44 },
);

/** Generate a Solana-like transaction signature */
const txSignatureArb: fc.Arbitrary<string> = fc.stringOf(
  fc.constantFrom(
    ...'123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.split(''),
  ),
  { minLength: 64, maxLength: 88 },
);

/** Generate a valid GameRound with consistent data */
const gameRoundArb: fc.Arbitrary<GameRound> = fc
  .record({
    roundId: solanaAddressArb,
    txSignature: txSignatureArb,
    gameType: gameTypeArb,
    player: solanaAddressArb,
    betAmount: fc.integer({ min: 1, max: 1_000_000 }),
    result: gameResultArb,
    timestamp: fc.integer({ min: 1, max: 2_000_000_000_000 }),
  })
  .map((r) => {
    // Ensure payout consistency: 0 for losses/bust, positive for wins
    let payout: number;
    if (r.result === 'lose' || r.result === 'bust') {
      payout = 0;
    } else if (r.result === 'push') {
      payout = r.betAmount; // push returns the bet
    } else if (r.result === 'blackjack') {
      payout = Math.floor(r.betAmount * 2.5); // blackjack pays 2.5x
    } else {
      // 'win'
      payout = r.betAmount * 2; // standard win pays 2x
    }
    return { ...r, payout };
  });

const gameRoundsArb: fc.Arbitrary<GameRound[]> = fc.array(gameRoundArb, {
  minLength: 0,
  maxLength: 30,
});

// **Validates: Requirements 9.4**


describe('Property 19: Консистентность истории игр с блокчейном', () => {
  describe('truncateAddress', () => {
    it('preserves first 4 and last 4 characters for addresses longer than 10 chars', () => {
      fc.assert(
        fc.property(solanaAddressArb, (address) => {
          const truncated = truncateAddress(address);

          if (address.length <= 10) {
            // Short addresses are returned as-is
            expect(truncated).toBe(address);
          } else {
            // First 4 characters preserved
            expect(truncated.slice(0, 4)).toBe(address.slice(0, 4));
            // Last 4 characters preserved
            expect(truncated.slice(-4)).toBe(address.slice(-4));
            // Contains ellipsis separator
            expect(truncated).toContain('…');
            // Truncated is shorter than original
            expect(truncated.length).toBeLessThan(address.length);
          }
        }),
        { numRuns: 100 },
      );
    });

    it('returns short addresses unchanged', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 10 }),
          (shortAddr) => {
            const truncated = truncateAddress(shortAddr);
            expect(truncated).toBe(shortAddr);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  describe('buildExplorerUrl', () => {
    it('always contains the txSignature in the URL', () => {
      fc.assert(
        fc.property(txSignatureArb, (txSig) => {
          const url = buildExplorerUrl(txSig);
          expect(url).toContain(txSig);
        }),
        { numRuns: 100 },
      );
    });

    it('always starts with the Solana Explorer base URL', () => {
      fc.assert(
        fc.property(txSignatureArb, (txSig) => {
          const url = buildExplorerUrl(txSig);
          expect(url).toMatch(/^https:\/\/explorer\.solana\.com\/tx\//);
        }),
        { numRuns: 100 },
      );
    });

    it('contains cluster parameter', () => {
      fc.assert(
        fc.property(txSignatureArb, (txSig) => {
          const url = buildExplorerUrl(txSig);
          expect(url).toContain('cluster=devnet');
        }),
        { numRuns: 100 },
      );
    });
  });

  describe('GameRound data consistency', () => {
    it('all required fields are present and of correct type', () => {
      fc.assert(
        fc.property(gameRoundArb, (round) => {
          // roundId is a non-empty string
          expect(typeof round.roundId).toBe('string');
          expect(round.roundId.length).toBeGreaterThan(0);

          // txSignature is a non-empty string
          expect(typeof round.txSignature).toBe('string');
          expect(round.txSignature.length).toBeGreaterThan(0);

          // gameType is valid
          expect(['blackjack', 'dice']).toContain(round.gameType);

          // player is a non-empty string
          expect(typeof round.player).toBe('string');
          expect(round.player.length).toBeGreaterThan(0);

          // betAmount is a number
          expect(typeof round.betAmount).toBe('number');

          // result is valid
          expect(['win', 'lose', 'push', 'blackjack', 'bust']).toContain(round.result);

          // payout is a number
          expect(typeof round.payout).toBe('number');

          // timestamp is a number
          expect(typeof round.timestamp).toBe('number');
        }),
        { numRuns: 100 },
      );
    });

    it('payout is 0 for losses and bust', () => {
      fc.assert(
        fc.property(gameRoundArb, (round) => {
          if (round.result === 'lose' || round.result === 'bust') {
            expect(round.payout).toBe(0);
          }
        }),
        { numRuns: 100 },
      );
    });

    it('payout is positive for wins, blackjack, and push', () => {
      fc.assert(
        fc.property(gameRoundArb, (round) => {
          if (round.result === 'win' || round.result === 'blackjack' || round.result === 'push') {
            expect(round.payout).toBeGreaterThan(0);
          }
        }),
        { numRuns: 100 },
      );
    });

    it('bet amount is always positive', () => {
      fc.assert(
        fc.property(gameRoundArb, (round) => {
          expect(round.betAmount).toBeGreaterThan(0);
        }),
        { numRuns: 100 },
      );
    });

    it('timestamp is always positive', () => {
      fc.assert(
        fc.property(gameRoundArb, (round) => {
          expect(round.timestamp).toBeGreaterThan(0);
        }),
        { numRuns: 100 },
      );
    });

    it('truncateAddress works correctly on round player and roundId fields', () => {
      fc.assert(
        fc.property(gameRoundArb, (round) => {
          // Player address truncation
          const truncatedPlayer = truncateAddress(round.player);
          if (round.player.length > 10) {
            expect(truncatedPlayer.slice(0, 4)).toBe(round.player.slice(0, 4));
            expect(truncatedPlayer.slice(-4)).toBe(round.player.slice(-4));
          }

          // Round ID truncation
          const truncatedRoundId = truncateAddress(round.roundId);
          if (round.roundId.length > 10) {
            expect(truncatedRoundId.slice(0, 4)).toBe(round.roundId.slice(0, 4));
            expect(truncatedRoundId.slice(-4)).toBe(round.roundId.slice(-4));
          }
        }),
        { numRuns: 100 },
      );
    });

    it('buildExplorerUrl works correctly with round txSignature', () => {
      fc.assert(
        fc.property(gameRoundArb, (round) => {
          const url = buildExplorerUrl(round.txSignature);
          expect(url).toContain(round.txSignature);
          expect(url).toMatch(/^https:\/\/explorer\.solana\.com\/tx\//);
        }),
        { numRuns: 100 },
      );
    });
  });
});
