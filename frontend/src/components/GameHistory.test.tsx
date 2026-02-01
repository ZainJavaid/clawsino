import { render, screen, within, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import GameHistory, {
  createMockRounds,
  truncateAddress,
  buildExplorerUrl,
  formatTimestamp,
  type GameRound,
} from './GameHistory';

// Helpers

function renderHistory(props: Partial<Parameters<typeof GameHistory>[0]> = {}) {
  return render(<GameHistory {...props} />);
}

function buildRounds(overrides: Partial<GameRound>[] = []): GameRound[] {
  const base = createMockRounds();
  if (overrides.length === 0) return base;
  return overrides.map((o, i) => ({ ...base[i % base.length], ...o }));
}

// Helper functions — truncateAddress

describe('truncateAddress', () => {
  it('truncates a long address to first 4 + last 4 chars', () => {
    const addr = '7xKpF2mNqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXy';
    expect(truncateAddress(addr)).toBe('7xKp…VwXy');
  });

  it('returns short addresses unchanged', () => {
    expect(truncateAddress('abcd1234')).toBe('abcd1234');
  });

  it('returns addresses of exactly 10 chars unchanged', () => {
    expect(truncateAddress('1234567890')).toBe('1234567890');
  });

  it('truncates addresses longer than 10 chars', () => {
    expect(truncateAddress('12345678901')).toBe('1234…8901');
  });
});

// Helper functions — buildExplorerUrl

describe('buildExplorerUrl', () => {
  it('builds correct Solana Explorer URL for devnet', () => {
    const sig = 'abc123';
    expect(buildExplorerUrl(sig)).toBe(
      'https://explorer.solana.com/tx/abc123?cluster=devnet',
    );
  });
});

// Helper functions — formatTimestamp

describe('formatTimestamp', () => {
  it('returns a non-empty string for a valid timestamp', () => {
    const result = formatTimestamp(1700000000000);
    expect(result.length).toBeGreaterThan(0);
  });

  it('includes year in the formatted output', () => {
    const result = formatTimestamp(1700000000000);
    expect(result).toMatch(/2023/);
  });
});

// Component rendering — basic

describe('GameHistory — basic rendering', () => {
  it('renders the game history container', () => {
    renderHistory();
    expect(screen.getByTestId('game-history')).toBeInTheDocument();
  });

  it('displays the Game History title', () => {
    renderHistory();
    expect(screen.getByText(/Game History/)).toBeInTheDocument();
  });

  it('displays the on-chain subtitle', () => {
    renderHistory();
    expect(screen.getByText(/On-chain verified game rounds/)).toBeInTheDocument();
  });

  it('renders the history table with mock data', () => {
    renderHistory();
    expect(screen.getByTestId('game-history-table')).toBeInTheDocument();
  });

  it('renders table headers', () => {
    renderHistory();
    const table = screen.getByTestId('game-history-table');
    expect(within(table).getByText('Round')).toBeInTheDocument();
    expect(within(table).getByText('Game')).toBeInTheDocument();
    expect(within(table).getByText('Player')).toBeInTheDocument();
    expect(within(table).getByText('Bet')).toBeInTheDocument();
    expect(within(table).getByText('Result')).toBeInTheDocument();
    expect(within(table).getByText('Payout')).toBeInTheDocument();
    expect(within(table).getByText('Time')).toBeInTheDocument();
    expect(within(table).getByText('Verify')).toBeInTheDocument();
  });
});

// Component rendering — round rows

describe('GameHistory — round rows', () => {
  const rounds: GameRound[] = [
    {
      roundId: 'round-abc-123',
      txSignature: 'tx-sig-abc-123-long-signature',
      gameType: 'blackjack',
      player: 'Player1LongAddressHere1234567890abcdef',
      betAmount: 500,
      result: 'blackjack',
      payout: 1250,
      timestamp: 1700000000000,
    },
  ];

  it('renders a row for each round', () => {
    renderHistory({ initialRounds: rounds });
    expect(screen.getByTestId('round-row-round-abc-123')).toBeInTheDocument();
  });

  it('displays truncated round ID', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-round-abc-123');
    const roundId = within(row).getByTestId('round-id');
    expect(roundId).toHaveTextContent('roun…-123');
  });

  it('displays game type badge', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-round-abc-123');
    const badge = within(row).getByTestId('game-type-badge');
    expect(badge).toHaveTextContent('Blackjack');
  });

  it('displays truncated player address', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-round-abc-123');
    const player = within(row).getByTestId('round-player');
    expect(player).toHaveTextContent('Play…cdef');
  });

  it('displays bet amount', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-round-abc-123');
    const bet = within(row).getByTestId('round-bet');
    expect(bet).toHaveTextContent('500');
  });

  it('displays result badge', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-round-abc-123');
    const result = within(row).getByTestId('round-result');
    expect(result).toHaveTextContent('Blackjack!');
  });

  it('displays payout with + prefix for positive payouts', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-round-abc-123');
    const payout = within(row).getByTestId('round-payout');
    expect(payout).toHaveTextContent('+1,250');
  });

  it('displays 0 for zero payouts', () => {
    const loseRounds: GameRound[] = [
      { ...rounds[0], roundId: 'lose-round', result: 'lose', payout: 0 },
    ];
    renderHistory({ initialRounds: loseRounds });
    const row = screen.getByTestId('round-row-lose-round');
    const payout = within(row).getByTestId('round-payout');
    expect(payout).toHaveTextContent('0');
  });

  it('displays timestamp', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-round-abc-123');
    const ts = within(row).getByTestId('round-timestamp');
    expect(ts.textContent!.length).toBeGreaterThan(0);
  });
});

