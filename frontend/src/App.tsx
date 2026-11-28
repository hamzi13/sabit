import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { NetworkBanner } from './components/NetworkBanner'
import { isChainMode, isLocalChain } from './lib/chain'
import { Leaderboard } from './pages/Leaderboard'
import { MyCalls } from './pages/MyCalls'
import { NewCall } from './pages/NewCall'
import { Simulation } from './pages/Simulation'
import { TipsterProfile } from './pages/TipsterProfile'
import { MotionConfig } from 'framer-motion'
import { useGlassLight } from './lib/useGlassLight'

export function App() {
  const { pathname } = useLocation()
  useGlassLight()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Navbar />
        <NetworkBanner />
        <div className="route-stage" key={pathname}>
          <Routes>
            <Route path="/" element={<Leaderboard />} />
            <Route path="/tipster/:address" element={<TipsterProfile />} />
            <Route path="/new" element={<NewCall />} />
            <Route path="/my-calls" element={<MyCalls />} />
            <Route path="/simulate" element={<Simulation />} />
            <Route
              path="*"
              element={
                <main id="main" className="container-narrow inner-main">
                  <div className="surface empty-state">
                    <h1 className="subheading">Page not found</h1>
                    <Link to="/" className="button button-primary">
                      Back to leaderboard
                    </Link>
                  </div>
                </main>
              }
            />
          </Routes>
        </div>
        <footer className="site-footer">
          <div className="container-wide footer-content">
            <span>
              <strong>Sabit</strong> · Prediction accountability
            </span>
            <span>
              {!isChainMode
                ? 'Demo data'
                : isLocalChain
                  ? 'Local test network'
                  : 'Fuji test network'}
            </span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
