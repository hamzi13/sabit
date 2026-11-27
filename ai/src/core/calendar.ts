// Pure TypeScript PSX calendar utilities (PKT = UTC+05:00, no DST).
// Trading hours: Monday–Friday, 09:30–15:30 PKT.

export const PKT_OFFSET_MINUTES = 300;
export const PKT_OFFSET_MS = PKT_OFFSET_MINUTES * 60 * 1000;
export const PSX_OPEN_HOUR = 9;
export const PSX_OPEN_MINUTE = 30;
export const PSX_CLOSE_HOUR = 15;
export const PSX_CLOSE_MINUTE = 30;

// Small fixed holiday list for PSX (public holidays that repeat on fixed dates).
// Lunar holidays (Eid, Ashura, etc.) vary by year and can be supplied via the
// optional `holidays` parameter when known.
export const PSX_HOLIDAYS: ReadonlySet<string> = new Set([
  // 2025
  '2025-02-05', // Kashmir Day
  '2025-03-23', // Pakistan Day
  '2025-05-01', // Labour Day
  '2025-08-14', // Independence Day
  '2025-11-09', // Iqbal Day
  '2025-12-25', // Quaid-e-Azam Day
  // 2026
  '2026-02-05', // Kashmir Day
  '2026-03-23', // Pakistan Day
  '2026-05-01', // Labour Day
  '2026-08-14', // Independence Day
  '2026-11-09', // Iqbal Day
  '2026-12-25', // Quaid-e-Azam Day
  // 2027
  '2027-02-05', // Kashmir Day
  '2027-03-23', // Pakistan Day
  '2027-05-01', // Labour Day
  '2027-08-14', // Independence Day
  '2027-11-09', // Iqbal Day
  '2027-12-25', // Quaid-e-Azam Day
]);

export interface PktParts {
  year: number;
  month: number; // 1–12
  day: number; // 1–31
  hour: number; // 0–23
  minute: number; // 0–59
  second: number; // 0–59
  dayOfWeek: number; // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
  dateStr: string; // YYYY-MM-DD
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function isValidDateStr(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() + 1 === m &&
    check.getUTCDate() === d
  );
}

export function toPktParts(date: Date): PktParts {
  const shifted = new Date(date.getTime() + PKT_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const dayOfWeek = shifted.getUTCDay();
  const dateStr = `${year}-${pad2(month)}-${pad2(day)}`;
  return { year, month, day, hour, minute, second, dayOfWeek, dateStr };
}

export function formatPktDate(date: Date): string {
  return toPktParts(date).dateStr;
}

export function pktCloseIso(dateStr: string): string {
  return `${dateStr}T15:30:00+05:00`;
}

export function pktDateTimeToDate(
  dateStr: string,
  hour: number,
  minute: number,
  second = 0,
): Date {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  const utcMs = Date.UTC(y, m - 1, d, hour, minute, second) - PKT_OFFSET_MS;
  return new Date(utcMs);
}

export function addCalendarDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function dayOfWeekOfDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isTradingDay(
  dateStr: string,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): boolean {
  const dow = dayOfWeekOfDateStr(dateStr);
  if (dow === 0 || dow === 6) return false;
  return !holidays.has(dateStr);
}

export function isBeforePktClose(date: Date): boolean {
  const { hour, minute } = toPktParts(date);
  return hour < PSX_CLOSE_HOUR || (hour === PSX_CLOSE_HOUR && minute < PSX_CLOSE_MINUTE);
}

export function isWithinTradingHours(
  date: Date,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): boolean {
  const parts = toPktParts(date);
  if (!isTradingDay(parts.dateStr, holidays)) return false;
  const mins = parts.hour * 60 + parts.minute;
  return mins >= PSX_OPEN_HOUR * 60 + PSX_OPEN_MINUTE && mins < PSX_CLOSE_HOUR * 60 + PSX_CLOSE_MINUTE;
}

export function nextTradingDay(
  dateStr: string,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): string {
  let cursor = addCalendarDays(dateStr, 1);
  for (let i = 0; i < 30; i++) {
    if (isTradingDay(cursor, holidays)) return cursor;
    cursor = addCalendarDays(cursor, 1);
  }
  return cursor;
}

export function prevTradingDay(
  dateStr: string,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): string {
  let cursor = addCalendarDays(dateStr, -1);
  for (let i = 0; i < 30; i++) {
    if (isTradingDay(cursor, holidays)) return cursor;
    cursor = addCalendarDays(cursor, -1);
  }
  return cursor;
}

export function sameOrNextTradingDay(
  dateStr: string,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): string {
  return isTradingDay(dateStr, holidays) ? dateStr : nextTradingDay(dateStr, holidays);
}

export function addTradingDays(
  dateStr: string,
  count: number,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): string {
  let cursor = dateStr;
  for (let i = 0; i < count; i++) {
    cursor = nextTradingDay(cursor, holidays);
  }
  return cursor;
}

/**
 * Returns the trading day whose 15:30 PKT close occurred strictly BEFORE `instant`.
 */
export function lastClosedTradingDayBefore(
  instant: Date,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): string {
  const parts = toPktParts(instant);
  if (isTradingDay(parts.dateStr, holidays)) {
    const closeDate = pktDateTimeToDate(parts.dateStr, PSX_CLOSE_HOUR, PSX_CLOSE_MINUTE, 0);
    if (closeDate.getTime() < instant.getTime()) {
      return parts.dateStr;
    }
  }
  return prevTradingDay(parts.dateStr, holidays);
}

/**
 * Resolves "today" / "aaj": today if it is a trading day and before 15:30 PKT,
 * otherwise the next trading day.
 */
export function resolveTodayDeadlineDate(
  now: Date,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): string {
  const parts = toPktParts(now);
  if (isTradingDay(parts.dateStr, holidays) && isBeforePktClose(now)) {
    return parts.dateStr;
  }
  return nextTradingDay(parts.dateStr, holidays);
}

/**
 * Resolves "is hafte" / "this week" -> Friday of the current trading week
 * (or next Friday if Friday has already closed / it is the weekend).
 * If that Friday is a holiday, rolls forward to the next trading day.
 */
export function resolveThisWeekDeadlineDate(
  now: Date,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): string {
  const parts = toPktParts(now);
  const dow = parts.dayOfWeek; // 0=Sun..5=Fri..6=Sat
  let daysUntilFriday: number;

  if (dow === 5) {
    daysUntilFriday = isBeforePktClose(now) ? 0 : 7;
  } else if (dow === 6) {
    daysUntilFriday = 6;
  } else {
    daysUntilFriday = 5 - dow;
  }

  const friday = addCalendarDays(parts.dateStr, daysUntilFriday);
  return sameOrNextTradingDay(friday, holidays);
}
