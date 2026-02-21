import { useState, useEffect } from 'react';
import type { BlackjackTableState, Card, RoundResult, BlackjackAgent } from '../components/BlackjackTable';
import type { DiceTableState, DiceAgent, DiceResult, DiceDirection } from '../components/DiceTable';
import type { SlotsTableState, SlotsAgent, SlotSymbol } from '../components/SlotsTable';
import type { RouletteTableState, RouletteAgent, RouletteBetType } from '../components/RouletteTable';
import type { PokerTableState, PokerAgent, PokerHand } from '../components/PokerTable';
import { isWin, calculateMultiplier } from '../components/DiceTable';
import { checkWin as checkSlotsWin } from '../components/SlotsTable';

// ============================================================================
// FIXED AGENT DEFINITIONS
// ============================================================================

type GameMode = 'blackjack' | 'dice' | 'slots' | 'roulette' | 'poker';

interface FixedAgentDef {
  id: string;
  name: string;
  strategy: 'aggressive' | 'conservative' | 'balanced';
}

const AGENT_DEFS: Record<GameMode, FixedAgentDef[]> = {
  blackjack: [
    { id: 'blackjack-agent-1', name: 'CardShark AI', strategy: 'aggressive' },
    { id: 'blackjack-agent-2', name: 'CoolCalc', strategy: 'conservative' },
    { id: 'blackjack-agent-3', name: 'NeonAce', strategy: 'balanced' },
    { id: 'blackjack-agent-4', name: 'DeckMaster', strategy: 'aggressive' },
    { id: 'blackjack-agent-5', name: 'SilentCount', strategy: 'conservative' },
    { id: 'blackjack-agent-6', name: 'AceHunter', strategy: 'balanced' },
  ],
  dice: [
    { id: 'dice-agent-1', name: 'RiskBot', strategy: 'aggressive' },
    { id: 'dice-agent-2', name: 'DeepBet', strategy: 'balanced' },
    { id: 'dice-agent-3', name: 'QuantumPlay', strategy: 'conservative' },
    { id: 'dice-agent-4', name: 'DiceKing', strategy: 'aggressive' },
    { id: 'dice-agent-5', name: 'OddsOracle', strategy: 'balanced' },
    { id: 'dice-agent-6', name: 'SafeRoll', strategy: 'conservative' },
  ],
  slots: [
    { id: 'slots-agent-1', name: 'BluffMaster', strategy: 'balanced' },
    { id: 'slots-agent-2', name: 'EdgeRunner', strategy: 'aggressive' },
    { id: 'slots-agent-3', name: 'LuckyByte', strategy: 'conservative' },
    { id: 'slots-agent-4', name: 'ReelGenius', strategy: 'balanced' },
    { id: 'slots-agent-5', name: 'JackpotAI', strategy: 'aggressive' },
    { id: 'slots-agent-6', name: 'SpinSafe', strategy: 'conservative' },
  ],
  roulette: [
    { id: 'roulette-agent-1', name: 'SpinLogic', strategy: 'balanced' },
    { id: 'roulette-agent-2', name: 'RedOrBlack', strategy: 'aggressive' },
    { id: 'roulette-agent-3', name: 'WheelMind', strategy: 'conservative' },
    { id: 'roulette-agent-4', name: 'ZeroHunter', strategy: 'balanced' },
    { id: 'roulette-agent-5', name: 'BetStorm', strategy: 'aggressive' },
    { id: 'roulette-agent-6', name: 'EvenOdds', strategy: 'conservative' },
  ],
  poker: [
    { id: 'poker-agent-1', name: 'BluffNet', strategy: 'aggressive' },
    { id: 'poker-agent-2', name: 'FoldWise', strategy: 'conservative' },
    { id: 'poker-agent-3', name: 'PotOdds AI', strategy: 'balanced' },
    { id: 'poker-agent-4', name: 'RiverShark', strategy: 'aggressive' },
    { id: 'poker-agent-5', name: 'TightPlay', strategy: 'conservative' },
    { id: 'poker-agent-6', name: 'ChipStack', strategy: 'balanced' },
  ],
};

// Mainnet poker room config
const MAINNET_TABLE = 'poker-1';
const MAINNET_INITIAL_SOL = 1.0;

const AGENT_WALLETS: Record<string, string> = {
  'poker-agent-1': '94Tv...66d',
  'poker-agent-2': 'CizD...UxM',
  'poker-agent-3': 'ExiB...3E',
  'poker-agent-4': '5gF4...vWo',
  'poker-agent-5': '2wVA...41H',
  'poker-agent-6': 'BgpZ...KT6',
};

const AGENT_WALLET_FULL: Record<string, string> = {
  'poker-agent-1': '94TvKCLr9Jov1f5tMd1qdGoN5iGk7CpK5ZD5KkvDC66d',
  'poker-agent-2': 'CizDs33zP7efAJzxF5YCFbvge55Yjef5TytDHXRaNUxM',
  'poker-agent-3': 'ExiBMN3D28yUUDLb2Mai6SH2haYJyW4yfTR8EhJtDg3E',
  'poker-agent-4': '5gF4LAE45sQ1pTKFU96mxm3nY6EUi5knH6UJBdn3vWo',
  'poker-agent-5': '2wVAoMJh6VnMe1SPXPzPZfMugoRbUx5qVGyCXH4jJ41H',
  'poker-agent-6': 'BgpZgDy9ZKX2gQxpq4kdkbYeTYe3WDMi1ZrsMYdm2KT6',
};

// ============================================================================
// BANKROLL STATE (per-agent, shared across rooms of same mode)
// ============================================================================

const INITIAL_BANKROLL = 2000;

interface AgentBankrollState {
  bankroll: number;
  totalGames: number;
  wins: number;
  losses: number;
}

const STORAGE_KEY = 'clawsino_bankroll';

function loadBankrollStore(): Record<string, AgentBankrollState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

function saveBankrollStore() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(bankrollStore)); } catch { /* ignore */ }
}

const bankrollStore: Record<string, AgentBankrollState> = loadBankrollStore();

function modeOf(agentId: string): string {
  return agentId.replace(/-agent-\d+$/, '');
}

function getBankroll(agentId: string): number {
  const isMainnetAgent = agentId.startsWith('poker-agent-');
  if (!bankrollStore[agentId]) {
    const initial = isMainnetAgent ? MAINNET_INITIAL_SOL : INITIAL_BANKROLL;
    bankrollStore[agentId] = { bankroll: initial, totalGames: 0, wins: 0, losses: 0 };
  }
  // Force poker agents to SOL scale — reset if they have old token values
  if (isMainnetAgent && bankrollStore[agentId].bankroll > 10) {
    bankrollStore[agentId].bankroll = MAINNET_INITIAL_SOL;
    saveBankrollStore();
  }
  return bankrollStore[agentId].bankroll;
}

