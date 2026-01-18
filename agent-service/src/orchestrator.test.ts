import { describe, it, expect, beforeEach } from 'vitest';
import { Orchestrator } from './orchestrator.js';
import type { AgentConfig } from './types.js';

/** Helper to create a minimal AgentConfig */
function makeConfig(id: string): AgentConfig {
  return {
    id,
    walletSecretKey: 'unused-in-orchestrator',
    strategy: 'balanced',
    maxBetPercent: 0.1,
    preferredGame: 'blackjack',
    openRouterModel: 'openai/gpt-4',
  };
}

describe('Orchestrator', () => {
  let orchestrator: Orchestrator;

  beforeEach(() => {
    orchestrator = new Orchestrator();
  });

  // ── Agent Registration ──────────────────────────────────────

  describe('registerAgent', () => {
    it('should register an agent and return its state', () => {
      const state = orchestrator.registerAgent(makeConfig('agent-1'));

      expect(state.id).toBe('agent-1');
      expect(state.walletPublicKey).toBeTruthy();
      expect(state.bankroll).toBe(1000);
      expect(state.status).toBe('idle');
      expect(state.totalGamesPlayed).toBe(0);
      expect(state.totalWins).toBe(0);
      expect(state.totalLosses).toBe(0);
      expect(state.profitLoss).toBe(0);
      expect(state.currentGame).toBeNull();
      expect(state.currentTableId).toBeNull();
    });

    it('should accept a custom initial bankroll', () => {
      const state = orchestrator.registerAgent(makeConfig('agent-1'), 5000);
      expect(state.bankroll).toBe(5000);
    });

    it('should generate unique wallets for each agent', () => {
      const s1 = orchestrator.registerAgent(makeConfig('agent-1'));
      const s2 = orchestrator.registerAgent(makeConfig('agent-2'));

      expect(s1.walletPublicKey).not.toBe(s2.walletPublicKey);
    });

    it('should throw if agent with same id is already registered', () => {
      orchestrator.registerAgent(makeConfig('agent-1'));

      expect(() => orchestrator.registerAgent(makeConfig('agent-1'))).toThrow(
        'Agent with id "agent-1" is already registered',
      );
    });
  });

  // ── Agent Removal ───────────────────────────────────────────

  describe('removeAgent', () => {
    it('should remove a registered agent', () => {
      orchestrator.registerAgent(makeConfig('agent-1'));
      orchestrator.removeAgent('agent-1');

      expect(orchestrator.getAgent('agent-1')).toBeUndefined();
    });

    it('should throw if agent is not found', () => {
      expect(() => orchestrator.removeAgent('nonexistent')).toThrow(
        'Agent with id "nonexistent" not found',
      );
    });
  });

  // ── Agent Retrieval ─────────────────────────────────────────

  describe('getAgent', () => {
    it('should return the agent state for a registered agent', () => {
      orchestrator.registerAgent(makeConfig('agent-1'));
      const agent = orchestrator.getAgent('agent-1');

      expect(agent).toBeDefined();
      expect(agent!.id).toBe('agent-1');
    });

    it('should return undefined for an unregistered agent', () => {
      expect(orchestrator.getAgent('nonexistent')).toBeUndefined();
    });
  });

  describe('getAllAgents', () => {
    it('should return an empty array when no agents are registered', () => {
      expect(orchestrator.getAllAgents()).toEqual([]);
    });

    it('should return all registered agents', () => {
      orchestrator.registerAgent(makeConfig('agent-1'));
      orchestrator.registerAgent(makeConfig('agent-2'));
      orchestrator.registerAgent(makeConfig('agent-3'));

      const agents = orchestrator.getAllAgents();
      expect(agents).toHaveLength(3);

      const ids = agents.map((a) => a.id).sort();
      expect(ids).toEqual(['agent-1', 'agent-2', 'agent-3']);
    });
  });

  // ── Decision Logging ────────────────────────────────────────

  describe('logDecision', () => {
    it('should create a log entry with auto-generated id and timestamp', () => {
      const entry = orchestrator.logDecision({
        agentId: 'agent-1',
        gameType: 'blackjack',
        tableId: 'table-1',
        gameState: { playerHand: [10, 7] },
        reasoning: 'Stand on 17',
        action: 'stand',
        result: null,
        bankrollChange: null,
      });

      expect(entry.id).toBeTruthy();
      expect(entry.timestamp).toBeGreaterThan(0);
      expect(entry.agentId).toBe('agent-1');
      expect(entry.action).toBe('stand');
      expect(entry.reasoning).toBe('Stand on 17');
    });

    it('should store the log entry for later retrieval', () => {
      orchestrator.logDecision({
        agentId: 'agent-1',
        gameType: 'blackjack',
        tableId: 'table-1',
        gameState: {},
        reasoning: 'Hit on low hand',
        action: 'hit',
        result: null,
        bankrollChange: null,
      });

      const logs = orchestrator.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe('hit');
    });

    it('should generate unique ids for each log entry', () => {
      const e1 = orchestrator.logDecision({
        agentId: 'agent-1',
        gameType: 'blackjack',
        tableId: 'table-1',
        gameState: {},
        reasoning: 'r1',
        action: 'hit',
        result: null,
        bankrollChange: null,
      });

      const e2 = orchestrator.logDecision({
        agentId: 'agent-1',
        gameType: 'blackjack',
        tableId: 'table-1',
        gameState: {},
        reasoning: 'r2',
        action: 'stand',
        result: null,
        bankrollChange: null,
      });

      expect(e1.id).not.toBe(e2.id);
    });
  });

  // ── Round Result Logging ────────────────────────────────────

  describe('logRoundResult', () => {
    beforeEach(() => {
      orchestrator.registerAgent(makeConfig('agent-1'));
    });

    it('should log a win and update agent stats', () => {
      const entry = orchestrator.logRoundResult('agent-1', 'win', 100);

      expect(entry.result).toBe('win');
      expect(entry.bankrollChange).toBe(100);
      expect(entry.action).toBe('round_result');

      const agent = orchestrator.getAgent('agent-1')!;
      expect(agent.totalGamesPlayed).toBe(1);
      expect(agent.totalWins).toBe(1);
      expect(agent.totalLosses).toBe(0);
      expect(agent.profitLoss).toBe(100);
      expect(agent.bankroll).toBe(1100);
    });

    it('should log a loss and update agent stats', () => {
      orchestrator.logRoundResult('agent-1', 'loss', -200);

      const agent = orchestrator.getAgent('agent-1')!;
      expect(agent.totalGamesPlayed).toBe(1);
      expect(agent.totalWins).toBe(0);
      expect(agent.totalLosses).toBe(1);
      expect(agent.profitLoss).toBe(-200);
      expect(agent.bankroll).toBe(800);
    });

    it('should log a push (no bankroll change)', () => {
      orchestrator.logRoundResult('agent-1', 'push', 0);

      const agent = orchestrator.getAgent('agent-1')!;
      expect(agent.totalGamesPlayed).toBe(1);
      expect(agent.totalWins).toBe(0);
      expect(agent.totalLosses).toBe(0);
      expect(agent.profitLoss).toBe(0);
      expect(agent.bankroll).toBe(1000);
    });

    it('should set status to out_of_funds when bankroll reaches zero', () => {
      orchestrator.logRoundResult('agent-1', 'loss', -1000);

      const agent = orchestrator.getAgent('agent-1')!;
      expect(agent.bankroll).toBe(0);
      expect(agent.status).toBe('out_of_funds');
    });

    it('should clamp bankroll to zero if loss exceeds bankroll', () => {
      orchestrator.logRoundResult('agent-1', 'loss', -2000);

      const agent = orchestrator.getAgent('agent-1')!;
      expect(agent.bankroll).toBe(0);
      expect(agent.status).toBe('out_of_funds');
    });

    it('should accumulate stats across multiple rounds', () => {
      orchestrator.logRoundResult('agent-1', 'win', 50);
      orchestrator.logRoundResult('agent-1', 'loss', -30);
      orchestrator.logRoundResult('agent-1', 'win', 80);

      const agent = orchestrator.getAgent('agent-1')!;
      expect(agent.totalGamesPlayed).toBe(3);
      expect(agent.totalWins).toBe(2);
      expect(agent.totalLosses).toBe(1);
      expect(agent.profitLoss).toBe(100);
      expect(agent.bankroll).toBe(1100);
    });

    it('should throw if agent is not found', () => {
      expect(() => orchestrator.logRoundResult('nonexistent', 'win', 100)).toThrow(
        'Agent with id "nonexistent" not found',
      );
    });
  });

  // ── Log Filtering ───────────────────────────────────────────

  describe('getLogs', () => {
    beforeEach(() => {
      // Create some log entries for different agents and game types
      orchestrator.logDecision({
        agentId: 'agent-1',
        gameType: 'blackjack',
        tableId: 'table-1',
        gameState: {},
        reasoning: 'r1',
        action: 'hit',
        result: null,
        bankrollChange: null,
      });
      orchestrator.logDecision({
        agentId: 'agent-1',
        gameType: 'dice',
        tableId: 'table-2',
        gameState: {},
        reasoning: 'r2',
        action: 'bet',
        result: null,
        bankrollChange: null,
      });
      orchestrator.logDecision({
        agentId: 'agent-2',
        gameType: 'blackjack',
        tableId: 'table-1',
        gameState: {},
        reasoning: 'r3',
        action: 'stand',
        result: null,
        bankrollChange: null,
      });
      orchestrator.logDecision({
        agentId: 'agent-2',
        gameType: 'dice',
        tableId: 'table-3',
        gameState: {},
        reasoning: 'r4',
        action: 'bet',
        result: null,
        bankrollChange: null,
      });
    });

    it('should return all logs when no filter is provided', () => {
      const logs = orchestrator.getLogs();
      expect(logs).toHaveLength(4);
    });

    it('should filter by agentId', () => {
      const logs = orchestrator.getLogs({ agentId: 'agent-1' });
      expect(logs).toHaveLength(2);
      expect(logs.every((l) => l.agentId === 'agent-1')).toBe(true);
    });

    it('should filter by gameType', () => {
      const logs = orchestrator.getLogs({ gameType: 'blackjack' });
      expect(logs).toHaveLength(2);
      expect(logs.every((l) => l.gameType === 'blackjack')).toBe(true);
    });

    it('should filter by both agentId and gameType', () => {
      const logs = orchestrator.getLogs({ agentId: 'agent-1', gameType: 'dice' });
      expect(logs).toHaveLength(1);
      expect(logs[0].agentId).toBe('agent-1');
      expect(logs[0].gameType).toBe('dice');
    });

    it('should return empty array when filter matches nothing', () => {
      const logs = orchestrator.getLogs({ agentId: 'nonexistent' });
      expect(logs).toHaveLength(0);
    });

    it('should return a copy of logs (not the internal array)', () => {
      const logs = orchestrator.getLogs();
      logs.pop();
      expect(orchestrator.getLogs()).toHaveLength(4);
    });
  });

  // ── Status Updates ──────────────────────────────────────────

  describe('updateAgentStatus', () => {
    it('should update the agent status', () => {
      orchestrator.registerAgent(makeConfig('agent-1'));
      orchestrator.updateAgentStatus('agent-1', 'playing');

      expect(orchestrator.getAgent('agent-1')!.status).toBe('playing');
    });

    it('should allow transitioning between all statuses', () => {
      orchestrator.registerAgent(makeConfig('agent-1'));

      orchestrator.updateAgentStatus('agent-1', 'playing');
      expect(orchestrator.getAgent('agent-1')!.status).toBe('playing');

      orchestrator.updateAgentStatus('agent-1', 'idle');
      expect(orchestrator.getAgent('agent-1')!.status).toBe('idle');

      orchestrator.updateAgentStatus('agent-1', 'out_of_funds');
      expect(orchestrator.getAgent('agent-1')!.status).toBe('out_of_funds');
    });

    it('should throw if agent is not found', () => {
      expect(() => orchestrator.updateAgentStatus('nonexistent', 'idle')).toThrow(
        'Agent with id "nonexistent" not found',
      );
    });
  });
});
