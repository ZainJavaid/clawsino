import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { SlotsIcon, CoinsIcon, ArrowLeftIcon, SLOT_SYMBOL_MAP } from './Icons';
import { useLiveSlots } from '../hooks/useLiveSimulation';
import PredictionVoting from './PredictionVoting';
import './SlotsTable.css';

// Types

export type SlotSymbol = 'cherry' | 'lemon' | 'bell' | 'diamond' | 'seven' | 'star';

export interface SlotsAgent {
  id: string;
  name: string;
  bankroll: number;
  bet: number;
  result: 'win' | 'lose' | null;
  payout: number | null;
  reels: [SlotSymbol, SlotSymbol, SlotSymbol];
}

export interface SlotsTableState {
  tableId: string;
  roundStatus: 'waiting' | 'spinning' | 'completed';
  agents: SlotsAgent[];
}

// Helpers


export function checkWin(reels: [SlotSymbol, SlotSymbol, SlotSymbol]): { won: boolean; multiplier: number } {
  if (reels[0] === reels[1] && reels[1] === reels[2]) {
    const sym = reels[0];
    if (sym === 'seven') return { won: true, multiplier: 50 };
    if (sym === 'diamond') return { won: true, multiplier: 25 };
    if (sym === 'star') return { won: true, multiplier: 15 };
    if (sym === 'bell') return { won: true, multiplier: 10 };
    return { won: true, multiplier: 5 };
  }
  if (reels[0] === reels[1] || reels[1] === reels[2]) {
    return { won: true, multiplier: 2 };
  }
  return { won: false, multiplier: 0 };
}

export function createMockState(tableId: string): SlotsTableState {
  return {
    tableId,
    roundStatus: 'completed',
    agents: [
      {
        id: 'agent-1', name: 'SlotBot', bankroll: 3200, bet: 100,
        result: 'win', payout: 500, reels: ['cherry', 'cherry', 'cherry'],
      },
      {
        id: 'agent-2', name: 'LuckyAI', bankroll: 1800, bet: 200,
        result: 'lose', payout: 0, reels: ['lemon', 'bell', 'diamond'],
      },
      {
        id: 'agent-3', name: 'SpinMaster', bankroll: 5500, bet: 50,
        result: 'win', payout: 2500, reels: ['seven', 'seven', 'seven'],
      },
    ],
  };
}

// Sub-components

const ALL_SYMBOLS: SlotSymbol[] = ['cherry', 'lemon', 'bell', 'diamond', 'seven', 'star'];

function ReelDisplay({ reels, spinning }: { reels: [SlotSymbol, SlotSymbol, SlotSymbol]; spinning: boolean }) {
  // Each reel stops sequentially: reel 0 first, then 1, then 2
  const [stopped, setStopped] = useState<[boolean, boolean, boolean]>([true, true, true]);
  const intervalRefs = useRef<(ReturnType<typeof setInterval> | null)[]>([null, null, null]);
  const [displaySymbols, setDisplaySymbols] = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>(reels);

  useEffect(() => {
    if (spinning) {
      // Start spinning all reels — cycle through random symbols
      setStopped([false, false, false]);
      for (let r = 0; r < 3; r++) {
        intervalRefs.current[r] = setInterval(() => {
          setDisplaySymbols(prev => {
            const next = [...prev] as [SlotSymbol, SlotSymbol, SlotSymbol];
            next[r] = ALL_SYMBOLS[Math.floor(Math.random() * ALL_SYMBOLS.length)];
            return next;
          });
        }, 80 + r * 20);
      }

      // Stop reels sequentially: 0 at 1s, 1 at 1.6s, 2 at 2.2s
      const timers: ReturnType<typeof setTimeout>[] = [];
      for (let r = 0; r < 3; r++) {
        timers.push(setTimeout(() => {
          if (intervalRefs.current[r]) {
            clearInterval(intervalRefs.current[r]!);
            intervalRefs.current[r] = null;
          }
          setDisplaySymbols(prev => {
            const next = [...prev] as [SlotSymbol, SlotSymbol, SlotSymbol];
            next[r] = reels[r];
            return next;
          });
          setStopped(prev => {
            const next = [...prev] as [boolean, boolean, boolean];
            next[r] = true;
            return next;
          });
        }, 1000 + r * 600));
      }

      return () => {
        timers.forEach(clearTimeout);
        intervalRefs.current.forEach(iv => { if (iv) clearInterval(iv); });
        intervalRefs.current = [null, null, null];
      };
    } else {
      // Not spinning — show final reels
      setStopped([true, true, true]);
      setDisplaySymbols(reels);
    }
  }, [spinning, reels[0], reels[1], reels[2]]);

  return (
    <div className={`slots-reels${spinning ? ' slots-reels--spinning' : ''}`} data-testid="slots-reels">
      {displaySymbols.map((sym, i) => (
        <div key={i} className={`slots-reel${!stopped[i] ? ' slots-reel--active' : ' slots-reel--landed'}`} data-testid={`reel-${i}`}>
          <span className="slots-reel__symbol">{SLOT_SYMBOL_MAP[sym]?.(32) ?? sym}</span>
        </div>
      ))}
    </div>
  );
}

