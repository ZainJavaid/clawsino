import { describe, it, expect } from 'vitest';
import { buildPrompt, parseDecision } from './agent-runner.js';
import type { AgentConfig, GameState } from './types.js';

// --- Test fixtures ---

function makeBlackjackConfig(overrides?: Partial<AgentConfig>): AgentConfig {
  return {
    id: 'agent-test',
    walletSecretKey: 'test-secret-key',
    strategy: 'balanced',
    maxBetPercent: 0.1,
    preferredGame: 'blackjack',
    openRouterModel: 'openai/gpt-4',
    ...overrides,
  };
}

function makeDiceConfig(overrides?: Partial<AgentConfig>): AgentConfig {
  return {
    id: 'agent-test',
    walletSecretKey: 'test-secret-key',
    strategy: 'aggressive',
    maxBetPercent: 0.2,
    preferredGame: 'dice',
    openRouterModel: 'openai/gpt-4',
    ...overrides,
  };
}

function makeBlackjackState(overrides?: Partial<GameState>): GameState {
  return {
    gameType: 'blackjack',
    tableId: 'table-bj-1',
    round: 3,
    data: {
      playerHand: [10, 7],
      playerScore: 17,
      dealerUpCard: 6,
    },
    actionHistory: ['bet 100', 'hit: received 7'],
    ...overrides,
  };
}

function makeDiceState(overrides?: Partial<GameState>): GameState {
  return {
    gameType: 'dice',
    tableId: 'table-dice-1',
    round: 5,
    data: {
      targetNumber: 50,
      direction: 'over',
      lastResult: 73,
      minBet: 10,
      maxBet: 1000,
    },
    actionHistory: ['bet 100: target 50 over, result 73, win'],
    ...overrides,
  };
}

// --- buildPrompt tests ---

describe('buildPrompt', () => {
  it('should include game type in the prompt', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig(), 1000);
    expect(prompt).toContain('blackjack');
  });

  it('should include table ID in the prompt', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig(), 1000);
    expect(prompt).toContain('table-bj-1');
  });

  it('should include round number in the prompt', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig(), 1000);
    expect(prompt).toContain('Round: 3');
  });

  it('should include bankroll in the prompt', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig(), 5000);
    expect(prompt).toContain('5000');
  });

  it('should include maximum bet based on bankroll and maxBetPercent', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig({ maxBetPercent: 0.1 }), 1000);
    expect(prompt).toContain('Maximum bet: 100');
  });

  it('should include strategy in the prompt', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig({ strategy: 'aggressive' }), 1000);
    expect(prompt).toContain('aggressive');
  });

  it('should include action history in the prompt', () => {
    const state = makeBlackjackState({
      actionHistory: ['bet 100', 'hit: received 7', 'stand'],
    });
    const prompt = buildPrompt(state, makeBlackjackConfig(), 1000);
    expect(prompt).toContain('bet 100');
    expect(prompt).toContain('hit: received 7');
    expect(prompt).toContain('stand');
  });

  it('should include blackjack-specific state (player hand, dealer up card)', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig(), 1000);
    expect(prompt).toContain('Your hand');
    expect(prompt).toContain('10');
    expect(prompt).toContain('7');
    expect(prompt).toContain('Dealer');
    expect(prompt).toContain('6');
  });

  it('should include player score for blackjack', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig(), 1000);
    expect(prompt).toContain('17');
  });

  it('should include valid blackjack actions', () => {
    const prompt = buildPrompt(makeBlackjackState(), makeBlackjackConfig(), 1000);
    expect(prompt).toContain('hit');
    expect(prompt).toContain('stand');
    expect(prompt).toContain('double_down');
    expect(prompt).toContain('split');
  });

  it('should include dice-specific state (target number, direction)', () => {
    const prompt = buildPrompt(makeDiceState(), makeDiceConfig(), 2000);
    expect(prompt).toContain('50');
    expect(prompt).toContain('over');
  });

  it('should include dice last result', () => {
    const prompt = buildPrompt(makeDiceState(), makeDiceConfig(), 2000);
    expect(prompt).toContain('73');
  });

  it('should include valid dice actions', () => {
    const prompt = buildPrompt(makeDiceState(), makeDiceConfig(), 2000);
    expect(prompt).toContain('bet');
  });

  it('should handle empty action history', () => {
    const state = makeBlackjackState({ actionHistory: [] });
    const prompt = buildPrompt(state, makeBlackjackConfig(), 1000);
    // Should not contain the action history section header
    expect(prompt).not.toContain('Action History');
  });

  it('should handle empty game data gracefully', () => {
    const state = makeBlackjackState({ data: {} });
    const prompt = buildPrompt(state, makeBlackjackConfig(), 1000);
    // Should still produce a valid prompt
    expect(prompt).toContain('blackjack');
    expect(prompt).toContain('Valid actions');
  });
});

// --- parseDecision tests ---

