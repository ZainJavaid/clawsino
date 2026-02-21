/**
 * SVG icon components — accent-colored replacements for emoji.
 * All icons use currentColor so they inherit the parent's text color.
 */

interface IconProps {
  size?: number;
  className?: string;
}

const defaults: Required<Pick<IconProps, 'size'>> = { size: 20 };

/** Playing cards — replaces 🃏 */
export function CardsIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="2" y="4" width="14" height="18" rx="2" />
      <path d="M8 4V2a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-2" />
      <path d="M9 10l-2 4h4l-2 4" />
    </svg>
  );
}

/** Dice — replaces 🎲 */
export function DiceIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="15.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="15.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Robot / AI — replaces 🤖 */
export function BotIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V5" />
      <circle cx="12" cy="3" r="2" />
      <circle cx="9" cy="14" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="15" cy="14" r="1.5" fill="currentColor" stroke="none" />
      <path d="M9 18h6" />
    </svg>
  );
}

/** Chain link — replaces ⛓️ */
export function ChainIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

/** Lightning bolt — replaces ⚡ */
export function BoltIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

/** Search / magnifier — replaces 🔍 */
export function SearchIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

/** Coins / bankroll — replaces 💰 */
export function CoinsIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="9" cy="9" r="7" />
      <path d="M15.35 9.35a7 7 0 1 1-5.7 5.7" />
      <path d="M9 6v6l3 3" />
    </svg>
  );
}

/** Scroll / history — replaces 📜 */
export function ScrollIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12" />
      <path d="M4 19a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
    </svg>
  );
}

/** Arrow left — replaces ← */
export function ArrowLeftIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

/** Slot machine — for Slots game */
export function SlotsIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="2" y="3" width="20" height="18" rx="3" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
      <line x1="2" y1="9" x2="22" y2="9" />
      <line x1="2" y1="15" x2="22" y2="15" />
      <circle cx="5.5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Roulette wheel — for Roulette game */
export function RouletteIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="2" x2="12" y2="7" />
      <line x1="12" y1="17" x2="12" y2="22" />
      <line x1="2" y1="12" x2="7" y2="12" />
      <line x1="17" y1="12" x2="22" y2="12" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Poker hand — for Poker game */
export function PokerIcon({ size = defaults.size, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="1" y="5" width="10" height="14" rx="1.5" />
      <rect x="6" y="3" width="10" height="14" rx="1.5" />
      <rect x="11" y="5" width="10" height="14" rx="1.5" />
      <circle cx="6" cy="10" r="1" fill="currentColor" stroke="none" />
      <path d="M16 10l-1.5 2.5L16 15l1.5-2.5z" fill="currentColor" stroke="none" />
    </svg>
  );
}
export function SolanaIcon({ size = defaults.size, className }: IconProps) {
  return <img src="/solana-sol-icon.svg" width={size} height={size} alt="SOL" className={className} style={{ display: 'inline-block', verticalAlign: 'middle' }} />;
}

/* --- Slot symbol SVG icons (replace emoji) --- */

/** Cherry slot symbol */
export function CherrySymbol({ size = 32, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M16 4c2 3 6 4 8 3" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" />
      <circle cx="11" cy="22" r="6" fill="#ef4444" />
      <circle cx="21" cy="22" r="6" fill="#ef4444" />
      <ellipse cx="9" cy="20" rx="2" ry="1.5" fill="#fca5a5" opacity="0.5" />
      <ellipse cx="19" cy="20" rx="2" ry="1.5" fill="#fca5a5" opacity="0.5" />
    </svg>
  );
}

/** Lemon slot symbol */
export function LemonSymbol({ size = 32, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <ellipse cx="16" cy="16" rx="10" ry="8" fill="#facc15" transform="rotate(-20 16 16)" />
      <ellipse cx="14" cy="14" rx="5" ry="3" fill="#fef08a" opacity="0.5" transform="rotate(-20 14 14)" />
    </svg>
  );
}

/** Bell slot symbol */
export function BellSymbol({ size = 32, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M16 4a9 9 0 0 0-9 9v5l-2 3h22l-2-3v-5a9 9 0 0 0-9-9z" fill="#f59e0b" />
      <path d="M13 21a3 3 0 0 0 6 0" stroke="#92400e" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="16" cy="4" r="1.5" fill="#f59e0b" />
      <path d="M10 10a6 6 0 0 1 4-3" stroke="#fef3c7" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/** Diamond slot symbol */
export function DiamondSymbol({ size = 32, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <polygon points="16,2 28,14 16,30 4,14" fill="#60a5fa" />
      <polygon points="16,2 22,14 16,26 10,14" fill="#93c5fd" opacity="0.6" />
      <polygon points="16,2 18,14 16,20 14,14" fill="#dbeafe" opacity="0.4" />
    </svg>
  );
}

/** Seven slot symbol */
export function SevenSymbol({ size = 32, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <text x="16" y="24" textAnchor="middle" fontFamily="'Playfair Display', serif" fontSize="24" fontWeight="800" fill="#ef4444">7</text>
      <text x="16" y="24" textAnchor="middle" fontFamily="'Playfair Display', serif" fontSize="24" fontWeight="800" fill="url(#seven-grad)">7</text>
      <defs>
        <linearGradient id="seven-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Star slot symbol */
export function StarSymbol({ size = 32, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <polygon points="16,2 19.5,11.5 30,12 22,19 24.5,30 16,24 7.5,30 10,19 2,12 12.5,11.5" fill="#facc15" />
      <polygon points="16,6 18,12 24,12.5 19.5,17 21,24 16,20.5 11,24 12.5,17 8,12.5 14,12" fill="#fef08a" opacity="0.5" />
    </svg>
  );
}

/** Map from slot symbol ID to SVG component */
export const SLOT_SYMBOL_MAP: Record<string, (size: number) => React.ReactNode> = {
  cherry: (s) => <CherrySymbol size={s} />,
  lemon: (s) => <LemonSymbol size={s} />,
  bell: (s) => <BellSymbol size={s} />,
  diamond: (s) => <DiamondSymbol size={s} />,
  seven: (s) => <SevenSymbol size={s} />,
  star: (s) => <StarSymbol size={s} />,
};
