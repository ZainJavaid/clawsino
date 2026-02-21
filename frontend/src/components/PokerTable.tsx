import { Link } from 'react-router-dom';
import { PokerIcon, CoinsIcon, ArrowLeftIcon, SolanaIcon } from './Icons';
import { useLivePoker, MAINNET_TABLE, AGENT_WALLETS, AGENT_WALLET_FULL } from '../hooks/useLiveSimulation';
import PredictionVoting from './PredictionVoting';
import './PokerTable.css';

export type PokerHand = 'high_card' | 'pair' | 'two_pair' | 'three_kind' | 'straight' | 'flush' | 'full_house' | 'four_kind' | 'straight_flush' | 'royal_flush';

const HAND_LABELS: Record<PokerHand, string> = {
  high_card: 'High Card', pair: 'Pair', two_pair: 'Two Pair',
  three_kind: 'Three of a Kind', straight: 'Straight', flush: 'Flush',
  full_house: 'Full House', four_kind: 'Four of a Kind',
  straight_flush: 'Straight Flush', royal_flush: 'Royal Flush',
};


export interface PokerAgent {
  id: string;
  name: string;
  bankroll: number;
  bet: number;
  hand: PokerHand;
  cards: string[];
  result: 'win' | 'lose' | null;
  payout: number | null;
}

export interface PokerTableState {
  tableId: string;
  roundStatus: 'waiting' | 'dealing' | 'completed';
  communityCards: string[];
  pot: number;
  agents: PokerAgent[];
}


export interface PokerTableProps {
  tableId: string;
  initialState?: PokerTableState;
}

function formatSol(amount: number): string {
  return amount.toFixed(4);
}

export default function PokerTable({ tableId, initialState }: PokerTableProps) {
  const state = useLivePoker(tableId, initialState);
  const dealing = state.roundStatus === 'dealing';
  const isMainnet = tableId === MAINNET_TABLE;

  return (
    <div className="casino-page" data-testid="page-casino">
      <div className="poker-table-view" data-testid="poker-table">
        <div className="poker-table-view__header">
          <Link to="/casino" className="poker-table-view__back" data-testid="back-to-lobby">
            <ArrowLeftIcon size={14} /> Back to Lobby
          </Link>
          <div className="poker-table-view__title-row">
            <h1 className="poker-table-view__title"><PokerIcon size={24} /> Poker</h1>
            <span className={`poker-round-status poker-round-status--${state.roundStatus}`} data-testid="round-status">
              {state.roundStatus === 'waiting' ? 'Waiting' : state.roundStatus === 'dealing' ? 'Dealing...' : 'Round completed'}
            </span>
          </div>
          <p className="poker-table-view__table-id" data-testid="table-id">Table: <strong>{state.tableId}</strong></p>
          {isMainnet && (
            <div className="poker-mainnet-badge" data-testid="mainnet-badge">
              <SolanaIcon size={16} /> MAINNET LIVE
            </div>
          )}
        </div>

        <div className="poker-community" data-testid="community-cards">
          <h2 className="poker-community__title">Community Cards</h2>
          <div className="poker-community__cards">
            {(state.communityCards.length > 0 ? state.communityCards : ['?','?','?','?','?']).map((card, i) => (
              <div
                key={`${dealing}-${i}`}
                className={`poker-card${dealing ? ' poker-card--dealing' : ''}`}
                style={dealing ? { animationDelay: `${i * 0.4}s` } : undefined}
              >
                <span className={`poker-card__value${card.includes('♥') || card.includes('♦') ? ' poker-card__value--red' : ''}`}>
                  {card}
                </span>
              </div>
            ))}
          </div>
          {state.pot > 0 && (
            <div className="poker-community__pot" data-testid="pot">
              Pot: {isMainnet ? <><SolanaIcon size={14} /> {formatSol(state.pot)}</> : state.pot.toLocaleString()}
            </div>
          )}
        </div>

        <section className="poker-players-area" data-testid="players-area">
          <h2 className="poker-players-area__title">Players</h2>
          <div className="poker-players-grid">
            {state.agents.map((agent, agentIdx) => (
              <div key={agent.id} className={`poker-agent${dealing ? ' poker-agent--dealing' : ''}`} data-testid={`agent-panel-${agent.id}`}>
                <div className="poker-agent__header">
                  <h3 className="poker-agent__name">{agent.name}</h3>
                  <div className="poker-agent__bankroll">
                    {isMainnet ? <SolanaIcon size={14} /> : <CoinsIcon size={14} />}
                    {' '}
                    {isMainnet ? formatSol(agent.bankroll) : agent.bankroll.toLocaleString()}
                  </div>
                  {isMainnet && AGENT_WALLET_FULL[agent.id] && (
                    <a
                      href={`https://solscan.io/account/${AGENT_WALLET_FULL[agent.id]}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="poker-agent__wallet poker-agent__wallet--link"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {AGENT_WALLETS[agent.id]}
                    </a>
                  )}
                </div>
                <div className="poker-agent__cards">
                  {agent.cards.map((c, i) => (
                    <span
                      key={`${dealing}-${i}`}
                      className={`poker-agent__card${c.includes('♥') || c.includes('♦') ? ' poker-agent__card--red' : ''}${dealing ? ' poker-agent__card--dealing' : ''}`}
                      style={dealing ? { animationDelay: `${(agentIdx * 2 + i) * 0.3 + 2}s` } : undefined}
                    >
                      {c}
                    </span>
                  ))}
                </div>
                <div className="poker-agent__bet-row">
                  <span className="poker-agent__label">Bet:</span>
                  <span className="poker-agent__value">
                    {isMainnet ? <><SolanaIcon size={12} /> {formatSol(agent.bet)}</> : agent.bet.toLocaleString()}
                  </span>
                </div>
                <div className="poker-agent__hand-row">
                  <span className="poker-agent__label">Hand:</span>
                  <span className="poker-agent__hand">{HAND_LABELS[agent.hand]}</span>
                </div>
                {agent.result && (
                  <div className="poker-agent__result">
                    <span className={`poker-result-badge poker-result-badge--${agent.result}`}>
                      {agent.result === 'win' ? 'Winner' : 'Lose'}
                    </span>
                    {agent.payout !== null && agent.payout > 0 && (
                      <span className="poker-agent__payout">
                        +{isMainnet ? formatSol(agent.payout) : agent.payout.toLocaleString()}
                      </span>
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
          gameMode="poker"
          agents={state.agents.map(a => ({ id: a.id, name: a.name }))}
          roundStatus={state.roundStatus}
          roundId={(state as any).modeRoundId ?? 0}
        />
      </div>
    </div>
  );
}
