import { describe, it, expect } from 'vitest';
import type { AgentConfig, AgentDecision, AgentLogEntry, AgentState, GameState } from './types.js';

describe('Agent Service - Setup Verification', () => {
  it('should have vitest configured and running', () => {
    expect(true).toBe(true);
  });

  it('should export core types correctly', () => {
    const config: AgentConfig = {
      id: 'agent-1',
      walletSecretKey: 'test-secret-key',
      strategy: 'balanced',
      maxBetPercent: 0.1,
      preferredGame: 'blackjack',
      openRouterModel: 'openai/gpt-4',
    };

    expect(config.id).toBe('agent-1');
    expect(config.strategy).toBe('balanced');
    expect(config.maxBetPercent).toBe(0.1);
    expect(config.preferredGame).toBe('blackjack');
  });

  it('should define AgentDecision with required fields', () => {
    const decision: AgentDecision = {
      action: 'hit',
      reasoning: 'Low hand value, safe to hit',
      confidence: 0.85,
      betAmount: 100,
    };

    expect(decision.action).toBe('hit');
    expect(decision.confidence).toBeGreaterThan(0);
    expect(decision.confidence).toBeLessThanOrEqual(1);
  });

  it('should define AgentLogEntry with all fields', () => {
    const logEntry: AgentLogEntry = {
      id: 'log-1',
      agentId: 'agent-1',
      timestamp: Date.now(),
      gameType: 'blackjack',
      tableId: 'table-1',
      gameState: { playerHand: [10, 7], dealerUpCard: 6 },
      reasoning: 'Dealer shows weak card, stand on 17',
      action: 'stand',
      result: null,
      bankrollChange: null,
    };

    expect(logEntry.agentId).toBe('agent-1');
    expect(logEntry.gameType).toBe('blackjack');
    expect(logEntry.timestamp).toBeGreaterThan(0);
  });

  it('should define AgentState with status tracking', () => {
    const state: AgentState = {
      id: 'agent-1',
      walletPublicKey: 'SomeBase58PublicKey',
      bankroll: 1000,
      currentGame: null,
      currentTableId: null,
      totalGamesPlayed: 0,
      totalWins: 0,
      totalLosses: 0,
      profitLoss: 0,
      status: 'idle',
    };

    expect(state.status).toBe('idle');
    expect(state.bankroll).toBe(1000);
    expect(state.currentGame).toBeNull();
  });

  it('should define GameState for decision context', () => {
    const gameState: GameState = {
      gameType: 'dice',
      tableId: 'table-2',
      round: 5,
      data: { targetNumber: 50, direction: 'over' },
      actionHistory: ['bet 100', 'result: 73, win'],
    };

    expect(gameState.gameType).toBe('dice');
    expect(gameState.round).toBe(5);
    expect(gameState.actionHistory).toHaveLength(2);
  });
});
