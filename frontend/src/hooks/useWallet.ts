/**
 * Re-export the useWallet hook from the WalletProvider.
 *
 * Consumers import from `@/hooks/useWallet` for a clean API surface.
 */
export { useWallet } from '@/providers/WalletProvider';
export type { WalletContextValue } from '@/providers/WalletProvider';
