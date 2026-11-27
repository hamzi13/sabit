import {
  PSX_HOLIDAYS,
  addCalendarDays,
  addTradingDays,
  isValidDateStr,
  nextTradingDay,
  pktCloseIso,
  resolveThisWeekDeadlineDate,
  resolveTodayDeadlineDate,
  sameOrNextTradingDay,
  toPktParts,
} from './calendar.js';
import {
  findTickersInText,
  isActiveTicker,
  resolveActiveTicker,
  resolveStockName,
} from './tickers.js';

export type Direction = 'UP' | 'DOWN';
export type MissingField = 'stock' | 'direction' | 'targetPct' | 'deadline';

export interface ParsedTip {
  stock: string;
  direction: Direction;
  targetPct: number | null;
  deadline: string; // ISO string at 15:30 PKT of target day
  confidence: number; // 0 to 1
  source: 'gemini' | 'rules';
  notes: string[];
}

export interface ParseTipError {
  error: string;
  missing: MissingField[];
}

export type ParseTipResult = ParsedTip | ParseTipError;

export function isParseTipError(result: ParseTipResult): result is ParseTipError {
  return 'error' in result;
}

export const MIN_TARGET_PCT = 0.1;
export const MAX_TARGET_PCT = 50;

export function isValidTargetPct(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_TARGET_PCT && value <= MAX_TARGET_PCT;
}

