import { ChevronDown } from 'lucide-react'
import type { Event } from '../types'
import { dayLabel } from '../lib/attendanceSummary'

type EventSelectProps = {
  events?: Event[]
  value: string
  onChange: (id: string) => void
  required?: boolean
  clearable?: boolean
}

// Keep the device picker, with two visible lines for events that share a title.
export function EventSelect({ events, value, onChange, required, clearable = true }: EventSelectProps) {
  const event = events?.find((item) => item.id === value)
  const placeholder = events ? 'Pilih kegiatan' : 'Memuat kegiatan…'
  return (
    <div className="event-select">
      <div aria-hidden="true">
        {event?.title ?? placeholder}
        {event && (
          <span>
            {dayLabel(event.date)}
            {event.time && ' · ' + event.time.slice(0, 5)}
          </span>
        )}
      </div>
      <ChevronDown aria-hidden size={17} />
      <select
        id="event"
        aria-label="Pilih kegiatan"
        value={value}
        disabled={!events?.length}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      >
        {(clearable || !event) && <option value="">{placeholder}</option>}
        {events?.map((item) => (
          <option key={item.id} value={item.id}>
            {dayLabel(item.date)}
            {item.time && ' · ' + item.time.slice(0, 5)} · {item.title}
          </option>
        ))}
      </select>
    </div>
  )
}
