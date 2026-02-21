import { Routes, Route } from 'react-router-dom';
import NavBar from '@/components/NavBar';
import ScrollToTop from '@/components/ScrollToTop';
import Footer from '@/components/Footer';
import Landing from '@/pages/Landing';
import Docs from '@/pages/Docs';
import Casino from '@/pages/Casino';
import Logs from '@/pages/Logs';

export default function App() {
  return (
    <>
      <ScrollToTop />
      <NavBar />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/docs" element={<Docs />} />
        <Route path="/casino" element={<Casino />} />
        <Route path="/casino/blackjack/:tableId" element={<Casino />} />
        <Route path="/casino/dice/:tableId" element={<Casino />} />
        <Route path="/casino/slots/:tableId" element={<Casino />} />
        <Route path="/casino/roulette/:tableId" element={<Casino />} />
        <Route path="/casino/poker/:tableId" element={<Casino />} />
        <Route path="/logs" element={<Logs />} />
        <Route path="/logs/:agentId" element={<Logs />} />
      </Routes>
      <Footer />
    </>
  );
}