function AgentPanel({ agent, spinning }: { agent: SlotsAgent; spinning: boolean }) {
  const showResult = !spinning && agent.result;
  return (
    <div className="slots-agent" data-testid={`agent-panel-${agent.id}`}>
      <div className="slots-agent__header">
        <h3 className="slots-agent__name">{agent.name}</h3>
        <div className="slots-agent__bankroll" data-testid={`bankroll-${agent.id}`}>
          <CoinsIcon size={14} /> {agent.bankroll.toLocaleString()}
        </div>
      </div>
      <ReelDisplay reels={agent.reels} spinning={spinning} />
      <div className="slots-agent__bet-row">
        <span className="slots-agent__label">Bet:</span>
        <span className="slots-agent__value" data-testid={`bet-${agent.id}`}>{agent.bet.toLocaleString()}</span>
      </div>
      {showResult && (
        <div className="slots-agent__result" data-testid={`result-${agent.id}`}>
          <span className={`slots-result-badge slots-result-badge--${agent.result}`}>
            {agent.result === 'win' ? 'Win' : 'Lose'}
          </span>
          {agent.payout !== null && agent.payout > 0 && (
            <span className="slots-agent__payout" data-testid={`payout-${agent.id}`}>
              +{agent.payout.toLocaleString()}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Main Component

export interface SlotsTableProps {
  tableId: string;
  initialState?: SlotsTableState;
}

export default function SlotsTable({ tableId, initialState }: SlotsTableProps) {
  const state = useLiveSlots(tableId, initialState);
  const spinning = state.roundStatus === 'spinning';

  return (
    <div className="casino-page" data-testid="page-casino">
      <div className="slots-table-view" data-testid="slots-table">
        <div className="slots-table-view__header">
          <Link to="/casino" className="slots-table-view__back" data-testid="back-to-lobby">
            <ArrowLeftIcon size={14} /> Back to Lobby
          </Link>
          <div className="slots-table-view__title-row">
            <h1 className="slots-table-view__title"><SlotsIcon size={24} /> Slots Machine</h1>
            <span className={`slots-round-status slots-round-status--${state.roundStatus}`} data-testid="round-status">
              {state.roundStatus === 'waiting' ? 'Waiting' : state.roundStatus === 'spinning' ? 'Spinning...' : 'Round completed'}
            </span>
          </div>
          <p className="slots-table-view__table-id" data-testid="table-id">
            Table: <strong>{state.tableId}</strong>
          </p>
        </div>

        <section className="slots-players-area" data-testid="players-area">
          <h2 className="slots-players-area__title">Players</h2>
          <div className="slots-players-grid">
            {state.agents.map(agent => (
              <AgentPanel key={agent.id} agent={agent} spinning={spinning} />
            ))}
          </div>
        </section>

        {/* Prediction Voting */}
        <PredictionVoting
          tableId={state.tableId}
          gameMode="slots"
          agents={state.agents.map(a => ({ id: a.id, name: a.name }))}
          roundStatus={state.roundStatus}
          roundId={(state as any).modeRoundId ?? 0}
        />
      </div>
    </div>
  );
}
