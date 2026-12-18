import type { Attendance, Event, Member } from '../types'

export type EventSummary = Pick<Event, 'title' | 'date'> & {
  event_id: string
  hadir: number
  izin: number
  alfa: number
}

export function attendanceRate(row: EventSummary) {
  const total = row.hadir + row.izin + row.alfa
  return total ? Math.round((100 * row.hadir) / total) : 0
}

// Keep malformed source dates visible without inferring the intended year.
export function needsDateCheck(date: string) {
  return !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date + 'T00:00:00'))
}

export function byCheckedDate(a: { date: string }, b: { date: string }) {
  return Number(needsDateCheck(a.date)) - Number(needsDateCheck(b.date)) || b.date.localeCompare(a.date)
}

export function dayLabel(date: string, compact = false) {
  if (needsDateCheck(date)) return date + ' · Cek tahun'
  return new Date(date + 'T00:00:00').toLocaleDateString(
    'id-ID',
    compact ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'long', year: 'numeric' },
  )
}

export function localDate(now: Date) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}

export function nextActivity(events: Event[], today: string, activeId?: string) {
  const active = events.find((e) => e.id === activeId)
  return (
    active ??
    events
      .filter((e) => !needsDateCheck(e.date) && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))[0]
  )
}

// One row per registered member drives the visible totals, filters and downloads.
// An explicit alfa and an unrecorded member both belong in "Belum hadir".
export function summarizeAttendance(
  members: Member[],
  attendance: Pick<Attendance, 'member_id' | 'status' | 'note'>[],
) {
  const byMember = new Map(attendance.map((row) => [row.member_id, row]))
  const allEntries = members.map((member) => {
    const row = byMember.get(member.id)
    return { ...member, note: row?.note, status: row?.status ?? 'alfa' }
  })
  return {
    allEntries,
    hadir: allEntries.filter((row) => row.status === 'hadir'),
    izin: allEntries
      .filter((row) => row.status === 'izin')
      .map((member) => ({ member, note: member.note })),
    alfa: allEntries.filter((row) => row.status === 'alfa'),
    total: allEntries.length,
  }
}

export const statusNames = { hadir: 'Hadir', izin: 'Izin', alfa: 'Belum hadir' } as const

// Never infer when a member joined from a missing attendance row.
export function memberTimeline(
  events: Event[],
  attendance: { event_id: string; status: Attendance['status'] | null }[],
) {
  const byEvent = new Map(attendance.map((row) => [row.event_id, row.status]))
  return events.map((event) => ({ event, status: byEvent.get(event.id) }))
}

export function recentActivities(events: Event[], today: string) {
  return events
    .filter((event) => !needsDateCheck(event.date) && event.date <= today)
    .sort((a, b) => byCheckedDate(a, b) || (b.time ?? '').localeCompare(a.time ?? ''))
    .slice(0, 6)
}
