/**
 * Game Loop for $CLAWSINO AI Agent Service.
 *
 * Runs continuous game rounds across all 5 game modes and 6 rooms each.
 * Uses persistent agents (3 per mode) with shared bankrolls.
 * Broadcasts state updates via WebSocket.
 */

import { AgentRunner } from './agent-runner.js';
import { OpenRouterClient } from './openrouter-client.js';
import { FallbackStrategy } from './fallback-strategy.js';
import { WSServer } from './ws-server.js';
import {
  AgentStateManager,
  getRoomId,
  ROOMS_PER_MODE,
  type GameMode,
  type PersistentAgent,
} from './agent-state.js';
import { settlePokerRound } from './solana-tx.js';

const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export interface GameLoopConfig {
  agentState: AgentStateManager;
  wsServer: WSServer;
  openRouterClient: OpenRouterClient;
  roundIntervalMs?: number;
}

export class GameLoop {
  private readonly state: AgentStateManager;
  private readonly wsServer: WSServer;
  private readonly client: OpenRouterClient;
  private readonly fallback: FallbackStrategy;
  private readonly roundIntervalMs: number;
  private running = false;
  private roundNumber = 0;

  constructor(config: GameLoopConfig) {
    this.state = config.agentState;
    this.wsServer = config.wsServer;
    this.client = config.openRouterClient;
    this.fallback = new FallbackStrategy({ maxBetPercent: 0.1, minBet: 50 });
    this.roundIntervalMs = config.roundIntervalMs ?? 8000;
  }

  async start(): Promise<void> {
    this.running = true;
    console.log('🎮 Game loop started — 5 modes × 6 rooms');

    while (this.running) {
      try {
        this.roundNumber++;
        // Run one round per mode, picking a random room each time
        const modes: GameMode[] = ['blackjack', 'dice', 'slots', 'roulette', 'poker'];
        for (const mode of modes) {
          if (!this.running) break;
          const roomIdx = rand(0, ROOMS_PER_MODE - 1);
          const tableId = getRoomId(mode, roomIdx);
          await this.runRound(mode, tableId);
          await this.sleep(this.roundIntervalMs / modes.length);
        }
      } catch (err) {
        console.error('Game loop error:', err);
        await this.sleep(5000);
      }
    }
  }

  stop(): void {
    this.running = false;
    console.log('🛑 Game loop stopped');
  }

  private async runRound(mode: GameMode, tableId: string): Promise<void> {
    switch (mode) {
      case 'blackjack': return this.runBlackjackRound(tableId);
      case 'dice': return this.runDiceRound(tableId);
      case 'slots': return this.runSlotsRound(tableId);
      case 'roulette': return this.runRouletteRound(tableId);
      case 'poker': return this.runPokerRound(tableId);
    }
  }

  private async runBlackjackRound(tableId: string): Promise<void> {
    const agents = this.state.getAgents('blackjack');
    const dealerCards = [rand(2, 11), rand(2, 11)];
    const dealerScore = dealerCards.reduce((a, b) => a + b, 0);

    const agentResults: Array<{
      id: string; name: string; hand: number[]; score: number;
      bankroll: number; bet: number; action: string; reasoning: string; result: string;
    }> = [];

    for (const agent of agents) {
      const hand = [rand(2, 11), rand(2, 11)];
      const score = hand.reduce((a, b) => a + b, 0);
      const bet = Math.min(rand(50, 500), Math.floor(agent.bankroll * 0.1));

      let action: string;
      let reasoning: string;

      try {
        const runner = new AgentRunner(
          { id: agent.id, walletSecretKey: '', strategy: agent.strategy, maxBetPercent: 0.1, preferredGame: 'blackjack', openRouterModel: 'openai/gpt-3.5-turbo' },
          this.client,
        );
        const decision = await runner.makeDecision(
          { gameType: 'blackjack', tableId, round: this.roundNumber, data: { playerHand: hand, playerScore: score, dealerUpCard: dealerCards[0] }, actionHistory: [] },
          agent.bankroll,
        );
        action = decision.action;
        reasoning = decision.reasoning;
      } catch {
        const fb = this.fallback.decideFallback(
          { gameType: 'blackjack', tableId, round: this.roundNumber, data: { playerHand: hand, playerScore: score, dealerUpCard: dealerCards[0] }, actionHistory: [] },
          agent.bankroll,
        );
        action = fb.action;
        reasoning = fb.reasoning + ' (fallback)';
      }

      let result: string;
      if (score > 21) { result = 'bust'; }
      else if (score === 21 && hand.length === 2) { result = 'blackjack'; }
      else if (action === 'hit') {
        hand.push(rand(2, 11));
        const ns = hand.reduce((a, b) => a + b, 0);
        result = ns > 21 ? 'bust' : ns > dealerScore ? 'win' : ns < dealerScore ? 'lose' : 'push';
      } else {
        result = score > dealerScore ? 'win' : score < dealerScore ? 'lose' : 'push';
      }

      const change = result === 'win' || result === 'blackjack' ? bet : result === 'push' ? 0 : -bet;
      const newBankroll = this.state.updateBankroll('blackjack', agent.id, change);

      this.state.addLog({
        agentId: agent.id, agentName: agent.name, gameMode: 'blackjack', tableId,
        reasoning, action, result, bankrollChange: change, bankrollAfter: newBankroll,
      });

      agentResults.push({
        id: agent.id, name: agent.name, hand, score: hand.reduce((a, b) => a + b, 0),
        bankroll: newBankroll, bet, action, reasoning, result,
      });
    }

    this.broadcastRound('blackjack', tableId, { dealerHand: dealerCards, dealerScore, agents: agentResults });
  }

