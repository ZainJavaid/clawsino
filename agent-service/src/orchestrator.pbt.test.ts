/**
 * Property-Based Tests for Orchestrator
 *
 * Feature: clawsino
 *
 * Tests the orchestrator using fast-check for property-based testing:
 * - Property 3: Уникальность кошельков агентов
 * - Property 15: Полнота записей в логе агента
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import { Orchestrator } from './orchestrator.js';
import type { AgentConfig, AgentLogEntry, GameType } from './types.js';

// ============================================================================
// Generators
// ============================================================================

/** Valid game types */
const gameTypeArb: fc.Arbitrary<GameType> = fc.constantFrom('blackjack', 'dice');

/** Strategy types */
const strategyArb = fc.constantFrom(
  'aggressive' as const,
  'conservative' as const,
  'balanced' as const,
);

/**
 * Generate N unique agent IDs.
 * Uses a set-based approach to guarantee uniqueness.
 */
const uniqueAgentIdsArb = (minCount: number, maxCount: number): fc.Arbitrary<string[]> =>
  fc.integer({ min: minCount, max: maxCount }).chain((n) =>
    fc
      .uniqueArray(fc.stringMatching(/^[a-zA-Z][a-zA-Z0-9_-]{0,19}$/), {
        minLength: n,
        maxLength: n,
      })
  );

/** AgentConfig generator with a given id */
const agentConfigWithIdArb = (id: string): fc.Arbitrary<AgentConfig> =>
  fc.record({
    id: fc.constant(id),
    walletSecretKey: fc.string({ minLength: 1, maxLength: 64 }),
    strategy: strategyArb,
    maxBetPercent: fc.double({ min: 0.01, max: 1, noNaN: true }),
    preferredGame: fc.constantFrom('blackjack' as const, 'dice' as const),
    openRouterModel: fc.string({ minLength: 1, maxLength: 30 }),
  });

/** Non-empty string generator for reasoning/action fields */
const nonEmptyStringArb = fc.string({ minLength: 1, maxLength: 100 });

/** Game state object generator */
const gameStateObjArb = fc.oneof(
  fc.record({
    playerHand: fc.array(fc.integer({ min: 0, max: 51 }), { minLength: 1, maxLength: 5 }),
    playerScore: fc.integer({ min: 2, max: 30 }),
  }),
  fc.record({
    targetNumber: fc.integer({ min: 1, max: 100 }),
    direction: fc.constantFrom('over', 'under'),
  }),
);

// ============================================================================
// Property 3: Уникальность кошельков агентов
// Feature: clawsino, Property 3: Уникальность кошельков агентов
// **Validates: Requirements 2.1**
// ============================================================================

