import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import DiceTable, {
  createMockState,
  calculateMultiplier,
  isWin,
  type DiceTableState,
  type DiceAgent,
} from './DiceTable';
import { WalletProvider } from '../providers/WalletProvider';
import { MockWalletAdapter } from '../lib/wallet-adapter';

// Helpers

const mockAdapter = new MockWalletAdapter();

function renderTable(
  tableId = 'dice-1',
  initialState?: DiceTableState,
) {
  return render(
    <WalletProvider adapter={mockAdapter}>
      <MemoryRouter>
        <DiceTable tableId={tableId} initialState={initialState} />
      </MemoryRouter>
    </WalletProvider>,
  );
}

function buildState(
  overrides: Partial<DiceTableState> = {},
): DiceTableState {
  return { ...createMockState('dice-test'), ...overrides };
}

// Table header & navigation

describe('DiceTable — header', () => {
  it('renders the dice table container', () => {
    renderTable();
    expect(screen.getByTestId('dice-table')).toBeInTheDocument();
  });

  it('displays the Dice Table title', () => {
    renderTable();
    expect(screen.getByText(/Dice Table/)).toBeInTheDocument();
  });

  it('displays the table ID', () => {
    renderTable('dice-42');
    expect(screen.getByTestId('table-id')).toHaveTextContent('dice-42');
  });

  it('renders a back-to-lobby link pointing to /casino', () => {
    renderTable();
    const backLink = screen.getByTestId('back-to-lobby');
    expect(backLink).toBeInTheDocument();
    expect(backLink).toHaveAttribute('href', '/casino');
  });
});

// Round status display (Req 4.1, 4.2)

describe('DiceTable — round status', () => {
  it('shows "Rolling..." for in_progress status', () => {
    renderTable('dice-1', buildState({ roundStatus: 'in_progress', resultNumber: null }));
    const badge = screen.getByTestId('round-status');
    expect(badge).toHaveTextContent('Rolling...');
  });

  it('shows "Waiting for bets" for waiting status', () => {
    renderTable('dice-1', buildState({ roundStatus: 'waiting', resultNumber: null }));
    const badge = screen.getByTestId('round-status');
    expect(badge).toHaveTextContent('Waiting for bets');
  });

  it('shows "Round completed" for completed status', () => {
    renderTable('dice-1', buildState({ roundStatus: 'completed' }));
    const badge = screen.getByTestId('round-status');
    expect(badge).toHaveTextContent('Round completed');
  });
});

// Dice result area (Req 4.1, 4.2)

describe('DiceTable — dice result area', () => {
  it('renders the dice result area', () => {
    renderTable();
    expect(screen.getByTestId('dice-result-area')).toBeInTheDocument();
  });

  it('shows waiting state when round is waiting', () => {
    renderTable('dice-1', buildState({ roundStatus: 'waiting', resultNumber: null }));
    expect(screen.getByTestId('dice-waiting')).toBeInTheDocument();
  });

  it('shows rolling animation when round is in progress', () => {
    renderTable('dice-1', buildState({ roundStatus: 'in_progress', resultNumber: null }));
    expect(screen.getByTestId('dice-rolling')).toBeInTheDocument();
  });

  it('displays the result number when round is completed', () => {
    renderTable('dice-1', buildState({ roundStatus: 'completed', resultNumber: 67 }));
    const resultEl = screen.getByTestId('dice-result-number');
    expect(resultEl).toHaveTextContent('67');
  });
});

// Agent panels (Req 4.1, 4.2, 4.3, 10.1)

describe('DiceTable — agent panels', () => {
  const agents: DiceAgent[] = [
    {
      id: 'a1',
      name: 'TestDiceBot',
      bankroll: 4000,
      bet: { target: 50, direction: 'over', amount: 500 },
      result: null,
      payout: null,
    },
  ];

  it('renders the players area', () => {
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    expect(screen.getByTestId('players-area')).toBeInTheDocument();
  });

  it('renders an agent panel for each agent', () => {
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    expect(screen.getByTestId('agent-panel-a1')).toBeInTheDocument();
  });

  it('displays agent name', () => {
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    const panel = screen.getByTestId('agent-panel-a1');
    expect(within(panel).getByRole('heading', { name: 'TestDiceBot' })).toBeInTheDocument();
  });

  it('displays agent bankroll (Req 10.1)', () => {
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    const bankroll = screen.getByTestId('bankroll-a1');
    expect(bankroll).toHaveTextContent('4,000');
  });

  it('displays agent target number', () => {
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    const target = screen.getByTestId('target-a1');
    expect(target).toHaveTextContent('50');
  });

  it('displays agent bet amount', () => {
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    const bet = screen.getByTestId('bet-a1');
    expect(bet).toHaveTextContent('500');
  });

  it('displays agent bet direction', () => {
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    const panel = screen.getByTestId('agent-panel-a1');
    const directions = within(panel).getAllByTestId('dice-direction');
    expect(directions[0]).toHaveTextContent('Over');
  });

  it('displays multiplier for the bet', () => {
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    const multiplier = screen.getByTestId('multiplier-a1');
    expect(multiplier).toHaveTextContent('2x');
  });
});

// Agent results (Req 4.2, 4.3)

