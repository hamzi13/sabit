import { Activity, ChevronDown, CircleCheck, Pause, Play, RotateCcw, Trophy } from 'lucide-react'
import { LayoutGroup, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { getSimulationCallChart, getSimulationOptions, startSimulation, type SimulationEvent, type SimulationRun } from '../lib/api'
import { errorMessage, formatAccuracy } from '../lib/format'
import { useRequest } from '../lib/useRequest'
import { CallPriceSummary, formatPriceDay, ScoreVerdict } from './CallScore'
import { PriceChart } from './PriceChart'
import { StatusChip } from './StatusChip'
import { glide, itemMotion, listMotion, RollingNumber } from './motion'
import { Button, Sheet } from './ui'

const speeds = [{ label: 'Slow', delay: 1400 }, { label: 'Normal', delay: 550 }, { label: 'Instant', delay: 0 }]
const eventNames = { SEALED: 'Sealed', REVEALED: 'Revealed', SCORED: 'Scored' }

export function SimulationReplay() {
  const { data: options, error: optionsError, loading } = useRequest(getSimulationOptions)
  const [picked, setPicked] = useState<string[]>()
  const [speed, setSpeed] = useState(speeds[1].delay)
  const [run, setRun] = useState<SimulationRun>()
  const [playing, setPlaying] = useState(false)
  const [day, setDay] = useState(0)
  const [feedDay, setFeedDay] = useState(0)
  const [error, setError] = useState('')
  const [inspected, setInspected] = useState<SimulationEvent>()
  const trigger = useRef<HTMLButtonElement>(null)
  const tickers = options?.tickers ?? []
  const selected = picked ?? tickers
  const played = run?.days[day - 1]
  const feed = run?.days[(feedDay || day) - 1]
  const total = run?.days.length ?? options?.days ?? 30
  const complete = !!run && day === total
  const running = playing && !complete
  const chart = inspected && played ? getSimulationCallChart(inspected, played.date) : undefined

  useEffect(() => {
    if (!run || !running) return
    const timer = window.setTimeout(() => setDay(speed === 0 ? total : day + 1), speed)
    return () => window.clearTimeout(timer)
  }, [day, run, running, speed, total])

  function reset() {
    setPlaying(false)
    setRun(undefined)
    setDay(0)
    setFeedDay(0)
    setError('')
  }

  async function play() {
    if (run && !complete) {
      setPlaying(true)
      return
    }
    reset()
    try {
      const replay = await startSimulation(selected)
      setRun(replay)
      setDay(speed === 0 ? replay.days.length : Math.min(1, replay.days.length))
      setPlaying(true)
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  function inspect(event: SimulationEvent, button: HTMLButtonElement) {
    trigger.current = button
    const latest = run?.days.slice(0, day).flatMap((snapshot) => snapshot.events).reverse()
      .find((item) => item.tipsterId === event.tipsterId && item.stock === event.stock && item.date === event.date)
    setInspected(latest ?? event)
  }

  return (
    <main id="main" className="container-wide inner-main simulation-page">
      <header className="page-heading">
        <h1>Simulation</h1>
        <p>Simulation replays past PSX days off-chain to show how scoring works. Live calls are sealed on Avalanche.</p>
      </header>
      <section className="surface glass-light simulation-controls" aria-label="Simulation controls">
        {options && <div className="form-actions"><span className="badge price-source">{options.source}</span>
          <span className="text-sm text-muted">{options.days} trading days</span></div>}
        <fieldset disabled={running}>
          <legend className="field-label">PSX tickers</legend>
          {loading && <p className="text-muted text-sm" role="status">Loading tickers…</p>}
          <div className="ticker-picker">
            {tickers.map((ticker) => (
              <button className="ticker-choice" key={ticker} type="button" aria-pressed={selected.includes(ticker)}
                onClick={() => {
                  reset()
                  setPicked(selected.includes(ticker) ? selected.filter((value) => value !== ticker) : [...selected, ticker])
                }}>{ticker}</button>
            ))}
          </div>
        </fieldset>
        <div className="simulation-settings">
          <label className="sim-setting">
            <span className="field-label">Speed</span>
            <span className="select-wrap">
              <select className="field" value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
                {speeds.map(({ label, delay }) => <option value={delay} key={label}>{label}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
          <div className="form-actions">
            {running
              ? <Button type="button" onClick={() => setPlaying(false)}><Pause size={16} aria-hidden="true" /> Pause</Button>
              : <Button type="button" onClick={() => void play()} disabled={!selected.length}><Play size={16} aria-hidden="true" /> Play</Button>}
            <Button type="button" variant="outline" onClick={reset} disabled={!run}><RotateCcw size={16} aria-hidden="true" /> Reset</Button>
          </div>
        </div>
        {(optionsError || error) && <p className="field-error" role="alert">{optionsError || error}</p>}
      </section>
      <section className="surface simulation-progress" aria-label="Replay progress">
        <div className="simulation-progress-top">
          <span>{played ? formatPriceDay(played.date) : 'Replay progress'}</span>
          <div>
            {complete && <span className="simulation-complete" role="status"><CircleCheck size={15} aria-hidden="true" /> Complete</span>}
            <strong className="tabular-nums">Day <RollingNumber value={day} />/{total}</strong>
          </div>
        </div>
        <progress className="sr-only" max={Math.max(1, total)} value={day} aria-label="Trading days replayed" />
        <span className="sim-bar" aria-hidden="true">
          <motion.span initial={false} animate={{ scaleX: total ? day / total : 0 }} transition={glide} />
        </span>
      </section>
      <div className="simulation-panels">
        <section className="surface glass-light simulation-panel" aria-labelledby="feed-title">
          <div className="simulation-panel-head flex-wrap">
            <Activity size={19} aria-hidden="true" /><h2 id="feed-title">Live feed</h2>
            {day > 0 && <select className="field replay-day" aria-label="Feed day" value={feedDay} onChange={(event) => setFeedDay(Number(event.target.value))}>
              <option value={0}>Latest day</option>
              {run?.days.slice(0, day).map((snapshot) => <option value={snapshot.dayIndex} key={snapshot.dayIndex}>Day {snapshot.dayIndex} · {formatPriceDay(snapshot.date)}</option>)}
            </select>}
          </div>
          {feed?.events.length ? (
            <motion.ol className="simulation-feed" key={feed.date} variants={listMotion} initial="hidden" animate="show">
              {feed.events.map((event) => (
                <motion.li className="feed-event" key={event.id} variants={itemMotion}>
                  <button className="replay-event" type="button" onClick={(click) => inspect(event, click.currentTarget)}>
                    <span className="feed-event-top"><span>{event.tipsterName}</span><span>{eventNames[event.type]}</span></span>
                    <span className="feed-event-details">
                      <strong>{event.stock}</strong>
                      {event.type !== 'SEALED' && <span>{event.direction === 'UP' ? '↑' : '↓'} {event.targetPct}%</span>}
                      {event.type === 'SCORED' && <ScoreVerdict result={event.result ?? null} stock={event.stock} />}
                    </span>
                  </button>
                </motion.li>
              ))}
            </motion.ol>
          ) : <p className="sim-empty">Calls and results appear here as the replay runs.</p>}
        </section>
        <section className="surface glass-light simulation-panel" aria-labelledby="live-board-title">
          <div className="simulation-panel-head"><Trophy size={19} aria-hidden="true" /><h2 id="live-board-title">Simulation leaderboard</h2></div>
          {played ? (
            <LayoutGroup>
            <ol className="simulation-ranking">
              {played.leaderboard.map((row, index) => (
                <motion.li className="simulation-score" key={row.tipsterId} layout="position" transition={glide}>
                  <span className="sim-rank">{index + 1}</span>
                  <div className="min-w-0"><p className="sim-score-name">{row.tipsterName}</p>
                    <p className="sim-score-calls">{row.calls} calls · {row.correct} correct</p></div>
                  <strong className="tabular-nums"><RollingNumber value={row.correct + row.wrong ? formatAccuracy(row.accuracy) : '—'} /></strong>
                </motion.li>
              ))}
            </ol>
            </LayoutGroup>
          ) : <p className="sim-empty">Rankings update after each trading day.</p>}
        </section>
      </div>
      <Sheet modal open={!!inspected} onOpenChange={(open) => {
        if (!open) {
          setInspected(undefined)
          requestAnimationFrame(() => trigger.current?.focus())
        }
      }} title={inspected ? `${inspected.stock} · ${inspected.tipsterName}` : 'Simulation call'}
        description={inspected?.type === 'SEALED'
          ? 'The prediction and its reason are revealed after the deadline.'
          : inspected?.reason ?? ''}>
        {inspected && chart && <>
          {inspected.type === 'SEALED' ? <StatusChip status="SEALED" /> : <ScoreVerdict result={chart.score.result} stock={inspected.stock} />}
          <CallPriceSummary score={chart.score} />
          <PriceChart chart={chart} />
        </>}
      </Sheet>
    </main>
  )
}
