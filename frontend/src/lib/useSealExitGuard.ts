import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'

export function useSealExitGuard(blocked: boolean) {
  const blocker = useBlocker(blocked)
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset()
  }, [blocker])

  useEffect(() => {
    if (!blocked) return
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [blocked])
}
