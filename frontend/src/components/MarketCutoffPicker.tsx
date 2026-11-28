import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Popover } from 'radix-ui'
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import {
  DAY_MS,
  formatMarketDate,
  fromMarketInput,
  toMarketInput,
} from '../lib/time'
import { GlassSelect } from './GlassSelect'
import { SelectionPill } from './SelectionPill'

const monthName = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  timeZone: 'UTC',
})
const monthAndYear = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const fullDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'full',
  timeZone: 'UTC',
})
const weekdays = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]
const months = Array.from({ length: 12 }, (_, month) => ({
  value: String(month),
  label: monthName.format(new Date(Date.UTC(2000, month, 1))),
}))
const timeParts = [
  { label: 'Hour', max: 23 },
  { label: 'Minute', max: 59 },
  { label: 'Second', max: 59 },
]

function utcDate(year: number, month: number, day: number) {
  const date = new Date(0)
  date.setUTCFullYear(year, month, day)
  return date
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10)
}

function moveMonth(date: Date, months: number) {
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + months
  const first = utcDate(year, month, 1)
  if (first.getUTCFullYear() < 1 || first.getUTCFullYear() > 9999) return date
  return utcDate(
    year,
    month,
    Math.min(date.getUTCDate(), utcDate(year, month + 1, 0).getUTCDate()),
  )
}

