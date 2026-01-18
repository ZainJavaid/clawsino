/**
 * $CLAWSINO Agent Service — Server Entry Point
 *
 * Starts the WebSocket server and game loop with persistent AI agents
 * making decisions via OpenRouter LLM.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { OpenRouterClient } from './openrouter-client.js';
import { AgentStateManager } from './agent-state.js';
import { WSServer } from './ws-server.js';
import { GameLoop } from './game-loop.js';

// Load .env manually
try {
  const envPath = resolve(import.meta.dirname ?? '.', '../.env');
  const envContent = readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
} catch { /* .env not found, use existing env vars */ }

const WS_PORT = parseInt(process.env.WS_PORT ?? '8080', 10);
const API_KEY = process.env.OPENROUTER_API_KEY ?? '';
const CREDIT_LIMIT = parseFloat(process.env.OPENROUTER_CREDIT_LIMIT_USD ?? '5');
const ROUND_INTERVAL = parseInt(process.env.ROUND_INTERVAL_MS ?? '10000', 10);

async function main() {
  console.log('🎰 $CLAWSINO Agent Service');
  console.log(`   WebSocket port: ${WS_PORT}`);
  console.log(`   Credit limit: $${CREDIT_LIMIT}`);
  console.log(`   Round interval: ${ROUND_INTERVAL}ms`);
  console.log(`   API key: ${API_KEY ? '✓ configured' : '✗ missing'}`);

  const client = new OpenRouterClient({
    apiKey: API_KEY,
    model: 'openai/gpt-3.5-turbo',
    creditLimitUsd: CREDIT_LIMIT,
    minCallIntervalMs: 5000,
  });

  const agentState = new AgentStateManager();
  const wsServer = new WSServer(WS_PORT);

  await wsServer.start();
  console.log(`✅ WebSocket server listening on ws://localhost:${WS_PORT}`);

  // Log registered agents
  const allAgents = agentState.getAllAgents();
  console.log(`   Agents: ${allAgents.length} (${allAgents.map(a => a.name).join(', ')})`);

  const gameLoop = new GameLoop({
    agentState,
    wsServer,
    openRouterClient: client,
    roundIntervalMs: ROUND_INTERVAL,
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\n🛑 Shutting down...');
    gameLoop.stop();
    await wsServer.stop();
    console.log(`   Spent: $${client.getTotalSpentUsd().toFixed(4)}`);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await gameLoop.start();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
