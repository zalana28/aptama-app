export const fineRate = 50_000
export const fineLabels = { open: 'Belum dibayar', paid: 'Lunas', waived: 'Dibebaskan' }
export type FineState = keyof typeof fineLabels
export type FineEvent = { id: string; date: string; title: string }
export type FineItem = {
  event_id: string
  member_id: string
  name: string
  revision: string
  state: FineState
}
export type FineData = { events: FineEvent[]; items: FineItem[] }
export type Charge = FineItem & { event: FineEvent }
export type FinePerson = {
  id: string
  name: string
  charges: Charge[]
  paid: number
  waived: number
  open: number
}
export const rupiah = (amount: number) => 'Rp' + amount.toLocaleString('id-ID')
export function formatFineDate(value: string, short = false) {
  return new Date(value + 'T12:00:00').toLocaleDateString('id-ID', {
    day: 'numeric',
    month: short ? 'short' : 'long',
    year: 'numeric',
  })
}
export function fineReport(data: FineData, from = '', to = '') {
  const events = data.events
    .filter((e) => (!from || e.date >= from) && (!to || e.date <= to))
    .sort((a, b) => a.date.localeCompare(b.date))
  const byId = new Map(events.map((e) => [e.id, e]))
  const people = new Map<string, FinePerson>()
  const totals = { open: 0, paid: 0, waived: 0 }
  for (const row of data.items) {
    const event = byId.get(row.event_id)
    if (!event) continue
    const person: FinePerson = people.get(row.member_id) ?? {
      id: row.member_id,
      name: row.name,
      charges: [],
      open: 0,
      paid: 0,
      waived: 0,
    }
    person.charges.push({ ...row, event })
    person[row.state] += fineRate
    totals[row.state] += fineRate
    people.set(person.id, person)
  }
  const members = [...people.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'))
  for (const m of members) m.charges.sort((a, b) => a.event.date.localeCompare(b.event.date))
  const gross = totals.open + totals.paid + totals.waived
  const period = events.length
    ? [...new Set([formatFineDate(events[0].date), formatFineDate(events.at(-1)!.date)])].join(' – ')
    : 'Tidak ada kegiatan'
  return { ...totals, gross, count: gross / fineRate, events, members, period }
}
export type FineReport = ReturnType<typeof fineReport>
