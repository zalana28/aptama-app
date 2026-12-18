import { useState } from 'react'
import { dayLabel } from '../lib/attendanceSummary'
import type { Event } from '../types'
import type { Registration } from '../hooks/useRegister'

const legend = {
  H: 'Hadir',
  I: 'Izin',
  A: 'Tanpa izin',
  X: 'Tidak aktif',
  '–': 'Di luar daftar',
  '?': 'Belum tercatat',
}
const codes = { hadir: 'H', izin: 'I', alfa: 'A' } as const

export function FullRecap({
  events,
  rows,
  onSelect,
}: {
  events: Event[]
  rows: Registration[]
  onSelect: (id: string) => void
}) {
  const [search, setSearch] = useState('')
  const ordered = [...events].reverse()
  const people = new Map<string, { name: string; entries: Map<string, Registration> }>()
  for (const row of rows) {
    const person = people.get(row.member_id) ?? { name: row.name, entries: new Map() }
    person.entries.set(row.event_id, row)
    people.set(row.member_id, person)
  }
  const names = [...people.values()]
    .filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
  const labels = new Set(events.map((e) => e.title))
  return (
    <section className="panel full-recap">
      <div className="full-intro">
        <div>
          <h2>{labels.size === 1 ? events[0].title : 'Semua kegiatan'}</h2>
          <p>
            {names.length} dari {people.size} nama · {events.length} kegiatan
          </p>
        </div>
        <input
          type="search"
          aria-label="Cari nama di rekap lengkap"
          value={search}
          placeholder="Cari nama"
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="full-key">
        {Object.entries(legend).map(([code, text]) => (
          <span key={code}>
            <b data-code={code}>{code}</b>
            {text}
          </span>
        ))}
      </div>
      <p className="full-hint">
        Pilih tanggal untuk membuka rekap kegiatan. Geser tabel untuk melihat semua kolom.
      </p>
      <div role="region" aria-label="Rekap semua kegiatan" tabIndex={0} className="full-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Nama anggota</th>
              {ordered.map((e) => (
                <th key={e.id} scope="col">
                  <button aria-label={e.title + ', ' + dayLabel(e.date)} onClick={() => onSelect(e.id)}>
                    {labels.size > 1 && <span>{e.title}</span>}
                    {dayLabel(e.date, true)}
                    <small>{e.date.slice(0, 4)}</small>
                  </button>
                </th>
              ))}
              {['Hadir', 'Izin', 'Tanpa izin', '% hadir'].map((t) => (
                <th key={t} scope="col">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {names.map((person) => {
              const totals = { H: 0, I: 0, A: 0 }
              const items = ordered.map((e) => {
                const entry = person.entries.get(e.id)
                const code = !entry
                  ? '–'
                  : entry.inactive
                    ? 'X'
                    : entry.status
                      ? codes[entry.status]
                      : '?'
                if (code === 'H' || code === 'I' || code === 'A') totals[code]++
                return (
                  <td key={e.id}>
                    <b title={legend[code]} data-code={code}>
                      <span aria-hidden>{code}</span>
                      <span className="sr-only">{legend[code]}</span>
                    </b>
                  </td>
                )
              })
              const n = totals.H + totals.I + totals.A
              return (
                <tr key={person.entries.values().next().value?.member_id}>
                  <th scope="row">{person.name}</th>
                  {items}
                  <td>{totals.H}</td>
                  <td>{totals.I}</td>
                  <td>{totals.A}</td>
                  <td>{n ? Math.round((totals.H / n) * 100) + '%' : '–'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!names.length && <p className="p-4">Tidak ada nama yang cocok.</p>}
      </div>
      <p className="full-hint">
        Persentase dihitung dari jumlah hadir, izin, dan tanpa izin. Anggota yang sudah keluar tetap
        tercantum pada kegiatan terdahulu.
      </p>
    </section>
  )
}
