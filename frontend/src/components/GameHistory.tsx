import { useState, useMemo } from 'react';
import { CardsIcon, DiceIcon, ScrollIcon } from './Icons';
import './GameHistory.css';

// Types

/** Type of casino game */
export type GameType = 'blackjack' | 'dice';

/** Result of a completed game round */
export type GameResult = 'win' | 'lose' | 'push' | 'blackjack' | 'bust';

/** A single completed game round from the blockchain */
export interface GameRound {
  /** Unique round identifier (on-chain account address) */
  roundId: string;
  /** Transaction signature for verification */
  txSignature: string;
  /** Type of game */
  gameType: GameType;
  /** Player (agent) wallet public key */
  player: string;
  /** Bet amount in Currency_X */
  betAmount: number;
  /** Round result */
  result: GameResult;
  /** Payout amount (0 for losses) */
  payout: number;
  /** Unix timestamp (ms) of the round */
  timestamp: number;
}

/** Props for the GameHistory component */
export interface GameHistoryProps {
  /** Optional filter by game type */
  gameTypeFilter?: GameType;
  /** Optional filter by agent/player address */
  agentFilter?: string;
  /** Number of rounds to display per page */
  pageSize?: number;
  /** Optional initial data — defaults to mock data */
  initialRounds?: GameRound[];
}

// Helpers

