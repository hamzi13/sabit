import {
  Check,
  FlaskConical,
  LockKeyhole,
  Plus,
  UnlockKeyhole,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { Tabs } from 'radix-ui'
import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BoardTape } from '../components/BoardTape'
import { GlassReflection, useGlassLight } from '../components/GlassReflection'
import { LoadingState } from '../components/LoadingState'
import { MarketIllustration } from '../components/MarketIllustration'
import { easeOut, glide, itemMotion, listMotion, RollingNumber } from '../components/motion'
import { TipsterRow } from '../components/TipsterRow'
import { matchesTipster, TipsterSearch } from '../components/TipsterSearch'
import { TrustGuide } from '../components/TrustScore'
import { getLeaderboard } from '../lib/api'
import { isChainMode } from '../lib/chain'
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
  { title: 'Seal it', description: 'Lock in your prediction.', icon: LockKeyhole },
  { title: 'Open it', description: 'Reveal after the cutoff.', icon: UnlockKeyhole },
  { title: 'Score it', description: 'See the result on the board.', icon: Check },
]

export function Leaderboard() {
  const reduce = useReducedMotion()
  const selectionLight = useGlassLight()
  const [filter, setFilter] = useState<TipsterFilter>('all')
  const [search, setSearch] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const overview = useRequest(getLeaderboard)
  const loadFiltered = useCallback(() => getLeaderboard(filter), [filter])
  const filtered = useRequest(filter === 'all' ? null : loadFiltered)
  const { data: rows, error, loading } = filter === 'all' ? overview : filtered
  const totals = overview.data
  const accuracy = totals?.length
    ? totals.reduce((sum, row) => sum + row.accuracy, 0) / totals.length
    : 0
  const query = search.trim().toLowerCase()
  const matches = rows
    ?.map((tipster, index) => ({ tipster, rank: index + 1 }))
    .filter(({ tipster }) => matchesTipster(tipster, query))

  function focusSearch() {
    searchInput.current?.focus({ preventScroll: true })
  }

  return (
    <main id="main" className="home-main">
      <BoardTape rows={totals ?? undefined} />
      <div className="container-wide">
        <section className="hero" aria-labelledby="hero-title">
          <motion.div
            className="hero-copy"
            variants={listMotion}
            initial="hidden"
            animate="show"
          >
            <motion.h1 id="hero-title" variants={itemMotion}>
              A track record.<span>Not just a tip.</span>
            </motion.h1>
            <motion.p className="hero-description" variants={itemMotion}>
              Seal your PSX prediction before the market moves. Let your results
              speak.
            </motion.p>
            <motion.div className="hero-actions" variants={itemMotion}>
              <Link to="/new" className="button button-primary">
                <Plus size={18} aria-hidden="true" /> Make a call
              </Link>
              <Link to="/simulate" className="button button-outline">
                <FlaskConical size={17} aria-hidden="true" /> Try simulation
              </Link>
            </motion.div>
            <motion.div className="hero-search" variants={itemMotion}>
              <TipsterSearch
                inputRef={searchInput}
                value={search}
                onChange={setSearch}
                showAddressLink={!loading && !matches?.length}
              />
            </motion.div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, ease: easeOut, delay: 0.12 }}
          >
            <MarketIllustration />
          </motion.div>
        </section>

        <Tabs.Root
          value={filter}
          onValueChange={(value) => setFilter(value as TipsterFilter)}
          asChild
        >
          <section className="leaderboard-section" aria-labelledby="board-title">
            <div className="section-heading board-heading">
              <div>
                <h2 id="board-title">The track record</h2>
                <p className="board-summary">
                  <span>
                    <strong><RollingNumber value={totals?.reduce((sum, row) => sum + row.totalCalls, 0) ?? '–'} /></strong> calls sealed
                  </span>
                  <span>
                    <strong><RollingNumber value={totals?.length ?? '–'} /></strong> tipsters
                  </span>
                  <span>
                    <strong><RollingNumber value={isChainMode ? '—' : totals ? formatAccuracy(accuracy) : '–'} /></strong> average accuracy
                  </span>
                  <span>
                    {isChainMode
                      ? 'Ranked by total calls. Accuracy will appear after scoring.'
                      : 'Ranked by accuracy on scored calls.'}
                  </span>
                </p>
              </div>
              <div className="board-controls">
              <TrustGuide />
              <Tabs.List className="segmented" aria-label="Filter tipsters">
                {filters.map(({ id, label }) => (
                  <Tabs.Trigger
                    key={id}
                    value={id}
                    {...selectionLight.pointerHandlers}
                  >
                    {filter === id && (
                      <motion.span
                        className="segment-highlight"
                        layoutId={reduce ? undefined : 'leaderboard-filter'}
                        transition={glide}
                        aria-hidden="true"
                      >
                        <GlassReflection light={selectionLight} />
                      </motion.span>
                    )}
                    {label}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
              </div>
            </div>
            {query && (
              <div className="board-tools">
                <button type="button" className="text-button" onClick={() => { setSearch(''); focusSearch() }}>
                  Clear search “{search.trim()}”
                </button>
              </div>
            )}
            <Tabs.Content
              value={filter}
              className="surface glass-light leaderboard-panel"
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
                  <motion.tbody key={filter} variants={listMotion} initial="hidden" animate="show">
                    {matches.map(({ tipster, rank }) => (
                      <TipsterRow
                        key={tipster.address}
                        tipster={tipster}
                        rank={rank}
                      />
                    ))}
                  </motion.tbody>
                </table>
              )}
            </Tabs.Content>
          </section>
        </Tabs.Root>

        <section className="how-section" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>
          <div className="surface how-board">
            <motion.span className="how-rail" aria-hidden="true" initial="empty" whileInView="filled" viewport={{ once: true }}>
              <motion.span
                variants={{ empty: { scaleX: 0 }, filled: { scaleX: 1 } }}
                transition={{ duration: 1.1, ease: easeOut, delay: 0.15 }}
              />
            </motion.span>
            <motion.ol
              className="how-steps"
              variants={listMotion}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.15 }}
            >
              {steps.map(({ title, description, icon: Icon }, index) => (
                <motion.li key={title} variants={itemMotion}>
                  <span className="how-icon">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <div>
                    <h3>
                      <span>{index + 1}.</span> {title}
                    </h3>
                    <p>{description}</p>
                  </div>
                </motion.li>
              ))}
            </motion.ol>
          </div>
        </section>
      </div>
    </main>
  )
}