export function normalizeDigits(text: string): string {
  // Convert Urdu / Arabic-Indic digits (۰-۹, ٠-٩) to ASCII 0-9
  return text
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

const UP_LATIN_PATTERNS: readonly RegExp[] = [
  /\b(up|upar|uper|ooper|upper)\b/i,
  /\b(barhega|badhega|barhayga|badhayga|barhay|barhe|badhe|barh|badh)\b/i,
  /\b(charhega|charega|charhayga|charhay|chadhega|chadh)\b/i,
  /\b(buy|bullish|long|rally|surge|jump|pump|breakout|gain|gains|higher|rise|rises|rising|green|positive|tezi|bhaagega|bhagega|uthega|kharido|kharid|lelo)\b/i,
  /\ble\s+lo\b/i,
];

const DOWN_LATIN_PATTERNS: readonly RegExp[] = [
  /\b(down|neeche|neechay|niche|nichay)\b/i,
  /\b(girega|girayga|giray|gire|gir|girawat)\b/i,
  /\b(sell|bearish|short|drop|drops|dropping|fall|falls|falling|crash|dump|dip|decline|lower|red|negative|slump|tank|correction|mandi|tootega|tutega|becho|bech)\b/i,
];

const UP_URDU_KEYWORDS: readonly string[] = [
  'چڑھے گا',
  'چڑھےگی',
  'چڑھے',
  'بڑھے گا',
  'بڑھے گی',
  'بڑھے',
  'اوپر',
  'تیزی',
  'خریدیں',
  'خریدو',
  'بھاگے گا',
  'اٹھے گا',
];

const DOWN_URDU_KEYWORDS: readonly string[] = [
  'گرے گا',
  'گرے گی',
  'گرے',
  'نیچے',
  'مندی',
  'کمی',
  'بیچیں',
  'بیچو',
  'ٹوٹے گا',
];

function detectDirection(text: string): Direction | null {
  let upScore = 0;
  let downScore = 0;

  for (const re of UP_LATIN_PATTERNS) {
    if (re.test(text)) upScore += 2;
  }
  for (const re of DOWN_LATIN_PATTERNS) {
    if (re.test(text)) downScore += 2;
  }
  for (const kw of UP_URDU_KEYWORDS) {
    if (text.includes(kw)) upScore += 2;
  }
  for (const kw of DOWN_URDU_KEYWORDS) {
    if (text.includes(kw)) downScore += 2;
  }

  // Signed percentage cues like "+5%" or "-3%"
  if (/(?:^|[\s(])\+\s*\d+(?:\.\d+)?\s*(?:%|percent|pct|فیصد)/i.test(text)) {
    upScore += 1;
  }
  if (/(?:^|[\s(])-\s*\d+(?:\.\d+)?\s*(?:%|percent|pct|فیصد)/i.test(text)) {
    downScore += 1;
  }

  if (upScore === 0 && downScore === 0) return null;
  if (upScore > downScore) return 'UP';
  if (downScore > upScore) return 'DOWN';
  // Tie-breaker: whichever appeared first
  return null;
}

interface TargetExtraction {
  value: number | null;
  outOfRange?: number;
}

function extractTargetPct(text: string): TargetExtraction {
  // Prefer explicit percentage notations: "5%", "3.5 %", "8 percent", "5 فیصد"
  const pctMatch = text.match(/([+-]?\s*\d+(?:\.\d+)?)\s*(?:%|percent|pct|فیصد)/i);
  if (pctMatch?.[1]) {
    const num = Math.abs(Number.parseFloat(pctMatch[1].replace(/\s+/g, '')));
    if (isValidTargetPct(num)) {
      return { value: Math.round(num * 100) / 100 };
    }
    return { value: null, outOfRange: num };
  }

  // Fallback: "target 8" without % sign
  const targetWordMatch = text.match(/\b(?:target|tgt)\s*(?:of|:)?\s*([+-]?\d+(?:\.\d+)?)\b/i);
  if (targetWordMatch?.[1]) {
    const num = Math.abs(Number.parseFloat(targetWordMatch[1]));
    if (isValidTargetPct(num)) {
      return { value: Math.round(num * 100) / 100 };
    }
    return { value: null, outOfRange: num };
  }

  return { value: null };
}

interface DeadlineExtraction {
  deadlineIso: string;
  explicit: boolean;
}

function extractDeadline(
  text: string,
  now: Date,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): DeadlineExtraction {
  const pktNow = toPktParts(now);

  // Explicit ISO date: YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch?.[1] && isValidDateStr(isoMatch[1])) {
    const tradingDay = sameOrNextTradingDay(isoMatch[1], holidays);
    return { deadlineIso: pktCloseIso(tradingDay), explicit: true };
  }

  // "next week" / "agle hafte" / "اگلے ہفتے"
  if (/\b(next\s+week|agle\s+hafte|aglay\s+haftay|aglay\s+hafte)\b/i.test(text) || text.includes('اگلے ہفتے')) {
    const thisWeekFri = resolveThisWeekDeadlineDate(now, holidays);
    const nextWeekFri = sameOrNextTradingDay(addCalendarDays(thisWeekFri, 7), holidays);
    return { deadlineIso: pktCloseIso(nextWeekFri), explicit: true };
  }

  // "this week" / "is hafte" / "iss hafte" / "اس ہفتے" -> Friday
  if (
    /\b(this\s+week|is\s+hafte|iss\s+hafte|is\s+haftay|iss\s+haftay|by\s+friday|friday\s+tak|jumm?ah?\s+tak)\b/i.test(
      text,
    ) ||
    text.includes('اس ہفتے')
  ) {
    const targetDay = resolveThisWeekDeadlineDate(now, holidays);
    return { deadlineIso: pktCloseIso(targetDay), explicit: true };
  }

  // "day after tomorrow" / "parso" / "پرسوں"
  if (/\b(day\s+after\s+tomorrow|parso|parson)\b/i.test(text) || text.includes('پرسوں')) {
    const targetDay = addTradingDays(pktNow.dateStr, 2, holidays);
    return { deadlineIso: pktCloseIso(targetDay), explicit: true };
  }

  // "tomorrow" / "kal" / "کل" -> next PSX trading day (Friday kal -> Monday)
  if (/\b(tomorrow|tmrw|tmr|kal)\b/i.test(text) || /(?:^|[^\u0600-\u06FF])کل(?:$|[^\u0600-\u06FF])/.test(text)) {
    const targetDay = nextTradingDay(pktNow.dateStr, holidays);
    return { deadlineIso: pktCloseIso(targetDay), explicit: true };
  }

  // "today" / "aaj" / "آج" -> today if before 15:30 PKT, else next trading day
  if (/\b(today|aaj|aj)\b/i.test(text) || /(?:^|[^\u0600-\u06FF])آج(?:$|[^\u0600-\u06FF])/.test(text)) {
    const targetDay = resolveTodayDeadlineDate(now, holidays);
    return { deadlineIso: pktCloseIso(targetDay), explicit: true };
  }

  // "in N days" / "N din"
  const inDaysMatch = text.match(/\b(?:in\s+)?(\d{1,2})\s*(?:days?|din)\b/i);
  if (inDaysMatch?.[1]) {
    const n = Number.parseInt(inDaysMatch[1], 10);
    if (n >= 1 && n <= 30) {
      const targetDay = sameOrNextTradingDay(addCalendarDays(pktNow.dateStr, n), holidays);
      return { deadlineIso: pktCloseIso(targetDay), explicit: true };
    }
  }

  // Default: next PSX trading day
  const defaultDay = nextTradingDay(pktNow.dateStr, holidays);
  return { deadlineIso: pktCloseIso(defaultDay), explicit: false };
}

export function parseTipRules(
  rawText: string,
  now: Date = new Date(),
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): ParseTipResult {
  const normalized = normalizeDigits(rawText).trim();
  if (!normalized) {
    return {
      error: 'Empty tip text; could not extract stock or direction.',
      missing: ['stock', 'direction'],
    };
  }

  const tickerMatches = findTickersInText(normalized);
  const direction = detectDirection(normalized);
  const missing: MissingField[] = [];

  if (tickerMatches.length === 0) missing.push('stock');
  if (!direction) missing.push('direction');

  if (missing.length > 0) {
    return {
      error: `Could not determine ${missing.join(' and ')} from the tip.`,
      missing,
    };
  }

  const primary = tickerMatches[0]!;
  const target = extractTargetPct(normalized);
  if (target.outOfRange !== undefined) {
    return {
      error: `Target percentage ${target.outOfRange}% is outside the allowed range (${MIN_TARGET_PCT}%–${MAX_TARGET_PCT}%).`,
      missing: ['targetPct'],
    };
  }

  const { deadlineIso, explicit: explicitDate } = extractDeadline(normalized, now, holidays);
  const notes: string[] = [];

  if (primary.note) {
    notes.push(primary.note);
  }

  if (target.value === null) {
    notes.push('no target given');
  }

  if (tickerMatches.length > 1) {
    const others = tickerMatches.slice(1).map((m) => m.ticker);
    notes.push(`multiple stocks mentioned; using ${primary.ticker} (others: ${others.join(', ')})`);
  }

  if (!explicitDate) {
    notes.push('no date given; defaulted to next trading day');
  }

  let confidence = 0.55;
  confidence += primary.isExactTicker ? 0.15 : 0.1;
  if (target.value !== null) confidence += 0.1;
  if (explicitDate) confidence += 0.1;
  if (tickerMatches.length > 1) confidence -= 0.1;
  confidence = Math.max(0.3, Math.min(0.9, Math.round(confidence * 100) / 100));

  return {
    stock: primary.ticker,
    direction: direction!,
    targetPct: target.value,
    deadline: deadlineIso,
    confidence,
    source: 'rules',
    notes,
  };
}

export interface RawCandidateTip {
  stock?: unknown;
  direction?: unknown;
  targetPct?: unknown;
  deadlineDate?: unknown;
  deadline?: unknown;
  confidence?: unknown;
  notes?: unknown;
  otherStocks?: unknown;
}

/**
 * Validates and normalizes a raw candidate (e.g. from Gemini) against PSX rules.
 * Returns null if the candidate is invalid (caller should fall back to rules).
 */
export function validateCandidateTip(
  candidate: RawCandidateTip,
  source: 'gemini' | 'rules',
  now: Date = new Date(),
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): ParsedTip | null {
  if (typeof candidate.stock !== 'string') return null;
  const resolvedStock = resolveActiveTicker(candidate.stock);
  if (!resolvedStock || !isActiveTicker(resolvedStock.ticker)) return null;
  const stock = resolvedStock.ticker;

  if (candidate.direction !== 'UP' && candidate.direction !== 'DOWN') return null;
  const direction: Direction = candidate.direction;

  let targetPct: number | null = null;
  if (candidate.targetPct === null || candidate.targetPct === undefined) {
    targetPct = null;
  } else if (typeof candidate.targetPct === 'number') {
    if (!isValidTargetPct(candidate.targetPct)) return null;
    targetPct = Math.round(candidate.targetPct * 100) / 100;
  } else {
    return null;
  }

  let deadlineDate: string | null = null;
  if (typeof candidate.deadlineDate === 'string' && isValidDateStr(candidate.deadlineDate)) {
    deadlineDate = sameOrNextTradingDay(candidate.deadlineDate, holidays);
  } else if (typeof candidate.deadline === 'string') {
    const match = candidate.deadline.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match?.[1] && isValidDateStr(match[1])) {
      deadlineDate = sameOrNextTradingDay(match[1], holidays);
    }
  }
  if (!deadlineDate) {
    deadlineDate = nextTradingDay(toPktParts(now).dateStr, holidays);
  }

  const rawConf = typeof candidate.confidence === 'number' && Number.isFinite(candidate.confidence)
    ? candidate.confidence
    : 0.75;
  const confidence = Math.max(0, Math.min(1, Math.round(rawConf * 100) / 100));

  const notes: string[] = Array.isArray(candidate.notes)
    ? candidate.notes.filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
    : [];

  if (resolvedStock.note && !notes.includes(resolvedStock.note)) {
    notes.unshift(resolvedStock.note);
  }

  if (targetPct === null && !notes.some((n) => n.toLowerCase().includes('no target'))) {
    notes.push('no target given');
  }

  if (Array.isArray(candidate.otherStocks)) {
    const validOthers = candidate.otherStocks
      .filter((s): s is string => typeof s === 'string')
      .map((s) => resolveStockName(s))
      .filter((s): s is string => s !== null && s !== stock);
    const uniqueOthers = Array.from(new Set(validOthers));
    if (
      uniqueOthers.length > 0 &&
      !notes.some((n) => uniqueOthers.every((other) => n.includes(other)))
    ) {
      notes.push(`multiple stocks mentioned; using ${stock} (others: ${uniqueOthers.join(', ')})`);
    }
  }

  return {
    stock,
    direction,
    targetPct,
    deadline: pktCloseIso(deadlineDate),
    confidence,
    source,
    notes,
  };
}
