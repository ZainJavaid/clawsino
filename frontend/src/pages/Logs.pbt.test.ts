/**
 * Property-Based Tests for Log Filtering
 *
 * Feature: clawsino, Property 16: Фильтрация логов
 *
 * Tests the filterLogEntries and getUniqueAgentIds functions using fast-check:
 * - Filtering by agentId returns only entries with that agentId
 * - Filtering by gameType returns only entries with that gameType
 * - Filtering by 'all' returns all entries
 * - Combined filter (agentId + gameType) returns intersection
 * - Filtered result is always a subset of the original
 * - All matching entries are included (no entries lost)
 *
 * **Validates: Requirements 5.4**
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { filterLogEntries, getUniqueAgentIds } from './Logs';

// Types (mirroring Logs.tsx internal types for generator purposes)

type GameType = 'blackjack' | 'dice';

interface AgentLogEntry {
  id: string;
  agentId: string;
  agentName: string;
  timestamp: number;
  gameType: GameType;
  tableId: string;
  gameState: Record<string, unknown>;
  reasoning: string;
  action: string;
  result: string | null;
  bankrollChange: number | null;
  bankrollAfter: number | null;
}

// Generators

const gameTypeArb: fc.Arbitrary<GameType> = fc.constantFrom('blackjack', 'dice');

const agentIdArb: fc.Arbitrary<string> = fc.stringOf(
  fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789-'.split('')),
  { minLength: 3, maxLength: 20 },
).map((s) => `agent-${s}`);

const logEntryArb: fc.Arbitrary<AgentLogEntry> = fc.record({
  id: fc.uuid(),
  agentId: agentIdArb,
  agentName: fc.string({ minLength: 1, maxLength: 20 }),
  timestamp: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
  gameType: gameTypeArb,
  tableId: fc.string({ minLength: 1, maxLength: 10 }),
  gameState: fc.constant({} as Record<string, unknown>),
  reasoning: fc.string({ minLength: 1, maxLength: 100 }),
  action: fc.string({ minLength: 1, maxLength: 50 }),
  result: fc.oneof(fc.constant(null), fc.constantFrom('win', 'lose', 'push')),
  bankrollChange: fc.oneof(fc.constant(null), fc.integer({ min: -10000, max: 10000 })),
  bankrollAfter: fc.oneof(fc.constant(null), fc.integer({ min: 0, max: 50000 })),
});

const logEntriesArb: fc.Arbitrary<AgentLogEntry[]> = fc.array(logEntryArb, {
  minLength: 0,
  maxLength: 50,
});

// **Validates: Requirements 5.4**


describe('Property 16: Фильтрация логов', () => {
  it('filtering by "all" for both filters returns all entries', () => {
    fc.assert(
      fc.property(logEntriesArb, (entries) => {
        const result = filterLogEntries(entries, 'all', 'all');
        expect(result).toHaveLength(entries.length);
        // Every original entry should be present
        for (const entry of entries) {
          expect(result).toContain(entry);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('filtering by agentId returns only entries with that agentId', () => {
    fc.assert(
      fc.property(logEntriesArb, agentIdArb, (entries, agentId) => {
        const result = filterLogEntries(entries, agentId, 'all');
        for (const entry of result) {
          expect(entry.agentId).toBe(agentId);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('filtering by gameType returns only entries with that gameType', () => {
    fc.assert(
      fc.property(logEntriesArb, gameTypeArb, (entries, gameType) => {
        const result = filterLogEntries(entries, 'all', gameType);
        for (const entry of result) {
          expect(entry.gameType).toBe(gameType);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('combined filter (agentId + gameType) returns intersection', () => {
    fc.assert(
      fc.property(logEntriesArb, agentIdArb, gameTypeArb, (entries, agentId, gameType) => {
        const result = filterLogEntries(entries, agentId, gameType);
        for (const entry of result) {
          expect(entry.agentId).toBe(agentId);
          expect(entry.gameType).toBe(gameType);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('filtered result is always a subset of the original entries', () => {
    fc.assert(
      fc.property(
        logEntriesArb,
        fc.oneof(fc.constant('all'), agentIdArb),
        fc.oneof(fc.constant('all'), gameTypeArb),
        (entries, agentFilter, gameTypeFilter) => {
          const result = filterLogEntries(entries, agentFilter, gameTypeFilter);
          expect(result.length).toBeLessThanOrEqual(entries.length);
          for (const entry of result) {
            expect(entries).toContain(entry);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('all matching entries are included — no entries lost', () => {
    fc.assert(
      fc.property(
        logEntriesArb,
        fc.oneof(fc.constant('all'), agentIdArb),
        fc.oneof(fc.constant('all'), gameTypeArb),
        (entries, agentFilter, gameTypeFilter) => {
          const result = filterLogEntries(entries, agentFilter, gameTypeFilter);

          // Manually compute expected matches
          const expected = entries.filter((entry) => {
            const matchesAgent = agentFilter === 'all' || entry.agentId === agentFilter;
            const matchesGame = gameTypeFilter === 'all' || entry.gameType === gameTypeFilter;
            return matchesAgent && matchesGame;
          });

          expect(result).toHaveLength(expected.length);
          for (const entry of expected) {
            expect(result).toContain(entry);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('filtering by an agentId present in entries returns at least those entries', () => {
    fc.assert(
      fc.property(
        logEntriesArb.filter((entries) => entries.length > 0),
        (entries) => {
          // Pick a random agentId from the entries
          const randomEntry = entries[0];
          const agentId = randomEntry.agentId;

          const result = filterLogEntries(entries, agentId, 'all');

          // Must include at least the entry we picked
          expect(result.length).toBeGreaterThanOrEqual(1);
          expect(result).toContain(randomEntry);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('getUniqueAgentIds returns sorted unique IDs from entries', () => {
    fc.assert(
      fc.property(logEntriesArb, (entries) => {
        const uniqueIds = getUniqueAgentIds(entries);

        // All IDs should be unique
        expect(new Set(uniqueIds).size).toBe(uniqueIds.length);

        // Should be sorted
        const sorted = [...uniqueIds].sort();
        expect(uniqueIds).toEqual(sorted);

        // Every agentId from entries should be in the result
        const entryAgentIds = new Set(entries.map((e) => e.agentId));
        for (const id of entryAgentIds) {
          expect(uniqueIds).toContain(id);
        }

        // No extra IDs
        for (const id of uniqueIds) {
          expect(entryAgentIds.has(id)).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });
});
