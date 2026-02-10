import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import App from './App';
import { WalletProvider } from '@/providers/WalletProvider';
import { MockWalletAdapter } from '@/lib/wallet-adapter';

function renderWithRouter(initialRoute: string) {
  const adapter = new MockWalletAdapter();
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <WalletProvider adapter={adapter}>
        <App />
      </WalletProvider>
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  it('renders Landing page on /', () => {
    renderWithRouter('/');
    expect(screen.getByTestId('page-landing')).toBeInTheDocument();
  });

  it('renders Docs page on /docs', () => {
    renderWithRouter('/docs');
    expect(screen.getByTestId('page-docs')).toBeInTheDocument();
  });

  it('renders Casino page on /casino', () => {
    renderWithRouter('/casino');
    expect(screen.getByTestId('page-casino')).toBeInTheDocument();
  });

  it('renders Logs page on /logs', () => {
    renderWithRouter('/logs');
    expect(screen.getByTestId('page-logs')).toBeInTheDocument();
  });

  it('renders Casino page on /casino/blackjack/:tableId', () => {
    renderWithRouter('/casino/blackjack/table-1');
    expect(screen.getByTestId('page-casino')).toBeInTheDocument();
  });

  it('renders Casino page on /casino/dice/:tableId', () => {
    renderWithRouter('/casino/dice/table-2');
    expect(screen.getByTestId('page-casino')).toBeInTheDocument();
  });

  it('renders Logs page on /logs/:agentId', () => {
    renderWithRouter('/logs/agent-42');
    expect(screen.getByTestId('page-logs')).toBeInTheDocument();
  });
});