// Verify links (Req 9.4)

describe('GameHistory — verify links (Req 9.4)', () => {
  const rounds: GameRound[] = [
    {
      roundId: 'verify-round-1',
      txSignature: 'my-tx-signature-123',
      gameType: 'dice',
      player: 'SomePlayerAddressLongEnoughToTruncate',
      betAmount: 100,
      result: 'win',
      payout: 200,
      timestamp: Date.now(),
    },
  ];

  it('renders a verify link for each round', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-verify-round-1');
    const link = within(row).getByTestId('verify-link');
    expect(link).toBeInTheDocument();
  });

  it('verify link points to Solana Explorer with correct tx signature', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-verify-round-1');
    const link = within(row).getByTestId('verify-link');
    expect(link).toHaveAttribute(
      'href',
      'https://explorer.solana.com/tx/my-tx-signature-123?cluster=devnet',
    );
  });

  it('verify link opens in a new tab', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-verify-round-1');
    const link = within(row).getByTestId('verify-link');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('verify link has descriptive text', () => {
    renderHistory({ initialRounds: rounds });
    const row = screen.getByTestId('round-row-verify-round-1');
    const link = within(row).getByTestId('verify-link');
    expect(link).toHaveTextContent('Verify');
  });
});

// Filtering (Req 9.4 — display data from blockchain)

