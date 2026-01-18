/**
 * WebSocket server for real-time event broadcasting in $CLAWSINO.
 *
 * Provides typed event broadcasting to connected clients with
 * subscription-based filtering by table and agent.
 *
 * Events:
 * - agent_decision: An agent made a decision
 * - round_started: A new round has started
 * - round_completed: A round has completed
 * - bankroll_update: An agent's bankroll changed
 * - game_state_update: Game state changed on a table
 *
 * Clients can subscribe/unsubscribe to specific tables or agents
 * by sending JSON messages:
 *   { type: 'subscribe', tableId?: string, agentId?: string }
 *   { type: 'unsubscribe', tableId?: string, agentId?: string }
 *
 * Requirements: 5.1
 */

import { WebSocketServer, WebSocket } from 'ws';
import type { AgentLogEntry } from './types.js';

// ── Event Types ───────────────────────────────────────────────

/** Result of a completed round */
export interface RoundResult {
  winner: string;
  outcome: string;
}

/** WebSocket event union type — all possible events broadcast to clients */
export type WSEvent =
  | { type: 'agent_decision'; data: AgentLogEntry }
  | { type: 'round_started'; data: { tableId: string; agentId: string; bet: number } }
  | { type: 'round_completed'; data: { tableId: string; result: RoundResult; payout: number } }
  | { type: 'bankroll_update'; data: { agentId: string; balance: number } }
  | { type: 'game_state_update'; data: { tableId: string; state: Record<string, unknown> } };

// ── Client Messages ───────────────────────────────────────────

/** Message sent by a client to subscribe to events */
export interface SubscribeMessage {
  type: 'subscribe';
  tableId?: string;
  agentId?: string;
}

/** Message sent by a client to unsubscribe from events */
export interface UnsubscribeMessage {
  type: 'unsubscribe';
  tableId?: string;
  agentId?: string;
}

/** Union of all valid client messages */
export type ClientMessage = SubscribeMessage | UnsubscribeMessage;

// ── Subscription Tracking ─────────────────────────────────────

/** Tracks what a single client is subscribed to */
export interface ClientSubscriptions {
  tables: Set<string>;
  agents: Set<string>;
}

// ── WSServer Class ────────────────────────────────────────────

/**
 * WebSocket server that broadcasts typed casino events to subscribed clients.
 *
 * Clients connect via WebSocket and can subscribe to specific tables
 * or agents. Events are filtered based on subscriptions before delivery.
 */
export class WSServer {
  private wss: WebSocketServer | null = null;
  private readonly port: number;

  /**
   * Map of connected WebSocket client → their subscriptions.
   * Exposed as package-visible for testing.
   */
  readonly subscriptions: Map<WebSocket, ClientSubscriptions> = new Map();

  /**
   * @param port - Port number for the WebSocket server
   */
  constructor(port: number) {
    this.port = port;
  }

  /**
   * Start the WebSocket server and begin accepting connections.
   *
   * @returns A promise that resolves when the server is listening
   */
  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.wss = new WebSocketServer({ port: this.port });

        this.wss.on('listening', () => {
          resolve();
        });

        this.wss.on('error', (err) => {
          reject(err);
        });

        this.wss.on('connection', (ws: WebSocket) => {
          this.handleConnection(ws);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Stop the WebSocket server and close all connections.
   *
   * @returns A promise that resolves when the server is fully closed
   */
  stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.wss) {
        resolve();
        return;
      }

      // Close all client connections
      for (const client of this.wss.clients) {
        client.close();
      }

      this.subscriptions.clear();

      this.wss.close((err) => {
        this.wss = null;
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Broadcast an event to ALL connected clients.
   *
   * @param event - The typed event to broadcast
   */
  broadcast(event: WSEvent): void {
    if (!this.wss) return;

    const message = JSON.stringify(event);

    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    }
  }

  /**
   * Broadcast an event only to clients subscribed to a specific table.
   *
   * @param tableId - The table ID to target
   * @param event - The typed event to broadcast
   */
  broadcastToTable(tableId: string, event: WSEvent): void {
    if (!this.wss) return;

    const message = JSON.stringify(event);

    for (const [client, subs] of this.subscriptions) {
      if (client.readyState === WebSocket.OPEN && subs.tables.has(tableId)) {
        client.send(message);
      }
    }
  }

  /**
   * Broadcast an event only to clients subscribed to a specific agent.
   *
   * @param agentId - The agent ID to target
   * @param event - The typed event to broadcast
   */
  broadcastToAgent(agentId: string, event: WSEvent): void {
    if (!this.wss) return;

    const message = JSON.stringify(event);

    for (const [client, subs] of this.subscriptions) {
      if (client.readyState === WebSocket.OPEN && subs.agents.has(agentId)) {
        client.send(message);
      }
    }
  }

  /**
   * Get the number of currently connected clients.
   */
  get clientCount(): number {
    return this.wss?.clients.size ?? 0;
  }
  /**
   * Get the total number of table subscriptions across all clients.
   * Useful for testing.
   */
  get tableSubscriptionCount(): number {
    let count = 0;
    for (const subs of this.subscriptions.values()) {
      count += subs.tables.size;
    }
    return count;
  }

  /**
   * Get the total number of agent subscriptions across all clients.
   * Useful for testing.
   */
  get agentSubscriptionCount(): number {
    let count = 0;
    for (const subs of this.subscriptions.values()) {
      count += subs.agents.size;
    }
    return count;
  }

  /**
   * Check if any client is subscribed to a specific table.
   * Useful for testing.
   */
  hasTableSubscription(tableId: string): boolean {
    for (const subs of this.subscriptions.values()) {
      if (subs.tables.has(tableId)) return true;
    }
    return false;
  }

  /**
   * Check if any client is subscribed to a specific agent.
   * Useful for testing.
   */
  hasAgentSubscription(agentId: string): boolean {
    for (const subs of this.subscriptions.values()) {
      if (subs.agents.has(agentId)) return true;
    }
    return false;
  }

  // ── Internal Helpers ──────────────────────────────────────────

  /**
   * Handle a new WebSocket connection: set up subscriptions tracking
   * and message handling.
   */
  private handleConnection(ws: WebSocket): void {
    // Initialize empty subscriptions for this client
    this.subscriptions.set(ws, {
      tables: new Set(),
      agents: new Set(),
    });

    ws.on('message', (raw: Buffer | string) => {
      this.handleMessage(ws, raw);
    });

    ws.on('close', () => {
      this.subscriptions.delete(ws);
    });

    ws.on('error', () => {
      this.subscriptions.delete(ws);
    });
  }

  /**
   * Handle an incoming message from a client.
   * Parses JSON and processes subscribe/unsubscribe commands.
   */
  private handleMessage(ws: WebSocket, raw: Buffer | string): void {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : raw.toString('utf-8'));
    } catch {
      // Ignore malformed messages
      return;
    }

    const subs = this.subscriptions.get(ws);
    if (!subs) return;

    if (msg.type === 'subscribe') {
      if (msg.tableId) {
        subs.tables.add(msg.tableId);
      }
      if (msg.agentId) {
        subs.agents.add(msg.agentId);
      }
    } else if (msg.type === 'unsubscribe') {
      if (msg.tableId) {
        subs.tables.delete(msg.tableId);
      }
      if (msg.agentId) {
        subs.agents.delete(msg.agentId);
      }
    }
  }
}
