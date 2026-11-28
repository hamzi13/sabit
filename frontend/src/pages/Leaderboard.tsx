import {
  Check,
  ChevronRight,
  FlaskConical,
  LockKeyhole,
  Plus,
  Search,
  Target,
  UnlockKeyhole,
  Users,
} from 'lucide-react'
import { Tabs } from 'radix-ui'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { GlassLens } from '../components/GlassLens'
import { LoadingState } from '../components/LoadingState'
import { MarketIllustration } from '../components/MarketIllustration'
import { SelectionPill } from '../components/SelectionPill'
import { StatCard } from '../components/StatCard'
import { TipsterRow } from '../components/TipsterRow'
import { matchesTipster, TipsterSearch } from '../components/TipsterSearch'
import { TrustGuide } from '../components/TrustScore'
import { getLeaderboard } from '../lib/api'
import { isChainMode } from '../lib/chainEnv'
import { formatAccuracy } from '../lib/format'
import { useRequest } from '../lib/useRequest'
import type { TipsterFilter } from '../types'

const filters: { id: TipsterFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'humans', label: 'Humans' },
  { id: 'ai', label: 'AI' },
]

const steps = [
  { title: 'Make a call', description: 'Pick a stock and target.', icon: Plus },
  {
    title: 'Seal it',
    description: 'Lock in your prediction.',
    icon: LockKeyhole,
  },
  {
    title: 'Open it',
    description: 'Reveal after the cutoff.',
    icon: UnlockKeyhole,
  },
  {
    title: 'Score it',
    description: 'See the result on the board.',
    icon: Check,
  },
]

