import { useState, useMemo, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CardsIcon, DiceIcon, SlotsIcon, RouletteIcon, PokerIcon, ArrowLeftIcon } from '../components/Icons';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { getAgentLogEntries, subscribeAgentLog } from '../hooks/useLiveSimulation';
import type { AgentLogEntry } from '../hooks/useLiveSimulation';
import './Logs.css';

// Types

type GameType = 'blackjack' | 'dice' | 'slots' | 'roulette' | 'poker';

// Helpers

export function getUniqueAgentIds(entries: AgentLogEntry[]): string[] {
  return [...new Set(entries.map((e) => e.agentId))].sort();
}

export function getUniqueAgentNames(entries: AgentLogEntry[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const e of entries) {
    if (e.agentName && !map.has(e.agentId)) {
      map.set(e.agentId, e.agentName);
    }
  }
  return map;
}

export function filterLogEntries(
  entries: AgentLogEntry[],
  agentFilter: string,
  gameTypeFilter: string,
): AgentLogEntry[] {
  return entries.filter((entry) => {
    const matchesAgent = agentFilter === 'all' || entry.agentId === agentFilter;
    const matchesGame = gameTypeFilter === 'all' || entry.gameType === gameTypeFilter;
    return matchesAgent && matchesGame;
  });
}

