import { useState, useEffect, useRef } from 'react';
import { useVoting } from '../hooks/useLiveSimulation';
import type { GameMode } from '../hooks/useLiveSimulation';
import { useWallet } from '../hooks/useWallet';
import './PredictionVoting.css';

// Global role state — persists across room navigation, resets on disconnect

type UserRole = 'viewer' | 'predictor' | null;

let globalRole: UserRole = null;
const roleListeners = new Set<() => void>();

function setGlobalRole(r: UserRole) {
  globalRole = r;
  roleListeners.forEach(cb => cb());
}

function useGlobalRole(connected: boolean): [UserRole, (r: UserRole) => void] {
  const [role, setRole] = useState<UserRole>(globalRole);
  const prevConnected = useRef(connected);

  useEffect(() => {
    const cb = () => setRole(globalRole);
    roleListeners.add(cb);
    return () => { roleListeners.delete(cb); };
  }, []);

  // Reset role when wallet disconnects
  useEffect(() => {
    if (prevConnected.current && !connected) {
      setGlobalRole(null);
    }
    prevConnected.current = connected;
  }, [connected]);

  return [role, setGlobalRole];
}

// Component

interface PredictionVotingProps {
  tableId: string;
  gameMode: GameMode;
  agents: Array<{ id: string; name: string }>;
  roundStatus: string;
  roundId: number;
}

const AGENT_COLORS = [
  'rgba(220, 38, 38, 1.0)',
  'rgba(220, 38, 38, 0.8)',
  'rgba(220, 38, 38, 0.6)',
  'rgba(220, 38, 38, 0.45)',
  'rgba(220, 38, 38, 0.3)',
  'rgba(220, 38, 38, 0.15)',
];

export default function PredictionVoting({ tableId, gameMode, agents, roundStatus, roundId }: PredictionVotingProps) {
  const { canVote, hasVoted, votedAgentId, distribution, vote } = useVoting(tableId, gameMode, roundId, roundStatus);
  const { connected, connect } = useWallet();
  const [role, setRole] = useGlobalRole(connected);
  const isWaiting = roundStatus === 'waiting';

  const totalVotes = Object.values(distribution).reduce((s, v) => s + v, 0);

  // Distribution bar (shared between viewer and predictor)
  const distributionBar = totalVotes > 0 ? (
    <div className="prediction-voting__distribution" data-testid="vote-distribution">
      {agents.map((agent, i) => {
        const count = distribution[agent.id] || 0;
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        return (
          <div
            key={agent.id}
            className="prediction-voting__segment"
            style={{ width: `${pct}%`, backgroundColor: AGENT_COLORS[i] }}
            data-testid={`vote-segment-${agent.id}`}
          >
            {pct >= 10 && <span className="prediction-voting__segment-label">{pct}%</span>}
          </div>
        );
      })}
    </div>
  ) : null;

  // Role selection screen
  if (role === null) {
    return (
      <div className="prediction-voting" data-testid="prediction-voting">
        <div className="prediction-voting__header">
          <span className="prediction-voting__title">Choose Your Role</span>
        </div>
        <div className="prediction-voting__role-cards">
          <button className="prediction-voting__role-card" onClick={() => setRole('viewer')} data-testid="role-viewer">
            <span className="prediction-voting__role-emoji">👀</span>
            <span className="prediction-voting__role-label">Viewer</span>
            <span className="prediction-voting__role-desc">Just watch the action</span>
          </button>
          <button className="prediction-voting__role-card prediction-voting__role-card--accent" onClick={() => setRole('predictor')} data-testid="role-predictor">
            <span className="prediction-voting__role-emoji">🎯</span>
            <span className="prediction-voting__role-label">Predictor</span>
            <span className="prediction-voting__role-desc">Predict winners, earn score</span>
          </button>
        </div>
      </div>
    );
  }

  // Viewer mode
  if (role === 'viewer') {
    return (
      <div className="prediction-voting" data-testid="prediction-voting">
        <div className="prediction-voting__header">
          <span className="prediction-voting__title">Predictions</span>
        </div>
        {distributionBar}
      </div>
    );
  }

  // Predictor mode — require wallet
  if (!connected) {
    return (
      <div className="prediction-voting" data-testid="prediction-voting">
        <div className="prediction-voting__header">
          <span className="prediction-voting__title">Predict the Winner</span>
        </div>
        <div className="prediction-voting__wallet-required">
          <p>Connect your wallet to make predictions</p>
          <button className="prediction-voting__connect-btn" onClick={connect} data-testid="prediction-connect-wallet">
            Connect Wallet
          </button>
        </div>
      </div>
    );
  }

  // Predictor mode — wallet connected
  const disabled = !canVote;

  return (
    <div className="prediction-voting" data-testid="prediction-voting">
      <div className="prediction-voting__header">
        <span className="prediction-voting__title">Predict the Winner</span>
        <div className="prediction-voting__header-right">
          {isWaiting && <span className="prediction-voting__phase">Voting Open</span>}
          {!isWaiting && <span className="prediction-voting__phase prediction-voting__phase--closed">Voting Closed</span>}
        </div>
      </div>

      <div className="prediction-voting__buttons">
        {agents.map((agent, i) => {
          const isVoted = votedAgentId === agent.id;
          return (
            <button
              key={agent.id}
              className={`prediction-voting__btn${isVoted ? ' prediction-voting__btn--voted' : ''}${disabled ? ' prediction-voting__btn--disabled' : ''}`}
              onClick={() => vote(agent.id)}
              disabled={disabled}
              data-testid={`vote-btn-${agent.id}`}
              style={{ '--agent-color': AGENT_COLORS[i] } as React.CSSProperties}
            >
              <span className="prediction-voting__btn-name">{agent.name}</span>
              {isVoted && <span className="prediction-voting__btn-check">Voted ✓</span>}
            </button>
          );
        })}
      </div>

      {distributionBar}
    </div>
  );
}
