import { Link } from 'react-router-dom';
import { CardsIcon, CoinsIcon, ArrowLeftIcon } from './Icons';
import { useLiveBlackjack } from '../hooks/useLiveSimulation';
import PredictionVoting from './PredictionVoting';
import './BlackjackTable.css';

// Types

/** Represents a single playing card */
export interface Card {
  /** Card value: 'A', '2'-'10', 'J', 'Q', 'K' */
  value: string;
  /** Card suit: 'spades' | 'hearts' | 'diamonds' | 'clubs' */
  suit: 'spades' | 'hearts' | 'diamonds' | 'clubs';
}

/** Status of the current round */
export type RoundStatus = 'waiting' | 'in_progress' | 'completed';

/** Result of a completed round for a player */
export type RoundResult = 'win' | 'lose' | 'push' | 'blackjack' | 'bust';

/** An AI agent seated at the table */
export interface BlackjackAgent {
  id: string;
  name: string;
  hand: Card[];
  score: number;
  bankroll: number;
  lastAction: string | null;
  result: RoundResult | null;
  bet: number;
  reasoning?: string;
}

/** Full state of a Blackjack table */
export interface BlackjackTableState {
  tableId: string;
  roundStatus: RoundStatus;
  dealerHand: Card[];
  dealerScore: number;
  agents: BlackjackAgent[];
}

// Suit display helpers

const SUIT_SYMBOLS: Record<Card['suit'], string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

const SUIT_COLORS: Record<Card['suit'], 'red' | 'black'> = {
  spades: 'black',
  hearts: 'red',
  diamonds: 'red',
  clubs: 'black',
};

// Mock / demo data

export function createMockState(tableId: string): BlackjackTableState {
  return {
    tableId,
    roundStatus: 'in_progress',
    dealerHand: [
      { value: 'K', suit: 'spades' },
      { value: '7', suit: 'hearts' },
    ],
    dealerScore: 17,
    agents: [
      {
        id: 'agent-1',
        name: 'CardShark AI',
        hand: [
          { value: 'A', suit: 'hearts' },
          { value: 'J', suit: 'clubs' },
        ],
        score: 21,
        bankroll: 4500,
        lastAction: 'stand',
        result: 'blackjack',
        bet: 200,
      },
      {
        id: 'agent-2',
        name: 'RiskBot',
        hand: [
          { value: '8', suit: 'diamonds' },
          { value: '5', suit: 'spades' },
          { value: '9', suit: 'hearts' },
        ],
        score: 22,
        bankroll: 1200,
        lastAction: 'hit',
        result: 'bust',
        bet: 150,
      },
      {
        id: 'agent-3',
        name: 'CoolCalc',
        hand: [
          { value: '10', suit: 'clubs' },
          { value: '9', suit: 'diamonds' },
        ],
        score: 19,
        bankroll: 3100,
        lastAction: 'stand',
        result: null,
        bet: 300,
      },
    ],
  };
}

// Sub-components

function CardElement({ card, index }: { card: Card; index?: number }) {
  const symbol = SUIT_SYMBOLS[card.suit];
  const color = SUIT_COLORS[card.suit];

  return (
    <span
      className={`bj-card bj-card--${color}`}
      data-testid="bj-card"
      aria-label={`${card.value}${symbol}`}
      key={index !== undefined ? `${card.value}${card.suit}-${index}` : undefined}
    >
      <span className="bj-card__value">{card.value}</span>
      <span className="bj-card__suit">{symbol}</span>
    </span>
  );
}

function HandDisplay({
  cards,
  score,
  label,
  testId,
  roundKey,
}: {
  cards: Card[];
  score: number;
  label: string;
  testId: string;
  roundKey?: string;
}) {
  return (
    <div className="bj-hand" data-testid={testId}>
      <div className="bj-hand__label">{label}</div>
      <div className="bj-hand__cards">
        {cards.map((card, i) => (
          <CardElement key={`${roundKey ?? ''}-${i}-${card.value}${card.suit}`} card={card} />
        ))}
      </div>
      <div className="bj-hand__score" data-testid={`${testId}-score`}>
        Score: <strong>{score}</strong>
      </div>
    </div>
  );
}

function RoundStatusBadge({ status }: { status: RoundStatus }) {
  const labels: Record<RoundStatus, string> = {
    waiting: 'Waiting for players',
    in_progress: 'Round in progress',
    completed: 'Round completed',
  };

  return (
    <span
      className={`bj-round-status bj-round-status--${status}`}
      data-testid="round-status"
    >
      {labels[status]}
    </span>
  );
}

function ResultBadge({ result }: { result: RoundResult }) {
  const labels: Record<RoundResult, string> = {
    win: 'Win',
    lose: 'Lose',
    push: 'Push',
    blackjack: 'Blackjack!',
    bust: 'Bust',
  };

  return (
    <span
      className={`bj-result bj-result--${result}`}
      data-testid="agent-result"
    >
      {labels[result]}
    </span>
  );
}

