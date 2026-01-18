/**
 * Bankroll management utilities for $CLAWSINO AI Agent Service.
 *
 * Provides functions for calculating bet sizes based on
 * bankroll, risk parameters, and minimum bet constraints.
 */

/**
 * Calculate the appropriate bet size given bankroll constraints.
 *
 * Rules:
 * - If bankroll < minBet, returns 0 (can't afford to bet)
 * - If bankroll × maxBetPercent < minBet, returns minBet (minimum viable bet)
 * - Otherwise returns bankroll × maxBetPercent (capped at max allowed)
 *
 * @param bankroll - Current bankroll balance
 * @param maxBetPercent - Maximum percentage of bankroll to bet (0-1)
 * @param minBet - Minimum allowed bet size
 * @returns Calculated bet size, or 0 if bankroll is insufficient
 */
export function calculateBetSize(
  bankroll: number,
  maxBetPercent: number,
  minBet: number
): number {
  // Can't bet at all if bankroll is below minimum
  if (bankroll < minBet) {
    return 0;
  }

  const maxBet = bankroll * maxBetPercent;

  // If max allowed bet is below minimum, use minimum bet
  if (maxBet < minBet) {
    return minBet;
  }

  // Return the calculated max bet (floored to whole number)
  return Math.floor(maxBet);
}