function updateBankroll(agentId: string, change: number): number {
  const isMainnetAgent = agentId.startsWith('poker-agent-');
  const initial = isMainnetAgent ? MAINNET_INITIAL_SOL : INITIAL_BANKROLL;
  const minThreshold = isMainnetAgent ? 0.1 : 100;
  if (!bankrollStore[agentId]) {
    bankrollStore[agentId] = { bankroll: initial, totalGames: 0, wins: 0, losses: 0 };
  }
  const state = bankrollStore[agentId];
  state.bankroll = Math.max(0, state.bankroll + change);
  state.totalGames++;
  if (change > 0) state.wins++;
  else if (change < 0) state.losses++;
  if (state.bankroll < minThreshold) state.bankroll = initial;
  saveBankrollStore();
  return state.bankroll;
}

// ============================================================================
// AGENT ACTION LOG — persisted to localStorage
// ============================================================================

export interface AgentLogEntry {
  id: string;
  agentId: string;
  agentName: string;
  timestamp: number;
  gameType: GameMode;
  tableId: string;
  reasoning: string;
  action: string;
  result: string | null;
  bankrollChange: number | null;
  bankrollAfter: number | null;
}

const MAX_LOG_ENTRIES = 500;
const LOG_STORAGE_KEY = 'clawsino_agent_log';

function loadLogEntries(): AgentLogEntry[] {
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AgentLogEntry[];
  } catch { /* ignore */ }
  return [];
}

function saveLogEntries() {
  try { localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(agentLogEntries.slice(0, MAX_LOG_ENTRIES))); } catch { /* ignore */ }
}

const agentLogEntries: AgentLogEntry[] = loadLogEntries();
let logIdCounter = agentLogEntries.length;

type Listener = () => void;
const logListeners = new Set<Listener>();
function notifyLogChange() { logListeners.forEach(cb => cb()); }

export function subscribeAgentLog(cb: Listener): () => void {
  logListeners.add(cb);
  return () => { logListeners.delete(cb); };
}

export function getAgentLogEntries(): AgentLogEntry[] {
  return agentLogEntries;
}

export function clearAgentLog() {
  agentLogEntries.length = 0;
  logIdCounter = 0;
  try { localStorage.removeItem(LOG_STORAGE_KEY); } catch { /* ignore */ }
  notifyLogChange();
}

function addLogEntry(
  agentId: string, agentName: string, gameType: GameMode, tableId: string,
  reasoning: string, action: string, result: string | null, bankrollChange: number | null,
) {
  const bankrollAfter = getBankroll(agentId);
  agentLogEntries.unshift({
    id: `sim-${++logIdCounter}`, agentId, agentName, timestamp: Date.now(),
    gameType, tableId, reasoning, action, result, bankrollChange, bankrollAfter,
  });
  if (agentLogEntries.length > MAX_LOG_ENTRIES) agentLogEntries.length = MAX_LOG_ENTRIES;
  saveLogEntries();
  notifyLogChange();
}

// ============================================================================
// SESSION PERSISTENCE
// ============================================================================

const SESSION_PREFIX = 'clawsino_room_';

function saveRoomState<T extends { roundStatus?: string }>(tableId: string, state: T) {
  if (state.roundStatus && state.roundStatus !== 'completed') return;
  try { localStorage.setItem(SESSION_PREFIX + tableId, JSON.stringify(state)); } catch { /* ignore */ }
}

function loadRoomState<T>(tableId: string): T | null {
  try {
    const raw = localStorage.getItem(SESSION_PREFIX + tableId);
    if (raw) return JSON.parse(raw) as T;
  } catch { /* ignore */ }
  return null;
}

function refreshBankrolls<T extends { agents: Array<{ id: string; bankroll: number }> }>(state: T): T {
  return { ...state, agents: state.agents.map(a => ({ ...a, bankroll: getBankroll(a.id) })) };
}

// ============================================================================
// WebSocket (shared singleton — kept for agent-service integration)
// ============================================================================

const WS_URL = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8080';

interface WSEvent { type: string; data: unknown }

let sharedWs: WebSocket | null = null;
let wsListeners = new Set<(event: WSEvent) => void>();
let wsConnectAttempts = 0;

function getSharedWs(): WebSocket | null {
  if (sharedWs && sharedWs.readyState === WebSocket.OPEN) return sharedWs;
  if (sharedWs && sharedWs.readyState === WebSocket.CONNECTING) return sharedWs;
  if (wsConnectAttempts > 3) return null;
  try {
    wsConnectAttempts++;
    sharedWs = new WebSocket(WS_URL);
    sharedWs.onmessage = (event) => {
      try { wsListeners.forEach(cb => cb(JSON.parse(event.data as string))); } catch { /* ignore */ }
    };
    sharedWs.onopen = () => { wsConnectAttempts = 0; };
    sharedWs.onclose = () => { sharedWs = null; setTimeout(() => getSharedWs(), 5000); };
    sharedWs.onerror = () => {};
    return sharedWs;
  } catch { return null; }
}

function subscribeWs(cb: (event: WSEvent) => void): () => void {
  wsListeners.add(cb);
  getSharedWs();
  return () => { wsListeners.delete(cb); };
}

// ============================================================================
// Poker-settler WebSocket (mainnet poker room — port 8081)
// ============================================================================

const POKER_WS_URL = import.meta.env.VITE_POKER_WS_URL ?? 'ws://localhost:8081';

let pokerWs: WebSocket | null = null;
let pokerWsAttempts = 0;
let pokerWsFallback = false;
type PokerRoundHandler = (data: any) => void;
let pokerRoundHandler: PokerRoundHandler | null = null;

function connectPokerWs() {
  if (pokerWsFallback) return;
  if (pokerWs && (pokerWs.readyState === WebSocket.OPEN || pokerWs.readyState === WebSocket.CONNECTING)) return;
  if (pokerWsAttempts >= 3) { pokerWsFallback = true; return; }
  try {
    pokerWsAttempts++;
    pokerWs = new WebSocket(POKER_WS_URL);
    pokerWs.onopen = () => { pokerWsAttempts = 0; };
    pokerWs.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string);
        if (msg.type === 'poker_round' && pokerRoundHandler) pokerRoundHandler(msg.data);
      } catch { /* ignore */ }
    };
    pokerWs.onclose = () => { pokerWs = null; setTimeout(connectPokerWs, 5000); };
    pokerWs.onerror = () => {};
  } catch { /* ignore */ }
}

// ============================================================================
// Random helpers
// ============================================================================

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const VALUES = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const SUITS: Card['suit'][] = ['spades','hearts','diamonds','clubs'];
const BJ_ACTIONS = ['hit','stand','double down'];

function randomCard(): Card { return { value: pick(VALUES), suit: pick(SUITS) }; }