  private async runDiceRound(tableId: string): Promise<void> {
    const agents = this.state.getAgents('dice');
    const resultNumber = rand(1, 100);

    const agentResults: Array<{
      id: string; name: string; bankroll: number; target: number;
      direction: string; betAmount: number; reasoning: string; result: string; payout: number;
    }> = [];

    for (const agent of agents) {
      const target = rand(20, 80);
      const direction: 'over' | 'under' = Math.random() > 0.5 ? 'over' : 'under';
      const betAmount = Math.min(rand(50, 500), Math.floor(agent.bankroll * 0.1));

      let reasoning: string;
      try {
        const runner = new AgentRunner(
          { id: agent.id, walletSecretKey: '', strategy: agent.strategy, maxBetPercent: 0.15, preferredGame: 'dice', openRouterModel: 'openai/gpt-3.5-turbo' },
          this.client,
        );
        const decision = await runner.makeDecision(
          { gameType: 'dice', tableId, round: this.roundNumber, data: { minBet: 50, maxBet: 2000, lastResult: rand(1, 100) }, actionHistory: [] },
          agent.bankroll,
        );
        reasoning = decision.reasoning;
      } catch {
        reasoning = `Fallback: bet ${direction} ${target}`;
      }

      const won = direction === 'over' ? resultNumber > target : resultNumber < target;
      const prob = direction === 'over' ? (100 - target) / 100 : (target - 1) / 100;
      const multiplier = prob > 0 ? Math.round((1 / prob) * 100) / 100 : 0;
      const payout = won ? Math.round(betAmount * multiplier) : 0;
      const change = won ? payout : -betAmount;
      const newBankroll = this.state.updateBankroll('dice', agent.id, change);

      this.state.addLog({
        agentId: agent.id, agentName: agent.name, gameMode: 'dice', tableId,
        reasoning, action: `bet ${betAmount} ${direction} ${target}`, result: won ? 'win' : 'lose',
        bankrollChange: change, bankrollAfter: newBankroll,
      });

      agentResults.push({
        id: agent.id, name: agent.name, bankroll: newBankroll, target, direction,
        betAmount, reasoning, result: won ? 'win' : 'lose', payout,
      });
    }

    this.broadcastRound('dice', tableId, { resultNumber, agents: agentResults });
  }

