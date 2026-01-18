import { describe, it, expect } from 'vitest';
import { calculateBetSize } from './bankroll.js';

describe('calculateBetSize', () => {
  describe('normal operation', () => {
    it('should return bankroll × maxBetPercent when above minBet', () => {
      // 1000 × 0.1 = 100, which is > minBet of 10
      expect(calculateBetSize(1000, 0.1, 10)).toBe(100);
    });

    it('should floor the result to a whole number', () => {
      // 999 × 0.1 = 99.9 → 99
      expect(calculateBetSize(999, 0.1, 10)).toBe(99);
    });

    it('should handle large bankrolls', () => {
      expect(calculateBetSize(1_000_000, 0.05, 100)).toBe(50_000);
    });

    it('should handle 100% maxBetPercent', () => {
      expect(calculateBetSize(500, 1.0, 10)).toBe(500);
    });
  });

  describe('bankroll below minBet', () => {
    it('should return 0 when bankroll is less than minBet', () => {
      expect(calculateBetSize(5, 0.1, 10)).toBe(0);
    });

    it('should return 0 when bankroll is 0', () => {
      expect(calculateBetSize(0, 0.1, 10)).toBe(0);
    });

    it('should return 0 when bankroll is just below minBet', () => {
      expect(calculateBetSize(9, 0.5, 10)).toBe(0);
    });
  });

  describe('maxBet below minBet (minimum viable bet)', () => {
    it('should return minBet when bankroll × maxBetPercent < minBet', () => {
      // 100 × 0.05 = 5, which is < minBet of 10, but bankroll (100) >= minBet (10)
      expect(calculateBetSize(100, 0.05, 10)).toBe(10);
    });

    it('should return minBet when maxBetPercent is very small', () => {
      // 500 × 0.01 = 5, which is < minBet of 10, but bankroll (500) >= minBet (10)
      expect(calculateBetSize(500, 0.01, 10)).toBe(10);
    });
  });

  describe('edge cases', () => {
    it('should return minBet when bankroll equals minBet', () => {
      // 10 × 0.1 = 1, which is < minBet of 10, but bankroll (10) >= minBet (10)
      expect(calculateBetSize(10, 0.1, 10)).toBe(10);
    });

    it('should handle maxBetPercent of 0', () => {
      // 1000 × 0 = 0, which is < minBet of 10, but bankroll (1000) >= minBet (10)
      expect(calculateBetSize(1000, 0, 10)).toBe(10);
    });

    it('should handle minBet of 0', () => {
      // 1000 × 0.1 = 100, minBet is 0, so maxBet (100) >= minBet (0)
      expect(calculateBetSize(1000, 0.1, 0)).toBe(100);
    });

    it('should return 0 when bankroll is 0 and minBet is 0', () => {
      // bankroll (0) is not < minBet (0), so 0 × 0.1 = 0, maxBet (0) >= minBet (0)
      expect(calculateBetSize(0, 0.1, 0)).toBe(0);
    });
  });
});
