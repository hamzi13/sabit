import { Suspense, useLayoutEffect, useState, type ReactNode, type Ref } from 'react'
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
import {
  CallProof,
  MyCalls,
  NewCall,
  SimulationReplay,
  TipsterProfile,
} from './lib/routes'
import { useGlassLight } from './lib/useGlassLight'
import { useActionMotion } from './lib/useActionMotion'
import { useRevealNotificationPreference } from './lib/revealNotifications'
import { Leaderboard } from './pages/Leaderboard'

const easeOut = [0.23, 1, 0.32, 1] as const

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
          transform: `translate3d(${direction * 32}px, 0, 0)`,
        },
  center: ({ reduce }: TransitionConfig) =>
    reduce
      ? {
          opacity: 1,
          transition: { duration: 0.12, ease: easeOut },
        }
      : {
          opacity: 1,
          transform: 'translate3d(0px, 0, 0)',
          transition: {
            transform: { duration: 0.26, ease: easeOut },
            opacity: { duration: 0.18, ease: easeOut },
          },
          transitionEnd: { transform: 'none' },
        },
  exit: ({ direction, reduce }: TransitionConfig) =>
    reduce
      ? {
          opacity: 0,
          transition: { duration: 0.08, ease: easeOut },
        }
      : {
          opacity: 0,
          transform: `translate3d(${-direction * 24}px, 0, 0)`,
          transition: {
            transform: { duration: 0.18, ease: easeOut },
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
  ref,
}: {
  custom: TransitionConfig
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}) {
  const isPresent = useIsPresent()
  return (
    <motion.div
      ref={ref}
      className={isPresent ? 'route-page' : 'route-page route-page-exiting'}
      inert={!isPresent}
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
  useActionMotion()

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
