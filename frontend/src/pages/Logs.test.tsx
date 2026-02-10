import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import Logs, {
  filterLogEntries,
  formatTimestamp,
  formatBankrollChange,
  getUniqueAgentIds,
} from './Logs';

import * as simModule from '../hooks/useLiveSimulation';

const SEED_ENTRIES: simModule.AgentLogEntry[] = [
  { id: 'sim-1', agentId: 'blackjack-agent-1', agentName: 'CardShark AI', timestamp: Date.now() - 5000, gameType: 'blackjack', tableId: 'bj-1', reasoning: 'Dealer shows 9, hand totals 16. Hit.', action: 'hit', result: 'win', bankrollChange: 200, bankrollAfter: 5200 },
  { id: 'sim-2', agentId: 'dice-agent-1', agentName: 'RiskBot', timestamp: Date.now() - 4000, gameType: 'dice', tableId: 'dice-1', reasoning: 'Target 65 over. 35% chance, 2.86x payout.', action: 'bet 150 over 65', result: 'win', bankrollChange: 279, bankrollAfter: 5279 },
  { id: 'sim-3', agentId: 'slots-agent-2', agentName: 'EdgeRunner', timestamp: Date.now() - 3000, gameType: 'slots', tableId: 'slots-1', reasoning: 'Spin: [cherry, cherry, diamond]', action: 'spin (bet 50)', result: 'win', bankrollChange: 50, bankrollAfter: 5050 },
  { id: 'sim-4', agentId: 'roulette-agent-1', agentName: 'SpinLogic', timestamp: Date.now() - 2000, gameType: 'roulette', tableId: 'roulette-1', reasoning: 'Bet color: red. Result: 14 (red). Win!', action: 'color red (bet 100)', result: 'win', bankrollChange: 100, bankrollAfter: 5100 },
  { id: 'sim-5', agentId: 'poker-agent-3', agentName: 'PotOdds AI', timestamp: Date.now() - 1000, gameType: 'poker', tableId: 'poker-1', reasoning: 'Folded pre-flop with weak hand', action: 'fold', result: 'lose', bankrollChange: -50, bankrollAfter: 4950 },
  { id: 'sim-6', agentId: 'blackjack-agent-2', agentName: 'CoolCalc', timestamp: Date.now() - 500, gameType: 'blackjack', tableId: 'bj-3', reasoning: 'Score 20, dealer shows 6. Stand.', action: 'stand', result: 'win', bankrollChange: 500, bankrollAfter: 5500 },
  { id: 'sim-7', agentId: 'dice-agent-3', agentName: 'QuantumPlay', timestamp: Date.now() - 300, gameType: 'dice', tableId: 'dice-2', reasoning: 'Conservative: target 50 over. Even odds.', action: 'bet 200 over 50', result: 'lose', bankrollChange: -200, bankrollAfter: 4800 },
  { id: 'sim-8', agentId: 'poker-agent-1', agentName: 'BluffNet', timestamp: Date.now() - 100, gameType: 'poker', tableId: 'poker-2', reasoning: 'Won pot of 1200 with strong hand', action: 'raise', result: 'win', bankrollChange: 800, bankrollAfter: 5800 },
];

beforeEach(() => {
  vi.spyOn(simModule, 'getAgentLogEntries').mockReturnValue(SEED_ENTRIES);
  vi.spyOn(simModule, 'subscribeAgentLog').mockReturnValue(() => {});
});

function renderLogsPage(route = '/logs') {
  render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path="/logs" element={<Logs />} />
        <Route path="/logs/:agentId" element={<Logs />} />
      </Routes>
    </MemoryRouter>,
  );
}

// Requirement 5.1 — Real-time log display

describe('Logs Page — page structure (Req 5.1)', () => {
  it('renders the page-logs container', () => {
    renderLogsPage();
    expect(screen.getByTestId('page-logs')).toBeInTheDocument();
  });

  it('displays the Agent Logs title on /logs', () => {
    renderLogsPage();
    expect(screen.getByText('Agent Logs')).toBeInTheDocument();
  });

  it('displays the subtitle', () => {
    renderLogsPage();
    expect(
      screen.getByText('Real-time AI agent decisions across all game modes'),
    ).toBeInTheDocument();
  });

  it('renders the log feed container', () => {
    renderLogsPage();
    expect(screen.getByTestId('logs-feed')).toBeInTheDocument();
  });

  it('renders multiple log entries', () => {
    renderLogsPage();
    const feed = screen.getByTestId('logs-feed');
    const entries = within(feed).getAllByTestId(/^log-entry-/);
    expect(entries.length).toBeGreaterThanOrEqual(6);
  });

  it('shows stats bar with totals', () => {
    renderLogsPage();
    expect(screen.getByTestId('logs-stats')).toBeInTheDocument();
  });
});

