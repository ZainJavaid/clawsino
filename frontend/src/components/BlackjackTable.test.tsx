import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import BlackjackTable, {
  createMockState,
  type BlackjackTableState,
  type BlackjackAgent,
} from './BlackjackTable';
import { WalletProvider } from '../providers/WalletProvider';
import { MockWalletAdapter } from '../lib/wallet-adapter';

// Helpers

const mockAdapter = new MockWalletAdapter();

function renderTable(
  tableId = 'bj-1',
  initialState?: BlackjackTableState,
) {
  return render(
    <WalletProvider adapter={mockAdapter}>
      <MemoryRouter>
        <BlackjackTable tableId={tableId} initialState={initialState} />
      </MemoryRouter>
    </WalletProvider>,
  );
}

function buildState(
  overrides: Partial<BlackjackTableState> = {},
): BlackjackTableState {
  return { ...createMockState('bj-test'), ...overrides };
}

// Table header & navigation

describe('BlackjackTable — header', () => {
  it('renders the blackjack table container', () => {
    renderTable();
    expect(screen.getByTestId('blackjack-table')).toBeInTheDocument();
  });

  it('displays the Blackjack Table title', () => {
    renderTable();
    expect(screen.getByText(/Blackjack Table/)).toBeInTheDocument();
  });

  it('displays the table ID', () => {
    renderTable('bj-42');
    expect(screen.getByTestId('table-id')).toHaveTextContent('bj-42');
  });

  it('renders a back-to-lobby link pointing to /casino', () => {
    renderTable();
    const backLink = screen.getByTestId('back-to-lobby');
    expect(backLink).toBeInTheDocument();
    expect(backLink).toHaveAttribute('href', '/casino');
  });
});

// Round status display (Req 3.1, 3.3)

describe('BlackjackTable — round status', () => {
  it('shows "Round in progress" for in_progress status', () => {
    renderTable('bj-1', buildState({ roundStatus: 'in_progress' }));
    const badge = screen.getByTestId('round-status');
    expect(badge).toHaveTextContent('Round in progress');
  });

  it('shows "Waiting for players" for waiting status', () => {
    renderTable('bj-1', buildState({ roundStatus: 'waiting' }));
    const badge = screen.getByTestId('round-status');
    expect(badge).toHaveTextContent('Waiting for players');
  });

  it('shows "Round completed" for completed status', () => {
    renderTable('bj-1', buildState({ roundStatus: 'completed' }));
    const badge = screen.getByTestId('round-status');
    expect(badge).toHaveTextContent('Round completed');
  });
});

// Dealer area (Req 3.1)

describe('BlackjackTable — dealer area', () => {
  it('renders the dealer area', () => {
    renderTable();
    expect(screen.getByTestId('dealer-area')).toBeInTheDocument();
  });

  it('displays dealer cards', () => {
    renderTable('bj-1', buildState({
      dealerHand: [
        { value: 'K', suit: 'spades' },
        { value: '7', suit: 'hearts' },
      ],
      dealerScore: 17,
    }));
    const dealerArea = screen.getByTestId('dealer-area');
    const cards = within(dealerArea).getAllByTestId('bj-card');
    expect(cards.length).toBe(2);
  });

  it('displays dealer score', () => {
    renderTable('bj-1', buildState({ dealerScore: 17 }));
    const scoreEl = screen.getByTestId('dealer-hand-score');
    expect(scoreEl).toHaveTextContent('17');
  });

  it('renders card suit symbols correctly', () => {
    renderTable('bj-1', buildState({
      dealerHand: [
        { value: 'A', suit: 'spades' },
        { value: '10', suit: 'diamonds' },
      ],
      dealerScore: 21,
    }));
    const dealerArea = screen.getByTestId('dealer-area');
    const cards = within(dealerArea).getAllByTestId('bj-card');
    expect(cards[0]).toHaveAttribute('aria-label', 'A♠');
    expect(cards[1]).toHaveAttribute('aria-label', '10♦');
  });
});

// Players / agents area (Req 3.1, 3.3, 10.1)

describe('BlackjackTable — agent panels', () => {
  const agents: BlackjackAgent[] = [
    {
      id: 'a1',
      name: 'TestBot',
      hand: [
        { value: '8', suit: 'clubs' },
        { value: 'Q', suit: 'hearts' },
      ],
      score: 18,
      bankroll: 5000,
      lastAction: 'stand',
      result: null,
      bet: 250,
    },
  ];

  it('renders the players area', () => {
    renderTable('bj-1', buildState({ agents }));
    expect(screen.getByTestId('players-area')).toBeInTheDocument();
  });

  it('renders an agent panel for each agent', () => {
    renderTable('bj-1', buildState({ agents }));
    expect(screen.getByTestId('agent-panel-a1')).toBeInTheDocument();
  });

  it('displays agent name in the panel header', () => {
    renderTable('bj-1', buildState({ agents }));
    const panel = screen.getByTestId('agent-panel-a1');
    const heading = within(panel).getByRole('heading', { name: 'TestBot' });
    expect(heading).toBeInTheDocument();
  });

  it('displays agent bankroll (Req 10.1)', () => {
    renderTable('bj-1', buildState({ agents }));
    const bankroll = screen.getByTestId('bankroll-a1');
    expect(bankroll).toHaveTextContent('5,000');
  });

  it('displays agent bet amount', () => {
    renderTable('bj-1', buildState({ agents }));
    const bet = screen.getByTestId('bet-a1');
    expect(bet).toHaveTextContent('250');
  });

  it('displays agent last action', () => {
    renderTable('bj-1', buildState({ agents }));
    const action = screen.getByTestId('action-a1');
    expect(action).toHaveTextContent('stand');
  });

  it('displays agent cards and score', () => {
    renderTable('bj-1', buildState({ agents }));
    const hand = screen.getByTestId('agent-hand-a1');
    const cards = within(hand).getAllByTestId('bj-card');
    expect(cards.length).toBe(2);
    expect(screen.getByTestId('agent-hand-a1-score')).toHaveTextContent('18');
  });
});