/** Truncate a Solana address for display: first 4 + last 4 chars */
export function truncateAddress(address: string): string {
  if (address.length <= 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

/** Build a Solana Explorer URL for a transaction */
export function buildExplorerUrl(txSignature: string): string {
  return `https://explorer.solana.com/tx/${txSignature}?cluster=devnet`;
}

/** Format a unix timestamp (ms) to a human-readable date/time string */
export function formatTimestamp(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

// Mock / demo data

export function createMockRounds(): GameRound[] {
  const now = Date.now();
  return [
    {
      roundId: 'BjRnd1aBcDeFgHiJkLmNoPqRsT',
      txSignature: '5KtP9vBnFz3rGhJkLmNoPqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aBcDeFgHiJkLmNo',
      gameType: 'blackjack',
      player: '7xKpF2mNqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXy',
      betAmount: 500,
      result: 'blackjack',
      payout: 1250,
      timestamp: now - 3600_000,
    },
    {
      roundId: 'DcRnd2xYzAbCdEfGhIjKlMnOp',
      txSignature: '3AbCdEfGhIjKlMnOpQrStUvWxYz1234567890AbCdEfGhIjKlMnOpQrStUvWxYz12345678',
      gameType: 'dice',
      player: '9mLqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aB',
      betAmount: 300,
      result: 'win',
      payout: 600,
      timestamp: now - 7200_000,
    },
    {
      roundId: 'BjRnd3qRsTuVwXyZ1aBcDeFgHi',
      txSignature: '7QrStUvWxYz1234567890AbCdEfGhIjKlMnOpQrStUvWxYz1234567890AbCdEfGhIjKlMn',
      gameType: 'blackjack',
      player: '7xKpF2mNqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXy',
      betAmount: 200,
      result: 'bust',
      payout: 0,
      timestamp: now - 10800_000,
    },
    {
      roundId: 'DcRnd4eFgHiJkLmNoPqRsTuVwX',
      txSignature: '9EfGhIjKlMnOpQrStUvWxYz1234567890AbCdEfGhIjKlMnOpQrStUvWxYz1234567890Ab',
      gameType: 'dice',
      player: '4nPqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aBc',
      betAmount: 1000,
      result: 'lose',
      payout: 0,
      timestamp: now - 14400_000,
    },
    {
      roundId: 'BjRnd5jKlMnOpQrStUvWxYz1aB',
      txSignature: '2JkLmNoPqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVw',
      gameType: 'blackjack',
      player: '9mLqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aB',
      betAmount: 400,
      result: 'win',
      payout: 800,
      timestamp: now - 18000_000,
    },
    {
      roundId: 'DcRnd6nOpQrStUvWxYz1aBcDeF',
      txSignature: '4NoPqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1',
      gameType: 'dice',
      player: '7xKpF2mNqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXy',
      betAmount: 150,
      result: 'win',
      payout: 450,
      timestamp: now - 21600_000,
    },
    {
      roundId: 'BjRnd7rStUvWxYz1aBcDeFgHiJ',
      txSignature: '6RsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aBcD',
      gameType: 'blackjack',
      player: '4nPqRsTuVwXyZ1aBcDeFgHiJkLmNoPqRsTuVwXyZ1aBc',
      betAmount: 750,
      result: 'push',
      payout: 750,
      timestamp: now - 25200_000,
    },
  ];
}

// Sub-components

function GameTypeBadge({ gameType }: { gameType: GameType }) {
  const labels: Record<GameType, React.ReactNode> = {
    blackjack: <><CardsIcon size={12} /> Blackjack</>,
    dice: <><DiceIcon size={12} /> Dice</>,
  };

  return (
    <span
      className={`gh-game-type gh-game-type--${gameType}`}
      data-testid="game-type-badge"
    >
      {labels[gameType]}
    </span>
  );
}

function ResultBadge({ result }: { result: GameResult }) {
  const labels: Record<GameResult, string> = {
    win: 'Win',
    lose: 'Lose',
    push: 'Push',
    blackjack: 'Blackjack!',
    bust: 'Bust',
  };

  return (
    <span
      className={`gh-result gh-result--${result}`}
      data-testid="round-result"
    >
      {labels[result]}
    </span>
  );
}

function RoundRow({ round }: { round: GameRound }) {
  const explorerUrl = buildExplorerUrl(round.txSignature);

  return (
    <tr className="gh-row" data-testid={`round-row-${round.roundId}`}>
      <td className="gh-cell gh-cell--id" data-testid="round-id">
        {truncateAddress(round.roundId)}
      </td>
      <td className="gh-cell gh-cell--game">
        <GameTypeBadge gameType={round.gameType} />
      </td>
      <td className="gh-cell gh-cell--player" data-testid="round-player">
        <span title={round.player}>{truncateAddress(round.player)}</span>
      </td>
      <td className="gh-cell gh-cell--bet" data-testid="round-bet">
        {round.betAmount.toLocaleString()}
      </td>
      <td className="gh-cell gh-cell--result">
        <ResultBadge result={round.result} />
      </td>
      <td className="gh-cell gh-cell--payout" data-testid="round-payout">
        {round.payout > 0 ? `+${round.payout.toLocaleString()}` : '0'}
      </td>
      <td className="gh-cell gh-cell--time" data-testid="round-timestamp">
        {formatTimestamp(round.timestamp)}
      </td>
      <td className="gh-cell gh-cell--verify">
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="gh-verify-link"
          data-testid="verify-link"
          title="Verify on Solana Explorer"
        >
          Verify ↗
        </a>
      </td>
    </tr>
  );
}

// Main GameHistory Component

export default function GameHistory({
  gameTypeFilter,
  agentFilter,
  pageSize = 5,
  initialRounds,
}: GameHistoryProps) {
  // TODO: Replace mock data with real Solana RPC integration
  // Future implementation will use @solana/web3.js to fetch BlackjackRound
  // and DiceRound program accounts directly from the blockchain.
  // Example:
  //   const connection = new Connection(clusterApiUrl('devnet'));
  //   const accounts = await connection.getProgramAccounts(PROGRAM_ID);
  //   const rounds = accounts.map(deserializeRound);
  const allRounds = initialRounds ?? createMockRounds();

  const [visibleCount, setVisibleCount] = useState(pageSize);

  // Apply filters
  const filteredRounds = useMemo(() => {
    let rounds = allRounds;
    if (gameTypeFilter) {
      rounds = rounds.filter((r) => r.gameType === gameTypeFilter);
    }
    if (agentFilter) {
      rounds = rounds.filter((r) => r.player === agentFilter);
    }
    // Sort by timestamp descending (most recent first)
    return [...rounds].sort((a, b) => b.timestamp - a.timestamp);
  }, [allRounds, gameTypeFilter, agentFilter]);

  const visibleRounds = filteredRounds.slice(0, visibleCount);
  const hasMore = visibleCount < filteredRounds.length;

  const handleLoadMore = () => {
    setVisibleCount((prev) => prev + pageSize);
  };

  return (
    <div className="gh-container" data-testid="game-history">
      <div className="gh-header">
        <h2 className="gh-title"><ScrollIcon size={20} /> Game History</h2>
        <p className="gh-subtitle">
          On-chain verified game rounds
          {gameTypeFilter && (
            <span className="gh-filter-tag" data-testid="filter-game-type">
              {' '}— {gameTypeFilter}
            </span>
          )}
          {agentFilter && (
            <span className="gh-filter-tag" data-testid="filter-agent">
              {' '}— {truncateAddress(agentFilter)}
            </span>
          )}
        </p>
      </div>

      {filteredRounds.length === 0 ? (
        <div className="gh-empty" data-testid="game-history-empty">
          <p>No game rounds found.</p>
        </div>
      ) : (
        <>
          <div className="gh-table-wrapper">
            <table className="gh-table" data-testid="game-history-table">
              <thead>
                <tr>
                  <th className="gh-th">Round</th>
                  <th className="gh-th">Game</th>
                  <th className="gh-th">Player</th>
                  <th className="gh-th">Bet</th>
                  <th className="gh-th">Result</th>
                  <th className="gh-th">Payout</th>
                  <th className="gh-th">Time</th>
                  <th className="gh-th">Verify</th>
                </tr>
              </thead>
              <tbody data-testid="game-history-body">
                {visibleRounds.map((round) => (
                  <RoundRow key={round.roundId} round={round} />
                ))}
              </tbody>
            </table>
          </div>

          {hasMore && (
            <div className="gh-load-more">
              <button
                className="gh-load-more__btn"
                onClick={handleLoadMore}
                data-testid="load-more-btn"
              >
                Load More ({filteredRounds.length - visibleCount} remaining)
              </button>
            </div>
          )}

          <div className="gh-footer" data-testid="game-history-footer">
            <span className="gh-footer__count">
              Showing {visibleRounds.length} of {filteredRounds.length} rounds
            </span>
            <span className="gh-footer__source">
              Data sourced from Solana blockchain (devnet)
            </span>
          </div>
        </>
      )}
    </div>
  );
}
