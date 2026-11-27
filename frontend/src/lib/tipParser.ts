import { isKnownTicker } from '@ai/tickers'
import { isValidTargetPct, parseTipRules, type ParseTipResult } from '@ai/parseRules'

export const MAX_TIP_LENGTH = 500
export type TipParseResponse = ParseTipResult & { offline: boolean }

const baseUrl = (import.meta.env.VITE_PARSER_URL?.trim() ?? (import.meta.env.PROD ? '' : 'http://localhost:8787')).replace(/\/+$/, '')

function isParseResult(value: unknown): value is ParseTipResult {
  if (!value || typeof value !== 'object') return false
  if ('error' in value) {
    return typeof value.error === 'string' && 'missing' in value && Array.isArray(value.missing)
      && value.missing.every((field) => ['stock', 'direction', 'targetPct', 'deadline'].includes(field))
  }
  return 'stock' in value && typeof value.stock === 'string' && isKnownTicker(value.stock)
    && 'direction' in value && (value.direction === 'UP' || value.direction === 'DOWN')
    && 'targetPct' in value && (value.targetPct === null
      || (typeof value.targetPct === 'number' && isValidTargetPct(value.targetPct)))
    && 'deadline' in value && typeof value.deadline === 'string' && Number.isFinite(Date.parse(value.deadline))
    && 'source' in value && (value.source === 'gemini' || value.source === 'rules')
    && 'confidence' in value && typeof value.confidence === 'number'
    && 'notes' in value && Array.isArray(value.notes) && value.notes.every((note) => typeof note === 'string')
}

export async function parseTip(text: string): Promise<TipParseResponse> {
  if (text.length > MAX_TIP_LENGTH) throw new Error(`Keep the tip to ${MAX_TIP_LENGTH} characters.`)

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`${baseUrl}/api/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    })
    if (response.ok) {
      const result: unknown = await response.json()
      if (isParseResult(result)) return { ...result, offline: false }
    }
  } catch {
    // A network error, an invalid response or a timeout can all use the local parser.
  } finally {
    clearTimeout(timeout)
  }
  return { ...parseTipRules(text), offline: true }
}
