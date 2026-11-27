export const HOUR_MS = 60 * 60 * 1000
export const DAY_MS = 24 * HOUR_MS
export const REVEAL_WINDOW_HOURS = 24

const PKT_OFFSET_MS = 5 * HOUR_MS
const marketDateOptions: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Karachi',
}
const marketFormatter = new Intl.DateTimeFormat('en-GB', marketDateOptions)
const preciseMarketFormatter = new Intl.DateTimeFormat('en-GB', { ...marketDateOptions, second: '2-digit' })
const localFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short',
})

export function formatLocalDate(iso: string) {
  return localFormatter.format(new Date(iso))
}

export function formatMarketDate(iso: string, withSeconds = false) {
  const formatter = withSeconds ? preciseMarketFormatter : marketFormatter
  return `${formatter.format(new Date(iso))} PKT`
}

export function toMarketInput(iso: string, withSeconds = false) {
  return new Date(Date.parse(iso) + PKT_OFFSET_MS).toISOString().slice(0, withSeconds ? 19 : 16)
}

export function fromMarketInput(input: string) {
  return Date.parse(`${input}+05:00`)
}

export function mockMarketDeadline(daysAhead = 1) {
  const date = toMarketInput(new Date(Date.now() + daysAhead * DAY_MS).toISOString()).slice(0, 10)
  return new Date(fromMarketInput(`${date}T15:30`)).toISOString()
}

export function revealDeadline(marketCutoff: string) {
  return new Date(Date.parse(marketCutoff) + REVEAL_WINDOW_HOURS * HOUR_MS).toISOString()
}

export function formatCountdown(remainingMs: number) {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`
  return `${minutes}m ${String(seconds % 60).padStart(2, '0')}s`
}
