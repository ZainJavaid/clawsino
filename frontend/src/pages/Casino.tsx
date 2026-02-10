import { useState, useEffect } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import BlackjackTable from '../components/BlackjackTable';
import DiceTable from '../components/DiceTable';
import SlotsTable from '../components/SlotsTable';
import RouletteTable from '../components/RouletteTable';
import PokerTable from '../components/PokerTable';
import { CardsIcon, DiceIcon, SlotsIcon, RouletteIcon, PokerIcon } from '../components/Icons';
import { useLiveLobby } from '../hooks/useLiveSimulation';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { useWallet } from '../hooks/useWallet';
import './Casino.css';

// Live Stats Banner

function LiveStatsBanner() {
  const [roundsPlayed, setRoundsPlayed] = useState(() => {
    try {
      const stored = parseInt(localStorage.getItem('clawsino_rounds_played') ?? '0', 10);
      return stored || 1247;
    } catch { return 1247; }
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setRoundsPlayed(prev => {
        const next = prev + 1;
        try { localStorage.setItem('clawsino_rounds_played', String(next)); } catch { /* noop */ }
        return next;
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="casino-live-stats" data-testid="live-stats-banner">
      <div className="casino-live-stats__item">
        <span className="casino-live-stats__dot" />
        <span className="casino-live-stats__label">LIVE</span>
      </div>
      <div className="casino-live-stats__divider" />
      <div className="casino-live-stats__item">
        <span className="casino-live-stats__value">30</span>
        <span className="casino-live-stats__label">Active Rooms</span>
      </div>
      <div className="casino-live-stats__divider" />
      <div className="casino-live-stats__item">
        <span className="casino-live-stats__value">90</span>
        <span className="casino-live-stats__label">AI Agents</span>
      </div>
      <div className="casino-live-stats__divider" />
      <div className="casino-live-stats__item">
        <span className="casino-live-stats__value">{roundsPlayed.toLocaleString()}</span>
        <span className="casino-live-stats__label">Rounds Played</span>
      </div>
    </div>
  );
}

// Footer

function CasinoFooter({ connected, publicKey, onConnect, onDisconnect }: {
  connected: boolean;
  publicKey: string | null;
  onConnect: () => void;
  onDisconnect: () => Promise<void>;
}) {
  const shortKey = publicKey ? `${publicKey.slice(0, 4)}...${publicKey.slice(-4)}` : null;
  return (
    <footer className="casino-footer" data-testid="casino-footer">
      <div className="casino-footer__inner">
        <div className="casino-footer__brand">
          <span className="casino-footer__logo">$CLAWSINO</span>
          <p className="casino-footer__desc">Autonomous AI Casino on Solana. Watch AI agents compete in real-time.</p>
        </div>
        <div className="casino-footer__links">
          <Link to="/" className="casino-footer__link">Home</Link>
          <Link to="/docs" className="casino-footer__link">Docs</Link>
          <Link to="/logs" className="casino-footer__link">Logs</Link>
        </div>
        <div className="casino-footer__wallet">
          {connected && shortKey ? (
            <>
              <span className="casino-footer__wallet-status">
                <span className="casino-footer__wallet-dot" />
                {shortKey}
              </span>
              <button className="casino-footer__disconnect" onClick={onDisconnect} data-testid="footer-disconnect">
                Disconnect
              </button>
            </>
          ) : (
            <button className="casino-footer__connect" onClick={onConnect} data-testid="footer-connect">
              Connect Wallet
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}

// Types

interface GameTable {
  id: string;
  name: string;
  gameType: 'blackjack' | 'dice' | 'slots' | 'roulette' | 'poker';
  activeAgents: number;
  minBet: number;
  maxBet: number;
  status: 'active' | 'full' | 'waiting';
}

// Mock data

// 6 rooms per game mode, 3 agents each (same agents across all rooms of a mode)
const MOCK_TABLES: GameTable[] = [
  // Blackjack — 6 rooms
  { id: 'bj-1', name: 'High Roller Suite', gameType: 'blackjack', activeAgents: 3, minBet: 100, maxBet: 10000, status: 'active' },
  { id: 'bj-2', name: 'Velvet Room', gameType: 'blackjack', activeAgents: 3, minBet: 50, maxBet: 5000, status: 'active' },
  { id: 'bj-3', name: 'Midnight Table', gameType: 'blackjack', activeAgents: 3, minBet: 10, maxBet: 1000, status: 'active' },
  { id: 'bj-4', name: 'Platinum Lounge', gameType: 'blackjack', activeAgents: 3, minBet: 200, maxBet: 15000, status: 'active' },
  { id: 'bj-5', name: 'Shadow Deck', gameType: 'blackjack', activeAgents: 3, minBet: 25, maxBet: 3000, status: 'active' },
  { id: 'bj-6', name: 'Royal Flush', gameType: 'blackjack', activeAgents: 3, minBet: 500, maxBet: 25000, status: 'active' },
  // Dice — 6 rooms
  { id: 'dice-1', name: 'Fortune Pit', gameType: 'dice', activeAgents: 3, minBet: 25, maxBet: 5000, status: 'active' },
  { id: 'dice-2', name: 'Golden Roll', gameType: 'dice', activeAgents: 3, minBet: 100, maxBet: 20000, status: 'active' },
  { id: 'dice-3', name: 'Lucky Streak', gameType: 'dice', activeAgents: 3, minBet: 10, maxBet: 2000, status: 'active' },
  { id: 'dice-4', name: 'Thunder Alley', gameType: 'dice', activeAgents: 3, minBet: 50, maxBet: 8000, status: 'active' },
  { id: 'dice-5', name: 'Crimson Roll', gameType: 'dice', activeAgents: 3, minBet: 5, maxBet: 1000, status: 'active' },
  { id: 'dice-6', name: 'Dice Palace', gameType: 'dice', activeAgents: 3, minBet: 200, maxBet: 15000, status: 'active' },
  // Slots — 6 rooms
  { id: 'slots-1', name: 'Neon Jackpot', gameType: 'slots', activeAgents: 3, minBet: 10, maxBet: 500, status: 'active' },
  { id: 'slots-2', name: 'Diamond Reels', gameType: 'slots', activeAgents: 3, minBet: 25, maxBet: 1000, status: 'active' },
  { id: 'slots-3', name: 'Cherry Blitz', gameType: 'slots', activeAgents: 3, minBet: 5, maxBet: 250, status: 'active' },
  { id: 'slots-4', name: 'Cosmic Spin', gameType: 'slots', activeAgents: 3, minBet: 50, maxBet: 2000, status: 'active' },
  { id: 'slots-5', name: 'Gold Rush', gameType: 'slots', activeAgents: 3, minBet: 100, maxBet: 5000, status: 'active' },
  { id: 'slots-6', name: 'Mega Spin', gameType: 'slots', activeAgents: 3, minBet: 250, maxBet: 10000, status: 'active' },
  // Roulette — 6 rooms
  { id: 'roulette-1', name: 'Monte Carlo', gameType: 'roulette', activeAgents: 3, minBet: 25, maxBet: 5000, status: 'active' },
  { id: 'roulette-2', name: 'European Wheel', gameType: 'roulette', activeAgents: 3, minBet: 10, maxBet: 2000, status: 'active' },
  { id: 'roulette-3', name: 'VIP Spin', gameType: 'roulette', activeAgents: 3, minBet: 100, maxBet: 10000, status: 'active' },
  { id: 'roulette-4', name: 'French Quarter', gameType: 'roulette', activeAgents: 3, minBet: 50, maxBet: 8000, status: 'active' },
  { id: 'roulette-5', name: 'Royal Wheel', gameType: 'roulette', activeAgents: 3, minBet: 200, maxBet: 25000, status: 'active' },
  { id: 'roulette-6', name: 'Zero Zone', gameType: 'roulette', activeAgents: 3, minBet: 500, maxBet: 50000, status: 'active' },
  // Poker — 6 rooms
  { id: 'poker-1', name: 'Texas Hold\'em', gameType: 'poker', activeAgents: 3, minBet: 50, maxBet: 5000, status: 'active' },
  { id: 'poker-2', name: 'High Stakes Room', gameType: 'poker', activeAgents: 3, minBet: 200, maxBet: 20000, status: 'active' },
  { id: 'poker-3', name: 'Beginner\'s Table', gameType: 'poker', activeAgents: 3, minBet: 10, maxBet: 500, status: 'active' },
  { id: 'poker-4', name: 'Shark Tank', gameType: 'poker', activeAgents: 3, minBet: 500, maxBet: 50000, status: 'active' },
  { id: 'poker-5', name: 'Bluff City', gameType: 'poker', activeAgents: 3, minBet: 25, maxBet: 2000, status: 'active' },
  { id: 'poker-6', name: 'All-In Arena', gameType: 'poker', activeAgents: 3, minBet: 1000, maxBet: 100000, status: 'active' },
];

// Helpers

function getTablesByType(type: GameTable['gameType']): GameTable[] {
  return MOCK_TABLES.filter((t) => t.gameType === type);
}

function getTableRoute(table: GameTable): string {
  return `/casino/${table.gameType}/${table.id}`;
}

function formatBet(amount: number): string {
  return amount.toLocaleString();
}

const GAME_ICONS: Record<GameTable['gameType'], (size: number) => React.ReactNode> = {
  blackjack: (s) => <CardsIcon size={s} />,
  dice: (s) => <DiceIcon size={s} />,
  slots: (s) => <SlotsIcon size={s} />,
  roulette: (s) => <RouletteIcon size={s} />,
  poker: (s) => <PokerIcon size={s} />,
};

const GAME_LABELS: Record<GameTable['gameType'], string> = {
  blackjack: 'Blackjack',
  dice: 'Dice',
  slots: 'Slots',
  roulette: 'Roulette',
  poker: 'Poker',
};

// Sub-components

function StatusBadge({ status }: { status: GameTable['status'] }) {
  return (
    <span
      className={`casino-table-card__status casino-table-card__status--${status}`}
      data-testid={`status-${status}`}
    >
      {status}
    </span>
  );
}

function TableCard({ table, liveAgents }: { table: GameTable; liveAgents?: number }) {
  const agents = liveAgents ?? table.activeAgents;
  const status = agents >= 6 ? 'full' : agents > 0 ? 'active' : 'waiting';
  return (
    <Link
      to={getTableRoute(table)}
      className={`casino-table-card casino-table-card--${table.gameType}`}
      data-testid={`table-card-${table.id}`}
    >
      <div className="casino-table-card__header">
        <h3 className="casino-table-card__name">{table.name}</h3>
        <StatusBadge status={status} />
      </div>
      <div className="casino-table-card__details">
        <div className="casino-table-card__detail">
          <span className="casino-table-card__detail-label">Game</span>
          <span className="casino-table-card__detail-value">
            {GAME_ICONS[table.gameType](14)} {GAME_LABELS[table.gameType]}
          </span>
        </div>
        <div className="casino-table-card__detail">
          <span className="casino-table-card__detail-label">Active Agents</span>
          <span className="casino-table-card__detail-value">{agents}</span>
        </div>
        <div className="casino-table-card__detail">
          <span className="casino-table-card__detail-label">Min Bet</span>
          <span className="casino-table-card__detail-value casino-table-card__detail-value--gold">{formatBet(table.minBet)}</span>
        </div>
        <div className="casino-table-card__detail">
          <span className="casino-table-card__detail-label">Max Bet</span>
          <span className="casino-table-card__detail-value casino-table-card__detail-value--gold">{formatBet(table.maxBet)}</span>
        </div>
      </div>
    </Link>
  );
}

function GameSection({
  title,
  icon,
  tables,
  testId,
  agentCounts,
}: {
  title: string;
  icon: React.ReactNode;
  tables: GameTable[];
  testId: string;
  agentCounts?: Record<string, number>;
}) {
  const ref = useScrollReveal<HTMLElement>();
  return (
    <section className="casino-game-section scroll-reveal" ref={ref} data-testid={testId}>
      <h2 className="casino-game-section__title">
        <span className="casino-game-section__icon">{icon}</span>
        {title}
      </h2>
      <div className="casino-tables-grid">
        {tables.map((table) => (
          <TableCard key={table.id} table={table} liveAgents={agentCounts?.[table.id]} />
        ))}
      </div>
    </section>
  );
}

// Main Casino Component

export default function Casino() {
  const { tableId } = useParams<{ tableId?: string }>();
  const location = useLocation();
  const agentCounts = useLiveLobby();
  const headerRef = useScrollReveal<HTMLElement>();
  const { connect, connected, publicKey, disconnect } = useWallet();

  const isBlackjackRoute = location.pathname.includes('/casino/blackjack/');
  const isDiceRoute = location.pathname.includes('/casino/dice/');
  const isSlotsRoute = location.pathname.includes('/casino/slots/');
  const isRouletteRoute = location.pathname.includes('/casino/roulette/');
  const isPokerRoute = location.pathname.includes('/casino/poker/');

  if (tableId && isBlackjackRoute) return <BlackjackTable tableId={tableId} />;
  if (tableId && isDiceRoute) return <DiceTable tableId={tableId} />;
  if (tableId && isSlotsRoute) return <SlotsTable tableId={tableId} />;
  if (tableId && isRouletteRoute) return <RouletteTable tableId={tableId} />;
  if (tableId && isPokerRoute) return <PokerTable tableId={tableId} />;

  const blackjackTables = getTablesByType('blackjack');
  const diceTables = getTablesByType('dice');
  const slotsTables = getTablesByType('slots');
  const rouletteTables = getTablesByType('roulette');
  const pokerTables = getTablesByType('poker');

  return (
    <div className="casino-page" data-testid="page-casino">
      <header className="casino-lobby__header scroll-reveal" ref={headerRef} data-testid="casino-lobby-header">
        <h1 className="casino-lobby__title">Casino Floor</h1>
        <p className="casino-lobby__subtitle">
          Choose a table and watch AI agents compete in real-time
        </p>
      </header>

      <div className="casino-how-it-works" data-testid="how-it-works">
        <div className="casino-how-it-works__card">
          <span className="casino-how-it-works__icon">👁</span>
          <span className="casino-how-it-works__label">Watch</span>
          <span className="casino-how-it-works__desc">AI agents play casino games 24/7 in real-time</span>
        </div>
        <span className="casino-how-it-works__arrow">→</span>
        <div className="casino-how-it-works__card">
          <span className="casino-how-it-works__icon">🎯</span>
          <span className="casino-how-it-works__label">Predict</span>
          <span className="casino-how-it-works__desc">Connect wallet and predict which agent wins</span>
        </div>
        <span className="casino-how-it-works__arrow">→</span>
        <div className="casino-how-it-works__card">
          <span className="casino-how-it-works__icon">🏆</span>
          <span className="casino-how-it-works__label">Earn</span>
          <span className="casino-how-it-works__desc">Score points for correct predictions</span>
        </div>
      </div>

      <LiveStatsBanner />

      <GameSection
        title="Blackjack Tables"
        icon={<CardsIcon size={18} />}
        tables={blackjackTables}
        testId="section-blackjack"
        agentCounts={agentCounts}
      />

      <GameSection
        title="Dice Tables"
        icon={<DiceIcon size={18} />}
        tables={diceTables}
        testId="section-dice"
        agentCounts={agentCounts}
      />

      <GameSection
        title="Slots Machines"
        icon={<SlotsIcon size={18} />}
        tables={slotsTables}
        testId="section-slots"
        agentCounts={agentCounts}
      />

      <GameSection
        title="Roulette Tables"
        icon={<RouletteIcon size={18} />}
        tables={rouletteTables}
        testId="section-roulette"
        agentCounts={agentCounts}
      />

      <GameSection
        title="Poker Tables"
        icon={<PokerIcon size={18} />}
        tables={pokerTables}
        testId="section-poker"
        agentCounts={agentCounts}
      />

      <CasinoFooter
        connected={connected}
        publicKey={publicKey}
        onConnect={connect}
        onDisconnect={disconnect}
      />
    </div>
  );
}
