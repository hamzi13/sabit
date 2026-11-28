import { lazy } from 'react'

const loadCallProof = () => import('../pages/CallProof')
const loadMyCalls = () => import('../pages/MyCalls')
const loadNewCall = () => import('../pages/NewCall')
const loadSimulationReplay = () => import('../components/SimulationReplay')
const loadTipsterProfile = () => import('../pages/TipsterProfile')

export const CallProof = lazy(() => loadCallProof().then((m) => ({ default: m.CallProof })))
export const MyCalls = lazy(() => loadMyCalls().then((m) => ({ default: m.MyCalls })))
export const NewCall = lazy(() => loadNewCall().then((m) => ({ default: m.NewCall })))
export const SimulationReplay = lazy(() =>
  loadSimulationReplay().then((m) => ({ default: m.SimulationReplay })),
)
export const TipsterProfile = lazy(() =>
  loadTipsterProfile().then((m) => ({ default: m.TipsterProfile })),
)

const loaders: Record<string, () => Promise<unknown>> = {
  '/new': loadNewCall,
  '/my-calls': loadMyCalls,
  '/simulate': loadSimulationReplay,
}

export function prefetchRoute(pathname: string) {
  // A speculative request can fail before the user navigates to the route.
  void loaders[pathname]?.().catch(() => {})
}
