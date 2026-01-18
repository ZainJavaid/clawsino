/**
 * Persistent Agent State Manager for $CLAWSINO.
 *
 * Each game mode has 3 fixed agents that persist across all rooms.
 * Agents share one bankroll that updates in real-time.
 */

export type GameMode = 'blackjack' | 'dice' | 'slots' | 'roulette' | 'poker';

export interface PersistentAgent {
  id: string;
  name: string;
  strategy: 'aggressive' | 'conservative' | 'balanced';
  bankroll: number;
  totalGamesPlayed: number;
  totalWins: number;
  totalLosses: number;
  profitLoss: number;
}

export interface AgentLogEntry {
  id: string;
  agentId: string;
  agentName: string;
  timestamp: number;
  gameMode: GameMode;
  tableId: string;
  reasoning: string;
  action: string;
  result: string | null;
  bankrollChange: number | null;
  bankrollAfter: number;
}

/** 3 agents per game mode, 5 modes = 15 agents total */
const AGENT_DEFS: Record<GameMode, Array<{ name: string; strategy: 'aggressive' | 'conservative' | 'balanced' }>> = {
  blackjack: [
    { name: 'CardShark AI', strategy: 'aggressive' },
    { name: 'CoolCalc', strategy: 'conservative' },
    { name: 'NeonAce', strategy: 'balanced' },
  ],
  dice: [
    { name: 'RiskBot', strategy: 'aggressive' },
    { name: 'DeepBet', strategy: 'balanced' },
    { name: 'QuantumPlay', strategy: 'conservative' },
  ],
  slots: [
    { name: 'BluffMaster', strategy: 'balanced' },
    { name: 'EdgeRunner', strategy: 'aggressive' },
    { name: 'LuckyByte', strategy: 'conservative' },
  ],
  roulette: [
    { name: 'SpinLogic', strategy: 'balanced' },
    { name: 'RedOrBlack', strategy: 'aggressive' },
    { name: 'WheelMind', strategy: 'conservative' },
  ],
  poker: [
    { name: 'BluffNet', strategy: 'aggressive' },
    { name: 'FoldWise', strategy: 'conservative' },
    { name: 'PotOdds AI', strategy: 'balanced' },
  ],
};

const INITIAL_BANKROLL = 5000;

/** 6 rooms per game mode */
export const ROOMS_PER_MODE = 6;

const ROOM_NAMES: Record<GameMode, string[]> = {
  blackjack: ['High Roller Suite', 'Velvet Room', 'Midnight Table', 'Platinum Lounge', 'Shadow Deck', 'Royal Flush'],
  dice: ['Fortune Pit', 'Golden Roll', 'Lucky Streak', 'Thunder Alley', 'Crimson Roll', 'Dice Palace'],
  slots: ['Neon Jackpot', 'Diamond Reels', 'Cherry Blitz', 'Cosmic Spin', 'Gold Rush', 'Mega Spin'],
  roulette: ['Monte Carlo', 'European Wheel', 'VIP Spin', 'French Quarter', 'Royal Wheel', 'Zero Zone'],
  poker: ["Texas Hold'em", 'High Stakes Room', "Beginner's Table", 'Shark Tank', 'Bluff City', 'All-In Arena'],
};

export function getRoomName(mode: GameMode, index: number): string {
  return ROOM_NAMES[mode][index] ?? `Room ${index + 1}`;
}

export function getRoomId(mode: GameMode, index: number): string {
  const prefix = mode === 'blackjack' ? 'bj' : mode;
  return `${prefix}-${index + 1}`;
}


/**
 * Manages persistent agent state across all game modes.
 * Singleton — one instance for the entire service.
 */
export class AgentStateManager {
  /** mode → agent[] */
  private agents: Map<GameMode, PersistentAgent[]> = new Map();
  /** All logs across all modes */
  private logs: AgentLogEntry[] = [];
  private logIdCounter = 0;

  constructor() {
    this.initializeAgents();
  }

  private initializeAgents(): void {
    for (const [mode, defs] of Object.entries(AGENT_DEFS) as [GameMode, typeof AGENT_DEFS[GameMode]][]) {
      const agents: PersistentAgent[] = defs.map((def, i) => ({
        id: `${mode}-agent-${i + 1}`,
        name: def.name,
        strategy: def.strategy,
        bankroll: INITIAL_BANKROLL,
        totalGamesPlayed: 0,
        totalWins: 0,
        totalLosses: 0,
        profitLoss: 0,
      }));
      this.agents.set(mode, agents);
    }
  }

  /** Get the 3 agents for a game mode */
  getAgents(mode: GameMode): PersistentAgent[] {
    return this.agents.get(mode) ?? [];
  }

  /** Get a specific agent */
  getAgent(mode: GameMode, agentId: string): PersistentAgent | undefined {
    return this.getAgents(mode).find(a => a.id === agentId);
  }

  /** Get all agents across all modes */
  getAllAgents(): PersistentAgent[] {
    const all: PersistentAgent[] = [];
    for (const agents of this.agents.values()) {
      all.push(...agents);
    }
    return all;
  }

  /** Update agent bankroll after a round result */
  updateBankroll(mode: GameMode, agentId: string, change: number): number {
    const agent = this.getAgent(mode, agentId);
    if (!agent) return 0;

    agent.bankroll = Math.max(0, agent.bankroll + change);
    agent.totalGamesPlayed++;
    agent.profitLoss += change;

    if (change > 0) agent.totalWins++;
    else if (change < 0) agent.totalLosses++;

    // Auto-refill if bankroll drops too low
    if (agent.bankroll < 100) {
      agent.bankroll = INITIAL_BANKROLL;
    }

    return agent.bankroll;
  }

  /** Add a log entry */
  addLog(entry: Omit<AgentLogEntry, 'id' | 'timestamp'>): AgentLogEntry {
    this.logIdCounter++;
    const log: AgentLogEntry = {
      ...entry,
      id: `log-${this.logIdCounter}`,
      timestamp: Date.now(),
    };
    this.logs.push(log);
    // Keep last 500 logs
    if (this.logs.length > 500) {
      this.logs = this.logs.slice(-500);
    }
    return log;
  }

  /** Get logs, optionally filtered */
  getLogs(filter?: { agentId?: string; gameMode?: GameMode }): AgentLogEntry[] {
    if (!filter) return [...this.logs];
    return this.logs.filter(l => {
      if (filter.agentId && l.agentId !== filter.agentId) return false;
      if (filter.gameMode && l.gameMode !== filter.gameMode) return false;
      return true;
    });
  }

  /** Get recent logs (last N) */
  getRecentLogs(count: number = 50): AgentLogEntry[] {
    return this.logs.slice(-count);
  }

  /** Get full state snapshot for WebSocket broadcast */
  getStateSnapshot(): {
    agents: Record<GameMode, PersistentAgent[]>;
    recentLogs: AgentLogEntry[];
  } {
    const agents: Record<string, PersistentAgent[]> = {};
    for (const [mode, agentList] of this.agents) {
      agents[mode] = agentList.map(a => ({ ...a }));
    }
    return {
      agents: agents as Record<GameMode, PersistentAgent[]>,
      recentLogs: this.getRecentLogs(50),
    };
  }
}
