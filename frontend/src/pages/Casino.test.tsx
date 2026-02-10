import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import Casino from './Casino';
import { WalletProvider } from '../providers/WalletProvider';
import { MockWalletAdapter } from '../lib/wallet-adapter';

// Mock useLiveLobby to return deterministic agent counts
vi.mock('../hooks/useLiveSimulation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useLiveSimulation')>();
  return {
    ...actual,
    useLiveLobby: () => ({
      'bj-1': 3, 'bj-2': 3, 'bj-3': 0, 'bj-4': 3, 'bj-5': 3, 'bj-6': 3,
      'dice-1': 3, 'dice-2': 3, 'dice-3': 0, 'dice-4': 3, 'dice-5': 3, 'dice-6': 3,
      'slots-1': 3, 'slots-2': 3, 'slots-3': 0, 'slots-4': 3, 'slots-5': 6, 'slots-6': 3,
      'roulette-1': 3, 'roulette-2': 3, 'roulette-3': 0, 'roulette-4': 3, 'roulette-5': 6, 'roulette-6': 3,
      'poker-1': 3, 'poker-2': 3, 'poker-3': 0, 'poker-4': 6, 'poker-5': 3, 'poker-6': 3,
    }),
  };
});

// Helpers

const mockAdapter = new MockWalletAdapter();

function renderCasinoLobby() {
  render(
    <WalletProvider adapter={mockAdapter}>
      <MemoryRouter initialEntries={['/casino']}>
        <Routes>
          <Route path="/casino" element={<Casino />} />
        </Routes>
      </MemoryRouter>
    </WalletProvider>,
  );
}

function renderBlackjackTable(tableId: string) {
  render(
    <WalletProvider adapter={mockAdapter}>
      <MemoryRouter initialEntries={[`/casino/blackjack/${tableId}`]}>
        <Routes>
          <Route path="/casino/blackjack/:tableId" element={<Casino />} />
        </Routes>
      </MemoryRouter>
    </WalletProvider>,
  );
}

function renderDiceTable(tableId: string) {
  render(
    <WalletProvider adapter={mockAdapter}>
      <MemoryRouter initialEntries={[`/casino/dice/${tableId}`]}>
        <Routes>
          <Route path="/casino/dice/:tableId" element={<Casino />} />
        </Routes>
      </MemoryRouter>
    </WalletProvider>,
  );
}

function renderSlotsTable(tableId: string) {
  render(
    <WalletProvider adapter={mockAdapter}>
      <MemoryRouter initialEntries={[`/casino/slots/${tableId}`]}>
        <Routes>
          <Route path="/casino/slots/:tableId" element={<Casino />} />
        </Routes>
      </MemoryRouter>
    </WalletProvider>,
  );
}

function renderRouletteTable(tableId: string) {
  render(
    <WalletProvider adapter={mockAdapter}>
      <MemoryRouter initialEntries={[`/casino/roulette/${tableId}`]}>
        <Routes>
          <Route path="/casino/roulette/:tableId" element={<Casino />} />
        </Routes>
      </MemoryRouter>
    </WalletProvider>,
  );
}

function renderPokerTable(tableId: string) {
  render(
    <WalletProvider adapter={mockAdapter}>
      <MemoryRouter initialEntries={[`/casino/poker/${tableId}`]}>
        <Routes>
          <Route path="/casino/poker/:tableId" element={<Casino />} />
        </Routes>
      </MemoryRouter>
    </WalletProvider>,
  );
}

// Casino Lobby

describe('Casino Lobby — page structure', () => {
  it('renders the page-casino container', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('page-casino')).toBeInTheDocument();
  });

  it('displays the Casino Floor title', () => {
    renderCasinoLobby();
    expect(screen.getByText('Casino Floor')).toBeInTheDocument();
  });

  it('renders the lobby header with subtitle', () => {
    renderCasinoLobby();
    const header = screen.getByTestId('casino-lobby-header');
    expect(header).toBeInTheDocument();
    expect(header.textContent).toContain('AI agents');
  });
});

