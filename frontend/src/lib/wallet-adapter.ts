/**
 * Wallet adapter abstraction layer.
 *
 * In production this delegates to @reown/appkit with the Solana adapter.
 * For testing and development without the real Reown SDK, a mock
 * implementation can be injected via `createWalletAdapter`.
 */

export interface WalletAdapter {
  /** Attempt to connect a wallet. Resolves with the public key string. */
  connect(): Promise<string>;
  /** Disconnect the current wallet session. */
  disconnect(): Promise<void>;
  /** Register a listener for connection-state changes. Returns an unsubscribe fn. */
  onStateChange(cb: (state: WalletAdapterState) => void): () => void;
  /** Get the current state snapshot. */
  getState(): WalletAdapterState;
}

export interface WalletAdapterState {
  connected: boolean;
  publicKey: string | null;
}

// Factory – allows swapping the real Reown adapter for a mock in tests

export type WalletAdapterFactory = () => WalletAdapter;

/**
 * In-memory wallet adapter useful for unit / integration tests.
 *
 * Call `simulateConnect` / `simulateDisconnect` / `simulateError` to drive
 * state changes from the test side.
 */
export class MockWalletAdapter implements WalletAdapter {
  private state: WalletAdapterState = { connected: false, publicKey: null };
  private listeners = new Set<(s: WalletAdapterState) => void>();
  private nextError: string | null = null;

  /** Pre-program the next `connect()` call to reject with the given message. */
  simulateError(message: string): void {
    this.nextError = message;
  }

  /** Programmatically set connected state (useful for external triggers). */
  simulateConnect(publicKey: string): void {
    this.state = { connected: true, publicKey };
    this.notify();
  }

  /** Programmatically set disconnected state. */
  simulateDisconnect(): void {
    this.state = { connected: false, publicKey: null };
    this.notify();
  }

  async connect(): Promise<string> {
    if (this.nextError) {
      const msg = this.nextError;
      this.nextError = null;
      throw new Error(msg);
    }
    // Generate a deterministic-looking fake public key
    const pk = `${randomHex(4)}...${randomHex(4)}`;
    this.state = { connected: true, publicKey: pk };
    this.notify();
    return pk;
  }

  async disconnect(): Promise<void> {
    this.state = { connected: false, publicKey: null };
    this.notify();
  }

  onStateChange(cb: (s: WalletAdapterState) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  getState(): WalletAdapterState {
    return { ...this.state };
  }

  private notify(): void {
    const snapshot = this.getState();
    this.listeners.forEach((cb) => cb(snapshot));
  }
}

function randomHex(bytes: number): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < bytes * 2; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}
