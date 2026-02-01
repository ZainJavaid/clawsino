import { describe, it, expect, vi } from 'vitest';
import { MockWalletAdapter } from './wallet-adapter';

describe('MockWalletAdapter', () => {
  it('starts in disconnected state', () => {
    const adapter = new MockWalletAdapter();
    const state = adapter.getState();
    expect(state.connected).toBe(false);
    expect(state.publicKey).toBeNull();
  });

  it('connect() transitions to connected state with a public key', async () => {
    const adapter = new MockWalletAdapter();
    const pk = await adapter.connect();
    expect(pk).toBeTruthy();
    expect(adapter.getState().connected).toBe(true);
    expect(adapter.getState().publicKey).toBe(pk);
  });

  it('disconnect() transitions back to disconnected state', async () => {
    const adapter = new MockWalletAdapter();
    await adapter.connect();
    await adapter.disconnect();
    expect(adapter.getState().connected).toBe(false);
    expect(adapter.getState().publicKey).toBeNull();
  });

  it('simulateError causes connect() to reject', async () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateError('User rejected');
    await expect(adapter.connect()).rejects.toThrow('User rejected');
    // State should remain disconnected
    expect(adapter.getState().connected).toBe(false);
  });

  it('simulateError is consumed after one connect attempt', async () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateError('Timeout');
    await expect(adapter.connect()).rejects.toThrow('Timeout');
    // Second attempt should succeed
    const pk = await adapter.connect();
    expect(pk).toBeTruthy();
    expect(adapter.getState().connected).toBe(true);
  });

  it('simulateConnect sets state externally', () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateConnect('ABC123');
    expect(adapter.getState().connected).toBe(true);
    expect(adapter.getState().publicKey).toBe('ABC123');
  });

  it('simulateDisconnect clears state externally', () => {
    const adapter = new MockWalletAdapter();
    adapter.simulateConnect('ABC123');
    adapter.simulateDisconnect();
    expect(adapter.getState().connected).toBe(false);
    expect(adapter.getState().publicKey).toBeNull();
  });

  it('onStateChange fires on connect and disconnect', async () => {
    const adapter = new MockWalletAdapter();
    const listener = vi.fn();
    adapter.onStateChange(listener);

    await adapter.connect();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(
      expect.objectContaining({ connected: true }),
    );

    await adapter.disconnect();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith(
      expect.objectContaining({ connected: false, publicKey: null }),
    );
  });

  it('unsubscribe stops listener from receiving events', async () => {
    const adapter = new MockWalletAdapter();
    const listener = vi.fn();
    const unsub = adapter.onStateChange(listener);

    unsub();
    await adapter.connect();
    expect(listener).not.toHaveBeenCalled();
  });
});
