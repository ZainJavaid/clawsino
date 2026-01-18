import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WebSocket } from 'ws';
import { WSServer } from './ws-server.js';
import type { WSEvent, ClientSubscriptions } from './ws-server.js';
import type { AgentLogEntry } from './types.js';

/** Helper: wait for a WebSocket client to open */
function waitForOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve();
      return;
    }
    ws.on('open', () => resolve());
    ws.on('error', (err) => reject(err));
  });
}

/** Helper: collect the next N messages from a WebSocket client */
function collectMessages(ws: WebSocket, count: number): Promise<WSEvent[]> {
  return new Promise((resolve) => {
    const messages: WSEvent[] = [];
    const handler = (data: Buffer | string) => {
      messages.push(JSON.parse(typeof data === 'string' ? data : data.toString('utf-8')));
      if (messages.length >= count) {
        ws.off('message', handler);
        resolve(messages);
      }
    };
    ws.on('message', handler);
  });
}

/** Helper: wait briefly for async operations to settle */
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Helper: create a minimal AgentLogEntry for testing */
function makeLogEntry(overrides: Partial<AgentLogEntry> = {}): AgentLogEntry {
  return {
    id: 'log-1',
    agentId: 'agent-1',
    timestamp: Date.now(),
    gameType: 'blackjack',
    tableId: 'table-1',
    gameState: { playerHand: [10, 7] },
    reasoning: 'Stand on 17',
    action: 'stand',
    result: null,
    bankrollChange: null,
    ...overrides,
  };
}

// Use a dynamic port to avoid conflicts
const TEST_PORT = 9876;

