/**
 * Real Reown (WalletConnect) adapter for Solana wallet connection.
 *
 * Uses @reown/appkit and @reown/appkit-adapter-solana to provide
 * actual wallet connectivity through the Reown modal.
 */
import { createAppKit } from '@reown/appkit';
import { SolanaAdapter } from '@reown/appkit-adapter-solana';
import { solana, solanaDevnet } from '@reown/appkit/networks';
import type { WalletAdapter, WalletAdapterState } from './wallet-adapter';
import { config } from './config';

export class ReownWalletAdapter implements WalletAdapter {
  private state: WalletAdapterState = { connected: false, publicKey: null };
  private listeners = new Set<(s: WalletAdapterState) => void>();
  private modal: ReturnType<typeof createAppKit> | null = null;
  private initialized = false;

  private init() {
    if (this.initialized) return;
    this.initialized = true;

    const solanaAdapter = new SolanaAdapter();

    this.modal = createAppKit({
      adapters: [solanaAdapter],
      networks: [solana, solanaDevnet],
      projectId: config.reownProjectId,
      metadata: {
        name: '$CLAWSINO',
        description: 'Autonomous AI Casino on Solana',
        url: window.location.origin,
        icons: [`${window.location.origin}/favicon.ico`],
      },
      features: {
        analytics: false,
      },
    });

    // Subscribe to appkit state changes
    this.modal.subscribeState((appState) => {
      const address = this.modal?.getAddress() ?? null;
      const isConnected = appState.open === false && !!address;

      if (isConnected && address) {
        this.state = { connected: true, publicKey: address };
      } else if (!address) {
        this.state = { connected: false, publicKey: null };
      }
      this.notify();
    });
  }

  async connect(): Promise<string> {
    this.init();
    if (!this.modal) throw new Error('AppKit not initialized');

    await this.modal.open();

    // Return current address or wait briefly for connection
    const address = this.modal.getAddress();
    if (address) {
      this.state = { connected: true, publicKey: address };
      this.notify();
      return address;
    }

    // The modal is async — the user will connect through the UI
    // and state will update via subscribeState
    return '';
  }

  async disconnect(): Promise<void> {
    if (this.modal) {
      await this.modal.disconnect();
    }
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
