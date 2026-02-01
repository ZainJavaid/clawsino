/**
 * Property-Based Tests for MockWalletAdapter
 *
 * Feature: clawsino
 *
 * Tests the wallet adapter using fast-check for property-based testing:
 * - Property 1: Подключение и отключение кошелька — round trip
 * - Property 2: Ошибка подключения кошелька порождает сообщение об ошибке
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { MockWalletAdapter } from './wallet-adapter';

// ============================================================================
// Property 1: Подключение и отключение кошелька — round trip
// Feature: clawsino, Property 1: Подключение и отключение кошелька — round trip
// **Validates: Requirements 1.2, 1.3**
// ============================================================================

describe('Property 1: Подключение и отключение кошелька — round trip', () => {
  it('after connect(), state is connected with a non-null publicKey', async () => {
    await fc.assert(
      fc.asyncProperty(fc.constant(null), async () => {
        const adapter = new MockWalletAdapter();

        // Initial state: disconnected
        const initial = adapter.getState();
        expect(initial.connected).toBe(false);
        expect(initial.publicKey).toBeNull();

        // Connect
        const pk = await adapter.connect();
        const afterConnect = adapter.getState();

        expect(afterConnect.connected).toBe(true);
        expect(afterConnect.publicKey).not.toBeNull();
        expect(typeof afterConnect.publicKey).toBe('string');
        expect(afterConnect.publicKey!.length).toBeGreaterThan(0);
        expect(pk).toBe(afterConnect.publicKey);
      }),
      { numRuns: 100 },
    );
  });

  it('after connect() then disconnect(), state returns to disconnected with null publicKey', async () => {
    await fc.assert(
      fc.asyncProperty(fc.constant(null), async () => {
        const adapter = new MockWalletAdapter();

        // Connect
        await adapter.connect();
        const afterConnect = adapter.getState();
        expect(afterConnect.connected).toBe(true);

        // Disconnect
        await adapter.disconnect();
        const afterDisconnect = adapter.getState();

        expect(afterDisconnect.connected).toBe(false);
        expect(afterDisconnect.publicKey).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  it('multiple connect/disconnect cycles always return to initial state', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 10 }),
        async (cycles) => {
          const adapter = new MockWalletAdapter();

          for (let i = 0; i < cycles; i++) {
            // Connect
            const pk = await adapter.connect();
            const connected = adapter.getState();
            expect(connected.connected).toBe(true);
            expect(connected.publicKey).toBe(pk);
            expect(typeof pk).toBe('string');
            expect(pk.length).toBeGreaterThan(0);

            // Disconnect
            await adapter.disconnect();
            const disconnected = adapter.getState();
            expect(disconnected.connected).toBe(false);
            expect(disconnected.publicKey).toBeNull();
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('state change listeners are notified on connect and disconnect', async () => {
    await fc.assert(
      fc.asyncProperty(fc.constant(null), async () => {
        const adapter = new MockWalletAdapter();
        const states: Array<{ connected: boolean; publicKey: string | null }> = [];

        adapter.onStateChange((s) => states.push({ ...s }));

        await adapter.connect();
        await adapter.disconnect();

        // Should have received at least 2 state changes (connect + disconnect)
        expect(states.length).toBeGreaterThanOrEqual(2);

        // Last state should be disconnected
        const last = states[states.length - 1];
        expect(last.connected).toBe(false);
        expect(last.publicKey).toBeNull();

        // First state should be connected
        const first = states[0];
        expect(first.connected).toBe(true);
        expect(first.publicKey).not.toBeNull();
      }),
      { numRuns: 100 },
    );
  });
});

// ============================================================================
// Property 2: Ошибка подключения кошелька порождает сообщение об ошибке
// Feature: clawsino, Property 2: Ошибка подключения кошелька порождает сообщение об ошибке
// **Validates: Requirements 1.4**
// ============================================================================

describe('Property 2: Ошибка подключения кошелька порождает сообщение об ошибке', () => {
  it('after simulateError(message) + connect(), connect rejects with that exact message', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 200 }),
        async (errorMessage) => {
          const adapter = new MockWalletAdapter();

          adapter.simulateError(errorMessage);

          try {
            await adapter.connect();
            // Should not reach here
            expect.unreachable('connect() should have thrown');
          } catch (err) {
            expect(err).toBeInstanceOf(Error);
            expect((err as Error).message).toBe(errorMessage);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('after error, state remains disconnected', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 200 }),
        async (errorMessage) => {
          const adapter = new MockWalletAdapter();

          adapter.simulateError(errorMessage);

          try {
            await adapter.connect();
          } catch {
            // expected
          }

          const state = adapter.getState();
          expect(state.connected).toBe(false);
          expect(state.publicKey).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  it('error is consumed after one failed connect; subsequent connect succeeds', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 200 }),
        async (errorMessage) => {
          const adapter = new MockWalletAdapter();

          adapter.simulateError(errorMessage);

          // First connect fails
          try {
            await adapter.connect();
          } catch {
            // expected
          }

          // Second connect succeeds
          const pk = await adapter.connect();
          const state = adapter.getState();
          expect(state.connected).toBe(true);
          expect(state.publicKey).toBe(pk);
          expect(typeof pk).toBe('string');
          expect(pk.length).toBeGreaterThan(0);
        },
      ),
      { numRuns: 100 },
    );
  });
});