// Agent results (Req 3.4)

describe('BlackjackTable — agent results', () => {
  it('displays result badge when agent has a result', () => {
    const agents: BlackjackAgent[] = [
      {
        id: 'a1',
        name: 'WinBot',
        hand: [{ value: 'A', suit: 'hearts' }, { value: 'K', suit: 'spades' }],
        score: 21,
        bankroll: 6000,
        lastAction: 'stand',
        result: 'blackjack',
        bet: 500,
      },
    ];
    renderTable('bj-1', buildState({ agents }));
    const result = screen.getByTestId('agent-result');
    expect(result).toHaveTextContent('Blackjack!');
  });

  it('does not display result badge when agent has no result', () => {
    const agents: BlackjackAgent[] = [
      {
        id: 'a1',
        name: 'PendingBot',
        hand: [{ value: '5', suit: 'clubs' }, { value: '3', suit: 'diamonds' }],
        score: 8,
        bankroll: 2000,
        lastAction: 'hit',
        result: null,
        bet: 100,
      },
    ];
    renderTable('bj-1', buildState({ agents }));
    expect(screen.queryByTestId('agent-result')).not.toBeInTheDocument();
  });

  it('shows bust result correctly', () => {
    const agents: BlackjackAgent[] = [
      {
        id: 'a1',
        name: 'BustBot',
        hand: [
          { value: '10', suit: 'spades' },
          { value: '8', suit: 'hearts' },
          { value: '5', suit: 'diamonds' },
        ],
        score: 23,
        bankroll: 800,
        lastAction: 'hit',
        result: 'bust',
        bet: 200,
      },
    ];
    renderTable('bj-1', buildState({ agents }));
    expect(screen.getByTestId('agent-result')).toHaveTextContent('Bust');
  });
});

// Round result summary (Req 3.4)

describe('BlackjackTable — round result summary', () => {
  it('shows round result section when round is completed', () => {
    const agents: BlackjackAgent[] = [
      {
        id: 'a1',
        name: 'Bot1',
        hand: [{ value: 'J', suit: 'clubs' }, { value: '9', suit: 'hearts' }],
        score: 19,
        bankroll: 3000,
        lastAction: 'stand',
        result: 'win',
        bet: 200,
      },
    ];
    renderTable('bj-1', buildState({ roundStatus: 'completed', agents }));
    expect(screen.getByTestId('round-result')).toBeInTheDocument();
  });

  it('does not show round result section when round is in progress', () => {
    renderTable('bj-1', buildState({ roundStatus: 'in_progress' }));
    expect(screen.queryByTestId('round-result')).not.toBeInTheDocument();
  });

  it('lists each agent in the round result summary', () => {
    const agents: BlackjackAgent[] = [
      {
        id: 'a1',
        name: 'Bot1',
        hand: [{ value: '10', suit: 'clubs' }, { value: '10', suit: 'hearts' }],
        score: 20,
        bankroll: 3500,
        lastAction: 'stand',
        result: 'win',
        bet: 300,
      },
      {
        id: 'a2',
        name: 'Bot2',
        hand: [{ value: '7', suit: 'diamonds' }, { value: '6', suit: 'spades' }],
        score: 13,
        bankroll: 1000,
        lastAction: 'stand',
        result: 'lose',
        bet: 100,
      },
    ];
    renderTable('bj-1', buildState({ roundStatus: 'completed', agents }));
    expect(screen.getByTestId('round-result-a1')).toBeInTheDocument();
    expect(screen.getByTestId('round-result-a2')).toBeInTheDocument();
  });
});

// Default mock data

describe('BlackjackTable — default mock data', () => {
  it('renders with default mock data when initialState is provided', () => {
    renderTable('bj-1', createMockState('bj-1'));
    // Should render 3 agents from mock data
    expect(screen.getByTestId('agent-panel-agent-1')).toBeInTheDocument();
    expect(screen.getByTestId('agent-panel-agent-2')).toBeInTheDocument();
    expect(screen.getByTestId('agent-panel-agent-3')).toBeInTheDocument();
  });

  it('displays dealer cards from mock data', () => {
    renderTable('bj-1', createMockState('bj-1'));
    const dealerArea = screen.getByTestId('dealer-area');
    const cards = within(dealerArea).getAllByTestId('bj-card');
    expect(cards.length).toBe(2);
  });
});