describe('Casino Lobby — game sections', () => {
  it('renders the Blackjack section', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('section-blackjack')).toBeInTheDocument();
    expect(screen.getByText('Blackjack Tables')).toBeInTheDocument();
  });

  it('renders the Dice section', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('section-dice')).toBeInTheDocument();
    expect(screen.getByText('Dice Tables')).toBeInTheDocument();
  });

  it('renders the Slots section', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('section-slots')).toBeInTheDocument();
    expect(screen.getByText('Slots Machines')).toBeInTheDocument();
  });

  it('renders the Roulette section', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('section-roulette')).toBeInTheDocument();
    expect(screen.getByText('Roulette Tables')).toBeInTheDocument();
  });

  it('renders the Poker section', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('section-poker')).toBeInTheDocument();
    expect(screen.getByText('Poker Tables')).toBeInTheDocument();
  });
});

describe('Casino Lobby — table cards', () => {
  it('renders Blackjack table cards', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('table-card-bj-1')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-bj-2')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-bj-3')).toBeInTheDocument();
  });

  it('renders Dice table cards', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('table-card-dice-1')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-dice-2')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-dice-3')).toBeInTheDocument();
  });

  it('renders Slots table cards', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('table-card-slots-1')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-slots-2')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-slots-3')).toBeInTheDocument();
  });

  it('displays table names', () => {
    renderCasinoLobby();
    expect(screen.getByText('High Roller Suite')).toBeInTheDocument();
    expect(screen.getByText('Velvet Room')).toBeInTheDocument();
    expect(screen.getByText('Fortune Pit')).toBeInTheDocument();
    expect(screen.getByText('Neon Jackpot')).toBeInTheDocument();
  });

  it('displays game type labels on cards', () => {
    renderCasinoLobby();
    const bjCard = screen.getByTestId('table-card-bj-1');
    expect(bjCard.textContent).toContain('Blackjack');

    const diceCard = screen.getByTestId('table-card-dice-1');
    expect(diceCard.textContent).toContain('Dice');

    const slotsCard = screen.getByTestId('table-card-slots-1');
    expect(slotsCard.textContent).toContain('Slots');
  });

  it('displays active agents count', () => {
    renderCasinoLobby();
    const bjCard = screen.getByTestId('table-card-bj-1');
    expect(bjCard.textContent).toContain('Active Agents');
    expect(bjCard.textContent).toContain('3');
  });

  it('displays min and max bet', () => {
    renderCasinoLobby();
    const bjCard = screen.getByTestId('table-card-bj-1');
    expect(bjCard.textContent).toContain('Min Bet');
    expect(bjCard.textContent).toContain('Max Bet');
    expect(bjCard.textContent).toContain('100');
    expect(bjCard.textContent).toContain('10,000');
  });

  it('displays status badges', () => {
    renderCasinoLobby();
    expect(screen.getAllByTestId('status-active').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('status-full').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('status-waiting').length).toBeGreaterThan(0);
  });
});

describe('Casino Lobby — table card links', () => {
  it('Blackjack table cards link to /casino/blackjack/:tableId', () => {
    renderCasinoLobby();
    const card = screen.getByTestId('table-card-bj-1');
    expect(card).toHaveAttribute('href', '/casino/blackjack/bj-1');
  });

  it('Dice table cards link to /casino/dice/:tableId', () => {
    renderCasinoLobby();
    const card = screen.getByTestId('table-card-dice-1');
    expect(card).toHaveAttribute('href', '/casino/dice/dice-1');
  });

  it('Slots table cards link to /casino/slots/:tableId', () => {
    renderCasinoLobby();
    const card = screen.getByTestId('table-card-slots-1');
    expect(card).toHaveAttribute('href', '/casino/slots/slots-1');
  });
});

// Table Views

