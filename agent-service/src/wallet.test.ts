import { describe, it, expect } from 'vitest';
import { generateUniqueWallet } from './wallet.js';

describe('generateUniqueWallet', () => {
  it('should return an object with publicKey and secretKey strings', () => {
    const wallet = generateUniqueWallet();

    expect(typeof wallet.publicKey).toBe('string');
    expect(typeof wallet.secretKey).toBe('string');
    expect(wallet.publicKey.length).toBeGreaterThan(0);
    expect(wallet.secretKey.length).toBeGreaterThan(0);
  });

  it('should generate unique public keys across multiple calls', () => {
    const wallets = Array.from({ length: 20 }, () => generateUniqueWallet());
    const publicKeys = wallets.map((w) => w.publicKey);
    const uniqueKeys = new Set(publicKeys);

    expect(uniqueKeys.size).toBe(wallets.length);
  });

  it('should generate base58-encoded public keys (valid Solana address characters)', () => {
    const wallet = generateUniqueWallet();
    // Base58 alphabet: 123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz
    const base58Regex = /^[1-9A-HJ-NP-Za-km-z]+$/;

    expect(wallet.publicKey).toMatch(base58Regex);
    expect(wallet.secretKey).toMatch(base58Regex);
  });

  it('should generate public keys of typical Solana address length (32-44 chars)', () => {
    const wallet = generateUniqueWallet();

    // Solana public keys are 32 bytes, base58-encoded to 32-44 characters
    expect(wallet.publicKey.length).toBeGreaterThanOrEqual(32);
    expect(wallet.publicKey.length).toBeLessThanOrEqual(44);
  });
});
