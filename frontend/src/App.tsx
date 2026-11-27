import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { NetworkBanner } from './components/NetworkBanner'
import { isChainMode, isLocalChain } from './lib/chain'
import { CallProof } from './pages/CallProof'
import { Leaderboard } from './pages/Leaderboard'
import { MyCalls } from './pages/MyCalls'
import { NewCall } from './pages/NewCall'
import { Simulation } from './pages/Simulation'
import { TipsterProfile } from './pages/TipsterProfile'

export function App() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">Skip to content</a>
      <Navbar />
      <NetworkBanner />
      <Routes>
        <Route path="/" element={<Leaderboard />} />
        <Route path="/tipster/:address" element={<TipsterProfile />} />
        <Route path="/call/:id" element={<CallProof />} />
        <Route path="/new" element={<NewCall />} />
        <Route path="/my-calls" element={<MyCalls />} />
        <Route path="/simulate" element={<Simulation />} />
        <Route path="*" element={
          <main id="main" className="container-narrow inner-main">
            <div className="surface empty-state"><h1 className="subheading">Page not found</h1><Link to="/" className="button button-primary">Back to leaderboard</Link></div>
          </main>
        } />
      </Routes>
      <footer className="site-footer"><div className="container-wide footer-content"><span><strong>Sabit</strong> · BASECAMP 2026</span><span>{!isChainMode ? 'Mock data' : isLocalChain ? 'Hardhat Local' : 'Avalanche Fuji'}</span></div></footer>
    </div>
  )
}
