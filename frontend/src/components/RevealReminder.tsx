import { CalendarPlus } from 'lucide-react'
import { Button } from './ui'

function calendarDate(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '')
}

export function RevealReminder({ stock, commitHash, deadline, revealBy }: {
  stock: string
  commitHash: string
  deadline: string
  revealBy: string
}) {
  function download() {
    const myCalls = new URL('/my-calls', window.location.origin).href
    const content = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Sabit//Reveal reminder//EN',
      'BEGIN:VEVENT',
      `UID:${commitHash.slice(2, 34)}-${calendarDate(deadline)}@sabit`,
      `DTSTAMP:${calendarDate(new Date().toISOString())}`,
      `DTSTART:${calendarDate(deadline)}`,
      `DTEND:${calendarDate(revealBy)}`,
      `SUMMARY:Reveal your Sabit call: ${stock}`,
      `URL:${myCalls}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:PT0M',
      'DESCRIPTION:Reveal your Sabit call',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n')
    const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `sabit-reveal-${stock}.ics`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <Button type="button" variant="outline" className="button-compact" onClick={download}>
      <CalendarPlus size={16} aria-hidden="true" /> Add reveal reminder
    </Button>
  )
}
