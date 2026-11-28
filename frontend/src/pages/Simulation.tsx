import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  LoaderCircle,
  Play,
  Trophy,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { GlassSelect } from '../components/GlassSelect'
import { StatusChip } from '../components/StatusChip'
import { TipsterAvatar } from '../components/TipsterAvatar'
import { getSimulationTickers, startSimulation } from '../lib/api'
import { errorMessage, formatAccuracy } from '../lib/format'
import type { SimulationRun } from '../lib/simulate'
import { useRequest } from '../lib/useRequest'

const speeds = [
  { label: '1×', value: '1800' },
  { label: '2×', value: '900' },
  { label: '5×', value: '360' },
]

export function Simulation() {
  const {
    data: tickers,
    loading,
    error: optionsError,
  } = useRequest(getSimulationTickers)
  const [pickedTickers, setPickedTickers] = useState<string[] | null>(null)
  const [days, setDays] = useState('30')
  const [daysError, setDaysError] = useState('')
  const daysField = useRef<HTMLInputElement>(null)
  const [speed, setSpeed] = useState(speeds[0].value)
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
    const timer = window.setTimeout(() => setDay(day + 1), Number(speed))
    return () => window.clearTimeout(timer)
  }, [day, running, speed])

  function toggleTicker(ticker: string) {
    setPickedTickers(
      selected.includes(ticker)
        ? selected.filter((value) => value !== ticker)
        : [...selected, ticker],
    )
  }

  function stepDays(amount: number) {
    const field = daysField.current
    if (!field) return
    field.stepUp(amount)
    setDays(field.value)
    setDaysError('')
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

      <form
        className="surface simulation-controls liquid-glass glass-wash"
        onSubmit={handleRun}
        data-glass
      >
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
          <div className="sim-setting">
            <label className="field-label" htmlFor="simulation-days">Trading days</label>
            <div className="number-stepper">
              <button
                className="stepper-button"
                type="button"
                aria-label="Decrease trading days"
                disabled={running || starting || (days !== '' && Number(days) <= 1)}
                onClick={() => stepDays(-1)}
              >
                <ChevronDown size={17} aria-hidden="true" />
              </button>
              <input
                ref={daysField}
                id="simulation-days"
                className="field"
                type="number"
                inputMode="numeric"
                min="1"
                max="90"
                value={days}
                required
                disabled={running || starting}
                aria-invalid={Boolean(daysError) || undefined}
                aria-describedby={daysError ? 'simulation-days-error' : undefined}
                onInvalid={(event) => {
                  event.preventDefault()
                  setDaysError(event.currentTarget.validationMessage)
                  event.currentTarget.focus()
                }}
                onChange={(event) => {
                  setDays(event.target.value)
                  setDaysError('')
                }}
              />
              <button
                className="stepper-button"
                type="button"
                aria-label="Increase trading days"
                disabled={running || starting || Number(days) >= 90}
                onClick={() => stepDays(1)}
              >
                <ChevronUp size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="sim-setting">
            <label className="field-label" htmlFor="simulation-speed">
              Speed
            </label>
            <GlassSelect
              id="simulation-speed"
              value={speed}
              options={speeds}
              onValueChange={setSpeed}
            />
          </div>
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
        {daysError && (
          <p className="field-error" id="simulation-days-error" role="alert">{daysError}</p>
        )}
        {(optionsError || error) && (
          <p className="field-error" role="alert">
            {optionsError || error}
          </p>
        )}
      </form>

      <section
        className="surface simulation-progress liquid-glass glass-wash"
        data-glass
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
          className="surface simulation-panel liquid-glass glass-wash"
          data-glass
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
          className="surface simulation-panel liquid-glass glass-wash"
          data-glass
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
