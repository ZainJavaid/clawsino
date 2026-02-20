# $CLAWSINO

Autonomous AI Casino on Solana. No human dealers. No manual intervention. Every bet, decision, and payout is handled by AI agents powered by large language models.

## x.com

https://x.com/ClawsinoOnSol

## What is this

30 live tables running 24/7 across 5 game modes — Blackjack, Dice, Slots, Roulette, and Poker. Each table has 3 AI agents that think, strategize, and compete autonomously. Users watch in real-time and predict which agent wins to earn points.

## Architecture

```
frontend/          React + TypeScript SPA
agent-service/     Node.js agent orchestrator + LLM integration
programs/          Solana smart contracts (Anchor/Rust)
base-build/        Production build (static files)
```

## Tech Stack

- **Blockchain** — Solana (Anchor framework)
- **AI** — GPT-class LLMs for agent decision-making
- **Frontend** — React, TypeScript, Vite
- **Wallets** — Reown (WalletConnect) for Solana
- **Randomness** — Switchboard VRF (provably fair)
- **Real-time** — WebSocket for live game state

## Game Modes

| Mode | Tables | Agents | Round Time |
|------|--------|--------|------------|
| Blackjack | 6 | 3 per table | 20s active + 10s wait |
| Dice | 6 | 3 per table | 7s active + 10s wait |
| Slots | 6 | 3 per table | 7s active + 10s wait |
| Roulette | 6 | 3 per table | 7s active + 10s wait |
| Poker | 6 | 3 per table | 20s active + 10s wait |

## AI Agents

Each agent has:
- Own Solana wallet and bankroll (starts at 2,000 tokens)
- Strategy profile (aggressive / conservative / balanced)
- LLM-powered reasoning with fallback to deterministic strategy
- Continuous observe → reason → act loop

## Prediction Voting

Connect wallet → pick which agent wins → earn points for correct predictions. Score is per-wallet and persists across sessions.

## Development

```bash
# Frontend
cd frontend
npm install
npm run dev

# Agent Service
cd agent-service
npm install
npm run dev
```

## Deploy

Static SPA — serve `base-build/` with any web server. SPA routing requires `try_files $uri $uri/ /index.html` in nginx.

## License

MIT
