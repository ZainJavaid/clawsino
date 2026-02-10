import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import Docs from './Docs';

function renderDocs() {
  render(
    <MemoryRouter initialEntries={['/docs']}>
      <Docs />
    </MemoryRouter>,
  );
}

// Requirement 7.1 — Documentation contains architecture, AI agents, game rules

describe('Requirement 7.1 — architecture, AI agents, and game rules', () => {
  it('renders the page-docs container', () => {
    renderDocs();
    expect(screen.getByTestId('page-docs')).toBeInTheDocument();
  });

  it('renders the Overview section', () => {
    renderDocs();
    expect(screen.getByTestId('section-overview')).toBeInTheDocument();
  });

  it('renders the AI Agents section with agent principles', () => {
    renderDocs();
    const section = screen.getByTestId('section-ai-agents');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Bankroll');
    expect(section.textContent).toContain('fallback');
  });

  it('renders the Technology section with agent vs AI comparison', () => {
    renderDocs();
    const section = screen.getByTestId('section-technology');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Regular AI');
    expect(section.textContent).toContain('$CLAWSINO Agent');
    expect(section.textContent).toContain('Solana');
  });

  it('renders the Blackjack Rules section', () => {
    renderDocs();
    const section = screen.getByTestId('section-blackjack-rules');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Hit');
    expect(section.textContent).toContain('Stand');
    expect(section.textContent).toContain('Double Down');
    expect(section.textContent).toContain('Dealer');
  });

  it('renders the Dice Rules section', () => {
    renderDocs();
    const section = screen.getByTestId('section-dice-rules');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Over');
    expect(section.textContent).toContain('Under');
    expect(section.textContent).toContain('payout');
  });

  it('renders the Slots Rules section', () => {
    renderDocs();
    const section = screen.getByTestId('section-slots-rules');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Cherry');
    expect(section.textContent).toContain('Seven');
    expect(section.textContent).toContain('Jackpot');
  });

  it('renders the Roulette Rules section', () => {
    renderDocs();
    const section = screen.getByTestId('section-roulette-rules');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Red');
    expect(section.textContent).toContain('Black');
    expect(section.textContent).toContain('35');
  });

  it('renders the Poker Rules section', () => {
    renderDocs();
    const section = screen.getByTestId('section-poker-rules');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Royal Flush');
    expect(section.textContent).toContain('fold');
  });

  it('renders the Transparency section', () => {
    renderDocs();
    const section = screen.getByTestId('section-transparency');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('VRF');
    expect(section.textContent).toContain('on-chain');
  });

  it('renders the Prediction Voting section', () => {
    renderDocs();
    const section = screen.getByTestId('section-prediction-voting');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Prediction');
    expect(section.textContent).toContain('wallet');
  });

  it('renders an overview section with project description', () => {
    renderDocs();
    const section = screen.getByTestId('section-overview');
    expect(section).toBeInTheDocument();
    expect(section.textContent).toContain('Solana');
    expect(section.textContent).toContain('AI agents');
  });
});

// Requirement 7.2 — Table of contents and section search