export function MarketCutoffPicker({
  value,
  onChange,
  withSeconds,
  disabled,
  invalid,
  errorId,
}: {
  value: string
  onChange: (value: string) => void
  withSeconds: boolean
  disabled: boolean
  invalid: boolean
  errorId: string
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState('')
  const [cursor, setCursor] = useState(new Date(0))
  const [monthTravel, setMonthTravel] = useState<'previous' | 'next'>()
  const [time, setTime] = useState<string[]>([])
  const trigger = useRef<HTMLButtonElement>(null)
  const focusDay = useRef<HTMLButtonElement>(null)
  const restoreDayFocus = useRef(false)
  const year = cursor.getUTCFullYear()
  const month = cursor.getUTCMonth()
  const first = utcDate(year, month, 1)
  const start = first.getTime() - ((first.getUTCDay() + 6) % 7) * DAY_MS
  const today = toMarketInput(new Date().toISOString()).slice(0, 10)
  const years = Array.from(
    { length: Math.min(9999, year + 10) - Math.max(1, year - 10) + 1 },
    (_, index) => {
      const value = String(Math.max(1, year - 10) + index)
      return { value, label: value }
    },
  )
  const parts = timeParts.slice(0, withSeconds ? 3 : 2)
  const invalidTime = parts.some(({ max }, index) => Number(time[index]) > max)
  const validTime =
    !invalidTime && parts.every((_, index) => Boolean(time[index]))
  const formatted = formatMarketDate(
    new Date(fromMarketInput(value)).toISOString(),
    withSeconds,
  )

  useLayoutEffect(() => {
    if (!restoreDayFocus.current) return
    restoreDayFocus.current = false
    focusDay.current?.focus()
  }, [cursor])

  function changeOpen(nextOpen: boolean) {
    if (nextOpen) {
      const [date, clock] = value.split('T')
      const fields = clock.split(':')
      setSelected(date)
      setMonthTravel(undefined)
      setCursor(new Date(`${date}T00:00:00Z`))
      setTime([fields[0], fields[1], fields[2] ?? '00'])
    }
    setOpen(nextOpen)
  }

  function browseMonth(offset: number, travel?: 'previous' | 'next') {
    setMonthTravel(travel)
    setCursor((current) => moveMonth(current, offset))
  }

  function handleDayKey(event: KeyboardEvent<HTMLButtonElement>) {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -((cursor.getUTCDay() + 6) % 7),
      End: 6 - ((cursor.getUTCDay() + 6) % 7),
    }
    let next: Date
    if (Object.hasOwn(offsets, event.key)) {
      next = new Date(cursor.getTime() + offsets[event.key] * DAY_MS)
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      next = moveMonth(
        cursor,
        (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1),
      )
    } else {
      return
    }
    event.preventDefault()
    if (
      next.getUTCFullYear() < 1 ||
      next.getUTCFullYear() > 9999 ||
      next === cursor
    )
      return
    restoreDayFocus.current = true
    setMonthTravel(undefined)
    setCursor(next)
  }

  function apply() {
    onChange(
      `${selected}T${time
        .slice(0, parts.length)
        .map((part) => part.padStart(2, '0'))
        .join(':')}`,
    )
    changeOpen(false)
  }

  return (
    <div className="cutoff-field">
      <label className="field-label" id={`${id}-label`} htmlFor={id}>
        Market cutoff <span>(PKT)</span>
      </label>
      <Popover.Root open={open} onOpenChange={changeOpen} modal>
        <Popover.Trigger
          ref={trigger}
          id={id}
          type="button"
          className="field cutoff-trigger"
          aria-labelledby={`${id}-label ${id}-value`}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          disabled={disabled}
        >
          <span id={`${id}-value`}>{formatted.replace(/ PKT$/, '')}</span>
          <CalendarDays size={19} aria-hidden="true" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="cutoff-calendar liquid-glass glass-wash"
            align="start"
            sideOffset={8}
            collisionPadding={8}
            aria-label="Choose market cutoff"
            data-glass
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              focusDay.current?.focus()
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              trigger.current?.focus({ preventScroll: true })
            }}
          >
            <div className="calendar-navigation">
              <button
                className="icon-button calendar-nav-button"
                type="button"
                aria-label="Previous month"
                disabled={year === 1 && month === 0}
                onClick={(event) =>
                  browseMonth(-1, event.detail > 0 ? 'previous' : undefined)
                }
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <GlassSelect
                value={String(month)}
                options={months}
                label="Month"
                onValueChange={(value) => browseMonth(Number(value) - month)}
              />
              <GlassSelect
                value={String(year)}
                options={years}
                label="Year"
                onValueChange={(value) =>
                  browseMonth((Number(value) - year) * 12)
                }
              />
              <button
                className="icon-button calendar-nav-button"
                type="button"
                aria-label="Next month"
                disabled={year === 9999 && month === 11}
                onClick={(event) =>
                  browseMonth(1, event.detail > 0 ? 'next' : undefined)
                }
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="calendar-body">
              <span className="sr-only" id={`${id}-month`} aria-live="polite">
                {monthAndYear.format(first)}
              </span>
              <table
                className="calendar-grid"
                role="grid"
                aria-labelledby={`${id}-month`}
              >
                <thead>
                  <tr>
                    {weekdays.map((day) => (
                      <th key={day} scope="col" aria-label={day}>
                        {day.slice(0, 2)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody key={`${year}-${month}`} data-travel={monthTravel}>
                  {/* Keep the month controls in place across five- and six-week grids. */}
                  {Array.from({ length: 6 }, (_, week) => (
                    <tr key={week}>
                      {weekdays.map((weekday, index) => {
                        const date = new Date(
                          start + (week * 7 + index) * DAY_MS,
                        )
                        const outside = date.getUTCMonth() !== month
                        const key = outside ? '' : dateKey(date)
                        const active = date.getTime() === cursor.getTime()
                        return (
                          <td
                            key={weekday}
                            aria-selected={!outside && key === selected}
                          >
                            <button
                              ref={active ? focusDay : undefined}
                              className="calendar-day"
                              type="button"
                              disabled={outside}
                              tabIndex={active ? 0 : -1}
                              aria-label={fullDate.format(date)}
                              aria-current={key === today ? 'date' : undefined}
                              onKeyDown={handleDayKey}
                              onClick={() => {
                                setSelected(key)
                                setCursor(date)
                              }}
                            >
                              <span>{date.getUTCDate()}</span>
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <SelectionPill
                value={`${year}-${month}-${selected}`}
                activeSelector="td[aria-selected='true'] .calendar-day"
                shape="square"
              />
            </div>
            <fieldset className="calendar-clock">
              <legend>Time (PKT)</legend>
              <div>
                {parts.map(({ label, max }, index) => (
                  <label key={label}>
                    <span>{label}</span>
                    <input
                      className="field"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={2}
                      value={time[index] ?? ''}
                      aria-invalid={Number(time[index]) > max || undefined}
                      aria-describedby={
                        Number(time[index]) > max
                          ? `${id}-time-error`
                          : undefined
                      }
                      onChange={(event) => {
                        const next = event.target.value
                        if (/^\d{0,2}$/.test(next))
                          setTime(
                            time.map((part, i) => (i === index ? next : part)),
                          )
                      }}
                      onBlur={() => {
                        if (time[index])
                          setTime(
                            time.map((part, i) =>
                              i === index ? part.padStart(2, '0') : part,
                            ),
                          )
                      }}
                    />
                  </label>
                ))}
              </div>
              {invalidTime && (
                <p className="field-error" id={`${id}-time-error`} role="alert">
                  Enter an hour from 0 to 23 and{' '}
                  {withSeconds ? 'minutes and seconds' : 'minutes'} from 0 to
                  59.
                </p>
              )}
            </fieldset>
            <div className="calendar-actions">
              <Popover.Close
                type="button"
                className="button button-outline button-compact"
              >
                Cancel
              </Popover.Close>
              <button
                type="button"
                className="button button-primary button-compact"
                disabled={!validTime}
                onClick={apply}
              >
                Apply
              </button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