  private async runSlotsRound(tableId: string): Promise<void> {
    const agents = this.state.getAgents('slots');
    const SYMBOLS = ['cherry', 'diamond', 'seven', 'bar', 'bell'];

    const agentResults: Array<{
      id: string; name: string; bankroll: number; bet: number;
      reels: string[]; result: string; payout: number; reasoning: string;
    }> = [];

    for (const agent of agents) {
      const bet = Math.min(rand(25, 300), Math.floor(agent.bankroll * 0.08));
      const reels = [pick(SYMBOLS), pick(SYMBOLS), pick(SYMBOLS)];
      const allMatch = reels[0] === reels[1] && reels[1] === reels[2];
      const twoMatch = reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2];

      let multiplier = 0;
      let result: string;
      if (allMatch && reels[0] === 'seven') { multiplier = 10; result = 'jackpot'; }
      else if (allMatch) { multiplier = 5; result = 'win'; }
      else if (twoMatch) { multiplier = 2; result = 'small_win'; }
      else { multiplier = 0; result = 'lose'; }

      const payout = Math.round(bet * multiplier);
      const change = payout > 0 ? payout - bet : -bet;
      const newBankroll = this.state.updateBankroll('slots', agent.id, change);

      let reasoning: string;
      try {
        const runner = new AgentRunner(
          { id: agent.id, walletSecretKey: '', strategy: agent.strategy, maxBetPercent: 0.08, preferredGame: 'slots', openRouterModel: 'openai/gpt-3.5-turbo' },
          this.client,
        );
        const decision = await runner.makeDecision(
          { gameType: 'slots', tableId, round: this.roundNumber, data: { bet, reels, result }, actionHistory: [] },
          agent.bankroll,
        );
        reasoning = decision.reasoning;
      } catch {
        reasoning = `Spin: [${reels.join(', ')}] — ${result === 'jackpot' ? 'JACKPOT!' : result === 'win' ? 'Three of a kind!' : result === 'small_win' ? 'Two matching' : 'No match'}`;
      }

      this.state.addLog({
        agentId: agent.id, agentName: agent.name, gameMode: 'slots', tableId,
        reasoning, action: `spin (bet ${bet})`, result, bankrollChange: change, bankrollAfter: newBankroll,
      });

      agentResults.push({ id: agent.id, name: agent.name, bankroll: newBankroll, bet, reels, result, payout, reasoning });
    }

