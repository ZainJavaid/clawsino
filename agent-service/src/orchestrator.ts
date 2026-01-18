/**
 * Agent Orchestrator for $CLAWSINO AI Agent Service.
 *
 * Manages the lifecycle of AI agents: registration, removal,
 * status tracking, and decision/round logging.
 *
 * Responsibilities:
 * - Register agents with unique Solana wallets
 * - Track agent state (bankroll, games played, wins/losses)
 * - Log every decision and round result (AgentLogEntry)
 * - Provide filtered log retrieval
 * - Distribute agents across tables (future: WebSocket broadcast)
 */

import { randomUUID } from 'node:crypto';
import type {
  AgentConfig,
  AgentLogEntry,
  AgentState,
  AgentStatus,
  GameType,
} from './types.js';
import { generateUniqueWallet } from './wallet.js';

/** Default initial bankroll for new agents */
const DEFAULT_INITIAL_BANKROLL = 1000;

/**
 * Orchestrator manages the full lifecycle of AI agents in the casino.
 *
 * It maintains a registry of agents and their states, records all
 * decisions and round outcomes, and provides query capabilities
 * for logs with optional filtering.
 */
export class Orchestrator {
  /** Map of agent ID → AgentState */
  private agents: Map<string, AgentState> = new Map();

  /** All log entries (decisions + round results) */
  private logs: AgentLogEntry[] = [];

  /**
   * Register a new AI agent with a unique Solana wallet.
   *
   * Generates a fresh keypair, initializes agent state with
   * zero stats and 'idle' status.
   *
   * @param config - Agent configuration (id, strategy, etc.)
   * @param initialBankroll - Starting bankroll (default: 1000)
   * @returns The newly created AgentState
   * @throws Error if an agent with the same ID is already registered
   */
  registerAgent(config: AgentConfig, initialBankroll: number = DEFAULT_INITIAL_BANKROLL): AgentState {
    if (this.agents.has(config.id)) {
      throw new Error(`Agent with id "${config.id}" is already registered`);
    }

    const wallet = generateUniqueWallet();

    const agentState: AgentState = {
      id: config.id,
      walletPublicKey: wallet.publicKey,
      bankroll: initialBankroll,
      currentGame: null,
      currentTableId: null,
      totalGamesPlayed: 0,
      totalWins: 0,
      totalLosses: 0,
      profitLoss: 0,
      status: 'idle',
    };

    this.agents.set(config.id, agentState);
    return agentState;
  }

  /**
   * Remove an agent from the orchestrator.
   *
   * @param agentId - ID of the agent to remove
   * @throws Error if the agent is not found
   */
  removeAgent(agentId: string): void {
    if (!this.agents.has(agentId)) {
      throw new Error(`Agent with id "${agentId}" not found`);
    }
    this.agents.delete(agentId);
  }

  /**
   * Get the state of a specific agent.
   *
   * @param agentId - ID of the agent
   * @returns AgentState or undefined if not found
   */
  getAgent(agentId: string): AgentState | undefined {
    return this.agents.get(agentId);
  }

  /**
   * Get all registered agents.
   *
   * @returns Array of all AgentState objects
   */
  getAllAgents(): AgentState[] {
    return Array.from(this.agents.values());
  }

  /**
   * Log an agent decision with auto-generated id and timestamp.
   *
   * Used to record every decision an agent makes during gameplay.
   * The caller provides all fields except `id` and `timestamp`,
   * which are generated automatically.
   *
   * @param entry - Log entry data without id and timestamp
   * @returns The complete AgentLogEntry with generated id and timestamp
   */
  logDecision(entry: Omit<AgentLogEntry, 'id' | 'timestamp'>): AgentLogEntry {
    const logEntry: AgentLogEntry = {
      ...entry,
      id: randomUUID(),
      timestamp: Date.now(),
    };

    this.logs.push(logEntry);
    return logEntry;
  }

  /**
   * Log a round result and update agent statistics.
   *
   * Records the round outcome and adjusts the agent's
   * totalGamesPlayed, totalWins, totalLosses, profitLoss,
   * bankroll, and status accordingly.
   *
   * @param agentId - ID of the agent
   * @param result - Round result string (e.g. 'win', 'loss', 'push')
   * @param bankrollChange - Change in bankroll (positive for win, negative for loss, 0 for push)
   * @returns The created AgentLogEntry
   * @throws Error if the agent is not found
   */
  logRoundResult(agentId: string, result: string, bankrollChange: number): AgentLogEntry {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent with id "${agentId}" not found`);
    }

    // Update agent statistics
    agent.totalGamesPlayed += 1;
    if (bankrollChange > 0) {
      agent.totalWins += 1;
    } else if (bankrollChange < 0) {
      agent.totalLosses += 1;
    }
    agent.profitLoss += bankrollChange;
    agent.bankroll += bankrollChange;

    // If bankroll drops to zero or below, mark as out_of_funds
    if (agent.bankroll <= 0) {
      agent.bankroll = 0;
      agent.status = 'out_of_funds';
    }

    // Create log entry for the round result
    const logEntry: AgentLogEntry = {
      id: randomUUID(),
      timestamp: Date.now(),
      agentId,
      gameType: agent.currentGame ?? 'blackjack',
      tableId: agent.currentTableId ?? '',
      gameState: {},
      reasoning: `Round completed: ${result}`,
      action: 'round_result',
      result,
      bankrollChange,
    };

    this.logs.push(logEntry);
    return logEntry;
  }

  /**
   * Retrieve logs with optional filtering by agentId and/or gameType.
   *
   * @param filter - Optional filter criteria
   * @returns Filtered array of AgentLogEntry
   */
  getLogs(filter?: { agentId?: string; gameType?: GameType }): AgentLogEntry[] {
    if (!filter) {
      return [...this.logs];
    }

    return this.logs.filter((entry) => {
      if (filter.agentId && entry.agentId !== filter.agentId) {
        return false;
      }
      if (filter.gameType && entry.gameType !== filter.gameType) {
        return false;
      }
      return true;
    });
  }

  /**
   * Update the operational status of an agent.
   *
   * @param agentId - ID of the agent
   * @param status - New status to set
   * @throws Error if the agent is not found
   */
  updateAgentStatus(agentId: string, status: AgentStatus): void {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent with id "${agentId}" not found`);
    }
    agent.status = status;
  }
}
