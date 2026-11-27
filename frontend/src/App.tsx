import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { RevealProvider } from './components/BatchReveal'
import { ChainGuard } from './components/ChainGuard'
import { RevealBanner } from './components/RevealBanner'
import { isChainMode, isLocalChain } from './lib/chain'
import { Leaderboard } from './pages/Leaderboard'
import { CallProof } from './pages/CallProof'
import { MyCalls } from './pages/MyCalls'
import { NewCall } from './pages/NewCall'
import { SimulationReplay } from './components/SimulationReplay'
import { TipsterProfile } from './pages/TipsterProfile'
import { Appearance } from './components/Appearance'
import { MotionConfig, motion } from 'framer-motion'
import { spring } from './components/ui'

export function App() {
  const { pathname } = useLocation()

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
        <ChainGuard>
          <RevealProvider>
          <RevealBanner />
          <motion.div
            className="route-stage"
            key={pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={spring}
          >
            <Routes>
              <Route path="/" element={<Leaderboard />} />
              <Route path="/tipster/:address" element={<TipsterProfile />} />
              <Route path="/call/:id" element={<CallProof />} />
              <Route path="/new" element={<NewCall />} />
              <Route path="/my-calls" element={<MyCalls />} />
              <Route path="/simulate" element={<SimulationReplay />} />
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
          </motion.div>
          </RevealProvider>
        </ChainGuard>
        <footer className="site-footer">
          <div className="container-wide footer-content">
            <span>
              <strong>Sabit</strong> · Prediction accountability
            </span>
            <div className="footer-tools">
              <span>
                {!isChainMode
                  ? 'Demo data'
                  : isLocalChain
                    ? 'Local test network'
                    : 'Fuji test network'}
              </span>
              <Appearance />
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