export function formatTimestamp(ts: number): string {
  const date = new Date(ts);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

export function formatBankrollChange(change: number): string {
  if (change > 0) return `+${change.toLocaleString()}`;
  if (change < 0) return change.toLocaleString();
  return '0';
}

// Sub-components

const GAME_ICONS: Record<GameType, (size: number) => React.ReactNode> = {
  blackjack: (s) => <CardsIcon size={s} />,
  dice: (s) => <DiceIcon size={s} />,
  slots: (s) => <SlotsIcon size={s} />,
  roulette: (s) => <RouletteIcon size={s} />,
  poker: (s) => <PokerIcon size={s} />,
};

const GAME_LABELS: Record<GameType, string> = {
  blackjack: 'Blackjack', dice: 'Dice', slots: 'Slots', roulette: 'Roulette', poker: 'Poker',
};

function GameTypeBadge({ gameType }: { gameType: GameType }) {
  return (
    <span className={`log-entry__game-type log-entry__game-type--${gameType}`} data-testid="log-game-type">
      {GAME_ICONS[gameType]?.(12) ?? null} {GAME_LABELS[gameType] ?? gameType}
    </span>
  );
}

function ResultBadge({ result }: { result: string }) {
  const normalized = result.toLowerCase();
  let modifier = 'push';
  if (normalized === 'win' || normalized === 'jackpot' || normalized === 'small_win' || normalized === 'blackjack') modifier = 'win';
  else if (normalized === 'lose' || normalized === 'bust') modifier = 'lose';
  else if (normalized === 'fold') modifier = 'push';
  return (
    <span className={`log-entry__result-badge log-entry__result-badge--${modifier}`} data-testid="log-result-badge">
      {result}
    </span>
  );
}

function BankrollChange({ change }: { change: number }) {
  let modifier = 'neutral';
  if (change > 0) modifier = 'positive';
  else if (change < 0) modifier = 'negative';
  return (
    <span className={`log-entry__bankroll-change log-entry__bankroll-change--${modifier}`} data-testid="log-bankroll-change">
      {formatBankrollChange(change)}
    </span>
  );
}

function LogEntryCard({ entry }: { entry: AgentLogEntry }) {
  const isRoundComplete = entry.result !== null;
  const displayName = entry.agentName || entry.agentId;
  return (
    <article className={`log-entry${isRoundComplete ? ' log-entry--round-complete' : ''}`} data-testid={`log-entry-${entry.id}`}>
      <div className="log-entry__header">
        <span className="log-entry__timestamp" data-testid="log-timestamp">{formatTimestamp(entry.timestamp)}</span>
        <div className="log-entry__meta">
          <Link to={`/logs/${entry.agentId}`} className="log-entry__agent" data-testid="log-agent-id">{displayName}</Link>
          <GameTypeBadge gameType={entry.gameType as GameType} />
          <span className="log-entry__table-tag">{entry.tableId}</span>
        </div>
      </div>
      <div className="log-entry__body">
        <p className="log-entry__reasoning" data-testid="log-reasoning">{entry.reasoning}</p>
        <div className="log-entry__action">
          <span className="log-entry__action-label">Action:</span>
          <span className="log-entry__action-value" data-testid="log-action">{entry.action}</span>
        </div>
        {isRoundComplete && (
          <div className="log-entry__result" data-testid="log-round-result">
            <ResultBadge result={entry.result!} />
            {entry.bankrollChange !== null && <BankrollChange change={entry.bankrollChange} />}
            {entry.bankrollAfter !== null && entry.bankrollAfter !== undefined && (
              <span className="log-entry__bankroll-after">Balance: {entry.bankrollAfter.toLocaleString()}</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

// Main Logs Component

const MAX_VISIBLE = 50;

export default function Logs() {
  const { agentId: routeAgentId } = useParams<{ agentId?: string }>();
  const [agentFilter, setAgentFilter] = useState<string>(routeAgentId ?? 'all');
  const [gameTypeFilter, setGameTypeFilter] = useState<string>('all');
  const [logEntries, setLogEntries] = useState<AgentLogEntry[]>(() => getAgentLogEntries());
  const [visibleCount, setVisibleCount] = useState(MAX_VISIBLE);

  // Subscribe to simulation log updates
  useEffect(() => {
    return subscribeAgentLog(() => {
      setLogEntries([...getAgentLogEntries()]);
    });
  }, []);

  const uniqueAgents = useMemo(() => getUniqueAgentIds(logEntries), [logEntries]);
  const agentNameMap = useMemo(() => getUniqueAgentNames(logEntries), [logEntries]);
  const effectiveAgentFilter = routeAgentId ?? agentFilter;
  const filteredEntries = useMemo(() => filterLogEntries(logEntries, effectiveAgentFilter, gameTypeFilter), [logEntries, effectiveAgentFilter, gameTypeFilter]);
  const sortedEntries = useMemo(() => [...filteredEntries].sort((a, b) => b.timestamp - a.timestamp), [filteredEntries]);
  const visibleEntries = useMemo(() => sortedEntries.slice(0, visibleCount), [sortedEntries, visibleCount]);
  const hasMore = sortedEntries.length > visibleCount;

  // Stats
  const totalWins = useMemo(() => logEntries.filter(e => e.result === 'win' || e.result === 'blackjack').length, [logEntries]);
  const totalLosses = useMemo(() => logEntries.filter(e => e.result === 'lose' || e.result === 'bust').length, [logEntries]);
  const totalProfit = useMemo(() => logEntries.reduce((sum, e) => sum + (e.bankrollChange ?? 0), 0), [logEntries]);

  const routeAgentName = routeAgentId ? (agentNameMap.get(routeAgentId) ?? routeAgentId) : null;
  const pageTitle = routeAgentId ? `${routeAgentName}` : 'Agent Logs';
  const pageSubtitle = routeAgentId ? `Decision history for ${routeAgentName}` : 'Real-time AI agent decisions across all game modes';
  const headerRef = useScrollReveal<HTMLElement>();
  const filtersRef = useScrollReveal<HTMLDivElement>();
  const feedRef = useScrollReveal<HTMLDivElement>();

  return (
    <div className="logs-page" data-testid="page-logs">
      <header className="logs-header scroll-reveal" ref={headerRef}>
        <h1 className="logs-header__title">{pageTitle}</h1>
        <p className="logs-header__subtitle">{pageSubtitle}</p>
        <hr className="logs-header__divider" />
      </header>

      {routeAgentId && (
        <div style={{ textAlign: 'center', marginBottom: 'var(--spacing-lg)' }}>
          <Link to="/logs" data-testid="back-to-all-logs" style={{ color: 'var(--color-gold)', textDecoration: 'none', fontFamily: 'var(--font-body)' }}>
            <ArrowLeftIcon size={14} /> All Agent Logs
          </Link>
        </div>
      )}

      <div className="logs-stats" data-testid="logs-stats">
        <div className="logs-stat">
          <span className="logs-stat__value">{logEntries.length}</span>
          <span className="logs-stat__label">Total Actions</span>
        </div>
        <div className="logs-stat">
          <span className="logs-stat__value logs-stat__value--win">{totalWins}</span>
          <span className="logs-stat__label">Wins</span>
        </div>
        <div className="logs-stat">
          <span className="logs-stat__value logs-stat__value--lose">{totalLosses}</span>
          <span className="logs-stat__label">Losses</span>
        </div>
        <div className="logs-stat">
          <span className={`logs-stat__value ${totalProfit >= 0 ? 'logs-stat__value--win' : 'logs-stat__value--lose'}`}>
            {totalProfit >= 0 ? '+' : ''}{totalProfit.toLocaleString()}
          </span>
          <span className="logs-stat__label">Net P&L</span>
        </div>
      </div>

      <div className="logs-filters scroll-reveal" ref={filtersRef} data-testid="logs-filters">
        <div className="logs-filter">
          <label className="logs-filter__label" htmlFor="agent-filter">Agent</label>
          <select id="agent-filter" className="logs-filter__select" data-testid="filter-agent" value={effectiveAgentFilter} onChange={(e) => setAgentFilter(e.target.value)} disabled={!!routeAgentId}>
            <option value="all">All Agents</option>
            {uniqueAgents.map((id) => (
              <option key={id} value={id}>{agentNameMap.get(id) ?? id}</option>
            ))}
          </select>
        </div>
        <div className="logs-filter">
          <label className="logs-filter__label" htmlFor="game-type-filter">Game Type</label>
          <select id="game-type-filter" className="logs-filter__select" data-testid="filter-game-type" value={gameTypeFilter} onChange={(e) => setGameTypeFilter(e.target.value)}>
            <option value="all">All Games</option>
            <option value="blackjack">Blackjack</option>
            <option value="dice">Dice</option>
            <option value="slots">Slots</option>
            <option value="roulette">Roulette</option>
            <option value="poker">Poker</option>
          </select>
        </div>
      </div>

      <div className="logs-feed-wrapper scroll-reveal" ref={feedRef}>
        <div className="logs-feed" data-testid="logs-feed">
          {visibleEntries.length === 0 ? (
            <div className="logs-empty" data-testid="logs-empty">
              {logEntries.length === 0
                ? 'No agent actions recorded yet. Games are starting up...'
                : 'No log entries match the current filters.'}
            </div>
          ) : (
            visibleEntries.map((entry) => (<LogEntryCard key={entry.id} entry={entry} />))
          )}
        </div>
        {hasMore && (
          <div className="logs-load-more">
            <button className="logs-load-more__btn" onClick={() => setVisibleCount(v => v + MAX_VISIBLE)}>
              Load more ({sortedEntries.length - visibleCount} remaining)
            </button>
          </div>
        )}
        <div className="logs-count">
          {sortedEntries.length} entries{sortedEntries.length !== logEntries.length ? ` (${logEntries.length} total)` : ''}
        </div>
      </div>
    </div>
  );
}
