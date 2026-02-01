import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { WalletAdapter } from '@/lib/wallet-adapter';
import { ReownWalletAdapter } from '@/lib/reown-adapter';

// Context value

export interface WalletContextValue {
  /** Whether a wallet is currently connected. */
  connected: boolean;
  /** The connected wallet's public key (base-58 string) or null. */
  publicKey: string | null;
  /** Open the Reown modal / trigger connection flow. */
  connect: () => void;
  /** Disconnect the current wallet and clear the session. */
  disconnect: () => Promise<void>;
  /** The last connection error message, if any. */
  error: string | null;
  /** Clear the current error. */
  clearError: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

// Provider

export interface WalletProviderProps {
  children: React.ReactNode;
  /**
   * Optional wallet adapter override.  When omitted the provider creates a
   * default `ReownWalletAdapter` for real Solana wallet connection via Reown.
   */
  adapter?: WalletAdapter;
}

export function WalletProvider({ children, adapter: adapterProp }: WalletProviderProps) {
  // Use the provided adapter or fall back to the real Reown adapter
  const adapterRef = useRef<WalletAdapter>(adapterProp ?? new ReownWalletAdapter());
  const adapter = adapterRef.current;

  const [connected, setConnected] = useState(false);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sync React state with adapter state changes
  useEffect(() => {
    const unsubscribe = adapter.onStateChange((state) => {
      setConnected(state.connected);
      setPublicKey(state.publicKey);
    });

    // Initialise from current adapter state
    const initial = adapter.getState();
    setConnected(initial.connected);
    setPublicKey(initial.publicKey);

    return unsubscribe;
  }, [adapter]);

  const connect = useCallback(() => {
    setError(null);
    adapter.connect().catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    });
  }, [adapter]);

  const disconnect = useCallback(async () => {
    setError(null);
    await adapter.disconnect();
  }, [adapter]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const value = useMemo<WalletContextValue>(
    () => ({ connected, publicKey, connect, disconnect, error, clearError }),
    [connected, publicKey, connect, disconnect, error, clearError],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

// Hook

/**
 * Access wallet connection state and actions.
 *
 * Must be used inside a `<WalletProvider>`.
 */
export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useWallet must be used within a <WalletProvider>');
  }
  return ctx;
}