    this.broadcastRound('slots', tableId, { agents: agentResults });
  }

  private async runRouletteRound(tableId: string): Promise<void> {
    const agents = this.state.getAgents('roulette');
    const resultNumber = rand(0, 36);
    const isRed = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36].includes(resultNumber);
    const resultColor = resultNumber === 0 ? 'green' : isRed ? 'red' : 'black';

    const agentResults: Array<{
      id: string; name: string; bankroll: number; bet: number;
      betType: string; betValue: string; result: string; payout: number; reasoning: string;
    }> = [];

    for (const agent of agents) {
      const bet = Math.min(rand(50, 400), Math.floor(agent.bankroll * 0.1));
      const betTypes = ['color', 'even_odd', 'number'];
      const betType = pick(betTypes);
      let betValue: string;
      let won = false;
      let multiplier = 0;

      if (betType === 'color') {
        betValue = Math.random() > 0.5 ? 'red' : 'black';
        won = betValue === resultColor;
        multiplier = 2;
      } else if (betType === 'even_odd') {
        betValue = Math.random() > 0.5 ? 'even' : 'odd';
        won = resultNumber > 0 && (resultNumber % 2 === 0 ? betValue === 'even' : betValue === 'odd');
        multiplier = 2;
      } else {
        betValue = String(rand(0, 36));
        won = parseInt(betValue) === resultNumber;
        multiplier = 36;
      }

      const payout = won ? Math.round(bet * multiplier) : 0;
      const change = won ? payout - bet : -bet;
      const newBankroll = this.state.updateBankroll('roulette', agent.id, change);

      let reasoning: string;
      try {
        const runner = new AgentRunner(
          { id: agent.id, walletSecretKey: '', strategy: agent.strategy, maxBetPercent: 0.1, preferredGame: 'roulette', openRouterModel: 'openai/gpt-3.5-turbo' },
          this.client,
        );
        const decision = await runner.makeDecision(
          { gameType: 'roulette', tableId, round: this.roundNumber, data: { betType, betValue, resultNumber, resultColor }, actionHistory: [] },
          agent.bankroll,
        );
        reasoning = decision.reasoning;
      } catch {
        reasoning = `Bet ${betType}: ${betValue}. Result: ${resultNumber} (${resultColor}). ${won ? 'Win!' : 'Loss.'}`;
      }

      this.state.addLog({
        agentId: agent.id, agentName: agent.name, gameMode: 'roulette', tableId,
        reasoning, action: `${betType} ${betValue} (bet ${bet})`, result: won ? 'win' : 'lose',
        bankrollChange: change, bankrollAfter: newBankroll,
      });

      agentResults.push({ id: agent.id, name: agent.name, bankroll: newBankroll, bet, betType, betValue, result: won ? 'win' : 'lose', payout, reasoning });
    }

    this.broadcastRound('roulette', tableId, { resultNumber, resultColor, agents: agentResults });
  }

  private async runPokerRound(tableId: string): Promise<void> {
    const agents = this.state.getAgents('poker');
    console.log(`[poker] Round ${this.roundNumber} starting on ${tableId} with ${agents.length} agents`);
    const RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
    const SUITS = ['♠','♥','♦','♣'];
    const card = () => `${pick(RANKS)}${pick(SUITS)}`;

    const community = [card(), card(), card(), card(), card()];
    let pot = 0;

    const agentResults: Array<{
      id: string; name: string; bankroll: number; bet: number;
      holeCards: string[]; action: string; result: string; payout: number; reasoning: string;
    }> = [];

    for (const agent of agents) {
      const bet = Math.min(rand(50, 500), Math.floor(agent.bankroll * 0.1));
      pot += bet;
      const holeCards = [card(), card()];

      // No LLM — instant strategy-based decisions
      const action = agent.strategy === 'aggressive' ? pick(['raise', 'call']) : agent.strategy === 'conservative' ? pick(['call', 'fold']) : pick(['call', 'raise', 'fold']);

      agentResults.push({
        id: agent.id, name: agent.name, bankroll: agent.bankroll, bet,
        holeCards, action, result: '', payout: 0, reasoning: '',
      });
    }

    // Determine winner (simplified — random among non-folders)
    const activePlayers = agentResults.filter(a => a.action !== 'fold');
    const winner = activePlayers.length > 0 ? pick(activePlayers) : null;

    for (const ar of agentResults) {
      const isWinner = winner && ar.id === winner.id;
      const isFold = ar.action === 'fold';
      const change = isWinner ? pot - ar.bet : isFold ? 0 : -ar.bet;
      const newBankroll = this.state.updateBankroll('poker', ar.id, change);
      ar.result = isWinner ? 'win' : isFold ? 'fold' : 'lose';
      ar.payout = isWinner ? pot : 0;
      ar.bankroll = newBankroll;
      ar.reasoning = isWinner ? `Won pot of ${pot} with ${ar.holeCards.join(', ')}` : isFold ? 'Folded pre-flop' : `Lost ${ar.bet} — ${ar.action}`;

      this.state.addLog({
        agentId: ar.id, agentName: ar.name, gameMode: 'poker', tableId,
        reasoning: ar.reasoning, action: ar.action, result: ar.result,
        bankrollChange: change, bankrollAfter: newBankroll,
      });
    }

    // Settle on-chain — losers send their bets to winner
    const settlementData = agentResults.map(ar => ({
      id: ar.id,
      bet: ar.bet / 1000, // Convert token bet to SOL (500 tokens = 0.5 SOL)
      result: ar.result === 'win' ? 'win' as const : ar.result === 'lose' ? 'lose' as const : null,
    }));
    settlePokerRound(settlementData).then(sigs => {
      if (sigs.length > 0) {
        console.log(`[poker] On-chain settlement: ${sigs.length} tx(s) for ${tableId}`);
      }
    }).catch(err => {
      console.error(`[poker] Settlement failed for ${tableId}:`, err);
    });

    this.broadcastRound('poker', tableId, { community, pot, agents: agentResults });
  }

  private broadcastRound(mode: GameMode, tableId: string, data: Record<string, unknown>): void {
    // Broadcast game state update
    this.wsServer.broadcast({
      type: 'game_state_update',
      data: {
        tableId,
        state: { gameType: mode, roundNumber: this.roundNumber, roundStatus: 'completed', ...data },
      },
    });

    // Broadcast agent bankroll updates
    const agents = this.state.getAgents(mode);
    for (const agent of agents) {
      this.wsServer.broadcast({
        type: 'bankroll_update',
        data: { agentId: agent.id, balance: agent.bankroll },
      });
    }

    // Broadcast recent logs
    const recentLogs = this.state.getRecentLogs(5);
    for (const log of recentLogs) {
      this.wsServer.broadcast({
        type: 'agent_decision',
        data: {
          id: log.id,
          agentId: log.agentId,
          timestamp: log.timestamp,
          gameType: log.gameMode,
          tableId: log.tableId,
          gameState: {},
          reasoning: log.reasoning,
          action: log.action,
          result: log.result,
          bankrollChange: log.bankrollChange,
        },
      });
    }
  }

  /** Broadcast full state snapshot (for new WS connections) */
  broadcastFullState(): void {
    const snapshot = this.state.getStateSnapshot();
    this.wsServer.broadcast({
      type: 'game_state_update',
      data: {
        tableId: '__global__',
        state: {
          gameType: 'snapshot',
          agents: snapshot.agents,
          recentLogs: snapshot.recentLogs,
        },
      },
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
