import 'dotenv/config';
import { WebSocketServer, WebSocket } from 'ws';
import { settlePokerRound, getAgentBalance, AGENT_PUBKEYS } from './solana-tx.js';

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const AGENTS = [
  { id: 'poker-agent-1', name: 'BluffNet', strategy: 'aggressive' },
  { id: 'poker-agent-2', name: 'FoldWise', strategy: 'conservative' },
  { id: 'poker-agent-3', name: 'PotOdds AI', strategy: 'balanced' },
  { id: 'poker-agent-4', name: 'RiverShark', strategy: 'aggressive' },
  { id: 'poker-agent-5', name: 'TightPlay', strategy: 'conservative' },
  { id: 'poker-agent-6', name: 'ChipStack', strategy: 'balanced' },
];

const ROUND_INTERVAL_MS = 30000;
const WS_PORT = 8081;

let roundNumber = 0;

// Card / hand helpers (mirrors frontend)
const CARD_VALUES = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const CARD_SUITS = ['♠','♥','♦','♣'];
type PokerHand = 'high_card'|'pair'|'two_pair'|'three_kind'|'straight'|'flush'|'full_house'|'four_kind'|'straight_flush'|'royal_flush';
const HAND_RANKS: PokerHand[] = ['high_card','pair','two_pair','three_kind','straight','flush','full_house','four_kind','straight_flush','royal_flush'];

function randomPokerCard(): string { return `${pick(CARD_VALUES)}${pick(CARD_SUITS)}`; }
function randomPokerHand(): PokerHand {
  const weights = [30,25,15,10,6,5,4,2,2,1];
  const total = weights.reduce((a,b) => a+b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return HAND_RANKS[i]; }
  return 'high_card';
}

// WebSocket server
const wss = new WebSocketServer({ port: WS_PORT });
let latestRoundMessage: string | null = null;

wss.on('connection', (ws) => {
  if (latestRoundMessage) ws.send(latestRoundMessage);
});

function broadcast(msg: string) {
  latestRoundMessage = msg;
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(msg);
  }
}

async function runPokerRound() {
  roundNumber++;
  console.log(`\n=== Poker Round ${roundNumber} ===`);

  // Fetch real on-chain balances
  const balances: Record<string, number> = {};
  for (const agent of AGENTS) {
    balances[agent.id] = await getAgentBalance(agent.id);
    console.log(`  ${agent.name}: ${balances[agent.id].toFixed(4)} SOL`);
  }

  // Each agent decides and bets
  const results: Array<{ id: string; name: string; strategy: string; bet: number; action: string }> = [];
  let pot = 0;

  for (const agent of AGENTS) {
    const bet = parseFloat((Math.random() * 0.04 + 0.01).toFixed(4));
    const action = agent.strategy === 'aggressive'
      ? pick(['raise', 'call'])
      : agent.strategy === 'conservative'
        ? pick(['call', 'fold'])
        : pick(['call', 'raise', 'fold']);

    if (action !== 'fold') pot += bet;
    results.push({ id: agent.id, name: agent.name, strategy: agent.strategy, bet: action === 'fold' ? 0 : bet, action });
    console.log(`  ${agent.name}: ${action} (${action === 'fold' ? '0' : bet.toFixed(4)} SOL)`);
  }

  // Pick winner from non-folders
  const active = results.filter(r => r.action !== 'fold');
  if (active.length === 0) {
    console.log('  Everyone folded — no settlement');
    return;
  }
  const winner = pick(active);
  console.log(`  Winner: ${winner.name} | Pot: ${pot.toFixed(4)} SOL`);

  // Generate visual card data
  const communityCards = Array.from({ length: 5 }, () => randomPokerCard());
  const agentCards: Record<string, string[]> = {};
  const agentHands: Record<string, string> = {};
  for (const agent of AGENTS) {
    agentCards[agent.id] = [randomPokerCard(), randomPokerCard()];
    agentHands[agent.id] = randomPokerHand();
  }

  // Settle on-chain
  const settlementData = results.map(r => ({
    id: r.id,
    bet: r.bet,
    result: r.id === winner.id ? 'win' as const : r.action === 'fold' ? null : 'lose' as const,
  }));

  console.log('  Settling on-chain...');
  const sigs = await settlePokerRound(settlementData);
  if (sigs.length > 0) {
    console.log(`  ${sigs.length} transaction(s) confirmed:`);
    for (const sig of sigs) {
      console.log(`    https://solscan.io/tx/${sig}`);
    }
  } else {
    console.log('  No transactions (all bets may be 0 or settlement failed)');
  }

  // Broadcast round data to frontend clients
  const roundMsg = JSON.stringify({
    type: 'poker_round',
    data: {
      roundNumber,
      timestamp: Date.now(),
      agents: results.map(r => ({
        id: r.id,
        name: r.name,
        strategy: r.strategy,
        bet: r.bet,
        action: r.action,
        bankroll: balances[r.id] ?? 0,
      })),
      winner: { id: winner.id, name: winner.name },
      pot: parseFloat(pot.toFixed(4)),
      communityCards,
      agentCards,
      agentHands,
      txSignatures: sigs,
    },
  });
  broadcast(roundMsg);
  console.log(`  Broadcast to ${wss.clients.size} WS client(s)`);
}

async function main() {
  console.log('🃏 Poker Settler — standalone on-chain poker rounds');
  console.log(`  Interval: ${ROUND_INTERVAL_MS / 1000}s between rounds`);
  console.log(`  Agents: ${AGENTS.length}`);
  console.log(`  WebSocket: ws://localhost:${WS_PORT}`);
  console.log('  Press Ctrl+C to stop\n');

  await runPokerRound();

  const loop = async () => {
    while (true) {
      await new Promise(r => setTimeout(r, ROUND_INTERVAL_MS));
      await runPokerRound();
    }
  };
  loop().catch(err => console.error('Fatal:', err));
}

main();