describe('Table View — Blackjack (real component)', () => {
  it('renders the blackjack table component', () => {
    renderBlackjackTable('bj-1');
    expect(screen.getByTestId('blackjack-table')).toBeInTheDocument();
  });

  it('displays the Blackjack game label', () => {
    renderBlackjackTable('bj-1');
    expect(screen.getByText(/Blackjack Table/)).toBeInTheDocument();
  });

  it('displays the table ID', () => {
    renderBlackjackTable('bj-1');
    expect(screen.getByTestId('table-id')).toHaveTextContent('bj-1');
  });

  it('renders a back-to-lobby link', () => {
    renderBlackjackTable('bj-1');
    const backLink = screen.getByTestId('back-to-lobby');
    expect(backLink).toBeInTheDocument();
    expect(backLink).toHaveAttribute('href', '/casino');
  });
});

describe('Table View — Dice (real component)', () => {
  it('renders the dice table component', () => {
    renderDiceTable('dice-1');
    expect(screen.getByTestId('dice-table')).toBeInTheDocument();
  });

  it('displays the Dice game label', () => {
    renderDiceTable('dice-1');
    expect(screen.getByText(/Dice Table/)).toBeInTheDocument();
  });

  it('displays the table ID', () => {
    renderDiceTable('dice-1');
    expect(screen.getByTestId('table-id')).toHaveTextContent('dice-1');
  });

  it('renders a back-to-lobby link', () => {
    renderDiceTable('dice-1');
    const backLink = screen.getByTestId('back-to-lobby');
    expect(backLink).toBeInTheDocument();
    expect(backLink).toHaveAttribute('href', '/casino');
  });
});

describe('Table View — Slots (real component)', () => {
  it('renders the slots table component', () => {
    renderSlotsTable('slots-1');
    expect(screen.getByTestId('slots-table')).toBeInTheDocument();
  });

  it('displays the Slots game label', () => {
    renderSlotsTable('slots-1');
    expect(screen.getByText(/Slots Machine/)).toBeInTheDocument();
  });

  it('displays the table ID', () => {
    renderSlotsTable('slots-1');
    expect(screen.getByTestId('table-id')).toHaveTextContent('slots-1');
  });

  it('renders a back-to-lobby link', () => {
    renderSlotsTable('slots-1');
    const backLink = screen.getByTestId('back-to-lobby');
    expect(backLink).toBeInTheDocument();
    expect(backLink).toHaveAttribute('href', '/casino');
  });
});


describe('Casino Lobby — roulette & poker table cards', () => {
  it('renders Roulette table cards', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('table-card-roulette-1')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-roulette-2')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-roulette-3')).toBeInTheDocument();
  });

  it('renders Poker table cards', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('table-card-poker-1')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-poker-2')).toBeInTheDocument();
    expect(screen.getByTestId('table-card-poker-3')).toBeInTheDocument();
  });

  it('Roulette table cards link correctly', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('table-card-roulette-1')).toHaveAttribute('href', '/casino/roulette/roulette-1');
  });

  it('Poker table cards link correctly', () => {
    renderCasinoLobby();
    expect(screen.getByTestId('table-card-poker-1')).toHaveAttribute('href', '/casino/poker/poker-1');
  });
});

describe('Table View — Roulette', () => {
  it('renders the roulette table component', () => {
    renderRouletteTable('roulette-1');
    expect(screen.getByTestId('roulette-table')).toBeInTheDocument();
  });

  it('displays the table ID', () => {
    renderRouletteTable('roulette-1');
    expect(screen.getByTestId('table-id')).toHaveTextContent('roulette-1');
  });

  it('renders a back-to-lobby link', () => {
    renderRouletteTable('roulette-1');
    const backLink = screen.getByTestId('back-to-lobby');
    expect(backLink).toHaveAttribute('href', '/casino');
  });
});

describe('Table View — Poker', () => {
  it('renders the poker table component', () => {
    renderPokerTable('poker-1');
    expect(screen.getByTestId('poker-table')).toBeInTheDocument();
  });

  it('displays the table ID', () => {
    renderPokerTable('poker-1');
    expect(screen.getByTestId('table-id')).toHaveTextContent('poker-1');
  });

  it('renders a back-to-lobby link', () => {
    renderPokerTable('poker-1');
    const backLink = screen.getByTestId('back-to-lobby');
    expect(backLink).toHaveAttribute('href', '/casino');
  });
});
