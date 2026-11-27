import { DAY_MS } from './time'

export const MAX_DEADLINE_AHEAD_MS = 7 * DAY_MS

export const callRuleMessages = {
  BadStock: 'Use the PSX ticker in capitals, e.g. OGDC',
  BadName: 'Names can use letters, numbers, space, - _ .',
  NameTaken: 'That name is already taken',
  BadDeadline: 'Deadline must be within 7 days',
}

export function normalizeStock(stock: string) {
  return stock.trim().replace(/[a-z]/g, (letter) => letter.toUpperCase())
}

export function isValidStock(stock: string) {
  return stock.length >= 1 && stock.length <= 10 && !/[^A-Z0-9]/.test(stock)
}

export function isValidTipsterName(name: string) {
  return name.length >= 1 && name.length <= 32 && !name.startsWith(' ') && !name.endsWith(' ') && !/[^A-Za-z0-9 ._-]/.test(name)
}