// Requirement 5.2 — Decision display: timestamp, reasoning, action

describe('Logs Page — decision entry display (Req 5.2)', () => {
  it('displays timestamp for each log entry', () => {
    renderLogsPage();
    const timestamps = screen.getAllByTestId('log-timestamp');
    expect(timestamps.length).toBeGreaterThan(0);
    timestamps.forEach((ts) => {
      expect(ts.textContent).toMatch(/\d{2}:\d{2}:\d{2}/);
    });
  });

  it('displays agent name for each log entry', () => {
    renderLogsPage();
    const agentIds = screen.getAllByTestId('log-agent-id');
    expect(agentIds.length).toBeGreaterThan(0);
    agentIds.forEach((el) => {
      expect(el.textContent!.length).toBeGreaterThan(0);
    });
  });

  it('displays game type badge for each log entry', () => {
    renderLogsPage();
    const badges = screen.getAllByTestId('log-game-type');
    expect(badges.length).toBeGreaterThan(0);
    badges.forEach((badge) => {
      const text = badge.textContent!;
      expect(
        text.includes('Blackjack') || text.includes('Dice') ||
        text.includes('Slots') || text.includes('Roulette') || text.includes('Poker'),
      ).toBe(true);
    });
  });

  it('displays reasoning text for each log entry', () => {
    renderLogsPage();
    const reasonings = screen.getAllByTestId('log-reasoning');
    expect(reasonings.length).toBeGreaterThan(0);
    reasonings.forEach((r) => {
      expect(r.textContent!.length).toBeGreaterThan(5);
    });
  });

  it('displays action for each log entry', () => {
    renderLogsPage();
    const actions = screen.getAllByTestId('log-action');
    expect(actions.length).toBeGreaterThan(0);
    actions.forEach((a) => {
      expect(a.textContent!.length).toBeGreaterThan(0);
    });
  });
});

// Requirement 5.3 — Round completion: result, bankroll change

describe('Logs Page — round completion display (Req 5.3)', () => {
  it('shows round result section for completed rounds', () => {
    renderLogsPage();
    const results = screen.getAllByTestId('log-round-result');
    expect(results.length).toBeGreaterThan(0);
  });

  it('displays result badge', () => {
    renderLogsPage();
    const badges = screen.getAllByTestId('log-result-badge');
    expect(badges.length).toBeGreaterThan(0);
    badges.forEach((badge) => {
      expect(badge.textContent!.length).toBeGreaterThan(0);
    });
  });

  it('displays bankroll change for completed rounds', () => {
    renderLogsPage();
    const changes = screen.getAllByTestId('log-bankroll-change');
    expect(changes.length).toBeGreaterThan(0);
    changes.forEach((el) => {
      expect(el.textContent).toMatch(/^[+-]?\d/);
    });
  });
});

// Requirement 5.4 — Filtering by agent and game type

describe('Logs Page — filter controls (Req 5.4)', () => {
  it('renders filter controls', () => {
    renderLogsPage();
    expect(screen.getByTestId('logs-filters')).toBeInTheDocument();
  });

  it('renders agent filter dropdown', () => {
    renderLogsPage();
    const agentFilter = screen.getByTestId('filter-agent');
    expect(agentFilter).toBeInTheDocument();
    expect(agentFilter.tagName).toBe('SELECT');
  });

  it('renders game type filter dropdown', () => {
    renderLogsPage();
    const gameFilter = screen.getByTestId('filter-game-type');
    expect(gameFilter).toBeInTheDocument();
    expect(gameFilter.tagName).toBe('SELECT');
  });

  it('agent filter has "All Agents" option', () => {
    renderLogsPage();
    const agentFilter = screen.getByTestId('filter-agent') as HTMLSelectElement;
    const options = Array.from(agentFilter.options).map((o) => o.value);
    expect(options).toContain('all');
  });

  it('game type filter has all 5 game modes', () => {
    renderLogsPage();
    const gameFilter = screen.getByTestId('filter-game-type') as HTMLSelectElement;
    const options = Array.from(gameFilter.options).map((o) => o.value);
    expect(options).toContain('all');
    expect(options).toContain('blackjack');
    expect(options).toContain('dice');
    expect(options).toContain('slots');
    expect(options).toContain('roulette');
    expect(options).toContain('poker');
  });

  it('filters entries when game type filter is changed', async () => {
    renderLogsPage();
    const user = userEvent.setup();
    const gameFilter = screen.getByTestId('filter-game-type');

    await user.selectOptions(gameFilter, 'blackjack');

    const feed = screen.getByTestId('logs-feed');
    const badges = within(feed).getAllByTestId('log-game-type');
    badges.forEach((badge) => {
      expect(badge.textContent).toContain('Blackjack');
    });
  });

  it('filters entries when agent filter is changed', async () => {
    renderLogsPage();
    const user = userEvent.setup();
    const agentFilter = screen.getByTestId('filter-agent');

    const select = agentFilter as HTMLSelectElement;
    const firstAgent = Array.from(select.options).find(o => o.value !== 'all');
    if (firstAgent) {
      await user.selectOptions(agentFilter, firstAgent.value);
      const agentIds = screen.getAllByTestId('log-agent-id');
      expect(agentIds.length).toBeGreaterThan(0);
    }
  });
});

