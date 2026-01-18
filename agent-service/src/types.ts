/**
 * Core type definitions for the $CLAWSINO AI Agent Service.
 *
 * These types define the data structures used by AI agents
 * to interact with the Solana blockchain casino games.
 */

/** Supported game types in the casino */
export type GameType = 'blackjack' | 'dice' | 'slots' | 'roulette' | 'poker';

/** Agent operational status */
export type AgentStatus = 'idle' | 'playing' | 'out_of_funds';

/** Strategy type identifier */
export type StrategyType = 'aggressive' | 'conservative' | 'balanced' | 'custom';

/**
 * Configuration for an AI agent.
 * Each agent has its own wallet, strategy, and preferred game.
 */
export interface AgentConfig {
  /** Unique identifier for the agent */
  id: string;
  /** Solana wallet keypair (base58-encoded secret key) */
  walletSecretKey: string;
  /** Strategy type used by the agent */
  strategy: StrategyType;
  /** Maximum percentage of bankroll to bet on a single round (0-1) */
  maxBetPercent: number;
  /** Preferred game type */
  preferredGame: GameType;
  /** OpenRouter LLM model identifier */
  openRouterModel: string;
}

/**
 * Decision made by an AI agent.
 * Produced by the LLM or fallback strategy.
 */
export interface AgentDecision {
  /** The game action to take (e.g., 'hit', 'stand', 'over', 'under') */
  action: string;
  /** LLM reasoning behind the decision */
  reasoning: string;
  /** Confidence level of the decision (0-1) */
  confidence: number;
  /** Bet amount in currency units, if applicable */
  betAmount?: number;
}

/**
 * A log entry recording an agent's decision or round outcome.
 */
export interface AgentLogEntry {
  /** Unique log entry identifier */
  id: string;
  /** Agent that produced this log */
  agentId: string;
  /** Unix timestamp in milliseconds */
  timestamp: number;
  /** Type of game being played */
  gameType: GameType;
  /** Table identifier */
  tableId: string;
  /** Current game state snapshot */
  gameState: Record<string, unknown>;
  /** Agent's reasoning for the decision */
  reasoning: string;
  /** Action taken by the agent */
  action: string;
  /** Result of the action, if round is completed */
  result: string | null;
  /** Change in bankroll after the action, if applicable */
  bankrollChange: number | null;
}

/**
 * Runtime state of an AI agent.
 */
export interface AgentState {
  /** Unique agent identifier */
  id: string;
  /** Solana wallet public key (base58) */
  walletPublicKey: string;
  /** Current bankroll in currency units */
  bankroll: number;
  /** Currently active game type, or null if idle */
  currentGame: GameType | null;
  /** Currently active table ID, or null if idle */
  currentTableId: string | null;
  /** Total number of games played */
  totalGamesPlayed: number;
  /** Total wins */
  totalWins: number;
  /** Total losses */
  totalLosses: number;
  /** Net profit/loss */
  profitLoss: number;
  /** Current operational status */
  status: AgentStatus;
}

/**
 * Snapshot of the current game state, passed to the agent for decision-making.
 */
export interface GameState {
  /** Type of game */
  gameType: GameType;
  /** Table identifier */
  tableId: string;
  /** Current round number */
  round: number;
  /** Game-specific state data (cards, scores, dice params, etc.) */
  data: Record<string, unknown>;
  /** History of actions taken in the current round */
  actionHistory: string[];
}

/**
 * Strategy interface for AI agent decision-making.
 * Implementations provide both LLM-based and fallback decision logic.
 */
export interface Strategy {
  /** Make a decision using LLM (OpenRouter API) */
  decideBet(gameState: GameState, bankroll: number): Promise<AgentDecision>;
  /** Make a decision using a deterministic fallback (no LLM) */
  decideFallback(gameState: GameState, bankroll: number): AgentDecision;
}
