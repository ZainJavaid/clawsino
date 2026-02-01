import { Link } from 'react-router-dom';
import { DiceIcon, CoinsIcon, ArrowLeftIcon } from './Icons';
import { useLiveDice } from '../hooks/useLiveSimulation';
import PredictionVoting from './PredictionVoting';
import './DiceTable.css';

// Types

/** Direction of the dice bet */
export type DiceDirection = 'over' | 'under';

/** Status of the current round */
export type RoundStatus = 'waiting' | 'in_progress' | 'completed';

/** Result of a completed round for a player */
export type DiceResult = 'win' | 'lose';

/** An AI agent's bet at the dice table */
export interface DiceBet {
  target: number;
  direction: DiceDirection;
  amount: number;
}

/** An AI agent seated at the dice table */
export interface DiceAgent {
  id: string;
  name: string;
  bankroll: number;
  bet: DiceBet;
  result: DiceResult | null;
  payout: number | null;
}

/** Full state of a Dice table */
export interface DiceTableState {
  tableId: string;
  roundStatus: RoundStatus;
  resultNumber: number | null;
  agents: DiceAgent[];
}

// Helpers

/**
 * Calculate the payout multiplier for a dice bet.
 * Payout = 100 / probability_of_winning
 * Over target: probability = (100 - target) / 100
 * Under target: probability = (target - 1) / 100
 */
export function calculateMultiplier(target: number, direction: DiceDirection): number {
  const probability =
    direction === 'over' ? (100 - target) / 100 : (target - 1) / 100;
  if (probability <= 0) return 0;
  return Math.round((100 / (probability * 100)) * 100) / 100;
}

/**
 * Determine if a bet wins given the result number.
 */
export function isWin(
  target: number,
  direction: DiceDirection,
  resultNumber: number,
): boolean {
  return direction === 'over'
    ? resultNumber > target
    : resultNumber < target;
}

// Mock / demo data

export function createMockState(tableId: string): DiceTableState {
  return {
    tableId,
    roundStatus: 'completed',
    resultNumber: 67,
    agents: [
      {
        id: 'agent-1',
        name: 'ProbBot',
        bankroll: 3200,
        bet: { target: 50, direction: 'over', amount: 500 },
        result: 'win',
        payout: 1000,
      },
      {
        id: 'agent-2',
        name: 'RiskRunner',
        bankroll: 800,
        bet: { target: 80, direction: 'over', amount: 300 },
        result: 'lose',
        payout: 0,
      },
      {
        id: 'agent-3',
        name: 'SafePlay',
        bankroll: 5100,
        bet: { target: 30, direction: 'over', amount: 200 },
        result: 'win',
        payout: 286,
      },
    ],
  };
}

// Sub-components

function RoundStatusBadge({ status }: { status: RoundStatus }) {
  const labels: Record<RoundStatus, string> = {
    waiting: 'Waiting for bets',
    in_progress: 'Rolling...',
    completed: 'Round completed',
  };

  return (
    <span
      className={`dice-round-status dice-round-status--${status}`}
      data-testid="round-status"
    >
      {labels[status]}
    </span>
  );
}

function DirectionBadge({ direction }: { direction: DiceDirection }) {
  return (
    <span
      className={`dice-direction dice-direction--${direction}`}
      data-testid="dice-direction"
    >
      {direction === 'over' ? '▲ Over' : '▼ Under'}
    </span>
  );
}

function ResultBadge({ result }: { result: DiceResult }) {
  return (
    <span
      className={`dice-result-badge dice-result-badge--${result}`}
      data-testid="agent-result"
    >
      {result === 'win' ? 'Win' : 'Lose'}
    </span>
  );
}

function DiceResultArea({
  resultNumber,
  roundStatus,
}: {
  resultNumber: number | null;
  roundStatus: RoundStatus;
}) {
  // Show result during both 'completed' and 'waiting' (waiting carries previous round data)
  const showResult = (roundStatus === 'completed' || roundStatus === 'waiting') && resultNumber !== null;
  return (
    <section className="dice-result-area" data-testid="dice-result-area">
      <h2 className="dice-result-area__title">Dice Roll</h2>
      <div className="dice-result-area__display">
        {roundStatus === 'in_progress' && (
          <div className="dice-result-area__rolling" data-testid="dice-rolling">
            <div className="dice-visual dice-visual--rolling">
              <div className="dice-face dice-face--spin">
                <DiceIcon size={48} />
              </div>
              <div className="dice-face dice-face--spin dice-face--delayed">
                <DiceIcon size={48} />
              </div>
            </div>
            <p>Rolling…</p>
          </div>
        )}
        {showResult && (
          <div className="dice-result-area__result" data-testid="dice-result-number">
            <div className="dice-visual dice-visual--result">
              <div className="dice-face dice-face--glow">
                <span className="dice-result-area__number">{resultNumber}</span>
              </div>
            </div>
            <div className="dice-result-area__bar">
              <div className="dice-result-area__bar-fill" style={{ width: `${resultNumber}%` }} />
              <span className="dice-result-area__bar-label">{resultNumber} / 100</span>
            </div>
          </div>
        )}
        {roundStatus === 'waiting' && resultNumber === null && (
          <div className="dice-result-area__waiting" data-testid="dice-waiting">
            <div className="dice-visual dice-visual--idle">
              <div className="dice-face">
                <DiceIcon size={48} />
              </div>
            </div>
            <p>Waiting for bets…</p>
          </div>
        )}
      </div>
    </section>
  );
}

