import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import NavBar, { isNavItemActive, NAV_ITEMS } from './NavBar';

// Mock useWallet to avoid needing WalletProvider
vi.mock('../hooks/useWallet', () => ({
  useWallet: () => ({ connected: false, publicKey: null, connect: () => {}, disconnect: async () => {}, error: null, clearError: () => {} }),
}));

function renderNavBar(initialRoute = '/') {
  render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <NavBar />
    </MemoryRouter>,
  );
}

// isNavItemActive — pure function tests

describe('isNavItemActive', () => {
  it('marks "/" active only for exact root path', () => {
    expect(isNavItemActive('/', '/')).toBe(true);
    expect(isNavItemActive('/', '/docs')).toBe(false);
    expect(isNavItemActive('/', '/casino')).toBe(false);
  });

  it('marks "/docs" active for exact match', () => {
    expect(isNavItemActive('/docs', '/docs')).toBe(true);
  });

  it('marks "/casino" active for nested routes', () => {
    expect(isNavItemActive('/casino', '/casino')).toBe(true);
    expect(isNavItemActive('/casino', '/casino/blackjack/123')).toBe(true);
    expect(isNavItemActive('/casino', '/casino/dice/456')).toBe(true);
  });

  it('marks "/logs" active for nested routes', () => {
    expect(isNavItemActive('/logs', '/logs')).toBe(true);
    expect(isNavItemActive('/logs', '/logs/agent-1')).toBe(true);
  });

  it('does not match partial path segments', () => {
    expect(isNavItemActive('/log', '/logs')).toBe(false);
    expect(isNavItemActive('/doc', '/docs')).toBe(false);
  });
});

// NAV_ITEMS constant

describe('NAV_ITEMS', () => {
  it('contains four navigation items', () => {
    expect(NAV_ITEMS).toHaveLength(4);
  });

  it('has correct labels and hrefs', () => {
    const labels = NAV_ITEMS.map((i) => i.label);
    expect(labels).toEqual(['Home', 'Docs', 'Casino', 'Logs']);

    const hrefs = NAV_ITEMS.map((i) => i.href);
    expect(hrefs).toEqual(['/', '/docs', '/casino', '/logs']);
  });
});

// NavBar component rendering

describe('NavBar', () => {
  it('renders the navbar element', () => {
    renderNavBar();
    expect(screen.getByTestId('navbar')).toBeInTheDocument();
  });

  it('renders the brand link with $CLAWSINO text', () => {
    renderNavBar();
    const brand = screen.getByTestId('navbar-brand');
    expect(brand).toHaveTextContent('$CLAWSINO');
  });

  it('renders all four navigation links', () => {
    renderNavBar();
    expect(screen.getByTestId('navbar-link-home')).toHaveTextContent('Home');
    expect(screen.getByTestId('navbar-link-docs')).toHaveTextContent('Docs');
    expect(screen.getByTestId('navbar-link-casino')).toHaveTextContent('Casino');
    expect(screen.getByTestId('navbar-link-logs')).toHaveTextContent('Logs');
  });

  it('renders the prediction score display', () => {
    renderNavBar();
    expect(screen.getByTestId('prediction-score')).toBeInTheDocument();
    expect(screen.getByText('Prediction Score')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  // --- Active state highlighting ---

  it('highlights "Home" as active on root route', () => {
    renderNavBar('/');
    const homeLink = screen.getByTestId('navbar-link-home');
    expect(homeLink).toHaveClass('navbar__link--active');
    expect(homeLink).toHaveAttribute('aria-current', 'page');

    // Others should NOT be active
    expect(screen.getByTestId('navbar-link-docs')).not.toHaveClass('navbar__link--active');
    expect(screen.getByTestId('navbar-link-casino')).not.toHaveClass('navbar__link--active');
    expect(screen.getByTestId('navbar-link-logs')).not.toHaveClass('navbar__link--active');
  });

  it('highlights "Docs" as active on /docs', () => {
    renderNavBar('/docs');
    expect(screen.getByTestId('navbar-link-docs')).toHaveClass('navbar__link--active');
    expect(screen.getByTestId('navbar-link-home')).not.toHaveClass('navbar__link--active');
  });

  it('highlights "Casino" as active on /casino', () => {
    renderNavBar('/casino');
    expect(screen.getByTestId('navbar-link-casino')).toHaveClass('navbar__link--active');
    expect(screen.getByTestId('navbar-link-home')).not.toHaveClass('navbar__link--active');
  });

  it('highlights "Casino" as active on nested casino route', () => {
    renderNavBar('/casino/blackjack/table-1');
    expect(screen.getByTestId('navbar-link-casino')).toHaveClass('navbar__link--active');
    expect(screen.getByTestId('navbar-link-home')).not.toHaveClass('navbar__link--active');
  });

  it('highlights "Logs" as active on /logs', () => {
    renderNavBar('/logs');
    expect(screen.getByTestId('navbar-link-logs')).toHaveClass('navbar__link--active');
    expect(screen.getByTestId('navbar-link-home')).not.toHaveClass('navbar__link--active');
  });

  it('highlights "Logs" as active on nested logs route', () => {
    renderNavBar('/logs/agent-42');
    expect(screen.getByTestId('navbar-link-logs')).toHaveClass('navbar__link--active');
    expect(screen.getByTestId('navbar-link-home')).not.toHaveClass('navbar__link--active');
  });

  it('does not set aria-current on inactive links', () => {
    renderNavBar('/docs');
    expect(screen.getByTestId('navbar-link-home')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('navbar-link-casino')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('navbar-link-logs')).not.toHaveAttribute('aria-current');
  });
});