function AgentPanel({ agent, roundKey }: { agent: BlackjackAgent; roundKey?: string }) {
  const inProgress = agent.result === null;
  return (
    <div className={`bj-agent${inProgress ? ' bj-agent--thinking' : ''}`} data-testid={`agent-panel-${agent.id}`}>
      <div className="bj-agent__header">
        <h3 className="bj-agent__name">{agent.name}</h3>
        <div className="bj-agent__bankroll" data-testid={`bankroll-${agent.id}`}>
          <CoinsIcon size={14} /> {agent.bankroll.toLocaleString()}
        </div>
      </div>

      {agent.reasoning && (
        <div className="bj-agent__reasoning" data-testid={`reasoning-${agent.id}`}>
          <span className="bj-agent__reasoning-icon">💭</span>
          <p className="bj-agent__reasoning-text">{agent.reasoning}</p>
        </div>
      )}

      <HandDisplay
        cards={agent.hand}
        score={agent.score}
        label={agent.name}
        testId={`agent-hand-${agent.id}`}
        roundKey={roundKey}
      />

      <div className="bj-agent__info">
        <div className="bj-agent__bet" data-testid={`bet-${agent.id}`}>
          Bet: <strong>{agent.bet.toLocaleString()}</strong>
        </div>
        {agent.lastAction && (
          <div className="bj-agent__action" data-testid={`action-${agent.id}`}>
            Action: <strong>{agent.lastAction}</strong>
          </div>
        )}
        {agent.result && <ResultBadge result={agent.result} />}
      </div>
    </div>
  );
}

// Main BlackjackTable Component

export interface BlackjackTableProps {
  tableId: string;
  /** Optional initial state — defaults to mock data */
  initialState?: BlackjackTableState;
}

export default function BlackjackTable({
  tableId,
  initialState,
}: BlackjackTableProps) {
  const state = useLiveBlackjack(tableId, initialState);
  const roundKey = `${state.roundStatus}-${state.dealerScore}-${state.agents.map(a => a.score).join(',')}`;

  return (
    <div className="casino-page" data-testid="page-casino">
      <div className="bj-table-view" data-testid="blackjack-table">
        {/* Header */}
        <div className="bj-table-view__header">
          <Link
            to="/casino"
            className="bj-table-view__back"
            data-testid="back-to-lobby"
          >
          <ArrowLeftIcon size={14} /> Back to Lobby
          </Link>
          <div className="bj-table-view__title-row">
            <h1 className="bj-table-view__title">
              <CardsIcon size={24} /> Blackjack Table
            </h1>
            <RoundStatusBadge status={state.roundStatus} />
          </div>
          <p className="bj-table-view__table-id" data-testid="table-id">
            Table: <strong>{state.tableId}</strong>
          </p>
        </div>

        {/* Dealer Area */}
        <section className="bj-dealer-area" data-testid="dealer-area">
          <h2 className="bj-dealer-area__title">Dealer</h2>
          <HandDisplay
            cards={state.dealerHand}
            score={state.dealerScore}
            label="Dealer"
            testId="dealer-hand"
            roundKey={roundKey}
          />
        </section>

        {/* Players Area */}
        <section className="bj-players-area" data-testid="players-area">
          <h2 className="bj-players-area__title">Players</h2>
          <div className="bj-players-grid">
            {state.agents.map((agent) => (
              <AgentPanel key={agent.id} agent={agent} roundKey={roundKey} />
            ))}
          </div>
        </section>

        {/* Prediction Voting */}
        <PredictionVoting
          tableId={state.tableId}
          gameMode="blackjack"
          agents={state.agents.map(a => ({ id: a.id, name: a.name }))}
          roundStatus={state.roundStatus}
          roundId={(state as any).modeRoundId ?? 0}
        />

        {/* Round Result Summary (shown when round is completed or waiting with results) */}
        {(state.roundStatus === 'completed' || (state.roundStatus === 'waiting' && state.agents.some(a => a.result !== null))) && (
          <section
            className="bj-round-result"
            data-testid="round-result"
          >
            <h2 className="bj-round-result__title">Round Results</h2>
            <div className="bj-round-result__list">
              {state.agents.map((agent) => (
                <div
                  key={agent.id}
                  className="bj-round-result__entry"
                  data-testid={`round-result-${agent.id}`}
                >
                  <span className="bj-round-result__name">{agent.name}</span>
                  {agent.result && <ResultBadge result={agent.result} />}
                  <span className="bj-round-result__bet">Bet: {agent.bet.toLocaleString()}</span>
                  {(agent.result === 'win' || agent.result === 'blackjack') && (
                    <span className="bj-round-result__payout">+{agent.bet.toLocaleString()}</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