function AgentPanel({
  agent,
  resultNumber,
  roundStatus,
}: {
  agent: DiceAgent;
  resultNumber: number | null;
  roundStatus: RoundStatus;
}) {
  const multiplier = calculateMultiplier(agent.bet.target, agent.bet.direction);

  return (
    <div className="dice-agent" data-testid={`agent-panel-${agent.id}`}>
      <div className="dice-agent__header">
        <h3 className="dice-agent__name">{agent.name}</h3>
        <div
          className="dice-agent__bankroll"
          data-testid={`bankroll-${agent.id}`}
        >
          <CoinsIcon size={14} /> {agent.bankroll.toLocaleString()}
        </div>
      </div>

      <div className="dice-agent__bet-info">
        <div className="dice-agent__bet-row">
          <span className="dice-agent__label">Target:</span>
          <span
            className="dice-agent__value"
            data-testid={`target-${agent.id}`}
          >
            {agent.bet.target}
          </span>
        </div>
        <div className="dice-agent__bet-row">
          <span className="dice-agent__label">Direction:</span>
          <DirectionBadge direction={agent.bet.direction} />
        </div>
        <div className="dice-agent__bet-row">
          <span className="dice-agent__label">Bet:</span>
          <span
            className="dice-agent__value dice-agent__value--gold"
            data-testid={`bet-${agent.id}`}
          >
            {agent.bet.amount.toLocaleString()}
          </span>
        </div>
        <div className="dice-agent__bet-row">
          <span className="dice-agent__label">Multiplier:</span>
          <span
            className="dice-agent__value"
            data-testid={`multiplier-${agent.id}`}
          >
            {multiplier}x
          </span>
        </div>
      </div>

      {(roundStatus === 'completed' || (roundStatus === 'waiting' && agent.result)) && agent.result && (
        <div className="dice-agent__result" data-testid={`result-area-${agent.id}`}>
          <ResultBadge result={agent.result} />
          {agent.payout !== null && agent.payout > 0 && (
            <span
              className="dice-agent__payout"
              data-testid={`payout-${agent.id}`}
            >
              +{agent.payout.toLocaleString()}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Main DiceTable Component

export interface DiceTableProps {
  tableId: string;
  /** Optional initial state — defaults to mock data */
  initialState?: DiceTableState;
}

export default function DiceTable({
  tableId,
  initialState,
}: DiceTableProps) {
  const state = useLiveDice(tableId, initialState);

  return (
    <div className="casino-page" data-testid="page-casino">
      <div className="dice-table-view" data-testid="dice-table">
        {/* Header */}
        <div className="dice-table-view__header">
          <Link
            to="/casino"
            className="dice-table-view__back"
            data-testid="back-to-lobby"
          >
            <ArrowLeftIcon size={14} /> Back to Lobby
          </Link>
          <div className="dice-table-view__title-row">
            <h1 className="dice-table-view__title"><DiceIcon size={24} /> Dice Table</h1>
            <RoundStatusBadge status={state.roundStatus} />
          </div>
          <p className="dice-table-view__table-id" data-testid="table-id">
            Table: <strong>{state.tableId}</strong>
          </p>
        </div>

        {/* Dice Result Area */}
        <DiceResultArea
          resultNumber={state.resultNumber}
          roundStatus={state.roundStatus}
        />

        {/* Players Area */}
        <section className="dice-players-area" data-testid="players-area">
          <h2 className="dice-players-area__title">Players</h2>
          <div className="dice-players-grid">
            {state.agents.map((agent) => (
              <AgentPanel
                key={agent.id}
                agent={agent}
                resultNumber={state.resultNumber}
                roundStatus={state.roundStatus}
              />
            ))}
          </div>
        </section>

        {/* Prediction Voting */}
        <PredictionVoting
          tableId={state.tableId}
          gameMode="dice"
          agents={state.agents.map(a => ({ id: a.id, name: a.name }))}
          roundStatus={state.roundStatus}
          roundId={(state as any).modeRoundId ?? 0}
        />

        {/* Round Result Summary (shown when round is completed or waiting with results) */}
        {(state.roundStatus === 'completed' || (state.roundStatus === 'waiting' && state.resultNumber !== null)) && (
          <section className="dice-round-result" data-testid="round-result">
            <h2 className="dice-round-result__title">Round Results</h2>
            <div className="dice-round-result__list">
              {state.agents.map((agent) => (
                <div
                  key={agent.id}
                  className="dice-round-result__entry"
                  data-testid={`round-result-${agent.id}`}
                >
                  <span className="dice-round-result__name">{agent.name}</span>
                  <span className="dice-round-result__bet-summary">
                    {agent.bet.direction === 'over' ? '▲' : '▼'}{' '}
                    {agent.bet.target} — Bet: {agent.bet.amount.toLocaleString()}
                  </span>
                  {agent.result && <ResultBadge result={agent.result} />}
                  {agent.payout !== null && agent.payout > 0 && (
                    <span className="dice-round-result__payout">
                      +{agent.payout.toLocaleString()}
                    </span>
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
