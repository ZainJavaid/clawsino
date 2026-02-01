import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import { WalletProvider, useWallet } from './WalletProvider';
import { MockWalletAdapter } from '@/lib/wallet-adapter';

/** Helper component that exposes wallet context for testing. */
function WalletConsumer() {
  const { connected, publicKey, connect, disconnect, error, clearError } = useWallet();
  return (
    <div>
      <span data-testid="connected">{String(connected)}</span>
      <span data-testid="publicKey">{publicKey ?? 'null'}</span>
      <span data-testid="error">{error ?? 'null'}</span>
      <button data-testid="connect-btn" onClick={connect}>
        Connect
      </button>
      <button data-testid="disconnect-btn" onClick={() => void disconnect()}>
        Disconnect
      </button>
      <button data-testid="clear-error-btn" onClick={clearError}>
        Clear
      </button>
    </div>
  );
}

function renderWithProvider(adapter?: MockWalletAdapter) {
  const mock = adapter ?? new MockWalletAdapter();
  render(
    <WalletProvider adapter={mock}>
      <WalletConsumer />
    </WalletProvider>,
  );
  return mock;
}

describe('WalletProvider + useWallet', () => {
  it('starts disconnected with no public key', () => {
    renderWithProvider();
    expect(screen.getByTestId('connected').textContent).toBe('false');
    expect(screen.getByTestId('publicKey').textContent).toBe('null');
    expect(screen.getByTestId('error').textContent).toBe('null');
  });

  it('connect sets connected=true and publicKey', async () => {
    renderWithProvider();
    await userEvent.click(screen.getByTestId('connect-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('connected').textContent).toBe('true');
    });
    expect(screen.getByTestId('publicKey').textContent).not.toBe('null');
  });

  it('disconnect resets state to disconnected', async () => {
    renderWithProvider();
    await userEvent.click(screen.getByTestId('connect-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('connected').textContent).toBe('true');
    });

    await userEvent.click(screen.getByTestId('disconnect-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('connected').textContent).toBe('false');
      expect(screen.getByTestId('publicKey').textContent).toBe('null');
    });
  });

  it('connection error is captured and displayed', async () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateError('Wallet not found');
    renderWithProvider(adapter);

    await userEvent.click(screen.getByTestId('connect-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('error').textContent).toBe('Wallet not found');
    });
    // Should remain disconnected
    expect(screen.getByTestId('connected').textContent).toBe('false');
  });

  it('clearError resets the error state', async () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateError('Timeout');
    renderWithProvider(adapter);

    await userEvent.click(screen.getByTestId('connect-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('error').textContent).toBe('Timeout');
    });

    await userEvent.click(screen.getByTestId('clear-error-btn'));
    expect(screen.getByTestId('error').textContent).toBe('null');
  });

  it('external adapter state changes are reflected', async () => {
    const adapter = new MockWalletAdapter();
    renderWithProvider(adapter);

    act(() => {
      adapter.simulateConnect('7xKXa9b3nPq');
    });

    await waitFor(() => {
      expect(screen.getByTestId('connected').textContent).toBe('true');
      expect(screen.getByTestId('publicKey').textContent).toBe('7xKXa9b3nPq');
    });

    act(() => {
      adapter.simulateDisconnect();
    });

    await waitFor(() => {
      expect(screen.getByTestId('connected').textContent).toBe('false');
      expect(screen.getByTestId('publicKey').textContent).toBe('null');
    });
  });

  it('throws when useWallet is used outside WalletProvider', () => {
    // Suppress React error boundary console output
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<WalletConsumer />)).toThrow(
      'useWallet must be used within a <WalletProvider>',
    );
    spy.mockRestore();
  });
});
