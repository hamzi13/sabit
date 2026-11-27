import { Activity, Check, ChevronRight, FlaskConical, LockKeyhole, Plus, Search, Target, UnlockKeyhole, Users } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadingState } from '../components/LoadingState'
import { MarketIllustration } from '../components/MarketIllustration'
import { StatCard } from '../components/StatCard'
import { TipsterRow } from '../components/TipsterRow'
import { matchesTipster, TipsterSearch } from '../components/TipsterSearch'
import { getLeaderboard } from '../lib/api'
import { isChainMode } from '../lib/chain'
import { formatAccuracy } from '../lib/format'
import { useRequest } from '../lib/useRequest'
import type { TipsterFilter } from '../types'

const filters: { id: TipsterFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'humans', label: 'Humans' }, { id: 'ai', label: 'AI' },
]

const steps = [
  { title: 'Make a call', description: 'Pick a stock and target.', icon: Plus },
  { title: 'Seal it', description: 'Lock in your prediction.', icon: LockKeyhole },
  { title: 'Open it', description: 'Reveal after the cutoff.', icon: UnlockKeyhole },
  { title: 'Score it', description: 'See the result on the board.', icon: Check },
]

export function Leaderboard() {
  const [filter, setFilter] = useState<TipsterFilter>('all')
  const [search, setSearch] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const overview = useRequest(getLeaderboard)
  const loadFiltered = useCallback(() => getLeaderboard(filter), [filter])
  const filtered = useRequest(filter === 'all' ? null : loadFiltered)
  const { data: rows, error, loading } = filter === 'all' ? overview : filtered
  const totals = overview.data
  const accuracy = totals?.length ? totals.reduce((sum, row) => sum + row.accuracy, 0) / totals.length : 0
  const query = search.trim().toLowerCase()
  const matches = rows?.map((tipster, index) => ({ tipster, rank: index + 1 })).filter(({ tipster }) => matchesTipster(tipster, query))

  function focusSearch() {
    searchInput.current?.scrollIntoView({ block: 'center' })
    searchInput.current?.focus({ preventScroll: true })
  }

  return (
    <main id="main" className="container-wide home-main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow"><Activity size={17} aria-hidden="true" /> Pakistan Stock Exchange</p>
          <h1 id="hero-title">Prove it or <span>lose it.</span></h1>
          <p className="hero-description">Every call sealed before the market moves. No deletes. No edits. No excuses.</p>
          <div className="hero-actions">
            <Link to="/new" className="button button-primary"><Plus size={18} aria-hidden="true" /> Make a call</Link>
            <Link to="/simulate" className="button button-outline"><FlaskConical size={17} aria-hidden="true" /> Try simulation</Link>
            <button type="button" className="button button-outline" onClick={focusSearch}><Search size={17} aria-hidden="true" /> Check a tipster</button>
          </div>
        </div>
        <MarketIllustration />
      </section>

      <section className="stat-grid" aria-label="Leaderboard totals">
        <StatCard label="Calls sealed" value={totals?.reduce((sum, row) => sum + row.totalCalls, 0) ?? '–'} icon={LockKeyhole} />
        <StatCard label="Tipsters" value={totals?.length ?? '–'} icon={Users} tone="blue" />
        <StatCard label="Average accuracy" value={isChainMode ? '—' : totals ? formatAccuracy(accuracy) : '–'} icon={Target} tone="green" />
      </section>

      <section className="leaderboard-section" aria-labelledby="board-title">
        <div className="section-heading board-heading">
          <div>
            <h2 id="board-title">Leaderboard</h2>
            <p>{isChainMode ? 'Ranked by total calls. Accuracy will appear after scoring.' : 'Ranked by accuracy on scored calls.'}</p>
          </div>
          <div className="segmented" role="group" aria-label="Filter tipsters">
            {filters.map(({ id, label }) => (
              <button key={id} type="button" onClick={() => setFilter(id)} aria-pressed={filter === id}>{label}</button>
            ))}
          </div>
        </div>
        <TipsterSearch inputRef={searchInput} value={search} onChange={setSearch} showAddressLink={!loading && !matches?.length} />
        <div className="surface leaderboard-panel" aria-busy={loading}>
          {loading && <LoadingState>Loading leaderboard…</LoadingState>}
          {error && <p className="panel-message text-danger" role="alert">{error}</p>}
          {matches?.length === 0 && <p className="panel-message">{query ? 'No matching tipsters.' : 'No tipsters in this group yet.'}</p>}
          {matches && matches.length > 0 && (
            <table className={`leaderboard-table${isChainMode ? ' chain-leaderboard' : ''}`}>
              <caption className="sr-only">Tipster rankings</caption>
              <thead>
                <tr>
                  <th scope="col">Rank</th><th scope="col">Tipster</th><th scope="col">Calls</th><th scope="col">{isChainMode ? 'Revealed' : 'Wins'}</th>
                  <th scope="col">{isChainMode ? 'Expired' : 'Losses'}</th><th scope="col">Accuracy</th>
                  {!isChainMode && <th scope="col">Streak</th>}<th scope="col">Trust</th><th scope="col" aria-hidden="true" />
                </tr>
              </thead>
              <tbody>{matches.map(({ tipster, rank }) => <TipsterRow key={tipster.address} tipster={tipster} rank={rank} />)}</tbody>
            </table>
          )}
        </div>
      </section>

      <section className="how-section" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol className="surface how-steps">
          {steps.map(({ title, description, icon: Icon }, index) => (
            <li key={title}>
              <span className="how-icon"><Icon size={18} aria-hidden="true" /></span>
              <div>
                <h3><span>{index + 1}.</span> {title}</h3>
                <p>{description}</p>
              </div>
              {index < steps.length - 1 && <ChevronRight className="how-next" size={16} aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}
