import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  CircleCheck,
  LoaderCircle,
  Play,
  Trophy,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { StatusChip } from '../components/StatusChip'
import { TipsterAvatar } from '../components/TipsterAvatar'
import { getSimulationTickers, startSimulation } from '../lib/api'
import { errorMessage, formatAccuracy } from '../lib/format'
import type { SimulationRun } from '../lib/simulate'
import { useRequest } from '../lib/useRequest'

const speeds = [
  { label: '1×', delay: 1800 },
  { label: '2×', delay: 900 },
  { label: '5×', delay: 360 },
]

export function Simulation() {
  const {
    data: tickers,
    loading,
    error: optionsError,
  } = useRequest(getSimulationTickers)
  const [pickedTickers, setPickedTickers] = useState<string[] | null>(null)
  const [days, setDays] = useState('30')
  const [speed, setSpeed] = useState(speeds[0].delay)
  const [run, setRun] = useState<SimulationRun | null>(null)
  const [day, setDay] = useState(0)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const selected = pickedTickers ?? tickers?.slice(0, 3) ?? []
  const totalDays = run?.days.length ?? Math.max(1, Number(days) || 30)
  const running = run !== null && day < totalDays
  const complete = run !== null && day === totalDays
  const ranking = run?.days[day - 1]?.leaderboard ?? run?.initialLeaderboard
  const feed =
    run?.days
      .slice(0, day)
      .reverse()
      .flatMap((entry) => entry.events)
      .slice(0, 30) ?? []

  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(() => setDay(day + 1), speed)
    return () => window.clearTimeout(timer)
  }, [day, running, speed])

  function toggleTicker(ticker: string) {
    setPickedTickers(
      selected.includes(ticker)
        ? selected.filter((value) => value !== ticker)
        : [...selected, ticker],
    )
  }

  async function handleRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (starting || running || !selected.length) return
    setError('')
    setStarting(true)
    try {
      const replay = await startSimulation({
        tickers: selected,
        days: Number(days),
      })
      setDay(0)
      setRun(replay)
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setStarting(false)
    }
  }

  return (
    <main id="main" className="container-wide inner-main simulation-page">
      <header className="page-heading">
        <h1>Simulation</h1>
        <p>
          Replay a mock PSX market and watch tipsters seal, reveal, and score
          calls.
        </p>
      </header>

      <form className="surface simulation-controls" onSubmit={handleRun}>
        <fieldset disabled={running || starting}>
          <legend className="field-label">PSX tickers</legend>
          {loading && (
            <p className="text-muted text-sm" role="status">
              Loading tickers…
            </p>
          )}
          <div className="ticker-picker">
            {tickers?.map((ticker) => (
              <button
                className="ticker-choice"
                key={ticker}
                type="button"
                aria-pressed={selected.includes(ticker)}
                onClick={() => toggleTicker(ticker)}
              >
                {ticker}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="simulation-settings">
          <label className="sim-setting">
            <span className="field-label">Trading days</span>
            <input
              className="field"
              type="number"
              min="1"
              max="90"
              value={days}
              required
              disabled={running || starting}
              onChange={(event) => setDays(event.target.value)}
            />
          </label>
          <label className="sim-setting">
            <span className="field-label">Speed</span>
            <span className="select-wrap">
              <select
                className="field"
                value={speed}
                onChange={(event) => setSpeed(Number(event.target.value))}
              >
                {speeds.map(({ label, delay }) => (
                  <option value={delay} key={delay}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
          <button
            className="button button-primary"
            type="submit"
            disabled={!selected.length || starting || running}
          >
            {running || starting ? (
              <LoaderCircle
                className="animate-spin"
                size={17}
                aria-hidden="true"
              />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            {running ? 'Running…' : starting ? 'Starting…' : 'Run simulation'}
          </button>
        </div>
        {(optionsError || error) && (
          <p className="field-error" role="alert">
            {optionsError || error}
          </p>
        )}
      </form>

      <section
        className="surface simulation-progress"
        aria-label="Replay progress"
      >
        <div className="simulation-progress-top">
          <span>
            <ChartNoAxesColumnIncreasing size={18} aria-hidden="true" /> Replay
            progress
          </span>
          <div>
            {complete && (
              <span className="simulation-complete" role="status">
                <CircleCheck size={15} aria-hidden="true" /> Complete
              </span>
            )}
            <strong className="tabular-nums">
              Day {day}/{totalDays}
            </strong>
          </div>
        </div>
        <progress
          max={totalDays}
          value={day}
          aria-label="Trading days replayed"
        />
      </section>

      <div className="simulation-panels">
        <section
          className="surface simulation-panel"
          aria-labelledby="feed-title"
        >
          <div className="simulation-panel-head">
            <Activity size={19} aria-hidden="true" />
            <h2 id="feed-title">Live feed</h2>
          </div>
          {feed.length ? (
            <ol
              className="simulation-feed"
              tabIndex={0}
              aria-label="Latest simulation events"
            >
              {feed.map((entry) => {
                const Direction =
                  entry.direction === 'UP' ? ArrowUpRight : ArrowDownRight
                return (
                  <li className="feed-event" key={entry.id}>
                    <div className="feed-event-top">
                      <span>
                        {entry.tipster.name}
                        {entry.tipster.isAI && (
                          <span className="ai-badge">AI</span>
                        )}
                      </span>
                      <span className="text-muted text-xs">
                        Day {entry.day}
                      </span>
                    </div>
                    <div className="feed-event-details">
                      <span>
                        Sealed <strong>{entry.stock}</strong>
                      </span>
                      <span className={'feed-move'}>
                        <Direction size={16} aria-hidden="true" />
                        {entry.targetPct}%
                      </span>
                      <span className="feed-divider" aria-hidden="true" />
                      {entry.status !== 'EXPIRED' && <span>Revealed</span>}
                      <StatusChip status={entry.status} />
                    </div>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="sim-empty">
              Calls and results will appear here as the replay runs.
            </p>
          )}
        </section>

        <section
          className="surface simulation-panel"
          aria-labelledby="live-board-title"
        >
          <div className="simulation-panel-head">
            <Trophy size={19} aria-hidden="true" />
            <h2 id="live-board-title">Simulation leaderboard</h2>
          </div>
          {ranking ? (
            <ol className="simulation-ranking">
              {ranking.map((row, index) => (
                <li className="simulation-score" key={row.address}>
                  <span className="sim-rank">{index + 1}</span>
                  <div className="sim-score-identity">
                    <TipsterAvatar tipster={row} />
                    <div className="min-w-0">
                      <p className="sim-score-name">
                        {row.name}
                        {row.isAI && <span className="ai-badge">AI</span>}
                      </p>
                      <p className="sim-score-calls">
                        {row.wins} {row.wins === 1 ? 'win' : 'wins'} ·{' '}
                        {row.losses} {row.losses === 1 ? 'loss' : 'losses'}
                      </p>
                    </div>
                  </div>
                  <strong className="tabular-nums">
                    {row.totalCalls ? formatAccuracy(row.accuracy) : '–'}
                  </strong>
                </li>
              ))}
            </ol>
          ) : (
            <p className="sim-empty">Rankings update after each trading day.</p>
          )}
        </section>
      </div>
    </main>
  )
}
