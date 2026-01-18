/**
 * Dice game logic — TypeScript port of programs/dice/src/lib.rs
 *
 * Pure functions for dice game: validation, result determination, payout calculation.
 * These mirror the on-chain Rust logic for off-chain testing and agent-side calculations.
 */

export type DiceDirection = 'over' | 'under';

/**
 * Validates dice game parameters.
 *
 * Rules:
 * - target must be in range 1-100
 * - For Over: target must be < 99 (at least 1% chance to win)
 * - For Under: target must be > 2 (at least 1% chance to win)
 */
export function validateDiceParams(target: number, direction: DiceDirection): boolean {
  if (target < 1 || target > 100) return false;
  if (direction === 'over') return target < 99;
  if (direction === 'under') return target > 2;
  return false;
}

/**
 * Determines the result of a dice roll.
 *
 * - Over: player wins if vrfResult > target
 * - Under: player wins if vrfResult < target
 */
export function determineResult(target: number, direction: DiceDirection, vrfResult: number): boolean {
  if (direction === 'over') return vrfResult > target;
  if (direction === 'under') return vrfResult < target;
  return false;
}

/**
 * Calculates the payout for a winning dice bet.
 *
 * Payout formula: bet × (100 / win_probability) × (1 - house_edge)
 *
 * Win probability:
 * - Over: (100 - target) / 100
 * - Under: (target - 1) / 100
 *
 * houseEdge is in basis points (e.g., 200 = 2%).
 *
 * The calculation uses integer arithmetic to avoid floating point:
 * payout = bet * 100 * (10000 - houseEdge) / (winChance * 10000)
 *
 * Returns 0 if winChance is 0 (should not happen with valid params).
 */
export function calculatePayout(target: number, direction: DiceDirection, bet: number, houseEdge: number): number {
  const winChance = direction === 'over' ? Math.max(0, 100 - target) : Math.max(0, target - 1);
  if (winChance === 0) return 0;
  const edgeFactor = Math.max(0, 10000 - houseEdge);
  const numerator = bet * 100 * edgeFactor;
  const denominator = winChance * 10000;
  if (denominator === 0) return 0;
  return Math.floor(numerator / denominator);
}
