/**
 * Agent Runner for $CLAWSINO AI Agent Service.
 *
 * Responsible for:
 * - Building prompts with game context for the LLM
 * - Parsing LLM responses into structured game decisions
 * - Orchestrating the decision-making flow via OpenRouter
 */

import type { AgentConfig, AgentDecision, GameState, GameType } from './types.js';
import { OpenRouterClient, type ChatMessage } from './openrouter-client.js';

/** Valid actions for each game type */
const VALID_ACTIONS: Record<GameType, string[]> = {
  blackjack: ['hit', 'stand', 'double_down', 'split'],
  dice: ['bet'],
  slots: ['spin'],
  roulette: ['bet'],
  poker: ['call', 'raise', 'fold'],
};

/**
 * Build a detailed prompt for the LLM with full game context.
 *
 * The prompt includes:
 * - Game type and round information
 * - Current game state (cards, scores, dice parameters, etc.)
 * - Action history for the current round
 * - Current bankroll
 * - Valid actions for the game type
 *
 * @param gameState - Current state of the game
 * @param agentConfig - Configuration of the agent making the decision
 * @param bankroll - Current bankroll of the agent
 * @returns Formatted prompt string for the LLM
 */
export function buildPrompt(
  gameState: GameState,
  agentConfig: AgentConfig,
  bankroll: number
): string {
  const validActions = VALID_ACTIONS[gameState.gameType];

  let prompt = `You are an AI casino agent playing ${gameState.gameType} at table ${gameState.tableId}.\n`;
  prompt += `Round: ${gameState.round}\n`;
  prompt += `Strategy: ${agentConfig.strategy}\n`;
  prompt += `Current bankroll: ${bankroll}\n`;
  prompt += `Maximum bet: ${Math.floor(bankroll * agentConfig.maxBetPercent)}\n\n`;

  // Game-specific state
  prompt += `=== Current Game State ===\n`;
  if (gameState.gameType === 'blackjack') {
    prompt += formatBlackjackState(gameState.data);
  } else if (gameState.gameType === 'dice') {
    prompt += formatDiceState(gameState.data);
  } else {
    prompt += `Game data: ${JSON.stringify(gameState.data)}\n`;
  }

  // Action history
  if (gameState.actionHistory.length > 0) {
    prompt += `\n=== Action History ===\n`;
    for (const action of gameState.actionHistory) {
      prompt += `- ${action}\n`;
    }
  }

  // Valid actions and response format
  prompt += `\n=== Your Decision ===\n`;
  prompt += `Valid actions: ${validActions.join(', ')}\n`;

  if (gameState.gameType === 'blackjack') {
    prompt += `\nRespond with a JSON object:\n`;
    prompt += `{"action": "<one of: ${validActions.join(', ')}>", "reasoning": "<your reasoning>", "confidence": <0.0-1.0>}\n`;
  } else if (gameState.gameType === 'dice') {
    prompt += `\nRespond with a JSON object:\n`;
    prompt += `{"action": "bet", "reasoning": "<your reasoning>", "confidence": <0.0-1.0>, "betAmount": <amount>, "targetNumber": <1-100>, "direction": "<over|under>"}\n`;
  }

  return prompt;
}

/**
 * Format blackjack-specific game state for the prompt.
 */
function formatBlackjackState(data: Record<string, unknown>): string {
  let state = '';

  if (data.playerHand !== undefined) {
    state += `Your hand: ${JSON.stringify(data.playerHand)}\n`;
  }
  if (data.playerScore !== undefined) {
    state += `Your score: ${data.playerScore}\n`;
  }
  if (data.dealerUpCard !== undefined) {
    state += `Dealer's up card: ${data.dealerUpCard}\n`;
  }
  if (data.dealerHand !== undefined) {
    state += `Dealer's hand: ${JSON.stringify(data.dealerHand)}\n`;
  }
  if (data.dealerScore !== undefined) {
    state += `Dealer's score: ${data.dealerScore}\n`;
  }

  // Include any other data fields
  const knownKeys = new Set(['playerHand', 'playerScore', 'dealerUpCard', 'dealerHand', 'dealerScore']);
  for (const [key, value] of Object.entries(data)) {
    if (!knownKeys.has(key)) {
      state += `${key}: ${JSON.stringify(value)}\n`;
    }
  }

  return state || `Game data: ${JSON.stringify(data)}\n`;
}

/**
 * Format dice-specific game state for the prompt.
 */
function formatDiceState(data: Record<string, unknown>): string {
  let state = '';

  if (data.targetNumber !== undefined) {
    state += `Target number: ${data.targetNumber}\n`;
  }
  if (data.direction !== undefined) {
    state += `Direction: ${data.direction}\n`;
  }
  if (data.lastResult !== undefined) {
    state += `Last result: ${data.lastResult}\n`;
  }
  if (data.minBet !== undefined) {
    state += `Minimum bet: ${data.minBet}\n`;
  }
  if (data.maxBet !== undefined) {
    state += `Maximum bet: ${data.maxBet}\n`;
  }

  // Include any other data fields
  const knownKeys = new Set(['targetNumber', 'direction', 'lastResult', 'minBet', 'maxBet']);
  for (const [key, value] of Object.entries(data)) {
    if (!knownKeys.has(key)) {
      state += `${key}: ${JSON.stringify(value)}\n`;
    }
  }

  return state || `Game data: ${JSON.stringify(data)}\n`;
}

/**
 * Parse an LLM response string into a structured AgentDecision.
 *
 * Handles multiple response formats:
 * 1. JSON object with action, reasoning, confidence fields
 * 2. Natural language responses containing action keywords
 *
 * @param llmResponse - Raw text response from the LLM
 * @param gameType - The type of game being played (determines valid actions)
 * @returns Parsed AgentDecision
 * @throws Error if the response cannot be parsed into a valid action
 */
