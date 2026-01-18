/**
 * TypeScript port of the Blackjack pure logic functions from programs/blackjack/src/lib.rs.
 *
 * Card encoding: card_code is 0-51
 *   - rank = card_code % 13
 *   - 0 = Ace (value 11), 1-8 = rank+1 (values 2-9), 9-12 = 10 (10/J/Q/K)
 *   - suit = Math.floor(card_code / 13): 0=spades, 1=hearts, 2=diamonds, 3=clubs
 */

/**
 * Extracts the blackjack card value from an encoded card code (0-51).
 *
 * @param cardCode - Encoded card (0-51)
 * @returns Point value: Ace=11, 2-9=face value, 10/J/Q/K=10
 */
export function cardValue(cardCode: number): number {
  const rank = cardCode % 13;
  if (rank === 0) return 11; // Ace
  if (rank >= 1 && rank <= 8) return rank + 1; // 2 through 9
  return 10; // 10, J, Q, K (ranks 9-12)
}

/**
 * Calculates the total blackjack hand score for a given hand of encoded cards.
 *
 * Aces are initially counted as 11. If the total exceeds 21, aces are
 * reduced to 1 one at a time until the total is 21 or below, or all
 * aces have been reduced.
 *
 * @param hand - Array of encoded card codes (0-51)
 * @returns Total hand score
 */
export function calculateHandScore(hand: number[]): number {
  let total = 0;
  let aces = 0;

  for (const card of hand) {
    const value = cardValue(card);
    if (value === 11) {
      aces += 1;
    }
    total += value;
  }

  // Reduce aces from 11 to 1 (subtract 10) while total > 21
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }

  return total;
}

/**
 * Determines whether the dealer should hit based on standard blackjack rules.
 *
 * The dealer must hit on 16 or below and stand on 17 or above.
 *
 * @param hand - Array of encoded card codes (0-51)
 * @returns true if dealer should hit, false if dealer should stand
 */
export function shouldDealerHit(hand: number[]): boolean {
  return calculateHandScore(hand) < 17;
}

/**
 * Possible outcomes of a Blackjack round.
 */
export type RoundResult = 'player_win' | 'dealer_win' | 'push' | 'blackjack';

/**
 * Result of determining the outcome of a Blackjack round.
 */
export interface DetermineOutcomeResult {
  result: RoundResult;
  payout: number;
  dealerBusted: boolean;
}

/**
 * Determines the round result and payout given player and dealer hands.
 *
 * Ported from programs/blackjack/src/lib.rs `determine_outcome`.
 *
 * Payout rules:
 * - Normal win: 2x bet
 * - Blackjack (21 from first 2 cards): 2.5x bet (bet * 5 / 2, integer math)
 * - Push (tie): 1x bet (return bet)
 * - Loss: 0 (bet stays in house)
 *
 * @param playerHand - Array of encoded card codes (0-51) for the player
 * @param dealerHand - Array of encoded card codes (0-51) for the dealer
 * @param betAmount - The bet amount in integer units
 * @returns Object with result, payout, and dealerBusted flag
 */
export function determineOutcome(
  playerHand: number[],
  dealerHand: number[],
  betAmount: number,
): DetermineOutcomeResult {
  const playerScore = calculateHandScore(playerHand);
  const dealerScore = calculateHandScore(dealerHand);
  const isNaturalBlackjack = playerScore === 21 && playerHand.length === 2;

  if (dealerScore > 21) {
    // Dealer busts — player wins
    if (isNaturalBlackjack) {
      return { result: 'blackjack', payout: Math.floor(betAmount * 5 / 2), dealerBusted: true };
    } else {
      return { result: 'player_win', payout: betAmount * 2, dealerBusted: true };
    }
  } else if (playerScore > dealerScore) {
    // Player wins
    if (isNaturalBlackjack) {
      return { result: 'blackjack', payout: Math.floor(betAmount * 5 / 2), dealerBusted: false };
    } else {
      return { result: 'player_win', payout: betAmount * 2, dealerBusted: false };
    }
  } else if (playerScore < dealerScore) {
    // Dealer wins
    return { result: 'dealer_win', payout: 0, dealerBusted: false };
  } else {
    // Push (tie) — return the bet
    return { result: 'push', payout: betAmount, dealerBusted: false };
  }
}

/**
 * Validates whether a bet is allowed given the player's current balance.
 *
 * A bet is rejected if:
 * - The balance is <= 0
 * - The bet amount exceeds the balance
 * - The bet amount is <= 0
 *
 * @param balance - The player's current balance
 * @param betAmount - The proposed bet amount
 * @returns true if the bet is valid, false if it should be rejected
 */
export function validateBet(balance: number, betAmount: number): boolean {
  if (balance <= 0) return false;
  if (betAmount <= 0) return false;
  if (betAmount > balance) return false;
  return true;
}