describe('DiceTable — agent results', () => {
  it('displays win result badge when agent wins', () => {
    const agents: DiceAgent[] = [
      {
        id: 'a1',
        name: 'WinBot',
        bankroll: 5000,
        bet: { target: 50, direction: 'over', amount: 500 },
        result: 'win',
        payout: 1000,
      },
    ];
    renderTable('dice-1', buildState({ agents, roundStatus: 'completed', resultNumber: 75 }));
    const panel = screen.getByTestId('agent-panel-a1');
    const result = within(panel).getByTestId('agent-result');
    expect(result).toHaveTextContent('Win');
  });

  it('displays lose result badge when agent loses', () => {
    const agents: DiceAgent[] = [
      {
        id: 'a1',
        name: 'LoseBot',
        bankroll: 1000,
        bet: { target: 80, direction: 'over', amount: 300 },
        result: 'lose',
        payout: 0,
      },
    ];
    renderTable('dice-1', buildState({ agents, roundStatus: 'completed', resultNumber: 50 }));
    const panel = screen.getByTestId('agent-panel-a1');
    const result = within(panel).getByTestId('agent-result');
    expect(result).toHaveTextContent('Lose');
  });

  it('displays payout amount for winning agent', () => {
    const agents: DiceAgent[] = [
      {
        id: 'a1',
        name: 'WinBot',
        bankroll: 5000,
        bet: { target: 50, direction: 'over', amount: 500 },
        result: 'win',
        payout: 1000,
      },
    ];
    renderTable('dice-1', buildState({ agents, roundStatus: 'completed', resultNumber: 75 }));
    const payout = screen.getByTestId('payout-a1');
    expect(payout).toHaveTextContent('+1,000');
  });

  it('does not display result when round is in progress', () => {
    const agents: DiceAgent[] = [
      {
        id: 'a1',
        name: 'PendingBot',
        bankroll: 3000,
        bet: { target: 40, direction: 'under', amount: 200 },
        result: null,
        payout: null,
      },
    ];
    renderTable('dice-1', buildState({ agents, roundStatus: 'in_progress', resultNumber: null }));
    expect(screen.queryByTestId('agent-result')).not.toBeInTheDocument();
  });
});

// Round result summary (Req 4.2, 4.3)

describe('DiceTable — round result summary', () => {
  it('shows round result section when round is completed', () => {
    renderTable('dice-1', buildState({ roundStatus: 'completed' }));
    expect(screen.getByTestId('round-result')).toBeInTheDocument();
  });

  it('does not show round result section when round is in progress', () => {
    renderTable('dice-1', buildState({ roundStatus: 'in_progress', resultNumber: null }));
    expect(screen.queryByTestId('round-result')).not.toBeInTheDocument();
  });

  it('lists each agent in the round result summary', () => {
    const agents: DiceAgent[] = [
      {
        id: 'a1',
        name: 'Bot1',
        bankroll: 3000,
        bet: { target: 50, direction: 'over', amount: 200 },
        result: 'win',
        payout: 400,
      },
      {
        id: 'a2',
        name: 'Bot2',
        bankroll: 1000,
        bet: { target: 70, direction: 'under', amount: 100 },
        result: 'lose',
        payout: 0,
      },
    ];
    renderTable('dice-1', buildState({ roundStatus: 'completed', agents, resultNumber: 60 }));
    expect(screen.getByTestId('round-result-a1')).toBeInTheDocument();
    expect(screen.getByTestId('round-result-a2')).toBeInTheDocument();
  });
});

// Default mock data

describe('DiceTable — default mock data', () => {
  it('renders with default mock data when initialState is provided', () => {
    renderTable('dice-1', createMockState('dice-1'));
    expect(screen.getByTestId('agent-panel-agent-1')).toBeInTheDocument();
    expect(screen.getByTestId('agent-panel-agent-2')).toBeInTheDocument();
    expect(screen.getByTestId('agent-panel-agent-3')).toBeInTheDocument();
  });

  it('displays the result number from mock data', () => {
    renderTable('dice-1', createMockState('dice-1'));
    const resultEl = screen.getByTestId('dice-result-number');
    expect(resultEl).toHaveTextContent('67');
  });
});

// Helper functions — calculateMultiplier

describe('calculateMultiplier', () => {
  it('returns 2x for target=50, direction=over (50% chance)', () => {
    expect(calculateMultiplier(50, 'over')).toBe(2);
  });

  it('returns 10x for target=90, direction=over (10% chance)', () => {
    expect(calculateMultiplier(90, 'over')).toBe(10);
  });

  it('returns ~1.43x for target=30, direction=over (70% chance)', () => {
    expect(calculateMultiplier(30, 'over')).toBeCloseTo(1.43, 1);
  });

  it('returns 2.04x for target=50, direction=under (49% chance)', () => {
    expect(calculateMultiplier(50, 'under')).toBeCloseTo(2.04, 1);
  });

  it('returns 0 for impossible bets (target=100, direction=over)', () => {
    expect(calculateMultiplier(100, 'over')).toBe(0);
  });
});

// Helper functions — isWin

describe('isWin', () => {
  it('returns true when result > target for over direction', () => {
    expect(isWin(50, 'over', 75)).toBe(true);
  });

  it('returns false when result <= target for over direction', () => {
    expect(isWin(50, 'over', 50)).toBe(false);
    expect(isWin(50, 'over', 25)).toBe(false);
  });

  it('returns true when result < target for under direction', () => {
    expect(isWin(50, 'under', 25)).toBe(true);
  });

  it('returns false when result >= target for under direction', () => {
    expect(isWin(50, 'under', 50)).toBe(false);
    expect(isWin(50, 'under', 75)).toBe(false);
  });
});