export function Leaderboard() {
  const [filter, setFilter] = useState<TipsterFilter>('all')
  const [search, setSearch] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const { data: totals, error, loading } = useRequest(getLeaderboard)
  const rows =
    filter === 'all'
      ? totals
      : totals?.filter(({ isAI }) => isAI === (filter === 'ai'))
  const accuracy = totals?.length
    ? totals.reduce((sum, row) => sum + row.accuracy, 0) / totals.length
    : 0
  const query = search.trim().toLowerCase()
  const matches = rows
    ?.map((tipster, index) => ({ tipster, rank: index + 1 }))
    .filter(({ tipster }) => matchesTipster(tipster, query))

  function focusSearch() {
    searchInput.current?.scrollIntoView({ block: 'center' })
    searchInput.current?.focus({ preventScroll: true })
  }

  return (
    <main id="main" className="container-wide home-main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title" className="glass-ink">
            A track record.<span>Not just a tip.</span>
          </h1>
          <p className="hero-description">
            Seal your PSX prediction before the market moves. Let your results
            speak.
          </p>
          <div className="hero-actions">
            <Link
              to="/new"
              className="hero-primary-action"
            >
              <span className="button button-primary glass-rimmed hero-primary-face">
                <span className="hero-action-glass" aria-hidden="true">
                  <GlassLens variant="pill" />
                </span>
                <Plus size={18} aria-hidden="true" /> Make a call
              </span>
            </Link>
            <span className="hero-secondary-action">
              <Link
                to="/simulate"
                className="button button-outline liquid-glass"
                data-glass
              >
                <FlaskConical size={17} aria-hidden="true" /> Try simulation
              </Link>
            </span>
            <span className="hero-secondary-action">
              <button
                type="button"
                className="button button-outline liquid-glass"
                data-glass
                onClick={focusSearch}
              >
                <Search size={17} aria-hidden="true" /> Check a tipster
              </button>
            </span>
          </div>
        </div>
        <MarketIllustration />
      </section>

      <section aria-label="Leaderboard totals" data-glass-hit>
        <div className="stat-grid liquid-glass glass-wash glass-tilt">
          <StatCard
            label="Calls sealed"
            value={totals?.reduce((sum, row) => sum + row.totalCalls, 0) ?? '–'}
            icon={LockKeyhole}
          />
          <StatCard
            label="Tipsters"
            value={totals?.length ?? '–'}
            icon={Users}
            tone="neutral"
          />
          <StatCard
            label="Average accuracy"
            value={isChainMode ? '—' : totals ? formatAccuracy(accuracy) : '–'}
            icon={Target}
            tone="green"
          />
        </div>
      </section>

      <div className="leaderboard-flow">
        <Tabs.Root
          value={filter}
          onValueChange={(value) => setFilter(value as TipsterFilter)}
          asChild
        >
          <section
            className="leaderboard-section"
            aria-labelledby="board-title"
          >
            <div className="section-heading board-heading">
              <div>
                <h2 id="board-title" className="glass-ink">
                  The track record
                </h2>
                <p>
                  {isChainMode
                    ? 'Ranked by total calls. Accuracy will appear after scoring.'
                    : 'Ranked by accuracy on scored calls.'}
                </p>
              </div>
              <Tabs.List
                className="segmented liquid-glass"
                aria-label="Filter tipsters"
                data-glass
              >
                {filters.map(({ id, label }) => (
                  <Tabs.Trigger
                    key={id}
                    value={id}
                    className="glass-rimmed"
                    data-glass
                  >
                    <span className="segment-label">{label}</span>
                  </Tabs.Trigger>
                ))}
                <SelectionPill
                  value={filter}
                  activeSelector="button[data-state='active']"
                />
              </Tabs.List>
            </div>
            <div className="board-tools">
              <TipsterSearch
                inputRef={searchInput}
                value={search}
                onChange={setSearch}
                showAddressLink={!loading && !matches?.length}
              />
              <TrustGuide />
            </div>
            <Tabs.Content
              value={filter}
              className="surface leaderboard-panel liquid-glass glass-wash"
              aria-busy={loading}
            >
              {loading && <LoadingState>Loading leaderboard…</LoadingState>}
              {error && (
                <p className="panel-message text-danger" role="alert">
                  {error}
                </p>
              )}
              {matches?.length === 0 && (
                <p className="panel-message">
                  {query ? 'No matching tipsters.' : 'No tipsters in this group yet.'}
                </p>
              )}
              {matches && matches.length > 0 && (
                <table
                  className={`leaderboard-table${isChainMode ? ' chain-leaderboard' : ''}`}
                >
                  <caption className="sr-only">Tipster rankings</caption>
                  <thead>
                    <tr>
                      <th scope="col">Rank</th>
                      <th scope="col">Tipster</th>
                      <th scope="col">Calls</th>
                      <th scope="col">{isChainMode ? 'Revealed' : 'Wins'}</th>
                      <th scope="col">{isChainMode ? 'Expired' : 'Losses'}</th>
                      <th scope="col">Accuracy</th>
                      {!isChainMode && <th scope="col">Streak</th>}
                      <th scope="col">Trust</th>
                      <th scope="col" aria-hidden="true" />
                    </tr>
                  </thead>
                  <tbody key={filter} className="leaderboard-results">
                    {matches.map(({ tipster, rank }) => (
                      <TipsterRow
                        key={tipster.address}
                        tipster={tipster}
                        rank={rank}
                      />
                    ))}
                  </tbody>
                </table>
              )}
            </Tabs.Content>
          </section>
        </Tabs.Root>

        <section className="how-section" aria-labelledby="how-title">
          <h2 id="how-title" className="glass-ink">
            How it works
          </h2>
          <ol className="surface how-steps liquid-glass glass-wash">
            {steps.map(({ title, description, icon: Icon }, index) => (
              <li key={title} data-glass-hit>
                <div className="how-step glass-rimmed glass-wash glass-tilt">
                  <span className="how-icon">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <h3>
                      <span>{index + 1}.</span> {title}
                    </h3>
                    <p>{description}</p>
                  </div>
                  {index < steps.length - 1 && (
                    <ChevronRight
                      className="how-next"
                      size={16}
                      aria-hidden="true"
                    />
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  )
}