// /logs/:agentId route

describe('Logs Page — agent-specific route (/logs/:agentId)', () => {
  it('displays agent-specific title with name', () => {
    renderLogsPage('/logs/blackjack-agent-1');
    const title = screen.getByRole('heading', { level: 1 });
    expect(title.textContent).toBe('CardShark AI');
  });

  it('shows back link to all logs', () => {
    renderLogsPage('/logs/blackjack-agent-1');
    const backLink = screen.getByTestId('back-to-all-logs');
    expect(backLink).toBeInTheDocument();
    expect(backLink).toHaveAttribute('href', '/logs');
  });

  it('only shows entries for the specified agent', () => {
    renderLogsPage('/logs/blackjack-agent-1');
    const agentIds = screen.getAllByTestId('log-agent-id');
    agentIds.forEach((el) => {
      expect(el.textContent).toBe('CardShark AI');
    });
  });

  it('disables agent filter dropdown when on agent-specific route', () => {
    renderLogsPage('/logs/blackjack-agent-1');
    const agentFilter = screen.getByTestId('filter-agent') as HTMLSelectElement;
    expect(agentFilter.disabled).toBe(true);
  });
});

// Utility function unit tests

describe('filterLogEntries', () => {
  const entries = [
    { id: '1', agentId: 'a1', gameType: 'blackjack' as const },
    { id: '2', agentId: 'a2', gameType: 'dice' as const },
    { id: '3', agentId: 'a1', gameType: 'dice' as const },
  ] as any[];

  it('returns all entries when both filters are "all"', () => {
    expect(filterLogEntries(entries, 'all', 'all')).toHaveLength(3);
  });

  it('filters by agent', () => {
    const result = filterLogEntries(entries, 'a1', 'all');
    expect(result).toHaveLength(2);
    result.forEach((e) => expect(e.agentId).toBe('a1'));
  });

  it('filters by game type', () => {
    const result = filterLogEntries(entries, 'all', 'dice');
    expect(result).toHaveLength(2);
    result.forEach((e) => expect(e.gameType).toBe('dice'));
  });

  it('filters by both agent and game type', () => {
    const result = filterLogEntries(entries, 'a1', 'dice');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('3');
  });
});

describe('formatTimestamp', () => {
  it('formats a timestamp to HH:MM:SS', () => {
    const result = formatTimestamp(1700000000000);
    expect(result).toMatch(/\d{2}:\d{2}:\d{2}/);
  });
});

describe('formatBankrollChange', () => {
  it('formats positive change with + sign', () => {
    expect(formatBankrollChange(200)).toBe('+200');
  });

  it('formats negative change with - sign', () => {
    expect(formatBankrollChange(-100)).toBe('-100');
  });

  it('formats zero as "0"', () => {
    expect(formatBankrollChange(0)).toBe('0');
  });
});

describe('getUniqueAgentIds', () => {
  it('returns sorted unique agent IDs', () => {
    const entries = [
      { agentId: 'b' },
      { agentId: 'a' },
      { agentId: 'b' },
      { agentId: 'c' },
    ] as any[];
    expect(getUniqueAgentIds(entries)).toEqual(['a', 'b', 'c']);
  });

  it('returns empty array for empty input', () => {
    expect(getUniqueAgentIds([])).toEqual([]);
  });
});
