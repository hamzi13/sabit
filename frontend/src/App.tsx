import { lazy, Suspense, useLayoutEffect, useState, type ReactNode } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useIsPresent,
  useReducedMotion,
} from 'framer-motion'
import { BatchRevealProvider } from './AppProviders'
import { LoadingState } from './components/LoadingState'
import { Navbar } from './components/Navbar'
import { isChainMode, isLocalChain } from './lib/chainEnv'
import { useGlassLight } from './lib/useGlassLight'
import { useRevealNotificationPreference } from './lib/revealNotifications'
import { Leaderboard } from './pages/Leaderboard'

const CallProof = lazy(() => import('./pages/CallProof').then((m) => ({ default: m.CallProof })))
const MyCalls = lazy(() => import('./pages/MyCalls').then((m) => ({ default: m.MyCalls })))
const NewCall = lazy(() => import('./pages/NewCall').then((m) => ({ default: m.NewCall })))
const SimulationReplay = lazy(() =>
  import('./components/SimulationReplay').then((m) => ({ default: m.SimulationReplay })),
)
const TipsterProfile = lazy(() =>
  import('./pages/TipsterProfile').then((m) => ({ default: m.TipsterProfile })),
)

const easeOut = [0.23, 1, 0.32, 1] as const
const swipeTravelSpring = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 38,
  mass: 0.85,
}

interface TransitionConfig {
  direction: number
  reduce: boolean
}

function getRouteOrder(pathname: string): number {
  if (pathname === '/') return 0
  if (pathname.startsWith('/tipster/')) return 0.5
  if (pathname === '/new') return 1
  if (pathname === '/my-calls') return 2
  if (pathname.startsWith('/call/')) return 2.5
  if (pathname === '/simulate') return 3
  return 4
}

const pageVariants = {
  enter: ({ direction, reduce }: TransitionConfig) =>
    reduce
      ? { opacity: 0 }
      : {
          opacity: 0,
          x: direction > 0 ? '8%' : '-8%',
          scale: 0.992,
        },
  center: ({ reduce }: TransitionConfig) =>
    reduce
      ? {
          opacity: 1,
          transition: { duration: 0.14, ease: easeOut },
        }
      : {
          opacity: 1,
          x: '0%',
          scale: 1,
          transition: {
            x: swipeTravelSpring,
            scale: swipeTravelSpring,
            opacity: { duration: 0.16, ease: easeOut },
          },
        },
  exit: ({ direction, reduce }: TransitionConfig) =>
    reduce
      ? {
          opacity: 0,
          transition: { duration: 0.1, ease: easeOut },
        }
      : {
          opacity: 0,
          x: direction > 0 ? '-6%' : '6%',
          scale: 0.992,
          transition: {
            x: { duration: 0.18, ease: easeOut },
            scale: { duration: 0.18, ease: easeOut },
            opacity: { duration: 0.14, ease: easeOut },
          },
        },
}

function RouteFallback() {
  return (
    <main id="main" className="container-narrow inner-main">
      <div className="surface liquid-glass glass-wash">
        <LoadingState>Loading page…</LoadingState>
      </div>
    </main>
  )
}

function RoutePage({
  custom,
  children,
}: {
  custom: TransitionConfig
  children: ReactNode
}) {
  const isPresent = useIsPresent()
  return (
    <motion.div
      className={isPresent ? 'route-page' : 'route-page route-page-exiting'}
      custom={custom}
      variants={pageVariants}
      initial="enter"
      animate="center"
      exit="exit"
    >
      {children}
    </motion.div>
  )
}

export function App() {
  const location = useLocation()
  const reduce = Boolean(useReducedMotion())
  const notifications = useRevealNotificationPreference()
  const [routeHistory, setRouteHistory] = useState({
    pathname: location.pathname,
    direction: 1,
  })

  if (routeHistory.pathname !== location.pathname) {
    const prevOrder = getRouteOrder(routeHistory.pathname)
    const nextOrder = getRouteOrder(location.pathname)
    setRouteHistory({
      pathname: location.pathname,
      direction: nextOrder >= prevOrder ? 1 : -1,
    })
  }

  useGlassLight()

  useLayoutEffect(() => {
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
  }, [location.pathname])

  const custom: TransitionConfig = {
    direction: routeHistory.direction,
    reduce,
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Navbar />
        <BatchRevealProvider notificationsEnabled={notifications.enabled}>
          <div className="route-stage">
            <AnimatePresence mode="popLayout" initial={false} custom={custom}>
              <RoutePage key={location.pathname} custom={custom}>
                <Suspense fallback={<RouteFallback />}>
                  <Routes location={location}>
                    <Route path="/" element={<Leaderboard />} />
                    <Route path="/tipster/:address" element={<TipsterProfile />} />
                    <Route path="/call/:id" element={<CallProof />} />
                    <Route path="/new" element={<NewCall />} />
                    <Route
                      path="/my-calls"
                      element={<MyCalls notifications={notifications} />}
                    />
                    <Route path="/simulate" element={<SimulationReplay />} />
                    <Route
                      path="*"
                      element={
                        <main id="main" className="container-narrow inner-main">
                          <div
                            className="surface empty-state liquid-glass glass-wash"
                            data-glass
                          >
                            <h1 className="subheading">Page not found</h1>
                            <Link to="/" className="button button-primary">
                              Back to leaderboard
                            </Link>
                          </div>
                        </main>
                      }
                    />
                  </Routes>
                </Suspense>
              </RoutePage>
            </AnimatePresence>
          </div>
        </BatchRevealProvider>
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