describe('GameHistory — filtering', () => {
  const rounds: GameRound[] = [
    {
      roundId: 'bj-1',
      txSignature: 'tx-bj-1',
      gameType: 'blackjack',
      player: 'AgentAlphaLongAddressHere1234567890',
      betAmount: 100,
      result: 'win',
      payout: 200,
      timestamp: Date.now() - 1000,
    },
    {
      roundId: 'dice-1',
      txSignature: 'tx-dice-1',
      gameType: 'dice',
      player: 'AgentBetaLongAddressHere12345678901',
      betAmount: 200,
      result: 'lose',
      payout: 0,
      timestamp: Date.now() - 2000,
    },
    {
      roundId: 'bj-2',
      txSignature: 'tx-bj-2',
      gameType: 'blackjack',
      player: 'AgentBetaLongAddressHere12345678901',
      betAmount: 300,
      result: 'push',
      payout: 300,
      timestamp: Date.now() - 3000,
    },
  ];

  it('filters by game type when gameTypeFilter is provided', () => {
    renderHistory({ initialRounds: rounds, gameTypeFilter: 'blackjack', pageSize: 10 });
    const body = screen.getByTestId('game-history-body');
    const rows = within(body).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(screen.getByTestId('round-row-bj-1')).toBeInTheDocument();
    expect(screen.getByTestId('round-row-bj-2')).toBeInTheDocument();
    expect(screen.queryByTestId('round-row-dice-1')).not.toBeInTheDocument();
  });

  it('filters by agent when agentFilter is provided', () => {
    renderHistory({
      initialRounds: rounds,
      agentFilter: 'AgentBetaLongAddressHere12345678901',
      pageSize: 10,
    });
    const body = screen.getByTestId('game-history-body');
    const rows = within(body).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(screen.getByTestId('round-row-dice-1')).toBeInTheDocument();
    expect(screen.getByTestId('round-row-bj-2')).toBeInTheDocument();
    expect(screen.queryByTestId('round-row-bj-1')).not.toBeInTheDocument();
  });

  it('applies both filters simultaneously', () => {
    renderHistory({
      initialRounds: rounds,
      gameTypeFilter: 'blackjack',
      agentFilter: 'AgentBetaLongAddressHere12345678901',
      pageSize: 10,
    });
    const body = screen.getByTestId('game-history-body');
    const rows = within(body).getAllByRole('row');
    expect(rows).toHaveLength(1);
    expect(screen.getByTestId('round-row-bj-2')).toBeInTheDocument();
  });

  it('shows filter tags when filters are active', () => {
    renderHistory({ initialRounds: rounds, gameTypeFilter: 'dice' });
    expect(screen.getByTestId('filter-game-type')).toHaveTextContent('dice');
  });

  it('shows agent filter tag when agent filter is active', () => {
    renderHistory({
      initialRounds: rounds,
      agentFilter: 'AgentAlphaLongAddressHere1234567890',
    });
    expect(screen.getByTestId('filter-agent')).toBeInTheDocument();
  });

  it('shows empty state when no rounds match filters', () => {
    renderHistory({
      initialRounds: rounds,
      gameTypeFilter: 'dice',
      agentFilter: 'AgentAlphaLongAddressHere1234567890',
    });
    expect(screen.getByTestId('game-history-empty')).toBeInTheDocument();
  });
});

// Pagination / Load More

describe('GameHistory — pagination', () => {
  const rounds: GameRound[] = Array.from({ length: 8 }, (_, i) => ({
    roundId: `round-${i}`,
    txSignature: `tx-${i}`,
    gameType: (i % 2 === 0 ? 'blackjack' : 'dice') as GameRound['gameType'],
    player: `PlayerAddr${i}LongEnoughToTruncateHere`,
    betAmount: (i + 1) * 100,
    result: 'win' as const,
    payout: (i + 1) * 200,
    timestamp: Date.now() - i * 1000,
  }));

  it('shows only pageSize rounds initially', () => {
    renderHistory({ initialRounds: rounds, pageSize: 3 });
    const body = screen.getByTestId('game-history-body');
    const rows = within(body).getAllByRole('row');
    expect(rows).toHaveLength(3);
  });

  it('shows Load More button when there are more rounds', () => {
    renderHistory({ initialRounds: rounds, pageSize: 3 });
    const btn = screen.getByTestId('load-more-btn');
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveTextContent('5 remaining');
  });

  it('loads more rounds when Load More is clicked', () => {
    renderHistory({ initialRounds: rounds, pageSize: 3 });
    const btn = screen.getByTestId('load-more-btn');
    fireEvent.click(btn);
    const body = screen.getByTestId('game-history-body');
    const rows = within(body).getAllByRole('row');
    expect(rows).toHaveLength(6);
  });

  it('hides Load More button when all rounds are visible', () => {
    renderHistory({ initialRounds: rounds, pageSize: 3 });
    const btn = screen.getByTestId('load-more-btn');
    fireEvent.click(btn); // 6 visible
    fireEvent.click(screen.getByTestId('load-more-btn')); // 8 visible (all)
    expect(screen.queryByTestId('load-more-btn')).not.toBeInTheDocument();
  });

  it('does not show Load More when all rounds fit in one page', () => {
    renderHistory({ initialRounds: rounds, pageSize: 10 });
    expect(screen.queryByTestId('load-more-btn')).not.toBeInTheDocument();
  });
});