describe('WSServer', () => {
  let server: WSServer;
  let clients: WebSocket[];

  beforeEach(async () => {
    server = new WSServer(TEST_PORT);
    clients = [];
    await server.start();
  });

  afterEach(async () => {
    // Close all test clients
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN || client.readyState === WebSocket.CONNECTING) {
        client.close();
      }
    }
    await server.stop();
    // Small delay to ensure port is released
    await wait(50);
  });

  /** Helper: connect a test client and track it for cleanup */
  async function connectClient(): Promise<WebSocket> {
    const ws = new WebSocket(`ws://localhost:${TEST_PORT}`);
    clients.push(ws);
    await waitForOpen(ws);
    // Small delay for server to register the connection
    await wait(20);
    return ws;
  }

  // ── WSEvent Type Definitions ────────────────────────────────

  describe('WSEvent type definitions', () => {
    it('should accept agent_decision events', () => {
      const event: WSEvent = {
        type: 'agent_decision',
        data: makeLogEntry(),
      };
      expect(event.type).toBe('agent_decision');
    });

    it('should accept round_started events', () => {
      const event: WSEvent = {
        type: 'round_started',
        data: { tableId: 'table-1', agentId: 'agent-1', bet: 100 },
      };
      expect(event.type).toBe('round_started');
      expect(event.data.bet).toBe(100);
    });

    it('should accept round_completed events', () => {
      const event: WSEvent = {
        type: 'round_completed',
        data: { tableId: 'table-1', result: { winner: 'agent-1', outcome: 'blackjack' }, payout: 250 },
      };
      expect(event.type).toBe('round_completed');
      expect(event.data.payout).toBe(250);
    });

    it('should accept bankroll_update events', () => {
      const event: WSEvent = {
        type: 'bankroll_update',
        data: { agentId: 'agent-1', balance: 1500 },
      };
      expect(event.type).toBe('bankroll_update');
      expect(event.data.balance).toBe(1500);
    });

    it('should accept game_state_update events', () => {
      const event: WSEvent = {
        type: 'game_state_update',
        data: { tableId: 'table-1', state: { round: 5, dealerShowing: 10 } },
      };
      expect(event.type).toBe('game_state_update');
    });
  });

  // ── Server Lifecycle ────────────────────────────────────────

  describe('start / stop', () => {
    it('should accept client connections after start', async () => {
      const ws = await connectClient();
      expect(ws.readyState).toBe(WebSocket.OPEN);
      expect(server.clientCount).toBe(1);
    });

    it('should track multiple connected clients', async () => {
      await connectClient();
      await connectClient();
      await connectClient();
      expect(server.clientCount).toBe(3);
    });

    it('should report 0 clients when no one is connected', () => {
      expect(server.clientCount).toBe(0);
    });
  });

  // ── Subscription Management ─────────────────────────────────

  describe('subscription management', () => {
    it('should initialize empty subscriptions for new clients', async () => {
      await connectClient();

      expect(server.subscriptions.size).toBe(1);
      const subs = Array.from(server.subscriptions.values())[0];
      expect(subs.tables.size).toBe(0);
      expect(subs.agents.size).toBe(0);
    });

    it('should subscribe a client to a table', async () => {
      const ws = await connectClient();

      ws.send(JSON.stringify({ type: 'subscribe', tableId: 'table-1' }));
      await wait(50);

      expect(server.hasTableSubscription('table-1')).toBe(true);
      expect(server.tableSubscriptionCount).toBe(1);
    });

    it('should subscribe a client to an agent', async () => {
      const ws = await connectClient();

      ws.send(JSON.stringify({ type: 'subscribe', agentId: 'agent-1' }));
      await wait(50);

      expect(server.hasAgentSubscription('agent-1')).toBe(true);
      expect(server.agentSubscriptionCount).toBe(1);
    });

    it('should subscribe a client to both table and agent in one message', async () => {
      const ws = await connectClient();

      ws.send(JSON.stringify({ type: 'subscribe', tableId: 'table-1', agentId: 'agent-1' }));
      await wait(50);

      expect(server.hasTableSubscription('table-1')).toBe(true);
      expect(server.hasAgentSubscription('agent-1')).toBe(true);
    });

    it('should allow subscribing to multiple tables', async () => {
      const ws = await connectClient();

      ws.send(JSON.stringify({ type: 'subscribe', tableId: 'table-1' }));
      ws.send(JSON.stringify({ type: 'subscribe', tableId: 'table-2' }));
      await wait(50);

      expect(server.hasTableSubscription('table-1')).toBe(true);
      expect(server.hasTableSubscription('table-2')).toBe(true);
      expect(server.tableSubscriptionCount).toBe(2);
    });

    it('should unsubscribe a client from a table', async () => {
      const ws = await connectClient();

      ws.send(JSON.stringify({ type: 'subscribe', tableId: 'table-1' }));
      await wait(50);
      expect(server.hasTableSubscription('table-1')).toBe(true);

      ws.send(JSON.stringify({ type: 'unsubscribe', tableId: 'table-1' }));
      await wait(50);

      expect(server.hasTableSubscription('table-1')).toBe(false);
      expect(server.tableSubscriptionCount).toBe(0);
    });

    it('should unsubscribe a client from an agent', async () => {
      const ws = await connectClient();

      ws.send(JSON.stringify({ type: 'subscribe', agentId: 'agent-1' }));
      await wait(50);
      expect(server.hasAgentSubscription('agent-1')).toBe(true);

      ws.send(JSON.stringify({ type: 'unsubscribe', agentId: 'agent-1' }));
      await wait(50);

      expect(server.hasAgentSubscription('agent-1')).toBe(false);
      expect(server.agentSubscriptionCount).toBe(0);
    });

    it('should clean up subscriptions when client disconnects', async () => {
      const ws = await connectClient();

      ws.send(JSON.stringify({ type: 'subscribe', tableId: 'table-1', agentId: 'agent-1' }));
      await wait(50);

      expect(server.subscriptions.size).toBe(1);

      ws.close();
      await wait(50);

      expect(server.subscriptions.size).toBe(0);
    });

    it('should ignore malformed JSON messages', async () => {
      const ws = await connectClient();

      ws.send('not valid json {{{');
      await wait(50);

      // Server should still be running, client still connected
      expect(ws.readyState).toBe(WebSocket.OPEN);
      expect(server.tableSubscriptionCount).toBe(0);
      expect(server.agentSubscriptionCount).toBe(0);
    });
  });

  // ── Broadcast ───────────────────────────────────────────────

  describe('broadcast', () => {
    it('should send event to all connected clients', async () => {
      const ws1 = await connectClient();
      const ws2 = await connectClient();

      const p1 = collectMessages(ws1, 1);
      const p2 = collectMessages(ws2, 1);

      const event: WSEvent = {
        type: 'bankroll_update',
        data: { agentId: 'agent-1', balance: 2000 },
      };
      server.broadcast(event);

      const [msgs1, msgs2] = await Promise.all([p1, p2]);
      expect(msgs1[0]).toEqual(event);
      expect(msgs2[0]).toEqual(event);
    });

    it('should do nothing when no clients are connected', () => {
      // Should not throw
      const event: WSEvent = {
        type: 'bankroll_update',
        data: { agentId: 'agent-1', balance: 500 },
      };
      expect(() => server.broadcast(event)).not.toThrow();
    });
  });

  // ── Broadcast to Table ──────────────────────────────────────

  describe('broadcastToTable', () => {
    it('should send event only to clients subscribed to the table', async () => {
      const ws1 = await connectClient();
      const ws2 = await connectClient();

      // ws1 subscribes to table-1, ws2 does not
      ws1.send(JSON.stringify({ type: 'subscribe', tableId: 'table-1' }));
      await wait(50);

      const p1 = collectMessages(ws1, 1);

      const event: WSEvent = {
        type: 'game_state_update',
        data: { tableId: 'table-1', state: { round: 3 } },
      };
      server.broadcastToTable('table-1', event);

      const msgs1 = await p1;
      expect(msgs1[0]).toEqual(event);

      // ws2 should NOT have received the message — verify by sending a broadcast
      // and checking ws2 only gets the broadcast
      const p2 = collectMessages(ws2, 1);
      const broadcastEvent: WSEvent = {
        type: 'bankroll_update',
        data: { agentId: 'agent-1', balance: 100 },
      };
      server.broadcast(broadcastEvent);

      const msgs2 = await p2;
      // ws2 should only get the broadcast, not the table-specific event
      expect(msgs2[0]).toEqual(broadcastEvent);
    });

    it('should not send to clients subscribed to a different table', async () => {
      const ws1 = await connectClient();

      ws1.send(JSON.stringify({ type: 'subscribe', tableId: 'table-2' }));
      await wait(50);

      // Broadcast to table-1 — ws1 is subscribed to table-2
      const event: WSEvent = {
        type: 'round_started',
        data: { tableId: 'table-1', agentId: 'agent-1', bet: 50 },
      };
      server.broadcastToTable('table-1', event);

      // Verify ws1 didn't get it by sending a broadcast and checking
      const p1 = collectMessages(ws1, 1);
      server.broadcast({
        type: 'bankroll_update',
        data: { agentId: 'agent-1', balance: 100 },
      });
      const msgs = await p1;
      expect(msgs[0].type).toBe('bankroll_update');
    });
  });

  // ── Broadcast to Agent ──────────────────────────────────────

  describe('broadcastToAgent', () => {
    it('should send event only to clients subscribed to the agent', async () => {
      const ws1 = await connectClient();
      const ws2 = await connectClient();

      // ws1 subscribes to agent-1, ws2 subscribes to agent-2
      ws1.send(JSON.stringify({ type: 'subscribe', agentId: 'agent-1' }));
      ws2.send(JSON.stringify({ type: 'subscribe', agentId: 'agent-2' }));
      await wait(50);

      const p1 = collectMessages(ws1, 1);

      const event: WSEvent = {
        type: 'agent_decision',
        data: makeLogEntry({ agentId: 'agent-1' }),
      };
      server.broadcastToAgent('agent-1', event);

      const msgs1 = await p1;
      expect(msgs1[0].type).toBe('agent_decision');

      // ws2 should NOT have received the agent-1 event
      const p2 = collectMessages(ws2, 1);
      server.broadcast({
        type: 'bankroll_update',
        data: { agentId: 'agent-2', balance: 500 },
      });
      const msgs2 = await p2;
      expect(msgs2[0].type).toBe('bankroll_update');
    });

    it('should not send to clients with no agent subscriptions', async () => {
      const ws1 = await connectClient();

      // No subscriptions
      const event: WSEvent = {
        type: 'bankroll_update',
        data: { agentId: 'agent-1', balance: 1000 },
      };
      server.broadcastToAgent('agent-1', event);

      // Verify ws1 didn't get it
      const p1 = collectMessages(ws1, 1);
      server.broadcast({
        type: 'game_state_update',
        data: { tableId: 'table-1', state: {} },
      });
      const msgs = await p1;
      expect(msgs[0].type).toBe('game_state_update');
    });
  });
});
