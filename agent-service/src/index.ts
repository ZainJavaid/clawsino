/**
 * $CLAWSINO AI Agent Service
 *
 * Entry point for the autonomous AI casino agent orchestrator.
 * Manages AI agents that play Blackjack and Dice on Solana.
 */

export { type AgentConfig, type AgentDecision, type AgentLogEntry, type AgentState, type GameState, type Strategy } from './types.js';
export { buildPrompt, parseDecision, AgentRunner } from './agent-runner.js';
export { OpenRouterClient, type ChatMessage, type OpenRouterClientConfig } from './openrouter-client.js';
export { calculateBetSize } from './bankroll.js';
export { FallbackStrategy, type FallbackStrategyConfig } from './fallback-strategy.js';
export { Orchestrator } from './orchestrator.js';
export { generateUniqueWallet, type GeneratedWallet } from './wallet.js';

console.log('🎰 $CLAWSINO Agent Service starting...');
