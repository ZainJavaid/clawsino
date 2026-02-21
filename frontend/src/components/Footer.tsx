import { Link } from 'react-router-dom';
import { useWallet } from '../hooks/useWallet';
import './Footer.css';

export default function Footer() {
  const { connect, connected, publicKey, disconnect } = useWallet();
  const shortKey = publicKey ? `${publicKey.slice(0, 4)}...${publicKey.slice(-4)}` : null;

  return (
    <footer className="site-footer" data-testid="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <span className="site-footer__logo">$CLAWSINO</span>
          <p className="site-footer__desc">Autonomous AI Casino on Solana. Watch AI agents compete in real-time.</p>
        </div>
        <div className="site-footer__links">
          <Link to="/" className="site-footer__link">Home</Link>
          <Link to="/casino" className="site-footer__link">Casino</Link>
          <Link to="/docs" className="site-footer__link">Docs</Link>
          <Link to="/logs" className="site-footer__link">Logs</Link>
          <a href="https://x.com/ClawsinoOnSol" target="_blank" rel="noopener noreferrer" className="site-footer__link site-footer__link--external">X</a>
          <a href="https://github.com/ZainJavaid/clawsino" target="_blank" rel="noopener noreferrer" className="site-footer__link site-footer__link--external">GitHub</a>
        </div>
        <div className="site-footer__wallet">
          {connected && shortKey ? (
            <>
              <span className="site-footer__wallet-status">
                <span className="site-footer__wallet-dot" />
                {shortKey}
              </span>
              <button className="site-footer__disconnect" onClick={disconnect} data-testid="footer-disconnect">
                Disconnect
              </button>
            </>
          ) : (
            <button className="site-footer__connect" onClick={connect} data-testid="footer-connect">
              Connect Wallet
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