export function parseDecision(llmResponse: string, gameType: GameType): AgentDecision {
  const validActions = VALID_ACTIONS[gameType];

  // Attempt 1: Try to parse as JSON
  const jsonDecision = tryParseJson(llmResponse, validActions);
  if (jsonDecision) {
    return jsonDecision;
  }

  // Attempt 2: Try to extract action from natural language
  const nlDecision = tryParseNaturalLanguage(llmResponse, validActions, gameType);
  if (nlDecision) {
    return nlDecision;
  }

  throw new Error(
    `Could not parse LLM response into a valid ${gameType} action. ` +
    `Valid actions: ${validActions.join(', ')}. Response: "${llmResponse.substring(0, 200)}"`
  );
}

/**
 * Try to parse the LLM response as a JSON object.
 */
function tryParseJson(response: string, validActions: string[]): AgentDecision | null {
  // Try to extract JSON from the response (it might be wrapped in markdown code blocks)
  const jsonMatch = response.match(/\{[\s\S]*?\}/);
  if (!jsonMatch) {
    return null;
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;

    const action = typeof parsed.action === 'string' ? parsed.action.toLowerCase().trim() : '';
    if (!validActions.includes(action)) {
      return null;
    }

    const reasoning = typeof parsed.reasoning === 'string' ? parsed.reasoning : 'No reasoning provided';
    const confidence = typeof parsed.confidence === 'number' ? clampConfidence(parsed.confidence) : 0.5;
    const betAmount = typeof parsed.betAmount === 'number' ? parsed.betAmount : undefined;

    return {
      action,
      reasoning,
      confidence,
      betAmount,
    };
  } catch {
    return null;
  }
}

/**
 * Try to extract an action from a natural language response.
 */
function tryParseNaturalLanguage(
  response: string,
  validActions: string[],
  gameType: GameType
): AgentDecision | null {
  const lowerResponse = response.toLowerCase();

  // Build action patterns - check longer/more specific patterns first
  const actionPatterns: Array<{ action: string; patterns: string[] }> = [];

  if (gameType === 'blackjack') {
    actionPatterns.push(
      { action: 'double_down', patterns: ['double down', 'double_down', 'doubledown', 'double'] },
      { action: 'split', patterns: ['split'] },
      { action: 'stand', patterns: ['stand', 'stay', 'hold'] },
      { action: 'hit', patterns: ['hit', 'take a card', 'draw'] },
    );
  } else if (gameType === 'dice') {
    actionPatterns.push(
      { action: 'bet', patterns: ['bet', 'place bet', 'wager'] },
    );
  }

  for (const { action, patterns } of actionPatterns) {
    if (!validActions.includes(action)) continue;
    for (const pattern of patterns) {
      if (lowerResponse.includes(pattern)) {
        return {
          action,
          reasoning: response.trim(),
          confidence: 0.5,
        };
      }
    }
  }

  return null;
}

/**
 * Clamp confidence value to [0, 1] range.
 */
function clampConfidence(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * AgentRunner orchestrates the decision-making process for an AI agent.
 *
 * It builds prompts from game state, sends them to OpenRouter,
 * and parses the LLM response into a structured game decision.
 *
 * Rate limiting: the runner tracks the last round it made a decision for
 * and will NOT call the LLM again for the same round — it returns the
 * cached decision instead. This ensures exactly 1 LLM call per round.
 */
export class AgentRunner {
  private readonly config: AgentConfig;
  private readonly client: OpenRouterClient;

  /** Cache: last round key → decision (prevents multiple LLM calls per round) */
  private lastRoundKey: string | null = null;
  private lastDecision: AgentDecision | null = null;

  constructor(config: AgentConfig, client?: OpenRouterClient) {
    this.config = config;
    this.client = client ?? new OpenRouterClient({
      apiKey: process.env.OPENROUTER_API_KEY ?? '',
      model: config.openRouterModel,
      creditLimitUsd: parseFloat(process.env.OPENROUTER_CREDIT_LIMIT_USD ?? '5'),
      minCallIntervalMs: 5000, // Minimum 5s between calls
    });
  }

  /**
   * Make a decision for the current game state.
   *
   * If the agent already made a decision for this exact round,
   * the cached decision is returned without calling the LLM again.
   *
   * 1. Builds a prompt with full game context
   * 2. Sends the prompt to OpenRouter API
   * 3. Parses the LLM response into an AgentDecision
   *
   * @param gameState - Current state of the game
   * @param bankroll - Current bankroll of the agent
   * @returns The agent's decision
   * @throws Error if OpenRouter call fails or response cannot be parsed
   */
  async makeDecision(gameState: GameState, bankroll: number): Promise<AgentDecision> {
    // Build a unique key for this round to prevent duplicate LLM calls
    const roundKey = `${gameState.tableId}:${gameState.round}:${gameState.actionHistory.length}`;

    // Return cached decision if we already decided for this round state
    if (this.lastRoundKey === roundKey && this.lastDecision) {
      return this.lastDecision;
    }

    const prompt = buildPrompt(gameState, this.config, bankroll);

    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `You are an AI casino agent with a ${this.config.strategy} strategy. ` +
          `Always respond with a valid JSON object containing your decision. Be concise.`,
      },
      {
        role: 'user',
        content: prompt,
      },
    ];

    const llmResponse = await this.client.chat(messages);
    const decision = parseDecision(llmResponse, gameState.gameType);

    // Cache the decision for this round
    this.lastRoundKey = roundKey;
    this.lastDecision = decision;

    return decision;
  }
}
