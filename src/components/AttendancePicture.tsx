import { type CSSProperties } from 'react'
import type { AttendanceStatus } from '../types'
import { statusNames } from '../lib/attendanceSummary'

export type Filter = 'all' | AttendanceStatus
interface Props {
  counts: Record<AttendanceStatus, number>
  active: Filter
  onFilter: (filter: Filter) => void
}

export function AttendancePicture({ counts, active, onFilter }: Props) {
  const statuses = Object.keys(statusNames) as AttendanceStatus[]
  const total = counts.hadir + counts.izin + counts.alfa
  const percentage = Math.round((100 * counts.hadir) / total)
  // Keep individual members visible at the association's usual size.
  // For larger gatherings switch to proportional segments, never rounded icons.
  const individual = total <= 72
  const columns = Math.max(1, Math.ceil(total / Math.ceil(total / 12)))

  return (
    <>
      <figure className="people-figure" data-picture="" aria-labelledby="attendance-caption">
        <figcaption id="attendance-caption">
          <strong key={percentage}>
            {percentage}
            <span>%</span>
          </strong>
          <span>
            {counts.hadir} dari {total} anggota hadir
          </span>
          <span className="sr-only">
            {counts.izin} izin, {counts.alfa} belum hadir.
          </span>
        </figcaption>
        <div
          aria-hidden="true"
          className={individual ? 'people-grid' : 'people-band'}
          style={{ '--columns': columns } as CSSProperties}
        >
          {statuses.map((status) => (
            <div
              key={status}
              className={status}
              style={{ flexGrow: counts[status] }}
              data-dimmed={active !== 'all' && active !== status}
            >
              {individual &&
                Array.from({ length: counts[status] }, (_, i) => (
                  <svg
                    aria-hidden="true"
                    key={i}
                    viewBox="0 0 20 24"
                    style={{ animationDelay: (i % columns) * 24 + 'ms' }}
                  >
                    <circle cx="10" cy="5.5" r="4.5" />
                    <path d="M1.8 20.5c0-5 3.7-8.3 8.2-8.3s8.2 3.3 8.2 8.3A2.5 2.5 0 0 1 15.7 23H4.3a2.5 2.5 0 0 1-2.5-2.5Z" />
                  </svg>
                ))}
            </div>
          ))}
        </div>
      </figure>
      <div className="status-filters" role="group" aria-label="Filter status kehadiran">
        {(['all', ...statuses] as const).map((status) => (
          <button
            className={status}
            key={status}
            type="button"
            aria-pressed={status === active}
            onClick={() => onFilter(status)}
          >
            <span>{status === 'all' ? 'Semua' : statusNames[status]}</span>
            <b>{status === 'all' ? total : counts[status]}</b>
          </button>
        ))}
      </div>
    </>
  )
}
