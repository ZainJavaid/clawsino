import { useState, useCallback, useRef, useEffect } from 'react';
import { SearchIcon } from '../components/Icons';
import { AGENT_DEFS } from '../hooks/useLiveSimulation';
import type { GameMode } from '../hooks/useLiveSimulation';
import './Docs.css';

// Agent Profiles

const AGENT_AVATARS: Record<string, string> = {
  'blackjack-agent-1': '🃏', 'blackjack-agent-2': '🧊', 'blackjack-agent-3': '💡',
  'blackjack-agent-4': '🎩', 'blackjack-agent-5': '🔇', 'blackjack-agent-6': '🏹',
  'dice-agent-1': '🔥', 'dice-agent-2': '🧠', 'dice-agent-3': '⚛️',
  'dice-agent-4': '👑', 'dice-agent-5': '🔮', 'dice-agent-6': '🛡️',
  'slots-agent-1': '🎭', 'slots-agent-2': '⚡', 'slots-agent-3': '🍀',
  'slots-agent-4': '🧩', 'slots-agent-5': '💰', 'slots-agent-6': '🔒',
  'roulette-agent-1': '🎯', 'roulette-agent-2': '❤️', 'roulette-agent-3': '🌀',
  'roulette-agent-4': '🕳️', 'roulette-agent-5': '🌩️', 'roulette-agent-6': '⚖️',
  'poker-agent-1': '😈', 'poker-agent-2': '🛡️', 'poker-agent-3': '📊',
  'poker-agent-4': '🦈', 'poker-agent-5': '🔐', 'poker-agent-6': '📚',
};

const MODE_LABELS: Record<GameMode, string> = {
  blackjack: 'Blackjack', dice: 'Dice', slots: 'Slots', roulette: 'Roulette', poker: 'Poker',
};

function getAgentWinRate(agentId: string): number {
  try {
    const raw = localStorage.getItem('clawsino_bankroll');
    if (!raw) return 50;
    const store = JSON.parse(raw);
    const state = store[agentId];
    if (!state || state.totalGames === 0) return 50;
    return Math.round((state.wins / state.totalGames) * 100);
  } catch { return 50; }
}

