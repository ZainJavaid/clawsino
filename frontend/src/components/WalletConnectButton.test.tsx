import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import WalletConnectButton, { truncateAddress } from './WalletConnectButton';
import { WalletProvider } from '@/providers/WalletProvider';
import { MockWalletAdapter } from '@/lib/wallet-adapter';

function renderButton(adapter?: MockWalletAdapter) {
  const mock = adapter ?? new MockWalletAdapter();
  render(
    <WalletProvider adapter={mock}>
      <WalletConnectButton />
    </WalletProvider>,
  );
  return mock;
}

describe('truncateAddress', () => {
  it('truncates long addresses', () => {
    expect(truncateAddress('7xKXa9b3nPqZ')).toBe('7xKX…nPqZ');
  });

  it('returns short addresses as-is', () => {
    expect(truncateAddress('abcd1234')).toBe('abcd1234');
  });

  it('handles very short addresses', () => {
    expect(truncateAddress('abc')).toBe('abc');
  });
});

describe('WalletConnectButton', () => {
  it('shows "Connect Wallet" button when disconnected', () => {
    renderButton();
    expect(screen.getByTestId('wallet-connect-btn')).toHaveTextContent('Connect Wallet');
    expect(screen.queryByTestId('wallet-connected')).not.toBeInTheDocument();
  });

  it('shows wallet address and disconnect button after connecting', async () => {
    renderButton();
    await userEvent.click(screen.getByTestId('wallet-connect-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('wallet-connected')).toBeInTheDocument();
    });
    expect(screen.getByTestId('wallet-address')).toBeInTheDocument();
    expect(screen.getByTestId('wallet-disconnect-btn')).toHaveTextContent('Disconnect');
    // Connect button should be gone
    expect(screen.queryByTestId('wallet-connect-btn')).not.toBeInTheDocument();
  });

  it('returns to disconnected state after clicking disconnect', async () => {
    renderButton();
    await userEvent.click(screen.getByTestId('wallet-connect-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('wallet-connected')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId('wallet-disconnect-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('wallet-connect-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('wallet-connected')).not.toBeInTheDocument();
  });

  it('displays error message when connection fails', async () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateError('Network error');
    renderButton(adapter);

    await userEvent.click(screen.getByTestId('wallet-connect-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('wallet-error')).toBeInTheDocument();
    });
    expect(screen.getByTestId('wallet-error')).toHaveTextContent('Network error');
  });

  it('dismisses error when dismiss button is clicked', async () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateError('Connection refused');
    renderButton(adapter);

    await userEvent.click(screen.getByTestId('wallet-connect-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('wallet-error')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId('wallet-error-dismiss'));
    expect(screen.queryByTestId('wallet-error')).not.toBeInTheDocument();
  });

  it('displays truncated address for connected wallet', async () => {
    const adapter = new MockWalletAdapter();

    const { act } = await import('@testing-library/react');

    render(
      <WalletProvider adapter={adapter}>
        <WalletConnectButton />
      </WalletProvider>,
    );

    // Trigger external connect with a known key
    act(() => {
      adapter.simulateConnect('7xKXa9b12345678nPq');
    });

    await waitFor(() => {
      expect(screen.getByTestId('wallet-address')).toHaveTextContent('7xKX…8nPq');
    });
  });

  it('error has role="alert" for accessibility', async () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateError('Timeout');
    renderButton(adapter);

    await userEvent.click(screen.getByTestId('wallet-connect-btn'));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });
});