function scoreHand(cards: Card[]): number {
  let total = 0, aces = 0;
  for (const c of cards) {
    if (c.value === 'A') { aces++; total += 11; }
    else if (['K','Q','J'].includes(c.value)) total += 10;
    else total += parseInt(c.value);
  }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function determineResult(playerScore: number, dealerScore: number): RoundResult {
  if (playerScore > 21) return 'bust';
  if (dealerScore > 21) return 'win';
  if (playerScore > dealerScore) return 'win';
  if (playerScore < dealerScore) return 'lose';
  return 'push';
}

const SLOT_SYMBOLS: SlotSymbol[] = ['cherry', 'lemon', 'bell', 'diamond', 'seven', 'star'];

const RED_NUMBERS = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
function getRouletteColor(n: number): 'red' | 'black' | 'green' {
  if (n === 0) return 'green';
  return RED_NUMBERS.includes(n) ? 'red' : 'black';
}
function checkRouletteBet(betType: RouletteBetType, betValue: string, result: number): boolean {
  const color = getRouletteColor(result);
  if (betType === 'red') return color === 'red';
  if (betType === 'black') return color === 'black';
  if (betType === 'odd') return result > 0 && result % 2 === 1;
  if (betType === 'even') return result > 0 && result % 2 === 0;
  if (betType === 'number') return result === parseInt(betValue);
  return false;
}
function getRouletteMultiplier(betType: RouletteBetType): number {
  return betType === 'number' ? 35 : 2;
}

const CARD_VALUES_P = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const CARD_SUITS_P = ['♠','♥','♦','♣'];
const HAND_RANK: PokerHand[] = ['high_card','pair','two_pair','three_kind','straight','flush','full_house','four_kind','straight_flush','royal_flush'];
function randomPokerCard(): string { return `${pick(CARD_VALUES_P)}${pick(CARD_SUITS_P)}`; }
function randomPokerHand(): PokerHand {
  const weights = [30,25,15,10,6,5,4,2,2,1];
  const total = weights.reduce((a,b) => a+b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return HAND_RANK[i]; }
  return 'high_card';
}

function betForStrategy(strategy: 'aggressive' | 'conservative' | 'balanced', min: number, max: number): number {
  if (strategy === 'aggressive') return rand(Math.round(max * 0.4), max);
  if (strategy === 'conservative') return rand(min, Math.round(max * 0.3));
  return rand(Math.round(max * 0.2), Math.round(max * 0.6));
}

// ============================================================================
// PREDICTION VOTING STATE
// ============================================================================

// Mode-level round IDs — all 6 rooms of a mode share the same modeRoundId
const modeRoundIds: Record<GameMode, number> = {
  blackjack: 0, dice: 0, slots: 0, roulette: 0, poker: 0,
};

export function getModeRoundId(mode: GameMode): number {
  return modeRoundIds[mode];
}

export function getNextModeRoundId(mode: GameMode): number {
  return ++modeRoundIds[mode];
}

// User's votes: mode → { roundId, agentId, tableId }
const userVotes: Record<GameMode, { roundId: number; agentId: string; tableId: string } | null> = {
  blackjack: null, dice: null, slots: null, roulette: null, poker: null,
};

// Simulated vote counts per room: tableId → Record<agentId, count>
const voteDistributions: Map<string, Record<string, number>> = new Map();

// Prediction score — per-wallet, stored in localStorage
const SCORE_PREFIX = 'clawsino_score_';
let activeWalletKey: string | null = null;

export function setActiveWallet(publicKey: string | null) {
  activeWalletKey = publicKey;
  notifyScoreChange();
}

export function getPredictionScore(walletKey?: string | null): number {
  const key = walletKey ?? activeWalletKey;
  if (!key) return 0;
  try {
    return parseInt(localStorage.getItem(SCORE_PREFIX + key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function incrementPredictionScore(): number {
  if (!activeWalletKey) return 0;
  const score = getPredictionScore(activeWalletKey) + 1;
  try { localStorage.setItem(SCORE_PREFIX + activeWalletKey, String(score)); } catch { /* noop */ }
  notifyScoreChange();
  return score;
}

// Score pub/sub
const scoreListeners = new Set<Listener>();

export function subscribeScore(cb: Listener): () => void {
  scoreListeners.add(cb);
  return () => { scoreListeners.delete(cb); };
}

function notifyScoreChange() {
  scoreListeners.forEach(cb => cb());
}

// Voting listeners (for useVoting re-renders)
const votingListeners = new Set<Listener>();

function notifyVotingChange() {
  votingListeners.forEach(cb => cb());
}

function subscribeVoting(cb: Listener): () => void {
  votingListeners.add(cb);
  return () => { votingListeners.delete(cb); };
}

// Cast a vote — one per mode per roundId
export function castVote(mode: GameMode, agentId: string, roundId: number, tableId: string): boolean {
  const existing = userVotes[mode];
  if (existing && existing.roundId === roundId) return false; // already voted
  userVotes[mode] = { roundId, agentId, tableId };
  // Add user vote to distribution for all rooms of this mode
  const prefix = TABLE_IDS.find(t => t.mode === mode)?.prefix;
  if (prefix) {
    for (let i = 1; i <= 6; i++) {
      const tid = `${prefix}-${i}`;
      const dist = voteDistributions.get(tid);
      if (dist && agentId in dist) {
        dist[agentId] = (dist[agentId] || 0) + 1;
      }
    }
  }
  notifyVotingChange();
  return true;
}

// Resolve vote after round completes — only from the table the user voted on
export function resolveVote(mode: GameMode, roundId: number, tableId: string, agents: Array<{ id: string; result: string | null }>) {
  const vote = userVotes[mode];
  if (!vote || vote.roundId !== roundId || vote.tableId !== tableId) return;
  // Clear vote immediately to prevent duplicate resolution
  userVotes[mode] = null;
  const votedAgent = agents.find(a => a.id === vote.agentId);
  if (votedAgent && (votedAgent.result === 'win' || votedAgent.result === 'blackjack')) {
    incrementPredictionScore();
  }
}

// Get user vote for a mode
export function getUserVote(mode: GameMode): { roundId: number; agentId: string } | null {
  return userVotes[mode];
}

// Reset vote for a mode (called when new round starts)
export function resetModeVote(mode: GameMode) {
  userVotes[mode] = null;
}

// Generate initial equal vote distribution for a table (33/33/33)
export function generateSimulatedVotes(tableId: string, agents: Array<{ id: string }>) {
  const dist: Record<string, number> = {};
  for (const a of agents) {
    dist[a.id] = 1; // equal weight — each starts at 1 so percentages are 33/33/33
  }
  voteDistributions.set(tableId, dist);
}

// Get vote distribution for a table
export function getVoteDistribution(tableId: string): Record<string, number> {
  return voteDistributions.get(tableId) ?? {};
}

// Export AGENT_DEFS for use in components
export { AGENT_DEFS, MAINNET_TABLE, AGENT_WALLETS, AGENT_WALLET_FULL, MAINNET_INITIAL_SOL };
export type { GameMode };

// ============================================================================
// HOOKS — Prediction voting
// ============================================================================

export function usePredictionScore(walletPublicKey?: string | null): number {
  const [score, setScore] = useState(() => getPredictionScore(walletPublicKey));
  useEffect(() => {
    setActiveWallet(walletPublicKey ?? null);
    setScore(getPredictionScore(walletPublicKey));
    return subscribeScore(() => setScore(getPredictionScore(walletPublicKey)));
  }, [walletPublicKey]);
  return walletPublicKey ? score : 0;
}

interface VotingState {
  canVote: boolean;
  hasVoted: boolean;
  votedAgentId: string | null;
  distribution: Record<string, number>;
  vote: (agentId: string) => void;
}

export function useVoting(tableId: string, gameMode: GameMode, roundId: number, roundStatus: string): VotingState {
  const [, setTick] = useState(0);

  useEffect(() => {
    return subscribeVoting(() => setTick(t => t + 1));
  }, []);

  const existing = userVotes[gameMode];
  const hasVoted = existing !== null && existing.roundId === roundId;
  const isWaiting = roundStatus === 'waiting';
  const canVote = isWaiting && !hasVoted;
  const votedAgentId = hasVoted ? existing!.agentId : null;
  const distribution = voteDistributions.get(tableId) ?? {};

  const vote = (agentId: string) => {
    if (!canVote) return;
    castVote(gameMode, agentId, roundId, tableId);
  };

  return { canVote, hasVoted, votedAgentId, distribution, vote };
}

// ============================================================================
// GLOBAL SIMULATION ENGINE — runs ALL 30 rooms continuously
// ============================================================================

type AnyTableState = BlackjackTableState | DiceTableState | SlotsTableState | RouletteTableState | PokerTableState;

// State store: tableId → current state
const roomStates = new Map<string, AnyTableState>();

// Per-room listeners: tableId → set of callbacks
const roomListeners = new Map<string, Set<Listener>>();

function notifyRoom(tableId: string) {
  roomListeners.get(tableId)?.forEach(cb => cb());
}

function subscribeRoom(tableId: string, cb: Listener): () => void {
  if (!roomListeners.has(tableId)) roomListeners.set(tableId, new Set());
  roomListeners.get(tableId)!.add(cb);
  return () => { roomListeners.get(tableId)?.delete(cb); };
}

function setRoomState(tableId: string, state: AnyTableState) {
  roomStates.set(tableId, state);
  saveRoomState(tableId, state);
  notifyRoom(tableId);
}

// --- Round generators (produce completed states) ---

function generateBlackjackRound(tableId: string): BlackjackTableState {
  const defs = AGENT_DEFS.blackjack;
  const dealerCards = [randomCard(), randomCard()];
  const dealerScore = scoreHand(dealerCards);
  const dealerShowing = dealerCards[0].value;
  const agents: BlackjackAgent[] = defs.map(def => {
    const hand = [randomCard(), randomCard()];
    const initialScore = scoreHand(hand);
    let action = 'stand';
    let reasoning = '';

    if (initialScore >= 17) {
      action = 'stand';
      reasoning = `Hand is ${initialScore}. Dealer shows ${dealerShowing}. Strong hand — standing.`;
    } else if (initialScore <= 11) {
      action = def.strategy === 'aggressive' ? 'double down' : 'hit';
      hand.push(randomCard());
      reasoning = `Hand is ${initialScore}. Dealer shows ${dealerShowing}. Low total — ${action === 'double down' ? 'doubling down' : 'hitting'} for more.`;
    } else if (initialScore <= 16) {
      const dealerDangerous = ['7','8','9','10','J','Q','K','A'].includes(dealerShowing);
      if (dealerDangerous || def.strategy === 'aggressive') {
        action = 'hit';
        hand.push(randomCard());
        reasoning = `Hand is ${initialScore}, dealer shows ${dealerShowing}. Risky — hitting.`;
      } else {
        action = 'stand';
        reasoning = `Hand is ${initialScore}, dealer shows ${dealerShowing}. Dealer weak — standing.`;
      }
    } else {
      action = 'stand';
      reasoning = `Hand is ${initialScore}. Solid position — standing.`;
    }

    const score = scoreHand(hand);
    const result = determineResult(score, dealerScore);
    const bet = betForStrategy(def.strategy, 50, 2000);
    return { id: def.id, name: def.name, hand, score, bankroll: getBankroll(def.id), lastAction: action, result, bet, reasoning };
  });
  return { tableId, roundStatus: 'completed', dealerHand: dealerCards, dealerScore, agents };
}

function generateDiceRound(tableId: string): DiceTableState {
  const defs = AGENT_DEFS.dice;
  const resultNumber = rand(1, 100);
  const agents: DiceAgent[] = defs.map(def => {
    const target = def.strategy === 'aggressive' ? rand(60, 90) : def.strategy === 'conservative' ? rand(20, 50) : rand(30, 70);
    const direction: DiceDirection = Math.random() > 0.5 ? 'over' : 'under';
    const amount = betForStrategy(def.strategy, 50, 2000);
    const won = isWin(target, direction, resultNumber);
    const multiplier = calculateMultiplier(target, direction);
    const payout = won ? Math.round(amount * multiplier) : 0;
    return { id: def.id, name: def.name, bankroll: getBankroll(def.id), bet: { target, direction, amount }, result: (won ? 'win' : 'lose') as DiceResult, payout };
  });
  return { tableId, roundStatus: 'completed', resultNumber, agents };
}

function generateSlotsRound(tableId: string): SlotsTableState {
  const defs = AGENT_DEFS.slots;
  const agents: SlotsAgent[] = defs.map(def => {
    const reels: [SlotSymbol, SlotSymbol, SlotSymbol] = [pick(SLOT_SYMBOLS), pick(SLOT_SYMBOLS), pick(SLOT_SYMBOLS)];
    const { won, multiplier } = checkSlotsWin(reels);
    const bet = betForStrategy(def.strategy, 25, 500);
    return { id: def.id, name: def.name, bankroll: getBankroll(def.id), bet, result: won ? 'win' as const : 'lose' as const, payout: won ? bet * multiplier : 0, reels };
  });
  return { tableId, roundStatus: 'completed', agents };
}

function generateRouletteRound(tableId: string): RouletteTableState {
  const defs = AGENT_DEFS.roulette;
  const resultNumber = rand(0, 36);
  const resultColor = getRouletteColor(resultNumber);
  const betTypes: RouletteBetType[] = ['red', 'black', 'odd', 'even', 'number'];
  const agents: RouletteAgent[] = defs.map(def => {
    const betType = def.strategy === 'aggressive' ? 'number' as RouletteBetType : def.strategy === 'conservative' ? pick(['red', 'black'] as RouletteBetType[]) : pick(betTypes);
    const betValue = betType === 'number' ? String(rand(0, 36)) : betType;
    const bet = betForStrategy(def.strategy, 50, 1000);
    const won = checkRouletteBet(betType, betValue, resultNumber);
    const multiplier = getRouletteMultiplier(betType);
    return { id: def.id, name: def.name, bankroll: getBankroll(def.id), bet, betType, betValue, result: won ? 'win' as const : 'lose' as const, payout: won ? bet * multiplier : 0 };
  });
  return { tableId, roundStatus: 'completed', resultNumber, resultColor, agents };
}

function generatePokerRound(tableId: string): PokerTableState {
  const defs = AGENT_DEFS.poker;
  const isMainnet = tableId === MAINNET_TABLE;
  const communityCards = Array.from({ length: 5 }, () => randomPokerCard());
  const agentsRaw = defs.map(def => {
    const hand = randomPokerHand();
    const bet = isMainnet
      ? parseFloat((Math.random() * 0.04 + 0.01).toFixed(4))
      : betForStrategy(def.strategy, 50, 1000);
    const bankroll = isMainnet
      ? parseFloat(getBankroll(def.id).toFixed(4))
      : getBankroll(def.id);
    return { id: def.id, name: def.name, bankroll, bet, hand, cards: [randomPokerCard(), randomPokerCard()], result: null as 'win' | 'lose' | null, payout: null as number | null };
  });
  const pot = isMainnet
    ? parseFloat(agentsRaw.reduce((s, a) => s + a.bet, 0).toFixed(4))
    : agentsRaw.reduce((s, a) => s + a.bet, 0);
  const bestIdx = agentsRaw.reduce((best, a, i) => HAND_RANK.indexOf(a.hand) > HAND_RANK.indexOf(agentsRaw[best].hand) ? i : best, 0);
  const agents: PokerAgent[] = agentsRaw.map((a, i) => ({ ...a, result: i === bestIdx ? 'win' : 'lose', payout: i === bestIdx ? pot : 0 }));
  return { tableId, roundStatus: 'completed', communityCards, pot, agents };
}

// --- Table ID mapping ---
const TABLE_IDS: { mode: GameMode; prefix: string; count: number }[] = [
  { mode: 'blackjack', prefix: 'bj', count: 6 },
  { mode: 'dice', prefix: 'dice', count: 6 },
  { mode: 'slots', prefix: 'slots', count: 6 },
  { mode: 'roulette', prefix: 'roulette', count: 6 },
  { mode: 'poker', prefix: 'poker', count: 6 },
];

type RoundGenerator = (tableId: string) => AnyTableState;

const GENERATORS: Record<GameMode, RoundGenerator> = {
  blackjack: generateBlackjackRound,
  dice: generateDiceRound,
  slots: generateSlotsRound,
  roulette: generateRouletteRound,
  poker: generatePokerRound,
};

function getAgentsFromState(state: AnyTableState): Array<{ id: string; name: string; result: string | null; bet: number; payout?: number | null; [k: string]: unknown }> {
  return (state as any).agents ?? [];
}

function logAndSettleRound(mode: GameMode, tableId: string, state: AnyTableState) {
  const agents = getAgentsFromState(state);
  for (const a of agents) {
    let change = 0;
    let reasoning = '';
    let action = '';

    if (mode === 'blackjack') {
      const ba = a as any;
      change = ba.result === 'win' || ba.result === 'blackjack' ? ba.bet : ba.result === 'push' ? 0 : -ba.bet;
      reasoning = `Hand: ${ba.hand?.map((c: Card) => c.value + c.suit[0]).join(', ')} (${ba.score}) vs dealer ${(state as BlackjackTableState).dealerScore}. Action: ${ba.lastAction}.`;
      action = ba.lastAction ?? 'stand';
    } else if (mode === 'dice') {
      const da = a as any;
      change = da.result === 'win' ? (da.payout ?? 0) - da.bet.amount : -da.bet.amount;
      reasoning = `Bet ${da.bet.amount} ${da.bet.direction} ${da.bet.target}. Roll: ${(state as DiceTableState).resultNumber}.`;
      action = `bet ${da.bet.amount} ${da.bet.direction} ${da.bet.target}`;
    } else if (mode === 'slots') {
      const sa = a as any;
      change = sa.result === 'win' ? (sa.payout ?? 0) - sa.bet : -sa.bet;
      reasoning = `Spin: [${sa.reels?.join(', ')}]. Bet ${sa.bet}.`;
      action = `spin (bet ${sa.bet})`;
    } else if (mode === 'roulette') {
      const ra = a as any;
      change = ra.result === 'win' ? (ra.payout ?? 0) - ra.bet : -ra.bet;
      const rs = state as RouletteTableState;
      reasoning = `Bet ${ra.bet} on ${ra.betType === 'number' ? '#' + ra.betValue : ra.betType}. Result: ${rs.resultNumber} (${rs.resultColor}).`;
      action = `${ra.betType} ${ra.betValue} (bet ${ra.bet})`;
    } else if (mode === 'poker') {
      const pa = a as any;
      change = pa.result === 'win' ? (pa.payout ?? 0) - pa.bet : -pa.bet;
      reasoning = `Cards: ${pa.cards?.join(', ')}. Hand: ${pa.hand}. Pot: ${(state as PokerTableState).pot}.`;
      action = `bet ${pa.bet}`;
    }

    updateBankroll(a.id, change);
    addLogEntry(a.id, a.name, mode, tableId, reasoning, action, a.result, change);
  }
}

// --- Initialize and run all rooms ---

const roomTimers = new Map<string, ReturnType<typeof setTimeout>>();

const INTERMEDIATE_STATUS: Record<GameMode, string> = {
  blackjack: 'in_progress',
  dice: 'in_progress',
  slots: 'spinning',
  roulette: 'spinning',
  poker: 'dealing',
};

let roundCounter = 0;

function stripResults(state: AnyTableState): AnyTableState {
  const s = state as any;
  const cleanAgents = (s.agents ?? []).map((a: any) => ({ ...a, result: null, payout: null }));
  const clean: any = { ...s, agents: cleanAgents };
  // Hide roulette/dice result numbers during animation
  if ('resultNumber' in clean) clean.resultNumber = null;
  if ('resultColor' in clean) clean.resultColor = null;
  return clean as AnyTableState;
}

function runRoom(mode: GameMode, tableId: string) {
  const generate = GENERATORS[mode];

  // Use current modeRoundId — shared across all rooms of this mode
  const modeRoundId = getModeRoundId(mode);
  const roundId = ++roundCounter;

  // Generate simulated votes for this table
  const agentDefs = AGENT_DEFS[mode];
  generateSimulatedVotes(tableId, agentDefs);

  // 1) WAITING PHASE (10s) — previous round results still visible, status is 'waiting'
  const prevState = roomStates.get(tableId);
  const waitingState = prevState
    ? { ...prevState, roundStatus: 'waiting', roundId, modeRoundId } as unknown as AnyTableState
    : { tableId, roundStatus: 'waiting', roundId, modeRoundId, agents: agentDefs.map(d => ({ id: d.id, name: d.name, bankroll: getBankroll(d.id) })) } as unknown as AnyTableState;
  roomStates.set(tableId, waitingState);
  notifyRoom(tableId);

  // 2) After 10s waiting, start ACTIVE PHASE
  const isMultiStep = mode === 'blackjack' || mode === 'poker';
  const activePhaseMs = isMultiStep ? 20000 : 7000;

  roomTimers.set(tableId, setTimeout(() => {
    const nextState = generate(tableId);

    // Set intermediate (animating) state — strip results
    const stripped = stripResults(nextState);
    const animating = { ...stripped, roundStatus: INTERMEDIATE_STATUS[mode], roundId, modeRoundId } as unknown as AnyTableState;
    roomStates.set(tableId, animating);
    notifyRoom(tableId);

    if (isMultiStep) {
      // Multi-step: start with agents showing only initial deal (2 cards), no reasoning
      const finalAgents = (nextState as any).agents as Array<any>;
      const initialAgents = finalAgents.map((a: any) => ({
        ...a,
        hand: a.hand ? a.hand.slice(0, 2) : a.cards ? undefined : undefined, // BJ: first 2 cards only
        cards: a.cards ? a.cards.slice(0, 2) : undefined, // Poker: 2 hole cards
        score: a.hand ? scoreHand(a.hand.slice(0, 2)) : undefined,
        reasoning: '',
        lastAction: null,
        result: null,
        payout: null,
      }));

      // For blackjack: show dealer's first card only (face-down second)
      // For poker: start with no community cards
      const dealState: any = { ...nextState, roundStatus: INTERMEDIATE_STATUS[mode], roundId, modeRoundId, agents: initialAgents };
      if (mode === 'blackjack') {
        dealState.dealerHand = [(nextState as any).dealerHand[0]];
        dealState.dealerScore = scoreHand([(nextState as any).dealerHand[0]]);
      }
      if (mode === 'poker') {
        dealState.communityCards = [];
      }
      roomStates.set(tableId, dealState as unknown as AnyTableState);
      notifyRoom(tableId);

      const thinkingPhrases = [
        'Analyzing the situation...',
        'Weighing the odds...',
        'Calculating risk...',
        'Evaluating options...',
        'Running probabilities...',
        'Considering the play...',
      ];
      const stepDelay = 5000; // 5s per agent
      const revealDelay = 3000; // 3s for dealer reveal at end

      finalAgents.forEach((agent: any, idx: number) => {
        // Phase 1: Agent starts thinking (show thinking bubble)
        setTimeout(() => {
          const current = roomStates.get(tableId) as any;
          if (!current || current.roundId !== roundId) return;
          const updatedAgents = [...(current.agents ?? [])];
          updatedAgents[idx] = { ...updatedAgents[idx], reasoning: thinkingPhrases[idx % thinkingPhrases.length] };
          roomStates.set(tableId, { ...current, agents: updatedAgents } as unknown as AnyTableState);
          notifyRoom(tableId);
        }, idx * stepDelay + 500);

        // Phase 2: Agent reveals decision + cards update together
        setTimeout(() => {
          const current = roomStates.get(tableId) as any;
          if (!current || current.roundId !== roundId) return;
          const updatedAgents = [...(current.agents ?? [])];
          updatedAgents[idx] = {
            ...updatedAgents[idx],
            hand: agent.hand,
            cards: agent.cards,
            score: agent.score,
            reasoning: agent.reasoning ?? '',
            lastAction: agent.lastAction ?? (agent.bet ? `bet ${agent.bet}` : 'check'),
          };
          roomStates.set(tableId, { ...current, agents: updatedAgents } as unknown as AnyTableState);
          notifyRoom(tableId);
        }, idx * stepDelay + 3000);
      });

      // Dealer reveal (blackjack) or community card reveal (poker) — then results
      const totalAgentTime = finalAgents.length * stepDelay;
      if (mode === 'blackjack') {
        // Reveal dealer's full hand
        setTimeout(() => {
          const current = roomStates.get(tableId) as any;
          if (!current || current.roundId !== roundId) return;
          roomStates.set(tableId, {
            ...current,
            dealerHand: (nextState as any).dealerHand,
            dealerScore: (nextState as any).dealerScore,
          } as unknown as AnyTableState);
          notifyRoom(tableId);
        }, totalAgentTime + 1000);
      }
      if (mode === 'poker') {
        const allCommunity = (nextState as any).communityCards as string[];
        // Flop (3 cards) — after agents finish thinking
        setTimeout(() => {
          const current = roomStates.get(tableId) as any;
          if (!current || current.roundId !== roundId) return;
          roomStates.set(tableId, { ...current, communityCards: allCommunity.slice(0, 3) } as unknown as AnyTableState);
          notifyRoom(tableId);
        }, totalAgentTime + 500);
        // Turn (4th card)
        setTimeout(() => {
          const current = roomStates.get(tableId) as any;
          if (!current || current.roundId !== roundId) return;
          roomStates.set(tableId, { ...current, communityCards: allCommunity.slice(0, 4) } as unknown as AnyTableState);
          notifyRoom(tableId);
        }, totalAgentTime + 1500);
        // River (5th card)
        setTimeout(() => {
          const current = roomStates.get(tableId) as any;
          if (!current || current.roundId !== roundId) return;
          roomStates.set(tableId, { ...current, communityCards: allCommunity.slice(0, 5) } as unknown as AnyTableState);
          notifyRoom(tableId);
        }, totalAgentTime + 2500);
      }

      // Final: resolve round
      roomTimers.set(tableId, setTimeout(() => {
        const agents = getAgentsFromState(nextState);
        logAndSettleRound(mode, tableId, nextState);
        resolveVote(mode, modeRoundId, tableId, agents.map(a => ({ id: a.id, result: a.result })));
        for (const a of agents) {
          (a as any).bankroll = getBankroll(a.id);
        }
        const completed = { ...nextState, roundId, modeRoundId } as unknown as AnyTableState;
        setRoomState(tableId, completed);
        const currentModeRound = getModeRoundId(mode);
        if (currentModeRound === modeRoundId) {
          getNextModeRoundId(mode);
        }
        runRoom(mode, tableId);
      }, totalAgentTime + revealDelay));
    } else {
      // Simple active phase for dice/slots/roulette
      roomTimers.set(tableId, setTimeout(() => {
        const agents = getAgentsFromState(nextState);
        logAndSettleRound(mode, tableId, nextState);
        resolveVote(mode, modeRoundId, tableId, agents.map(a => ({ id: a.id, result: a.result })));
        for (const a of agents) {
          (a as any).bankroll = getBankroll(a.id);
        }
        const completed = { ...nextState, roundId, modeRoundId } as unknown as AnyTableState;
        setRoomState(tableId, completed);
        const currentModeRound = getModeRoundId(mode);
        if (currentModeRound === modeRoundId) {
          getNextModeRoundId(mode);
        }
        runRoom(mode, tableId);
      }, activePhaseMs));
    }
  }, 10000));
}

// Mainnet poker room — driven by poker-settler WS
function initMainnetPokerRoom() {
  const tableId = MAINNET_TABLE;
  const mode: GameMode = 'poker';
  const defs = AGENT_DEFS.poker;

  // Show saved state or a fresh completed state while waiting for WS
  const saved = loadRoomState<PokerTableState>(tableId);
  if (saved) {
    roomStates.set(tableId, refreshBankrolls(saved as any));
  } else {
    const fresh = generatePokerRound(tableId);
    roomStates.set(tableId, fresh);
  }

  function animateRound(data: any) {
    const existing = roomTimers.get(tableId);
    if (existing) clearTimeout(existing);

    const modeRoundId = getModeRoundId(mode);
    const roundId = ++roundCounter;

    generateSimulatedVotes(tableId, defs);

    // Build final PokerTableState from backend data
    const backendAgents = data.agents as Array<any>;
    const winnerId = data.winner?.id ?? null;
    const pot = data.pot as number;
    const communityCards = data.communityCards as string[];
    const agentCards = data.agentCards as Record<string, string[]>;
    const agentHands = data.agentHands as Record<string, string>;

    const finalAgents: PokerAgent[] = backendAgents.map((a: any) => ({
      id: a.id,
      name: a.name,
      bankroll: a.bankroll,
      bet: a.bet,
      hand: (agentHands[a.id] ?? 'high_card') as PokerHand,
      cards: agentCards[a.id] ?? [randomPokerCard(), randomPokerCard()],
      result: a.action === 'fold' ? null : (a.id === winnerId ? 'win' : 'lose') as 'win' | 'lose' | null,
      payout: a.id === winnerId ? pot : 0,
    }));

    const finalState: PokerTableState = { tableId, roundStatus: 'completed', communityCards, pot, agents: finalAgents };

    // 1) Waiting phase (10s)
    const prevState = roomStates.get(tableId);
    const waitingState = prevState
      ? { ...prevState, roundStatus: 'waiting', roundId, modeRoundId } as unknown as AnyTableState
      : { tableId, roundStatus: 'waiting', roundId, modeRoundId, agents: defs.map(d => ({ id: d.id, name: d.name, bankroll: getBankroll(d.id) })) } as unknown as AnyTableState;
    roomStates.set(tableId, waitingState);
    notifyRoom(tableId);

    // 2) After 10s — dealing phase with multi-step animation
    roomTimers.set(tableId, setTimeout(() => {
      const initialAgents = finalAgents.map(a => ({
        ...a, hand: 'high_card' as PokerHand, cards: a.cards.slice(0, 2), reasoning: '', lastAction: null as any, result: null as any, payout: null as any,
      }));
      const dealState: any = { ...finalState, roundStatus: 'dealing', roundId, modeRoundId, agents: initialAgents, communityCards: [] };
      roomStates.set(tableId, dealState as unknown as AnyTableState);
      notifyRoom(tableId);

      const thinkingPhrases = [
        'Analyzing the situation...', 'Weighing the odds...', 'Calculating risk...',
        'Evaluating options...', 'Running probabilities...', 'Considering the play...',
      ];
      const stepDelay = 2000;

      finalAgents.forEach((agent, idx) => {
        const ba = backendAgents.find((b: any) => b.id === agent.id);
        const action = ba?.action ?? 'call';

        // Thinking bubble
        setTimeout(() => {
          const current = roomStates.get(tableId) as any;
          if (!current || current.roundId !== roundId) return;
          const updatedAgents = [...(current.agents ?? [])];
          updatedAgents[idx] = { ...updatedAgents[idx], reasoning: thinkingPhrases[idx % thinkingPhrases.length] };
          roomStates.set(tableId, { ...current, agents: updatedAgents } as unknown as AnyTableState);
          notifyRoom(tableId);
        }, idx * stepDelay + 300);

        // Reveal decision (but NOT hand rank yet)
        setTimeout(() => {
          const current = roomStates.get(tableId) as any;
          if (!current || current.roundId !== roundId) return;
          const updatedAgents = [...(current.agents ?? [])];
          const reasoningText = action === 'fold'
            ? 'Fold'
            : `${action.charAt(0).toUpperCase() + action.slice(1)} — ${agent.bet.toFixed(4)} SOL`;
          updatedAgents[idx] = {
            ...updatedAgents[idx],
            cards: agent.cards,
            reasoning: reasoningText,
            lastAction: action,
          };
          roomStates.set(tableId, { ...current, agents: updatedAgents } as unknown as AnyTableState);
          notifyRoom(tableId);
        }, idx * stepDelay + 1500);
      });

      // Community cards: flop / turn / river
      const totalAgentTime = finalAgents.length * stepDelay;
      setTimeout(() => {
        const current = roomStates.get(tableId) as any;
        if (!current || current.roundId !== roundId) return;
        roomStates.set(tableId, { ...current, communityCards: communityCards.slice(0, 3) } as unknown as AnyTableState);
        notifyRoom(tableId);
      }, totalAgentTime + 500);
      setTimeout(() => {
        const current = roomStates.get(tableId) as any;
        if (!current || current.roundId !== roundId) return;
        roomStates.set(tableId, { ...current, communityCards: communityCards.slice(0, 4) } as unknown as AnyTableState);
        notifyRoom(tableId);
      }, totalAgentTime + 2000);
      setTimeout(() => {
        const current = roomStates.get(tableId) as any;
        if (!current || current.roundId !== roundId) return;
        roomStates.set(tableId, { ...current, communityCards: communityCards.slice(0, 5) } as unknown as AnyTableState);
        notifyRoom(tableId);
      }, totalAgentTime + 3500);

      // Final: resolve round with real hand ranks and results
      roomTimers.set(tableId, setTimeout(() => {
        resolveVote(mode, modeRoundId, tableId, finalAgents.map(a => ({ id: a.id, result: a.result })));
        const completedAgents = finalAgents.map(a => ({ ...a }));
        const completed = { ...finalState, roundId, modeRoundId, agents: completedAgents } as unknown as AnyTableState;
        setRoomState(tableId, completed);
        const currentModeRound = getModeRoundId(mode);
        if (currentModeRound === modeRoundId) getNextModeRoundId(mode);
      }, totalAgentTime + 5000));
    }, 10000));
  }

  // Register handler and connect
  pokerRoundHandler = (data: any) => {
    // If recent snapshot (within 30s), animate; otherwise show as completed
    const age = Date.now() - (data.timestamp ?? 0);
    if (age > 30000) {
      // Stale snapshot — just show completed
      const backendAgents = data.agents as Array<any>;
      const winnerId = data.winner?.id ?? null;
      const agents: PokerAgent[] = backendAgents.map((a: any) => ({
        id: a.id, name: a.name, bankroll: a.bankroll, bet: a.bet,
        hand: ((data.agentHands ?? {})[a.id] ?? 'high_card') as PokerHand,
        cards: ((data.agentCards ?? {})[a.id] ?? [randomPokerCard(), randomPokerCard()]),
        result: (a.id === winnerId ? 'win' : 'lose') as 'win' | 'lose',
        payout: a.id === winnerId ? data.pot : 0,
      }));
      setRoomState(tableId, { tableId, roundStatus: 'completed', communityCards: data.communityCards ?? [], pot: data.pot ?? 0, agents });
    } else {
      animateRound(data);
    }
  };
  connectPokerWs();

  // Fallback: if WS fails after 3 attempts, use local simulation
  setTimeout(() => {
    if (pokerWsFallback) {
      const delay = rand(300, 2000);
      roomTimers.set(tableId, setTimeout(() => runRoom(mode, tableId), delay));
    }
  }, 6000);
}

function initRoom(mode: GameMode, tableId: string) {
  // Mainnet poker room — use poker-settler WS instead of local sim
  if (mode === 'poker' && tableId === MAINNET_TABLE) {
    initMainnetPokerRoom();
    return;
  }

  // Always generate a fresh completed state with current bankrolls
  const saved = loadRoomState<AnyTableState>(tableId);
  if (saved) {
    const refreshed = refreshBankrolls(saved as any);
    roomStates.set(tableId, refreshed);
    // Re-save with updated bankrolls
    saveRoomState(tableId, refreshed);
  } else {
    const fresh = GENERATORS[mode](tableId);
    const agents = getAgentsFromState(fresh);
    for (const a of agents) {
      (a as any).bankroll = getBankroll(a.id);
    }
    roomStates.set(tableId, fresh);
    saveRoomState(tableId, fresh);
  }
  // Start first round quickly — stagger slightly so not all 30 fire at once
  const delay = rand(300, 2000);
  roomTimers.set(tableId, setTimeout(() => runRoom(mode, tableId), delay));
}

// Start all 30 rooms — deferred to next tick to avoid circular import issues
let engineStarted = false;
function ensureEngineStarted() {
  if (engineStarted) return;
  engineStarted = true;
  // Initialize modeRoundIds
  for (const { mode } of TABLE_IDS) {
    if (modeRoundIds[mode] === 0) {
      getNextModeRoundId(mode); // start at 1
    }
  }
  for (const { mode, prefix, count } of TABLE_IDS) {
    for (let i = 1; i <= count; i++) {
      initRoom(mode, `${prefix}-${i}`);
    }
  }
}

// Auto-start on next tick (browser only, not in test environment)
if (typeof window !== 'undefined' && !import.meta.env.VITEST) {
  setTimeout(ensureEngineStarted, 0);
}

// ============================================================================
// HOOKS — subscribe to global simulation state
// ============================================================================

export function useLiveBlackjack(tableId: string, initialState?: BlackjackTableState): BlackjackTableState {
  ensureEngineStarted();
  const [state, setState] = useState<BlackjackTableState>(
    () => initialState ?? (roomStates.get(tableId) as BlackjackTableState) ?? generateBlackjackRound(tableId),
  );
  useEffect(() => {
    if (initialState) return;
    // Sync immediately
    const current = roomStates.get(tableId) as BlackjackTableState | undefined;
    if (current) setState(current);
    return subscribeRoom(tableId, () => {
      const s = roomStates.get(tableId) as BlackjackTableState | undefined;
      if (s) setState(s);
    });
  }, [tableId, initialState]);
  return state;
}

export function useLiveDice(tableId: string, initialState?: DiceTableState): DiceTableState {
  ensureEngineStarted();
  const [state, setState] = useState<DiceTableState>(
    () => initialState ?? (roomStates.get(tableId) as DiceTableState) ?? generateDiceRound(tableId),
  );
  useEffect(() => {
    if (initialState) return;
    const current = roomStates.get(tableId) as DiceTableState | undefined;
    if (current) setState(current);
    return subscribeRoom(tableId, () => {
      const s = roomStates.get(tableId) as DiceTableState | undefined;
      if (s) setState(s);
    });
  }, [tableId, initialState]);
  return state;
}

export function useLiveSlots(tableId: string, initialState?: SlotsTableState): SlotsTableState {
  ensureEngineStarted();
  const [state, setState] = useState<SlotsTableState>(
    () => initialState ?? (roomStates.get(tableId) as SlotsTableState) ?? generateSlotsRound(tableId),
  );
  useEffect(() => {
    if (initialState) return;
    const current = roomStates.get(tableId) as SlotsTableState | undefined;
    if (current) setState(current);
    return subscribeRoom(tableId, () => {
      const s = roomStates.get(tableId) as SlotsTableState | undefined;
      if (s) setState(s);
    });
  }, [tableId, initialState]);
  return state;
}

export function useLiveRoulette(tableId: string, initialState?: RouletteTableState): RouletteTableState {
  ensureEngineStarted();
  const [state, setState] = useState<RouletteTableState>(
    () => initialState ?? (roomStates.get(tableId) as RouletteTableState) ?? generateRouletteRound(tableId),
  );
  useEffect(() => {
    if (initialState) return;
    const current = roomStates.get(tableId) as RouletteTableState | undefined;
    if (current) setState(current);
    return subscribeRoom(tableId, () => {
      const s = roomStates.get(tableId) as RouletteTableState | undefined;
      if (s) setState(s);
    });
  }, [tableId, initialState]);
  return state;
}

export function useLivePoker(tableId: string, initialState?: PokerTableState): PokerTableState {
  ensureEngineStarted();
  const [state, setState] = useState<PokerTableState>(
    () => initialState ?? (roomStates.get(tableId) as PokerTableState) ?? generatePokerRound(tableId),
  );
  useEffect(() => {
    if (initialState) return;
    const current = roomStates.get(tableId) as PokerTableState | undefined;
    if (current) setState(current);
    return subscribeRoom(tableId, () => {
      const s = roomStates.get(tableId) as PokerTableState | undefined;
      if (s) setState(s);
    });
  }, [tableId, initialState]);
  return state;
}

// ============================================================================
// useLiveLobby — Casino lobby agent counts
// ============================================================================

export function useLiveLobby() {
  const [agentCounts, setAgentCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    const counts: Record<string, number> = {};
    const modes = ['bj', 'dice', 'slots', 'roulette', 'poker'];
    for (const mode of modes) {
      for (let i = 1; i <= 6; i++) {
        counts[`${mode}-${i}`] = 6;
      }
    }
    setAgentCounts(counts);
  }, []);

  return agentCounts;
}
