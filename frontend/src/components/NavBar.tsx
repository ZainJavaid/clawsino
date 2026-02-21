import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usePredictionScore } from '../hooks/useLiveSimulation';
import { useWallet } from '../hooks/useWallet';
import './NavBar.css';

export interface NavItem {
  label: string;
  href: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Docs', href: '/docs' },
  { label: 'Casino', href: '/casino' },
  { label: 'Logs', href: '/logs' },
];

/**
 * Determine whether a nav item should be marked as active based on the current pathname.
 * The root path "/" matches only exactly; other paths match when the pathname starts with the href.
 */
export function isNavItemActive(href: string, pathname: string): boolean {
  if (href === '/') {
    return pathname === '/';
  }
  return pathname === href || pathname.startsWith(href + '/');
}

export default function NavBar() {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const { connected, publicKey } = useWallet();
  const score = usePredictionScore(publicKey);
  const shortKey = publicKey ? `${publicKey.slice(0, 4)}...${publicKey.slice(-4)}` : null;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav className={`navbar${scrolled ? ' navbar--scrolled' : ''}`} data-testid="navbar">
      <div className="navbar__brand-group">
        <Link to="/" className="navbar__brand" data-testid="navbar-brand">
          $CLAWSINO
        </Link>
        <button
          className="navbar__ca"
          onClick={() => {
            navigator.clipboard.writeText('d9Nfayb1SDYKoFy2YiWdKGYYidAv2PAiCAgCAwMpump');
          }}
          title="Click to copy CA"
          data-testid="navbar-ca"
        >
          CA: d9Nfa...pump
        </button>
      </div>

      <ul className="navbar__links" data-testid="navbar-links">
        {NAV_ITEMS.map((item) => {
          const active = isNavItemActive(item.href, pathname);
          return (
            <li key={item.href}>
              <Link
                to={item.href}
                className={`navbar__link${active ? ' navbar__link--active' : ''}`}
                data-testid={`navbar-link-${item.href === '/' ? 'home' : item.href.slice(1)}`}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="navbar__right" data-testid="navbar-right">
        {connected && shortKey && (
          <div className="navbar__wallet" data-testid="navbar-wallet">
            <span className="navbar__wallet-dot" />
            <span className="navbar__wallet-key">{shortKey}</span>
          </div>
        )}
        <div className="navbar__score" data-testid="prediction-score">
          <span className="navbar__score-label">Prediction Score</span>
          <span className="navbar__score-value">{score}</span>
        </div>
      </div>
    </nav>
  );
}
