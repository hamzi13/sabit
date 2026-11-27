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
import { Appearance } from './components/Appearance'
import { MotionConfig, motion } from 'framer-motion'
import glassDisplacement from './assets/glass-displacement.svg'
import { spring } from './components/ui'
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
        <svg className="glass-filter" aria-hidden="true" width="0" height="0">
          <filter
            id="glass-refraction"
            primitiveUnits="objectBoundingBox"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={glassDisplacement}
              x="0"
              y="0"
              width="1"
              height="1"
              preserveAspectRatio="none"
              result="glassEdges"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="glassEdges"
              scale="0.015"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Navbar />
        <NetworkBanner />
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
        </motion.div>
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
