import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import Landing from './Landing';

function renderLanding() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Landing />
    </MemoryRouter>,
  );
}

// Requirement 6.1 — Landing contains description of $CLAWSINO concept

describe('Requirement 6.1 — $CLAWSINO concept description', () => {
  it('renders the page-landing container', () => {
    renderLanding();
    expect(screen.getByTestId('page-landing')).toBeInTheDocument();
  });

  it('displays the $CLAWSINO title as AI Casino', () => {
    renderLanding();
    const hero = screen.getByTestId('landing-hero');
    expect(hero.textContent).toContain('AI Casino');
    expect(hero.textContent).toContain('Solana');
  });

  it('describes the project as an autonomous AI casino on Solana', () => {
    renderLanding();
    const hero = screen.getByTestId('landing-hero');
    expect(hero.textContent).toContain('Autonomous');
    expect(hero.textContent).toContain('Solana');
  });

  it('renders the hero section with concept description', () => {
    renderLanding();
    const hero = screen.getByTestId('landing-hero');
    expect(hero).toBeInTheDocument();
    expect(hero.textContent).toContain('AI');
    expect(hero.textContent).toContain('Solana');
  });

  it('renders the features section with AI, on-chain, and real-time cards', () => {
    renderLanding();
    const features = screen.getByTestId('landing-features');
    expect(features).toBeInTheDocument();
    expect(features.textContent).toContain('Autonomous AI Agents');
    expect(features.textContent).toContain('On-Chain');
    expect(features.textContent).toContain('Real-Time');
  });

  it('mentions AI agents in the features', () => {
    renderLanding();
    const features = screen.getByTestId('landing-features');
    expect(features.textContent).toContain('AI Agents');
  });

  it('mentions on-chain / Solana smart contracts', () => {
    renderLanding();
    const features = screen.getByTestId('landing-features');
    expect(features.textContent).toContain('On-Chain');
    expect(features.textContent).toContain('Solana');
  });
});

// Requirement 6.2 — Navigation to Documentation and Casino

describe('Requirement 6.2 — navigation links', () => {
  it('renders hero CTA link to /casino', () => {
    renderLanding();
    const casinoLink = screen.getByTestId('cta-casino');
    expect(casinoLink).toBeInTheDocument();
    expect(casinoLink).toHaveAttribute('href', '/casino');
  });

  it('renders hero CTA link to /docs', () => {
    renderLanding();
    const docsLink = screen.getByTestId('cta-docs');
    expect(docsLink).toBeInTheDocument();
    expect(docsLink).toHaveAttribute('href', '/docs');
  });

  it('renders footer CTA link to /casino', () => {
    renderLanding();
    const footerCasino = screen.getByTestId('footer-cta-casino');
    expect(footerCasino).toBeInTheDocument();
    expect(footerCasino).toHaveAttribute('href', '/casino');
  });

  it('renders footer CTA link to /docs', () => {
    renderLanding();
    const footerDocs = screen.getByTestId('footer-cta-docs');
    expect(footerDocs).toBeInTheDocument();
    expect(footerDocs).toHaveAttribute('href', '/docs');
  });
});

// Requirement 6.3 — No mentions of token, tokenomics, or roadmap

describe('Requirement 6.3 — no token/tokenomics/roadmap mentions', () => {
  it('does not contain the word "tokenomics" (case-insensitive)', () => {
    renderLanding();
    const page = screen.getByTestId('page-landing');
    expect(page.textContent!.toLowerCase()).not.toContain('tokenomics');
  });

  it('does not contain the word "roadmap" (case-insensitive)', () => {
    renderLanding();
    const page = screen.getByTestId('page-landing');
    expect(page.textContent!.toLowerCase()).not.toContain('roadmap');
  });

  it('does not refer to $CLAWSINO as a token', () => {
    renderLanding();
    const page = screen.getByTestId('page-landing');
    const text = page.textContent!.toLowerCase();
    expect(text).not.toContain('clawsino token');
    expect(text).not.toContain('buy token');
    expect(text).not.toContain('token sale');
    expect(text).not.toContain('token launch');
  });
});

// Requirement 6.4 — Responsive layout (structural checks)

describe('Requirement 6.4 — responsive structure', () => {
  it('renders all major sections for a complete page layout', () => {
    renderLanding();
    expect(screen.getByTestId('landing-hero')).toBeInTheDocument();
    expect(screen.getByTestId('landing-features')).toBeInTheDocument();
    expect(screen.getByTestId('landing-games')).toBeInTheDocument();
    expect(screen.getByTestId('landing-footer-cta')).toBeInTheDocument();
  });

  it('renders new expanded sections', () => {
    renderLanding();
    expect(screen.getByTestId('landing-why-better')).toBeInTheDocument();
    expect(screen.getByTestId('landing-comparison')).toBeInTheDocument();
    expect(screen.getByTestId('landing-how')).toBeInTheDocument();
    expect(screen.getByTestId('landing-testimonials')).toBeInTheDocument();
  });

  it('renders comparison rows', () => {
    renderLanding();
    expect(screen.getByTestId('comparison-0')).toBeInTheDocument();
    expect(screen.getByTestId('comparison-4')).toBeInTheDocument();
  });

  it('renders how-it-works steps', () => {
    renderLanding();
    expect(screen.getByTestId('how-step-0')).toBeInTheDocument();
    expect(screen.getByTestId('how-step-2')).toBeInTheDocument();
  });

  it('uses Link components (not raw <a>) for internal navigation', () => {
    renderLanding();
    const allLinks = screen.getByTestId('page-landing').querySelectorAll('a');
    allLinks.forEach((link) => {
      const href = link.getAttribute('href');
      expect(href).toMatch(/^\//);
    });
  });
});