// Footer

describe('GameHistory — footer', () => {
  it('displays the count of visible vs total rounds', () => {
    const rounds = createMockRounds();
    renderHistory({ initialRounds: rounds, pageSize: 3 });
    const footer = screen.getByTestId('game-history-footer');
    expect(footer).toHaveTextContent('Showing 3 of 7 rounds');
  });

  it('displays blockchain source attribution', () => {
    renderHistory();
    const footer = screen.getByTestId('game-history-footer');
    expect(footer).toHaveTextContent('Solana blockchain');
  });
});

// Result badges — all variants

describe('GameHistory — result badges', () => {
  const makeRound = (result: GameRound['result']): GameRound => ({
    roundId: `result-${result}`,
    txSignature: `tx-${result}`,
    gameType: 'blackjack',
    player: 'SomePlayerAddressLongEnoughToTruncate',
    betAmount: 100,
    result,
    payout: result === 'lose' || result === 'bust' ? 0 : 100,
    timestamp: Date.now(),
  });

  it.each([
    ['win', 'Win'],
    ['lose', 'Lose'],
    ['push', 'Push'],
    ['blackjack', 'Blackjack!'],
    ['bust', 'Bust'],
  ] as const)('displays "%s" result as "%s"', (result, label) => {
    renderHistory({ initialRounds: [makeRound(result)] });
    const row = screen.getByTestId(`round-row-result-${result}`);
    const badge = within(row).getByTestId('round-result');
    expect(badge).toHaveTextContent(label);
  });
});

// Sorting — most recent first

describe('GameHistory — sorting', () => {
  it('displays rounds sorted by timestamp descending (most recent first)', () => {
    const rounds: GameRound[] = [
      {
        roundId: 'old-round',
        txSignature: 'tx-old',
        gameType: 'blackjack',
        player: 'PlayerOldAddressLongEnoughToTruncate',
        betAmount: 100,
        result: 'win',
        payout: 200,
        timestamp: 1000,
      },
      {
        roundId: 'new-round',
        txSignature: 'tx-new',
        gameType: 'dice',
        player: 'PlayerNewAddressLongEnoughToTruncate',
        betAmount: 200,
        result: 'lose',
        payout: 0,
        timestamp: 2000,
      },
    ];
    renderHistory({ initialRounds: rounds, pageSize: 10 });
    const body = screen.getByTestId('game-history-body');
    const rows = within(body).getAllByRole('row');
    // First row should be the newer round
    expect(within(rows[0]).getByTestId('round-id')).toHaveTextContent(
      truncateAddress('new-round'),
    );
  });
});

// Default mock data

describe('GameHistory — default mock data', () => {
  it('renders with default mock data when no initialRounds is provided', () => {
    renderHistory();
    expect(screen.getByTestId('game-history-table')).toBeInTheDocument();
    const body = screen.getByTestId('game-history-body');
    const rows = within(body).getAllByRole('row');
    // Default pageSize is 5, mock has 7 rounds
    expect(rows.length).toBe(5);
  });

  it('shows Load More for default mock data (7 rounds, pageSize 5)', () => {
    renderHistory();
    expect(screen.getByTestId('load-more-btn')).toBeInTheDocument();
    expect(screen.getByTestId('load-more-btn')).toHaveTextContent('2 remaining');
  });
});
