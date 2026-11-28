import { Activity, ArrowDownRight, ArrowUpRight, Bot, ChartNoAxesColumnIncreasing, ChevronRight, CircleCheck, Pause, Play, RotateCcw, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getSimulationCallChart, getSimulationOptions, getSupportedSimulationDays, startSimulation, type SimulationEvent, type SimulationRun } from '../lib/historicalReplay'
import { errorMessage, formatAccuracy } from '../lib/format'
import { useRequest } from '../lib/useRequest'
import { CallPriceSummary, formatPriceDay, ScoreVerdict } from './CallScore'
import { GlassSelect } from './GlassSelect'
import { PriceChart } from './PriceChart'
import { SimulationTickers } from './SimulationTickers'
import { StatusChip } from './StatusChip'
import { Button, Sheet } from './ui'

const speeds = [{ label: 'Slow', value: '1400' }, { label: 'Normal', value: '550' }, { label: 'Instant', value: '0' }]
const eventNames = { SEALED: 'Sealed', REVEALED: 'Revealed', SCORED: 'Scored' }

export function SimulationReplay() {
  const { data: options, error: optionsError, loading } = useRequest(getSimulationOptions)
  const [picked, setPicked] = useState<string[]>()
  const [pickedDays, setPickedDays] = useState<number>()
  const [speed, setSpeed] = useState(speeds[1].value)
  const delay = Number(speed)
  const [run, setRun] = useState<SimulationRun>()
  const [playing, setPlaying] = useState(false)
  const [day, setDay] = useState(0)
  const [feedDay, setFeedDay] = useState(0)
  const [error, setError] = useState('')
  const [inspected, setInspected] = useState<SimulationEvent>()
  const trigger = useRef<HTMLButtonElement>(null)
  const tickers = options?.tickers ?? []
  const selected = picked ?? options?.defaults ?? []
  const supportedDays = getSupportedSimulationDays(selected)
  const preferredDays = pickedDays ?? options?.days ?? 30
  const duration = supportedDays.includes(preferredDays)
    ? preferredDays : supportedDays.at(-1)
  const played = run?.days[day - 1]
  const feed = run?.days[(feedDay || day) - 1]
  const total = run?.days.length ?? duration ?? preferredDays
  const complete = !!run && day === total
  const running = playing && !complete
  const chart = inspected && played ? getSimulationCallChart(inspected, played.date) : undefined

  useEffect(() => {
    if (!run || !running) return
    const timer = window.setTimeout(() => setDay(delay === 0 ? total : day + 1), delay)
    return () => window.clearTimeout(timer)
  }, [day, delay, run, running, total])

  function reset() {
    setPlaying(false)
    setRun(undefined)
    setDay(0)
    setFeedDay(0)
    setError('')
  }

  async function play() {
    if (!duration) return
    if (run && !complete) {
      setPlaying(true)
      return
    }
    reset()
    try {
      const replay = await startSimulation(selected, duration)
      setRun(replay)
      setDay(delay === 0 ? replay.days.length : Math.min(1, replay.days.length))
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
      <section className="surface simulation-controls liquid-glass glass-wash" data-glass aria-label="Simulation controls">
        {options && <div><span className="badge price-source">{options.source}</span></div>}
        {loading && <p className="text-muted text-sm" role="status">Loading tickers…</p>}
        <div className="simulation-settings">
          <SimulationTickers tickers={tickers} selected={selected} disabled={!options || running} onChange={(next) => {
            reset()
            setPicked(next)
          }} />
          <div className="sim-setting">
            <label className="field-label" htmlFor="simulation-days">Days</label>
            <GlassSelect id="simulation-days" value={String(duration ?? preferredDays)} disabled={!options || running}
              options={(options?.dayOptions ?? []).map((days) => ({
                value: String(days), label: String(days), disabled: !supportedDays.includes(days),
              }))}
              onValueChange={(value) => { reset(); setPickedDays(Number(value)) }} />
          </div>
          <div className="sim-setting">
            <label className="field-label" htmlFor="simulation-speed">Speed</label>
            <GlassSelect id="simulation-speed" value={speed} options={speeds} onValueChange={setSpeed} />
          </div>
          <div className="form-actions">
            {running
              ? <Button type="button" onClick={() => setPlaying(false)}><Pause size={16} aria-hidden="true" /> Pause</Button>
              : <Button type="button" onClick={() => void play()} disabled={!duration}><Play size={16} aria-hidden="true" /> Play</Button>}
            <Button type="button" variant="outline" onClick={reset} disabled={!run}><RotateCcw size={16} aria-hidden="true" /> Reset</Button>
          </div>
        </div>
        {(optionsError || error) && <p className="field-error" role="alert">{optionsError || error}</p>}
      </section>
      <section className="surface simulation-progress liquid-glass glass-wash" data-glass aria-label="Replay progress">
        <div className="simulation-progress-top">
          <span><ChartNoAxesColumnIncreasing size={18} aria-hidden="true" /> {played ? formatPriceDay(played.date) : 'Replay progress'}</span>
          <div>
            {complete && <span className="simulation-complete" role="status"><CircleCheck size={15} aria-hidden="true" /> Complete</span>}
            <strong className="tabular-nums">Day {day}/{total}</strong>
          </div>
        </div>
        <progress max={Math.max(1, total)} value={day} aria-label="Trading days replayed" />
      </section>
      <div className="simulation-panels">
        <section className="surface simulation-panel liquid-glass glass-wash" data-glass aria-labelledby="feed-title">
          <div className="simulation-panel-head flex-wrap">
            <Activity size={19} aria-hidden="true" /><h2 id="feed-title">Live feed</h2>
            {run && day > 0 && (
              <GlassSelect
                compact
                label="Feed day"
                value={String(feedDay)}
                options={[
                  { value: '0', label: 'Latest day' },
                  ...run.days.slice(0, day).map(({ dayIndex, date }) => ({
                    value: String(dayIndex),
                    label: 'Day ' + dayIndex + ' · ' + formatPriceDay(date),
                  })),
                ]}
                onValueChange={(value) => setFeedDay(Number(value))}
              />
            )}
          </div>
          {feed?.events.length ? (
            <ol className="simulation-feed" key={feed.date} tabIndex={0} aria-label="Simulation events">
              {feed.events.map((event) => (
                <li className="feed-event" key={event.id}>
                  <button className="replay-event" type="button" onClick={(click) => inspect(event, click.currentTarget)}>
                    <span className="feed-event-top"><span>{event.tipsterName}{event.isAI && <span className="ai-badge">AI</span>}</span>
                      <span>{eventNames[event.type]}</span></span>
                    <span className="feed-event-details">
                      <strong>{event.stock}</strong>
                      {event.type !== 'SEALED' && <span className="feed-move">
                        {event.direction === 'UP' ? <ArrowUpRight size={16} aria-label="Up" /> : <ArrowDownRight size={16} aria-label="Down" />}
                        {event.targetPct}%
                      </span>}
                      {event.type === 'SCORED' && <ScoreVerdict result={event.result ?? null} stock={event.stock} />}
                      <ChevronRight className="replay-event-chevron" size={15} aria-hidden="true" />
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          ) : <p className="sim-empty">Calls and results appear here as the replay runs.</p>}
        </section>
        <section className="surface simulation-panel liquid-glass glass-wash" data-glass aria-labelledby="live-board-title">
          <div className="simulation-panel-head"><Trophy size={19} aria-hidden="true" /><h2 id="live-board-title">Simulation leaderboard</h2></div>
          {played ? (
            <ol className="simulation-ranking">
              {played.leaderboard.map((row, index) => (
                <li className="simulation-score" key={row.tipsterId}>
                  <span className="sim-rank">{index + 1}</span>
                  <div className="sim-score-identity">
                    <span className={row.isAI ? 'avatar avatar-ai' : 'avatar avatar-0'} aria-hidden="true">
                      {row.isAI ? <Bot size={19} /> : row.tipsterName.split(' ').map((word) => word[0]).join('')}
                    </span>
                    <div className="min-w-0">
                      <p className="sim-score-name">{row.tipsterName}{row.isAI && <span className="ai-badge">AI</span>}</p>
                      <p className="sim-score-calls">{row.calls} calls · {row.correct} correct</p>
                      {row.correct + row.wrong > 0 && <p className="sim-score-calls">Direction right: {formatAccuracy(row.directionAccuracy)}</p>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="sim-score-calls">Strict accuracy</p>
                    <strong className="tabular-nums">{row.correct + row.wrong ? formatAccuracy(row.accuracy) : '—'}</strong>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="sim-empty">Rankings update after each trading day.</p>}
        </section>
      </div>
      {played && <p className="form-hint mt-4">Correct = right direction AND at least the target move.</p>}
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
