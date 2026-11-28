import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { isChainMode } from '../lib/chain'
import { formatAccuracy } from '../lib/format'
import type { Tipster } from '../types'

function TapeItem({ tipster }: { tipster: Tipster }) {
  const streak = Math.abs(tipster.streak)
  const up = tipster.streak > 0
  return (
    <Link to={`/tipster/${tipster.address}`} className="tape-item" tabIndex={-1}>
      <strong>{tipster.name}</strong>
      <span className="board-num">
        {isChainMode ? `${tipster.totalCalls} ${tipster.totalCalls === 1 ? 'call' : 'calls'}` : formatAccuracy(tipster.accuracy)}
      </span>
      {!isChainMode && streak > 0 && (
        <span className={`tape-move board-num ${up ? 'text-success' : 'text-danger'}`}>
          {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {streak}{up ? 'W' : 'L'}
        </span>
      )}
    </Link>
  )
}

/**
 * The board tape: the same public leaderboard rows, running under the header
 * like the hall's ticker. Decorative duplicate of the table, so it is hidden
 * from assistive tech; it pauses on hover and when scrolled out of view.
 */
export function BoardTape({ rows }: { rows?: Tipster[] }) {
  const tape = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = tape.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete element.dataset.paused
      else element.dataset.paused = ''
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const rowsOrEmpty = rows ?? []
  // Each half of the loop must outrun the window, so short boards repeat.
  const repeats = rowsOrEmpty.length ? Math.ceil(8 / rowsOrEmpty.length) : 0
  const items = Array.from({ length: repeats }, () => rowsOrEmpty).flat()
  return (
    <div ref={tape} className="tape" aria-hidden="true">
      <span className="tape-label"><span />{isChainMode ? 'On-chain board' : 'Demo data'}</span>
      <div className="tape-window">
        {items.length > 0 && (
          <div className="tape-track" style={{ '--tape-duration': `${Math.max(24, items.length * 6)}s` } as CSSProperties}>
            {[0, 1].map((copy) => (
              <div key={copy} style={{ display: 'flex' }}>
                {items.map((tipster, index) => <TapeItem key={`${copy}-${index}`} tipster={tipster} />)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
