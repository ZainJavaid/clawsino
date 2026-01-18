/**
 * Wallet generation utilities for $CLAWSINO AI Agent Service.
 *
 * Generates unique Solana-compatible keypairs for AI agents.
 * Uses @solana/web3.js Keypair.generate() for cryptographically
 * secure wallet creation.
 */

import { Keypair } from '@solana/web3.js';
import { encode as bs58Encode } from 'bs58';

/**
 * Generated wallet with public and secret keys as base58 strings.
 */
export interface GeneratedWallet {
  /** Base58-encoded Solana public key */
  publicKey: string;
  /** Base58-encoded secret key (64 bytes) */
  secretKey: string;
}

/**
 * Generate a unique Solana keypair for an AI agent.
 *
 * Uses @solana/web3.js Keypair.generate() which produces
 * a cryptographically random Ed25519 keypair.
 *
 * @returns A wallet with base58-encoded public and secret keys
 */
export function generateUniqueWallet(): GeneratedWallet {
  const keypair = Keypair.generate();

  return {
    publicKey: keypair.publicKey.toBase58(),
    secretKey: bs58Encode(keypair.secretKey),
  };
}
