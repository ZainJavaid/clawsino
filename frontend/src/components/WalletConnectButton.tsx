import { useWallet } from '@/hooks/useWallet';
import './WalletConnectButton.css';

/**
 * Truncate a public key for display, e.g. "7xKXa9…3nPq".
 */
function truncateAddress(address: string): string {
  if (address.length <= 8) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export default function WalletConnectButton() {
  const { connected, publicKey, connect, disconnect, error, clearError } = useWallet();

  return (
    <div className="wallet-connect" data-testid="wallet-connect">
      {connected && publicKey ? (
        <div className="wallet-connect__connected" data-testid="wallet-connected">
          <span className="wallet-connect__address" data-testid="wallet-address">
            {truncateAddress(publicKey)}
          </span>
          <button
            className="wallet-connect__btn wallet-connect__btn--disconnect"
            data-testid="wallet-disconnect-btn"
            onClick={() => void disconnect()}
          >
            Disconnect
          </button>
        </div>
      ) : (
        <button
          className="wallet-connect__btn wallet-connect__btn--connect"
          data-testid="wallet-connect-btn"
          onClick={connect}
        >
          Connect Wallet
        </button>
      )}

      {error && (
        <div className="wallet-connect__error" data-testid="wallet-error" role="alert">
          <span className="wallet-connect__error-msg">{error}</span>
          <button
            className="wallet-connect__error-dismiss"
            data-testid="wallet-error-dismiss"
            onClick={clearError}
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

export { truncateAddress };
