import { useEffect, type ReactNode } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig, motion, useReducedMotion } from 'framer-motion'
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
import { Brand } from './components/Brand'
import { easeOut, useGlassSpotlight } from './components/motion'

function RouteStage({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  return (
    <motion.div
      className="route-stage"
      key={pathname}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, filter: 'blur(8px)' }}
      animate={reduce
        ? { opacity: 1 }
        : { opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
      transition={{ duration: reduce ? 0.2 : 0.5, ease: easeOut }}
    >
      {children}
    </motion.div>
  )
}

export function App() {
  const { pathname } = useLocation()
  useGlassSpotlight()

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
            <RouteStage>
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
                        <h1>Page not found</h1>
                        <p>That page is not on the board.</p>
                        <Link to="/" className="button button-primary">
                          Back to leaderboard
                        </Link>
                      </div>
                    </main>
                  }
                />
              </Routes>
            </RouteStage>
          </RevealProvider>
        </ChainGuard>
        <footer className="site-footer">
          <div className="container-wide footer-content">
            <Brand compact />
            <div className="footer-tools">
              <span className="mode-pill">
                <span aria-hidden="true" />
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