describe('parseDecision', () => {
  describe('JSON response parsing', () => {
    it('should parse a valid blackjack JSON response', () => {
      const response = '{"action": "hit", "reasoning": "Low hand value", "confidence": 0.85}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('hit');
      expect(decision.reasoning).toBe('Low hand value');
      expect(decision.confidence).toBe(0.85);
    });

    it('should parse a valid stand decision', () => {
      const response = '{"action": "stand", "reasoning": "High hand value, risk of bust", "confidence": 0.9}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('stand');
      expect(decision.confidence).toBe(0.9);
    });

    it('should parse double_down action', () => {
      const response = '{"action": "double_down", "reasoning": "Favorable position", "confidence": 0.7}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('double_down');
    });

    it('should parse split action', () => {
      const response = '{"action": "split", "reasoning": "Pair of 8s", "confidence": 0.8}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('split');
    });

    it('should parse a dice bet decision with betAmount', () => {
      const response = '{"action": "bet", "reasoning": "Good odds", "confidence": 0.6, "betAmount": 200}';
      const decision = parseDecision(response, 'dice');
      expect(decision.action).toBe('bet');
      expect(decision.betAmount).toBe(200);
    });

    it('should handle JSON wrapped in markdown code blocks', () => {
      const response = '```json\n{"action": "hit", "reasoning": "Need more cards", "confidence": 0.75}\n```';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('hit');
      expect(decision.reasoning).toBe('Need more cards');
    });

    it('should handle JSON with extra text around it', () => {
      const response = 'Based on my analysis, here is my decision: {"action": "stand", "reasoning": "Safe play", "confidence": 0.8} That is my choice.';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('stand');
    });

    it('should clamp confidence above 1 to 1', () => {
      const response = '{"action": "hit", "reasoning": "Sure thing", "confidence": 1.5}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.confidence).toBe(1);
    });

    it('should clamp confidence below 0 to 0', () => {
      const response = '{"action": "hit", "reasoning": "Not sure", "confidence": -0.5}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.confidence).toBe(0);
    });

    it('should default confidence to 0.5 when missing', () => {
      const response = '{"action": "hit", "reasoning": "Just a guess"}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.confidence).toBe(0.5);
    });

    it('should default reasoning when missing', () => {
      const response = '{"action": "stand", "confidence": 0.7}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.reasoning).toBe('No reasoning provided');
    });

    it('should handle case-insensitive action names in JSON', () => {
      const response = '{"action": "HIT", "reasoning": "test", "confidence": 0.5}';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('hit');
    });
  });

  describe('natural language response parsing', () => {
    it('should extract "hit" from natural language', () => {
      const response = 'I think I should hit because my hand is low.';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('hit');
    });

    it('should extract "stand" from natural language', () => {
      const response = 'My best move is to stand with 19 points.';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('stand');
    });

    it('should extract "stand" from "stay" keyword', () => {
      const response = 'I will stay with my current hand.';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('stand');
    });

    it('should extract "double_down" from "double down" phrase', () => {
      const response = 'This is a great opportunity to double down!';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('double_down');
    });

    it('should extract "split" from natural language', () => {
      const response = 'I have a pair, so I should split them.';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.action).toBe('split');
    });

    it('should extract "bet" for dice from natural language', () => {
      const response = 'I want to bet 200 on over 50.';
      const decision = parseDecision(response, 'dice');
      expect(decision.action).toBe('bet');
    });

    it('should use the full response as reasoning for natural language', () => {
      const response = 'I think I should hit because my hand is low.';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.reasoning).toBe(response);
    });

    it('should set confidence to 0.5 for natural language responses', () => {
      const response = 'I will stand here.';
      const decision = parseDecision(response, 'blackjack');
      expect(decision.confidence).toBe(0.5);
    });
  });

  describe('error handling', () => {
    it('should throw for completely unparseable response', () => {
      expect(() => parseDecision('lorem ipsum dolor sit amet', 'blackjack')).toThrow(
        /Could not parse LLM response/
      );
    });

    it('should throw for empty response', () => {
      expect(() => parseDecision('', 'blackjack')).toThrow(/Could not parse LLM response/);
    });

    it('should throw for JSON with invalid action for game type', () => {
      // "bet" is not a valid blackjack action
      const response = '{"action": "bet", "reasoning": "test", "confidence": 0.5}';
      expect(() => parseDecision(response, 'blackjack')).toThrow(/Could not parse LLM response/);
    });

    it('should throw for dice response with blackjack action', () => {
      const response = '{"action": "hit", "reasoning": "test", "confidence": 0.5}';
      expect(() => parseDecision(response, 'dice')).toThrow(/Could not parse LLM response/);
    });
  });

  describe('valid actions per game type', () => {
    const blackjackActions = ['hit', 'stand', 'double_down', 'split'];
    const diceActions = ['bet'];

    for (const action of blackjackActions) {
      it(`should accept "${action}" as a valid blackjack action`, () => {
        const response = `{"action": "${action}", "reasoning": "test", "confidence": 0.5}`;
        const decision = parseDecision(response, 'blackjack');
        expect(decision.action).toBe(action);
      });
    }

    for (const action of diceActions) {
      it(`should accept "${action}" as a valid dice action`, () => {
        const response = `{"action": "${action}", "reasoning": "test", "confidence": 0.5}`;
        const decision = parseDecision(response, 'dice');
        expect(decision.action).toBe(action);
      });
    }
  });
});