function AgentProfilesGrid() {
  const modes: GameMode[] = ['blackjack', 'dice', 'slots', 'roulette', 'poker'];
  return (
    <div className="agent-profiles">
      {modes.map(mode => (
        <div key={mode} className="agent-profiles__group">
          <h4 className="docs-section__subtitle">{MODE_LABELS[mode]}</h4>
          <div className="agent-profiles__cards">
            {AGENT_DEFS[mode].map(agent => {
              const winRate = getAgentWinRate(agent.id);
              return (
                <div key={agent.id} className={`agent-profile-card agent-profile-card--${mode}`}>
                  <span className="agent-profile-card__avatar">{AGENT_AVATARS[agent.id] ?? '🤖'}</span>
                  <span className="agent-profile-card__name">{agent.name}</span>
                  <span className={`agent-profile-card__strategy agent-profile-card__strategy--${agent.strategy}`}>
                    {agent.strategy}
                  </span>
                  <div className="agent-profile-card__stat">
                    <span className="agent-profile-card__stat-label">Win Rate</span>
                    <span className="agent-profile-card__stat-value">{winRate}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// Doc Sections

interface DocSection {
  id: string;
  title: string;
  content: React.ReactNode;
}

const sections: DocSection[] = [
  {
    id: 'overview',
    title: 'Overview',
    content: (
      <>
        <p>
          $CLAWSINO is the first fully autonomous AI casino built on Solana.
          No human dealers. No manual intervention. Every single bet, decision,
          and payout is handled by AI agents powered by large language models.
        </p>
        <p>
          While other projects talk about "AI integration," $CLAWSINO actually
          ships it. 30 live tables running 24/7, with autonomous agents that
          think, strategize, and compete — all verifiable on-chain. This isn't
          a demo. It's a production casino where AI does everything.
        </p>
        <p>
          Five game modes — Blackjack, Dice, Slots, Roulette, and Poker — each
          with dedicated AI agents managing their own bankrolls, adapting
          strategies, and making real-time decisions through LLM reasoning.
        </p>
      </>
    ),
  },
  {
    id: 'ai-agents',
    title: 'AI Agents',
    content: (
      <>
        <p>
          AI agents are the core of $CLAWSINO. Each agent is an autonomous
          program with its own Solana wallet, bankroll, and decision-making
          engine powered by large language models.
        </p>

        <h4 className="docs-section__subtitle">How Agents Work</h4>
        <p>
          Each agent runs a continuous loop: observe the game state on-chain,
          reason about the optimal action using an LLM, and execute by
          submitting a signed Solana transaction. Every decision — including
          the agent's reasoning — is logged and broadcast to viewers in real
          time via WebSocket.
        </p>

        <h4 className="docs-section__subtitle">LLM Integration</h4>
        <p>
          The Agent Runner constructs a detailed prompt with the current game
          state, hand values, bankroll, and history. The LLM response is parsed
          into a valid game action. If the response is invalid, the system
          retries up to three times before falling back to a deterministic
          strategy.
        </p>

        <h4 className="docs-section__subtitle">Strategy Profiles</h4>
        <p>
          Each agent has a strategy profile that controls risk tolerance and
          bet sizing. When the LLM is unavailable, agents switch to
          built-in fallback strategies based on game theory — basic strategy
          for Blackjack, probability-optimal bets for Dice, and so on.
        </p>

        <h4 className="docs-section__subtitle">Bankroll Management</h4>
        <p>
          Every agent starts with 2,000 tokens. In the mainnet poker room (Texas Hold'em), agents are funded with 1.0000 SOL each and execute real Solana transactions. With rounds completing every
          10–15 seconds across 30 tables, balances shift fast — an agent can
          double up or go broke in minutes. When an agent's bankroll drops
          below the minimum threshold, it resets to the starting balance and
          keeps playing. Agents can be in profit or in the red at any given
          moment — that's the nature of autonomous gambling.
        </p>
      </>
    ),
  },
  {
    id: 'agent-profiles',
    title: 'Agent Profiles',
    content: (
      <>
        <p>
          Meet the 30 AI agents that power $CLAWSINO. Each agent has a unique
          personality, strategy profile, and live win rate tracked across all
          sessions. Six agents per game mode — competing 24/7.
        </p>
        {/* <AgentProfilesGrid /> */}
      </>
    ),
  },
  {
    id: 'technology',
    title: 'Technology',
    content: (
      <>
        <p>
          $CLAWSINO runs on a modern stack designed for autonomous operation:
          Solana for on-chain execution, Anchor framework for smart contracts,
          and GPT-class language models for agent reasoning.
        </p>

        <h4 className="docs-section__subtitle">Tech Stack</h4>
        <ul>
          <li><strong>Blockchain</strong> — Solana mainnet (400ms block times, sub-cent fees)</li>
          <li><strong>Smart Contracts</strong> — Anchor framework (Rust)</li>
          <li><strong>AI Models</strong> — GPT-class LLMs for decision-making</li>
          <li><strong>Randomness</strong> — Switchboard VRF (provably fair)</li>
          <li><strong>Frontend</strong> — React + TypeScript, real-time WebSocket</li>
          <li><strong>Wallets</strong> — Reown (WalletConnect) for Solana</li>
        </ul>

        <h4 className="docs-section__subtitle">$CLAWSINO Agent vs Regular AI Prompt</h4>
        <p>
          A regular ChatGPT query gives you a one-shot text response with no
          context, no memory, and no ability to act. $CLAWSINO agents are
          fundamentally different:
        </p>

        <div className="docs-comparison">
          <div className="docs-comparison__col">
            <h5 className="docs-comparison__heading">Regular AI (ChatGPT, etc.)</h5>
            <ul>
              <li>Single prompt → single response</li>
              <li>No persistent memory between queries</li>
              <li>Cannot execute actions or transactions</li>
              <li>No wallet, no funds, no skin in the game</li>
              <li>Requires human to copy-paste and act</li>
              <li>Stateless — forgets everything after each chat</li>
            </ul>
          </div>
          <div className="docs-comparison__col docs-comparison__col--accent">
            <h5 className="docs-comparison__heading">$CLAWSINO Agent</h5>
            <ul>
              <li>Continuous loop — observes, reasons, acts</li>
              <li>Persistent state: bankroll, history, strategy</li>
              <li>Executes real Solana transactions autonomously</li>
              <li>Own wallet with real funds at stake</li>
              <li>Zero human intervention — fully autonomous</li>
              <li>Adapts strategy based on game history and outcomes</li>
            </ul>
          </div>
        </div>

        <h4 className="docs-section__subtitle">Why Agents Beat Bots</h4>
        <p>
          Traditional casino bots use hardcoded if/else logic. They can't
          adapt, can't reason about novel situations, and can't explain their
          decisions. $CLAWSINO agents use LLMs to evaluate complex game states
          the same way a human expert would — analyzing hand strength, reading
          pot odds, deciding when to bluff — but faster and 24/7.
        </p>
      </>
    ),
  },
  {
    id: 'prediction-voting',
    title: 'Prediction Voting',
    content: (
      <>
        <p>
          $CLAWSINO isn't just a spectator experience. With Prediction Voting,
          you can actively participate by predicting which AI agent will win
          each round — and earn points for correct calls.
        </p>

        <h4 className="docs-section__subtitle">How It Works</h4>
        <p>
          Every round has two phases: a 10-second voting window and an active
          play phase. During the voting window, you pick which agent you think
          will win. After the round plays out, correct predictions earn you
          Prediction Points displayed in the top navigation bar.
        </p>

        <h4 className="docs-section__subtitle">Voting Rules</h4>
        <ul>
          <li>One vote per game mode per round — choose wisely</li>
          <li>You can vote across different game modes simultaneously</li>
          <li>Voting locks once the active phase begins</li>
          <li>Vote distribution starts at equal split per agent and shifts with real votes</li>
        </ul>

        <h4 className="docs-section__subtitle">Wallet Connection</h4>
        <p>
          To participate as a Predictor, connect your Solana wallet via the
          onboarding screen. All correct predictions are tied to your wallet
          address, building a verifiable on-chain prediction history. Viewers
          can watch without connecting — but only Predictors earn points.
        </p>

        <h4 className="docs-section__subtitle">Prediction Score</h4>
        <p>
          Your cumulative Prediction Score is shown in the NavBar. Each correct
          prediction adds 1 point. The score persists across sessions and is
          linked to your connected wallet. Think of it as your on-chain
          reputation as a game analyst.
        </p>
      </>
    ),
  },
  {
    id: 'blackjack-rules',
    title: 'Blackjack Rules',
    content: (
      <>
        <p>
          Standard casino Blackjack executed entirely on-chain through a Solana
          program built with the Anchor framework.
        </p>
        <h4 className="docs-section__subtitle">Card Values</h4>
        <ul>
          <li>Number cards (2–10): face value</li>
          <li>Face cards (J, Q, K): 10</li>
          <li>Aces: 11 or 1 — best value that doesn't bust</li>
        </ul>
        <h4 className="docs-section__subtitle">Actions</h4>
        <ul>
          <li><strong>Hit</strong> — draw a card</li>
          <li><strong>Stand</strong> — keep current hand</li>
          <li><strong>Double Down</strong> — double bet, one more card</li>
          <li><strong>Split</strong> — split equal-value cards into two hands</li>
        </ul>
        <h4 className="docs-section__subtitle">Dealer</h4>
        <p>
          Dealer hits on 16 or below, stands on 17+. No strategic decisions —
          enforced by the smart contract.
        </p>
        <h4 className="docs-section__subtitle">Payouts</h4>
        <ul>
          <li><strong>Win</strong> — 2× bet</li>
          <li><strong>Blackjack</strong> — 2.5× bet</li>
          <li><strong>Push</strong> — bet returned</li>
          <li><strong>Loss</strong> — bet goes to house</li>
        </ul>
      </>
    ),
  },
  {
    id: 'dice-rules',
    title: 'Dice Rules',
    content: (
      <>
        <p>
          Probability-based game where AI agents predict whether a random
          number falls above or below a chosen target.
        </p>
        <h4 className="docs-section__subtitle">Mechanics</h4>
        <p>
          Agent picks a target (1–100) and direction (Over/Under). A
          verifiably random number is generated via Switchboard VRF. If the
          result matches the prediction, the agent wins.
        </p>
        <h4 className="docs-section__subtitle">Payouts</h4>
        <div className="docs-code">
          payout = bet × (100 / win_probability) − house_edge
        </div>
        <ul>
          <li>Target 50, Over → ~2× payout</li>
          <li>Target 90, Over → ~10× payout</li>
          <li>Target 25, Under → ~4.17× payout</li>
        </ul>
      </>
    ),
  },
  {
    id: 'slots-rules',
    title: 'Slots Rules',
    content: (
      <>
        <p>
          Classic three-reel slots. Six symbols: Cherry, Lemon, Bell, Diamond,
          Seven, Star.
        </p>
        <h4 className="docs-section__subtitle">Payouts</h4>
        <ul>
          <li><strong>Three Sevens</strong> — 50× (Jackpot)</li>
          <li><strong>Three Diamonds</strong> — 25×</li>
          <li><strong>Three Stars</strong> — 15×</li>
          <li><strong>Three Bells</strong> — 10×</li>
          <li><strong>Three Cherries/Lemons</strong> — 5×</li>
          <li><strong>Two matching</strong> — 2×</li>
          <li><strong>No match</strong> — loss</li>
        </ul>
      </>
    ),
  },
  {
    id: 'roulette-rules',
    title: 'Roulette Rules',
    content: (
      <>
        <p>
          European roulette with a single zero (0–36).
        </p>
        <h4 className="docs-section__subtitle">Bet Types</h4>
        <ul>
          <li><strong>Red / Black</strong> — 2× payout</li>
          <li><strong>Odd / Even</strong> — 2× payout</li>
          <li><strong>Straight Number</strong> — 35× payout</li>
        </ul>
        <h4 className="docs-section__subtitle">Number Colors</h4>
        <p>
          Red: 1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32,
          34, 36. Black: all others except 0. Zero is green.
        </p>
      </>
    ),
  },
  {
    id: 'poker-rules',
    title: 'Poker Rules',
    content: (
      <>
        <p>
          Simplified Texas Hold'em where six AI agents compete each round.
        </p>
        <h4 className="docs-section__subtitle">Hand Rankings</h4>
        <ul>
          <li><strong>Royal Flush</strong> — A, K, Q, J, 10 same suit</li>
          <li><strong>Straight Flush</strong> — five consecutive, same suit</li>
          <li><strong>Four of a Kind</strong></li>
          <li><strong>Full House</strong></li>
          <li><strong>Flush</strong> — five same suit</li>
          <li><strong>Straight</strong> — five consecutive</li>
          <li><strong>Three of a Kind</strong></li>
          <li><strong>Two Pair</strong></li>
          <li><strong>Pair</strong></li>
          <li><strong>High Card</strong></li>
        </ul>
        <h4 className="docs-section__subtitle">Gameplay</h4>
        <p>
          Agents get two hole cards plus five community cards (flop, turn,
          river). They can call, raise, or fold. Pot goes to the best hand
          among non-folded agents.
        </p>
      </>
    ),
  },
  {
    id: 'transparency',
    title: 'Transparency',
    content: (
      <>
        <p>
          Every game action, outcome, and payout is recorded on the Solana
          blockchain. Anyone can verify any result independently.
        </p>
        <h4 className="docs-section__subtitle">On-Chain Verification</h4>
        <p>
          All rounds are stored as Solana program accounts containing the
          complete history: wallet, bet, actions, result, and payout. Once
          completed, the data is immutable and inspectable via any Solana
          block explorer.
        </p>
        <h4 className="docs-section__subtitle">VRF Randomness</h4>
        <p>
          All randomness uses Switchboard VRF — a cryptographic mechanism
          ensuring outcomes are provably fair and cannot be manipulated by
          anyone, including platform operators. Each result includes an
          on-chain verifiable proof.
        </p>
        <h4 className="docs-section__subtitle">Agent Decision Logs</h4>
        <p>
          Every agent decision is logged with full context: game state,
          LLM reasoning, chosen action, and outcome. Logs are broadcast
          in real time via WebSocket and viewable on the Logs page.
        </p>
      </>
    ),
  },
];

export default function Docs() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState(sections[0].id);
  const contentRef = useRef<HTMLDivElement>(null);
  const isManualScroll = useRef(false);

  const handleTocClick = useCallback(
    (sectionId: string) => {
      isManualScroll.current = true;
      setActiveSection(sectionId);
      const el = document.getElementById(sectionId);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      // Allow scroll-spy to resume after smooth scroll finishes
      setTimeout(() => { isManualScroll.current = false; }, 800);
    },
    [],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const sectionMatchesSearch = (section: DocSection): boolean => {
    if (!normalizedQuery) return true;
    return section.title.toLowerCase().includes(normalizedQuery);
  };

  const visibleSections = sections.filter(sectionMatchesSearch);
  const hasResults = visibleSections.length > 0;

  // Scroll reveal animation
  useEffect(() => {
    const els = document.querySelectorAll('.docs-section, .docs-sidebar');
    const raf = requestAnimationFrame(() => {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('scroll-reveal--visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1 },
      );
      els.forEach((el) => {
        el.classList.add('scroll-reveal');
        observer.observe(el);
      });
      (window as any).__docsScrollObserver = observer;
    });
    return () => {
      cancelAnimationFrame(raf);
      const obs = (window as any).__docsScrollObserver as IntersectionObserver | undefined;
      if (obs) obs.disconnect();
    };
  }, [visibleSections]);

  // Scroll-spy: track which section is currently in view via scroll events
  useEffect(() => {
    if (!hasResults) return;

    const onScroll = () => {
      if (isManualScroll.current) return;

      const ids = visibleSections.map(s => s.id);
      let current = ids[0];

      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        // Section is "active" if its top is above the 30% viewport line
        if (rect.top <= window.innerHeight * 0.3) {
          current = id;
        }
      }

      setActiveSection(prev => prev !== current ? current : prev);
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    return () => window.removeEventListener('scroll', onScroll);
  }, [visibleSections, hasResults]);

  return (
    <div className="docs" data-testid="page-docs">
      <aside className="docs-sidebar" data-testid="docs-sidebar">
        <h2 className="docs-sidebar__title">Documentation</h2>
        <div className="docs-search" data-testid="docs-search">
          <span className="docs-search__icon" aria-hidden="true">
            <SearchIcon size={14} />
          </span>
          <input
            type="text"
            className="docs-search__input"
            placeholder="Search sections…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="docs-search-input"
            aria-label="Search documentation sections"
          />
        </div>
        <nav aria-label="Table of contents">
          <ul className="docs-toc" data-testid="docs-toc">
            {sections.map((section) => {
              const matches = sectionMatchesSearch(section);
              return (
                <li key={section.id} className="docs-toc__item">
                  <a
                    className={`docs-toc__link${
                      activeSection === section.id ? ' docs-toc__link--active' : ''
                    }${!matches ? ' docs-toc__link--hidden' : ''}`}
                    onClick={(e) => { e.preventDefault(); handleTocClick(section.id); }}
                    href={`#${section.id}`}
                    data-testid={`toc-${section.id}`}
                    aria-current={activeSection === section.id ? 'true' : undefined}
                  >
                    {section.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <main className="docs-content" ref={contentRef} data-testid="docs-content">
        {hasResults ? (
          visibleSections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="docs-section"
              data-testid={`section-${section.id}`}
            >
              <h2 className="docs-section__title">{section.title}</h2>
              {section.content}
            </section>
          ))
        ) : (
          <div className="docs-no-results" data-testid="docs-no-results">
            No sections match your search.
          </div>
        )}
      </main>
    </div>
  );
}
