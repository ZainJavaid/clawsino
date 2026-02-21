import { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction, LAMPORTS_PER_SOL } from '@solana/web3.js';
import bs58 from 'bs58';
import 'dotenv/config';

// Agent keypairs loaded from env
const AGENT_KEYS: Record<string, string> = {
  'poker-agent-1': process.env.POKER_AGENT_1_KEY ?? '',
  'poker-agent-2': process.env.POKER_AGENT_2_KEY ?? '',
  'poker-agent-3': process.env.POKER_AGENT_3_KEY ?? '',
  'poker-agent-4': process.env.POKER_AGENT_4_KEY ?? '',
  'poker-agent-5': process.env.POKER_AGENT_5_KEY ?? '',
  'poker-agent-6': process.env.POKER_AGENT_6_KEY ?? '',
};

const AGENT_PUBKEYS: Record<string, string> = {
  'poker-agent-1': '94TvKCLr9Jov1f5tMd1qdGoN5iGk7CpK5ZD5KkvDC66d',
  'poker-agent-2': 'CizDs33zP7efAJzxF5YCFbvge55Yjef5TytDHXRaNUxM',
  'poker-agent-3': 'ExiBMN3D28yUUDLb2Mai6SH2haYJyW4yfTR8EhJtDg3E',
  'poker-agent-4': '5gF4LAE45sQ1pTKFU96mxm3nY6EUi5knH6UJBdn3vWo',
  'poker-agent-5': '2wVAoMJh6VnMe1SPXPzPZfMugoRbUx5qVGyCXH4jJ41H',
  'poker-agent-6': 'BgpZgDy9ZKX2gQxpq4kdkbYeTYe3WDMi1ZrsMYdm2KT6',
};

const RPC_URL = process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com';
const connection = new Connection(RPC_URL, 'confirmed');

function getKeypair(agentId: string): Keypair | null {
  const key = AGENT_KEYS[agentId];
  if (!key || key === 'PASTE_KEY_HERE') return null;
  try {
    return Keypair.fromSecretKey(bs58.decode(key));
  } catch (e) {
    console.error(`[solana-tx] Failed to decode key for ${agentId}:`, e);
    return null;
  }
}

export async function transferSol(
  fromAgentId: string,
  toAgentId: string,
  amountSol: number,
): Promise<string | null> {
  if (amountSol <= 0) return null;
  const fromKeypair = getKeypair(fromAgentId);
  const toPubkey = AGENT_PUBKEYS[toAgentId];
  if (!fromKeypair || !toPubkey) {
    console.error(`[solana-tx] Missing keypair or pubkey: from=${fromAgentId} to=${toAgentId}`);
    return null;
  }
  const lamports = Math.round(amountSol * LAMPORTS_PER_SOL);
  if (lamports < 1) return null;
  try {
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: fromKeypair.publicKey,
        toPubkey: new PublicKey(toPubkey),
        lamports,
      }),
    );
    const sig = await sendAndConfirmTransaction(connection, tx, [fromKeypair], {
      commitment: 'confirmed',
      maxRetries: 3,
    });
    console.log(`[solana-tx] ${fromAgentId} -> ${toAgentId}: ${amountSol} SOL | tx: ${sig}`);
    return sig;
  } catch (e) {
    console.error(`[solana-tx] Transfer failed ${fromAgentId} -> ${toAgentId}:`, e);
    return null;
  }
}

export async function settlePokerRound(
  agents: Array<{ id: string; bet: number; result: 'win' | 'lose' | null }>,
): Promise<string[]> {
  const winner = agents.find(a => a.result === 'win');
  if (!winner) return [];
  const losers = agents.filter(a => a.result === 'lose' && a.bet > 0);
  const signatures: string[] = [];
  for (const loser of losers) {
    const sig = await transferSol(loser.id, winner.id, loser.bet);
    if (sig) signatures.push(sig);
    await new Promise(r => setTimeout(r, 500));
  }
  return signatures;
}

export async function getAgentBalance(agentId: string): Promise<number> {
  const pubkey = AGENT_PUBKEYS[agentId];
  if (!pubkey) return 0;
  try {
    const balance = await connection.getBalance(new PublicKey(pubkey));
    return balance / LAMPORTS_PER_SOL;
  } catch (e) {
    console.error(`[solana-tx] Balance check failed for ${agentId}:`, e);
    return 0;
  }
}

export { connection, AGENT_PUBKEYS };