describe('Requirement 7.2 — TOC navigation and search', () => {
  it('renders the sidebar with table of contents', () => {
    renderDocs();
    expect(screen.getByTestId('docs-sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('docs-toc')).toBeInTheDocument();
  });

  it('renders TOC links for all sections', () => {
    renderDocs();
    expect(screen.getByTestId('toc-overview')).toBeInTheDocument();
    expect(screen.getByTestId('toc-ai-agents')).toBeInTheDocument();
    expect(screen.getByTestId('toc-technology')).toBeInTheDocument();
    expect(screen.getByTestId('toc-prediction-voting')).toBeInTheDocument();
    expect(screen.getByTestId('toc-blackjack-rules')).toBeInTheDocument();
    expect(screen.getByTestId('toc-dice-rules')).toBeInTheDocument();
    expect(screen.getByTestId('toc-slots-rules')).toBeInTheDocument();
    expect(screen.getByTestId('toc-roulette-rules')).toBeInTheDocument();
    expect(screen.getByTestId('toc-poker-rules')).toBeInTheDocument();
    expect(screen.getByTestId('toc-transparency')).toBeInTheDocument();
  });

  it('renders a search input', () => {
    renderDocs();
    expect(screen.getByTestId('docs-search-input')).toBeInTheDocument();
  });

  it('filters sections when searching', () => {
    renderDocs();
    const input = screen.getByTestId('docs-search-input');
    fireEvent.change(input, { target: { value: 'Blackjack' } });

    // Blackjack section should be visible
    expect(screen.getByTestId('section-blackjack-rules')).toBeInTheDocument();

    // Other sections should be hidden
    expect(screen.queryByTestId('section-overview')).not.toBeInTheDocument();
  });

  it('shows no-results message when search has no matches', () => {
    renderDocs();
    const input = screen.getByTestId('docs-search-input');
    fireEvent.change(input, { target: { value: 'xyznonexistent' } });

    expect(screen.getByTestId('docs-no-results')).toBeInTheDocument();
  });

  it('search is case-insensitive', () => {
    renderDocs();
    const input = screen.getByTestId('docs-search-input');
    fireEvent.change(input, { target: { value: 'dice' } });

    expect(screen.getByTestId('section-dice-rules')).toBeInTheDocument();
  });

  it('restores all sections when search is cleared', () => {
    renderDocs();
    const input = screen.getByTestId('docs-search-input');

    fireEvent.change(input, { target: { value: 'Blackjack' } });
    expect(screen.queryByTestId('section-overview')).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: '' } });
    expect(screen.getByTestId('section-overview')).toBeInTheDocument();
    expect(screen.getByTestId('section-blackjack-rules')).toBeInTheDocument();
  });

  it('marks the first section as active by default', () => {
    renderDocs();
    const tocLink = screen.getByTestId('toc-overview');
    expect(tocLink).toHaveAttribute('aria-current', 'true');
  });

  it('updates active section when a TOC link is clicked', () => {
    renderDocs();
    const agentsLink = screen.getByTestId('toc-ai-agents');
    fireEvent.click(agentsLink);

    expect(agentsLink).toHaveAttribute('aria-current', 'true');
    // Overview should no longer be active
    const overviewLink = screen.getByTestId('toc-overview');
    expect(overviewLink).not.toHaveAttribute('aria-current');
  });
});

// Requirement 7.3 — No tokenomics, roadmap, or SDK/API sections

describe('Requirement 7.3 — no tokenomics, roadmap, or SDK/API', () => {
  it('does not contain the word "tokenomics" (case-insensitive)', () => {
    renderDocs();
    const page = screen.getByTestId('page-docs');
    expect(page.textContent!.toLowerCase()).not.toContain('tokenomics');
  });

  it('does not contain the word "roadmap" (case-insensitive)', () => {
    renderDocs();
    const page = screen.getByTestId('page-docs');
    expect(page.textContent!.toLowerCase()).not.toContain('roadmap');
  });

  it('does not contain "SDK" or "API reference" as section titles', () => {
    renderDocs();
    const page = screen.getByTestId('page-docs');
    const text = page.textContent!.toLowerCase();
    expect(text).not.toContain('sdk reference');
    expect(text).not.toContain('api reference');
  });
});

// Requirement 7.4 — Smooth navigation without full page reload

describe('Requirement 7.4 — smooth navigation between sections', () => {
  it('TOC links use anchor hrefs for section IDs', () => {
    renderDocs();
    const agentsLink = screen.getByTestId('toc-ai-agents');
    expect(agentsLink).toHaveAttribute('href', '#ai-agents');
  });

  it('sections have matching IDs for anchor navigation', () => {
    renderDocs();
    const section = screen.getByTestId('section-ai-agents');
    expect(section).toHaveAttribute('id', 'ai-agents');
  });

  it('clicking TOC link does not trigger full page navigation', () => {
    renderDocs();
    const link = screen.getByTestId('toc-ai-agents');
    // Click should not throw or cause navigation away from the page
    fireEvent.click(link);
    // Page should still be rendered
    expect(screen.getByTestId('page-docs')).toBeInTheDocument();
  });

  it('all sections have IDs matching their TOC links', () => {
    renderDocs();
    const sectionIds = [
      'overview',
      'ai-agents',
      'technology',
      'prediction-voting',
      'blackjack-rules',
      'dice-rules',
      'slots-rules',
      'roulette-rules',
      'poker-rules',
      'transparency',
    ];
    sectionIds.forEach((id) => {
      const tocLink = screen.getByTestId(`toc-${id}`);
      expect(tocLink).toHaveAttribute('href', `#${id}`);
      expect(screen.getByTestId(`section-${id}`)).toHaveAttribute('id', id);
    });
  });
});