describe('Property 3: Уникальность кошельков агентов', () => {
  it('all registered agents have unique walletPublicKeys', () => {
    fc.assert(
      fc.property(uniqueAgentIdsArb(2, 20), (ids) => {
        const orchestrator = new Orchestrator();
        const publicKeys: string[] = [];

        for (const id of ids) {
          const state = orchestrator.registerAgent({
            id,
            walletSecretKey: 'unused',
            strategy: 'balanced',
            maxBetPercent: 0.1,
            preferredGame: 'blackjack',
            openRouterModel: 'test-model',
          });
          publicKeys.push(state.walletPublicKey);
        }

        // All public keys must be unique
        const uniqueKeys = new Set(publicKeys);
        expect(uniqueKeys.size).toBe(ids.length);
      }),
      { numRuns: 100 },
    );
  });

  it('each walletPublicKey is a non-empty string', () => {
    fc.assert(
      fc.property(uniqueAgentIdsArb(2, 20), (ids) => {
        const orchestrator = new Orchestrator();

        for (const id of ids) {
          const state = orchestrator.registerAgent({
            id,
            walletSecretKey: 'unused',
            strategy: 'balanced',
            maxBetPercent: 0.1,
            preferredGame: 'blackjack',
            openRouterModel: 'test-model',
          });
          expect(typeof state.walletPublicKey).toBe('string');
          expect(state.walletPublicKey.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('wallets remain unique across different orchestrator configurations', () => {
    fc.assert(
      fc.property(
        uniqueAgentIdsArb(2, 15),
        fc.array(strategyArb, { minLength: 2, maxLength: 15 }),
        fc.array(
          fc.constantFrom('blackjack' as const, 'dice' as const),
          { minLength: 2, maxLength: 15 },
        ),
        (ids, strategies, games) => {
          const orchestrator = new Orchestrator();
          const publicKeys: string[] = [];

          for (let i = 0; i < ids.length; i++) {
            const state = orchestrator.registerAgent({
              id: ids[i],
              walletSecretKey: `secret-${i}`,
              strategy: strategies[i % strategies.length],
              maxBetPercent: 0.1,
              preferredGame: games[i % games.length],
              openRouterModel: 'test-model',
            });
            publicKeys.push(state.walletPublicKey);
          }

          const uniqueKeys = new Set(publicKeys);
          expect(uniqueKeys.size).toBe(ids.length);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ============================================================================
// Property 15: Полнота записей в логе агента
// Feature: clawsino, Property 15: Полнота записей в логе агента
// **Validates: Requirements 2.4, 5.2, 5.3**
// ============================================================================

describe('Property 15: Полнота записей в логе агента', () => {
  let orchestrator: Orchestrator;

  beforeEach(() => {
    orchestrator = new Orchestrator();
  });

  it('logDecision entries contain all required fields: id, timestamp, agentId, gameType, tableId, gameState, reasoning, action', () => {
    fc.assert(
      fc.property(
        nonEmptyStringArb,
        gameTypeArb,
        nonEmptyStringArb,
        gameStateObjArb,
        nonEmptyStringArb,
        nonEmptyStringArb,
        (agentId, gameType, tableId, gameState, reasoning, action) => {
          const entry = orchestrator.logDecision({
            agentId,
            gameType,
            tableId,
            gameState: gameState as Record<string, unknown>,
            reasoning,
            action,
            result: null,
            bankrollChange: null,
          });

          // All required fields must be present and valid
          expect(typeof entry.id).toBe('string');
          expect(entry.id.length).toBeGreaterThan(0);
          expect(typeof entry.timestamp).toBe('number');
          expect(entry.timestamp).toBeGreaterThan(0);
          expect(entry.agentId).toBe(agentId);
          expect(entry.gameType).toBe(gameType);
          expect(entry.tableId).toBe(tableId);
          expect(entry.gameState).toBeDefined();
          expect(entry.reasoning).toBe(reasoning);
          expect(entry.action).toBe(action);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('logDecision: id is a non-empty string', () => {
    fc.assert(
      fc.property(
        nonEmptyStringArb,
        gameTypeArb,
        nonEmptyStringArb,
        (agentId, gameType, tableId) => {
          const entry = orchestrator.logDecision({
            agentId,
            gameType,
            tableId,
            gameState: {},
            reasoning: 'test reasoning',
            action: 'hit',
            result: null,
            bankrollChange: null,
          });

          expect(typeof entry.id).toBe('string');
          expect(entry.id.length).toBeGreaterThan(0);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('logDecision: timestamp is a positive number', () => {
    fc.assert(
      fc.property(
        nonEmptyStringArb,
        gameTypeArb,
        nonEmptyStringArb,
        (agentId, gameType, tableId) => {
          const entry = orchestrator.logDecision({
            agentId,
            gameType,
            tableId,
            gameState: {},
            reasoning: 'test reasoning',
            action: 'stand',
            result: null,
            bankrollChange: null,
          });

          expect(entry.timestamp).toBeGreaterThan(0);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('logDecision: agentId matches the agent that made the decision', () => {
    fc.assert(
      fc.property(
        nonEmptyStringArb,
        gameTypeArb,
        nonEmptyStringArb,
        nonEmptyStringArb,
        nonEmptyStringArb,
        (agentId, gameType, tableId, reasoning, action) => {
          const entry = orchestrator.logDecision({
            agentId,
            gameType,
            tableId,
            gameState: {},
            reasoning,
            action,
            result: null,
            bankrollChange: null,
          });

          expect(entry.agentId).toBe(agentId);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('logRoundResult entries contain all required fields plus result and bankrollChange', () => {
    fc.assert(
      fc.property(
        uniqueAgentIdsArb(1, 1),
        fc.constantFrom('win', 'loss', 'push'),
        fc.integer({ min: -500, max: 500 }),
        (ids, result, bankrollChange) => {
          // Fresh orchestrator for each run to avoid duplicate agent IDs
          const orch = new Orchestrator();
          const agentId = ids[0];

          orch.registerAgent({
            id: agentId,
            walletSecretKey: 'unused',
            strategy: 'balanced',
            maxBetPercent: 0.1,
            preferredGame: 'blackjack',
            openRouterModel: 'test-model',
          });

          const entry = orch.logRoundResult(agentId, result, bankrollChange);

          // All required fields for decision entries
          expect(typeof entry.id).toBe('string');
          expect(entry.id.length).toBeGreaterThan(0);
          expect(typeof entry.timestamp).toBe('number');
          expect(entry.timestamp).toBeGreaterThan(0);
          expect(entry.agentId).toBe(agentId);
          expect(typeof entry.gameType).toBe('string');
          expect(typeof entry.tableId).toBe('string');
          expect(entry.gameState).toBeDefined();
          expect(typeof entry.reasoning).toBe('string');
          expect(typeof entry.action).toBe('string');

          // Additional fields for completed rounds
          expect(entry.result).toBe(result);
          expect(entry.bankrollChange).toBe(bankrollChange);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('logRoundResult: agentId matches the agent that completed the round', () => {
    fc.assert(
      fc.property(
        uniqueAgentIdsArb(1, 1),
        fc.constantFrom('win', 'loss', 'push'),
        fc.integer({ min: -100, max: 100 }),
        (ids, result, bankrollChange) => {
          const orch = new Orchestrator();
          const agentId = ids[0];

          orch.registerAgent({
            id: agentId,
            walletSecretKey: 'unused',
            strategy: 'balanced',
            maxBetPercent: 0.1,
            preferredGame: 'blackjack',
            openRouterModel: 'test-model',
          });

          const entry = orch.logRoundResult(agentId, result, bankrollChange);
          expect(entry.agentId).toBe(agentId);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('all log entries (decisions + round results) are retrievable and complete', () => {
    fc.assert(
      fc.property(
        uniqueAgentIdsArb(1, 5),
        fc.integer({ min: 1, max: 5 }),
        (ids, decisionsPerAgent) => {
          const orch = new Orchestrator();

          // Register all agents
          for (const id of ids) {
            orch.registerAgent({
              id,
              walletSecretKey: 'unused',
              strategy: 'balanced',
              maxBetPercent: 0.1,
              preferredGame: 'blackjack',
              openRouterModel: 'test-model',
            });
          }

          let expectedLogCount = 0;

          // Log decisions for each agent
          for (const id of ids) {
            for (let d = 0; d < decisionsPerAgent; d++) {
              orch.logDecision({
                agentId: id,
                gameType: 'blackjack',
                tableId: `table-${d}`,
                gameState: { round: d },
                reasoning: `Decision ${d}`,
                action: 'hit',
                result: null,
                bankrollChange: null,
              });
              expectedLogCount++;
            }

            // Log a round result
            orch.logRoundResult(id, 'win', 50);
            expectedLogCount++;
          }

          const allLogs = orch.getLogs();
          expect(allLogs).toHaveLength(expectedLogCount);

          // Every log entry must have all required fields
          for (const entry of allLogs) {
            expect(typeof entry.id).toBe('string');
            expect(entry.id.length).toBeGreaterThan(0);
            expect(entry.timestamp).toBeGreaterThan(0);
            expect(typeof entry.agentId).toBe('string');
            expect(entry.agentId.length).toBeGreaterThan(0);
            expect(typeof entry.gameType).toBe('string');
            expect(typeof entry.tableId).toBe('string');
            expect(entry.gameState).toBeDefined();
            expect(typeof entry.reasoning).toBe('string');
            expect(typeof entry.action).toBe('string');
          }

          // Round result entries must have result and bankrollChange
          const roundResults = allLogs.filter((e) => e.action === 'round_result');
          expect(roundResults).toHaveLength(ids.length);
          for (const entry of roundResults) {
            expect(entry.result).not.toBeNull();
            expect(entry.bankrollChange).not.toBeNull();
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
