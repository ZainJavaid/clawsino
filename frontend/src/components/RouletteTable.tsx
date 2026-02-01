import { Link } from 'react-router-dom';
import { RouletteIcon, CoinsIcon, ArrowLeftIcon } from './Icons';
import { useLiveRoulette } from '../hooks/useLiveSimulation';
import PredictionVoting from './PredictionVoting';
import './RouletteTable.css';

export type RouletteBetType = 'red' | 'black' | 'odd' | 'even' | 'number';

export interface RouletteAgent {
  id: string;
  name: string;
  bankroll: number;
  bet: number;
  betType: RouletteBetType;
  betValue: string;
  result: 'win' | 'lose' | null;
  payout: number | null;
}

export interface RouletteTableState {
  tableId: string;
  roundStatus: 'waiting' | 'spinning' | 'revealing' | 'completed';
  resultNumber: number | null;
  resultColor: 'red' | 'black' | 'green' | null;
  agents: RouletteAgent[];
}


export interface RouletteTableProps {
  tableId: string;
  initialState?: RouletteTableState;
}

export default function RouletteTable({ tableId, initialState }: RouletteTableProps) {
  const state = useLiveRoulette(tableId, initialState);
  const spinning = state.roundStatus === 'spinning';
  const showResult = state.roundStatus === 'completed' || state.roundStatus === 'revealing' || (state.roundStatus === 'waiting' && state.resultNumber !== null);

  return (
    <div className="casino-page" data-testid="page-casino">
      <div className="roulette-table-view" data-testid="roulette-table">
        <div className="roulette-table-view__header">
          <Link to="/casino" className="roulette-table-view__back" data-testid="back-to-lobby">
            <ArrowLeftIcon size={14} /> Back to Lobby
          </Link>
          <div className="roulette-table-view__title-row">
            <h1 className="roulette-table-view__title"><RouletteIcon size={24} /> Roulette</h1>
            <span className={`roulette-round-status roulette-round-status--${state.roundStatus}`} data-testid="round-status">
              {state.roundStatus === 'waiting' ? 'Waiting' : spinning ? 'Spinning...' : state.roundStatus === 'revealing' ? 'Revealing...' : 'Round completed'}
            </span>
          </div>
          <p className="roulette-table-view__table-id" data-testid="table-id">Table: <strong>{state.tableId}</strong></p>
        </div>

        <div className="roulette-wheel-area" data-testid="wheel-area">
          <div className={`roulette-wheel${spinning ? ' roulette-wheel--spinning' : ''}${showResult && state.resultColor ? ` roulette-wheel--result-${state.resultColor}` : ''}`}>
            <div className="roulette-wheel__inner">
              {showResult && state.resultNumber !== null ? (
                <span className={`roulette-wheel__number roulette-wheel__number--${state.resultColor}`} data-testid="result-number">
                  {state.resultNumber}
                </span>
              ) : (
                <span className="roulette-wheel__placeholder">?</span>
              )}
            </div>
          </div>
        </div>

        <section className="roulette-players-area" data-testid="players-area">
          <h2 className="roulette-players-area__title">Players</h2>
          <div className="roulette-players-grid">
            {state.agents.map(agent => (
              <div key={agent.id} className="roulette-agent" data-testid={`agent-panel-${agent.id}`}>
                <div className="roulette-agent__header">
                  <h3 className="roulette-agent__name">{agent.name}</h3>
                  <div className="roulette-agent__bankroll"><CoinsIcon size={14} /> {agent.bankroll.toLocaleString()}</div>
                </div>
                <div className="roulette-agent__bet-row">
                  <span className="roulette-agent__label">Bet:</span>
                  <span className="roulette-agent__value">{agent.bet.toLocaleString()} on {agent.betType === 'number' ? `#${agent.betValue}` : agent.betType}</span>
                </div>
                {showResult && agent.result && (
                  <div className="roulette-agent__result">
                    <span className={`roulette-result-badge roulette-result-badge--${agent.result}`}>
                      {agent.result === 'win' ? 'Win' : 'Lose'}
                    </span>
                    {agent.payout !== null && agent.payout > 0 && (
                      <span className="roulette-agent__payout">+{agent.payout.toLocaleString()}</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Prediction Voting */}
        <PredictionVoting
          tableId={state.tableId}
          gameMode="roulette"
          agents={state.agents.map(a => ({ id: a.id, name: a.name }))}
          roundStatus={state.roundStatus}
          roundId={(state as any).modeRoundId ?? 0}
        />
      </div>
    </div>
  );
}
