/**
 * Application configuration loaded from environment variables.
 */

export const config = {
  /** Reown (WalletConnect) project ID */
  reownProjectId: import.meta.env.VITE_REOWN_PROJECT_ID as string ?? '',

  /** Solana RPC URL */
  solanaRpcUrl: import.meta.env.VITE_SOLANA_RPC_URL as string ?? 'https://api.mainnet-beta.solana.com',
} as const;
