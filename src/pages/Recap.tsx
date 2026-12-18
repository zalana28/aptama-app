import { EventSelect } from '../components/EventSelect'
import { MemberHistory } from '../components/MemberHistory'
import { AttendancePicture, type Filter } from '../components/AttendancePicture'
import { useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Search,
  X,
  Share2,
  FileSpreadsheet,
  FileText,
  FileDown,
  Loader2,
  ChevronRight,
  ChevronLeft,
  ListFilter,
  ArrowDownAZ,
  ArrowUpZA,
  RefreshCw,
} from 'lucide-react'
import { dayLabel, needsDateCheck, statusNames, summarizeAttendance } from '../lib/attendanceSummary'
import './recap.css'
import { useRegister } from '../hooks/useRegister'
import { FullRecap } from '../components/FullRecap'
import { useEvents } from '../hooks/useEvents'
import { useAdminAttendanceByEvent } from '../hooks/useAttendance'
import { useAdmin } from '../hooks/useAdmin'
import type { Member } from '../types'

type IzinEntry = { member: Member; note?: string }

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return (name[0] ?? '?').toUpperCase()
}

function buatTeksRekap(
  judul: string,
  tanggal: string,
  hadir: Member[],
  izin: IzinEntry[],
  alfa: Member[],
) {
  const daftar = (arr: Member[]) =>
    arr.length ? arr.map((m, i) => `${i + 1}. ${m.name}`).join('\n') : '-'
  const daftarIzin = (arr: IzinEntry[]) =>
    arr.length
      ? arr.map((x, i) => `${i + 1}. ${x.member.name}${x.note ? ` — (${x.note})` : ''}`).join('\n')
      : '-'
  return `*📊 REKAP ABSENSI APTAMA*
*Kegiatan:* ${judul}
*Tanggal:* ${tanggal}

✅ *HADIR (${hadir.length})*
${daftar(hadir)}

📝 *IZIN (${izin.length})*
${daftarIzin(izin)}

❌ *BELUM HADIR (${alfa.length})*
${daftar(alfa)}

_Dicatat via APTAMA Digital App_`
}

function shareKeWhatsApp(teks: string) {
  const url = 'https://wa.me/?text=' + encodeURIComponent(teks)
  window.open(url, '_blank')
}

function exportCsv(baris: { name: string; group: string; status: string }[], judul: string) {
  const isi =
    'Nama,RT/RW,Status\n' + baris.map((r) => `"${r.name}","${r.group}","${r.status}"`).join('\n')
  const blob = new Blob(['\uFEFF' + isi], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `rekap-${judul.toLowerCase().replace(/\s+/g, '-')}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

async function exportExcel(
  judul: string,
  tanggal: string,
  baris: { name: string; group: string; status: string }[],
) {
  // Dynamic code-splitting: loads xlsx on demand (~350 kB saved from initial bundle)
  const XLSX = await import('xlsx')
  const rows = baris.map((r, i) => ({
    No: i + 1,
    Nama: r.name,
    'RT/RW / Divisi': r.group,
    Status: r.status.toUpperCase(),
  }))
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Absensi')
  XLSX.writeFile(wb, `rekap-${judul.toLowerCase().replace(/\s+/g, '-')}-${tanggal}.xlsx`)
}

async function exportPdf(
  judul: string,
  tanggal: string,
  baris: { name: string; group: string; status: string }[],
) {
  // Dynamic code-splitting: loads jspdf and autotable on demand (~360 kB saved from initial bundle)
  const { default: jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  doc.setFontSize(15)
  doc.setTextColor(27, 122, 61)
  doc.text(`REKAP ABSENSI APTAMA`, 14, 16)
  doc.setFontSize(11)
  doc.setTextColor(60, 60, 60)
  doc.text(`Kegiatan: ${judul} | Tanggal: ${tanggal}`, 14, 23)

  autoTable(doc, {
    startY: 28,
    head: [['No', 'Nama Lengkap', 'RT/RW / Divisi', 'Status Kehadiran']],
    body: baris.map((r, i) => [i + 1, r.name, r.group, r.status.toUpperCase()]),
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [27, 122, 61], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 245] },
  })

  doc.save(`rekap-${judul.toLowerCase().replace(/\s+/g, '-')}-${tanggal}.pdf`)
}

export function Recap() {
  const eventQuery = useEvents()
  const events = eventQuery.data ?? []
  const { isAdmin } = useAdmin()

  const [params, setParams] = useSearchParams()
  const requested = params.get('kegiatan')
  const selectedEv = requested ? events.find((e) => e.id === requested) : events[0]
  const selectedEvent = selectedEv?.id ?? ''
  const status = params.get('status')
  const filterStatus: Filter =
    status === 'hadir' || status === 'izin' || status === 'alfa' ? status : 'all'
  function setFilterStatus(next: Filter) {
    const query = new URLSearchParams(params)
    if (next === 'all') query.delete('status')
    else query.set('status', next)
    setParams(query, { replace: true, preventScrollReset: true })
  }
  const [group, setGroup] = useState('')
  const [descending, setDescending] = useState(false)
  const [person, setPerson] = useState<Member | null>(null)
  const [search, setSearch] = useState('')
  const [exportingType, setExportingType] = useState<'pdf' | 'excel' | null>(null)

  const full = params.get('tampilan') === 'lengkap'
  const register = useRegister(full ? null : selectedEvent)
  const adminQuery = useAdminAttendanceByEvent(full ? '' : selectedEvent)
  const members = useMemo(
    () =>
      (register.data ?? [])
        .filter((r) => !r.inactive && r.event_id === selectedEvent)
        .map((r) => ({ id: r.member_id, name: r.name, group: r.group })),
    [register.data, selectedEvent],
  )
  const attendanceRows = useMemo(() => {
    const notes = new Map(adminQuery.data?.map((a) => [a.member_id, a.note]))
    return (register.data ?? []).flatMap((row) =>
      row.status && row.event_id === selectedEvent
        ? [
            {
              member_id: row.member_id,
              status: row.status,
              note: isAdmin ? notes.get(row.member_id) : undefined,
            },
          ]
        : [],
    )
  }, [register.data, adminQuery.data, isAdmin, selectedEvent])
  const { hadir, izin, alfa, total, allEntries } = useMemo(
    () => summarizeAttendance(members, attendanceRows),
    [members, attendanceRows],
  )
  const [shareNotes, setShareNotes] = useState(false)
  const groups = useMemo(
    () =>
      [...new Set(members.map((m) => m.group).filter((g): g is string => !!g))].sort((a, b) =>
        a.localeCompare(b, 'id', { numeric: true }),
      ),
    [members],
  )
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    const entries = allEntries.filter((item) => {
      if (filterStatus !== 'all' && item.status !== filterStatus) return false
      if (group && item.group !== group) return false
      return !q || [item.name, item.group, item.note].some((field) => field?.toLowerCase().includes(q))
    })
    return entries.sort((a, b) => (descending ? -1 : 1) * a.name.localeCompare(b.name, 'id'))
  }, [allEntries, filterStatus, group, search, descending])

  function resetFilters() {
    setSearch('')
    setGroup('')
    setFilterStatus('all')
  }

  function chooseActivity(id: string) {
    setParams({ kegiatan: id }, { replace: true })
    setShareNotes(false)
    setSearch('')
    setGroup('')
    setPerson(null)
  }

  function handleShare() {
    if (!selectedEv) return
    const shareIzin = shareNotes ? izin : izin.map(({ member }) => ({ member }))
    const teks = buatTeksRekap(selectedEv.title, selectedEv.date, hadir, shareIzin, alfa)
    shareKeWhatsApp(teks)
  }

  function getExportRows() {
    return allEntries.map((m) => ({
      name: m.name,
      group: m.group ?? '-',
      status: m.status,
    }))
  }

  function handleExportCsv() {
    if (!selectedEv) return
    exportCsv(getExportRows(), selectedEv.title)
  }

  async function handleExportExcel() {
    if (!selectedEv || exportingType) return
    try {
      setExportingType('excel')
      await exportExcel(selectedEv.title, selectedEv.date, getExportRows())
    } finally {
      setExportingType(null)
    }
  }

  async function handleExportPdf() {
    if (!selectedEv || exportingType) return
    try {
      setExportingType('pdf')
      await exportPdf(selectedEv.title, selectedEv.date, getExportRows())
    } finally {
      setExportingType(null)
    }
  }

  const index = events.findIndex((event) => event.id === selectedEvent)
  const older = index >= 0 ? events[index + 1] : undefined
  const newer = events[index - 1]
  const ready = selectedEv && register.isSuccess && (full || !isAdmin || adminQuery.isSuccess)
  const error = [eventQuery, register, adminQuery].find((q) => q.isError)

  return (
    <div className="recap">
      <header className="recap-heading">
        <h1 className="page-title">Rekap kehadiran</h1>
        <button
          type="button"
          aria-label="Perbarui rekap"
          title="Perbarui rekap"
          onClick={() => {
            void eventQuery.refetch()
            if (full || selectedEv) void register.refetch()
            if (!full && selectedEv && isAdmin) void adminQuery.refetch()
          }}
        >
          {ready && (
            <span>
              Data pukul{' '}
              {new Date(register.dataUpdatedAt).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
          <RefreshCw
            size={17}
            className={eventQuery.isFetching || register.isFetching ? 'animate-spin' : ''}
          />
        </button>
      </header>
      <div className="recap-view" role="group" aria-label="Tampilan rekap">
        <button
          aria-pressed={!full}
          onClick={() => {
            if (full) chooseActivity(selectedEvent)
          }}
        >
          Per kegiatan
        </button>
        <button
          aria-pressed={full}
          onClick={() => {
            const query = new URLSearchParams(params)
            query.set('tampilan', 'lengkap')
            setParams(query, { replace: true })
            setShareNotes(false)
          }}
        >
          Rekap lengkap
        </button>
        {isAdmin && <Link className="fine-shortcut" to="/denda">Denda <ChevronRight size={16} /></Link>}
      </div>
      {full ? (
        error ? (
          <p className="load-error" role="alert">
            Rekap gagal dimuat. <button onClick={() => void error.refetch()}>Coba lagi</button>
          </p>
        ) : !register.isSuccess || eventQuery.isPending ? (
          <p role="status">Memuat rekap…</p>
        ) : (
          <FullRecap events={events} rows={register.data} onSelect={chooseActivity} />
        )
      ) : (
        <>
          <section className="event-picker" aria-label="Ringkasan kegiatan">
            <div className="event-switch">
              <div>
                <label className="sr-only" htmlFor="event">
                  Kegiatan
                </label>
                <EventSelect
                  events={eventQuery.data}
                  value={selectedEvent}
                  clearable={false}
                  onChange={chooseActivity}
                />
              </div>
              <div className="event-step">
                <button
                  aria-label="Kegiatan sebelumnya"
                  disabled={!older}
                  onClick={() => older && chooseActivity(older.id)}
                >
                  <ChevronLeft size={19} />
                </button>
                <button
                  aria-label="Kegiatan berikutnya"
                  disabled={!newer}
                  onClick={() => newer && chooseActivity(newer.id)}
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>
            {ready && total > 0 && (
              <AttendancePicture
                counts={{ hadir: hadir.length, izin: izin.length, alfa: alfa.length }}
                active={filterStatus}
                onFilter={setFilterStatus}
              />
            )}
          </section>
          {selectedEv && needsDateCheck(selectedEv.date) && (
            <p className="text-sm text-warning" role="status">
              Tahun kegiatan perlu diperiksa. Tanggal asli tetap dipakai dalam laporan.
            </p>
          )}
          {error ? (
            <p role="alert" className="load-error">
              Rekap belum dapat dimuat. <button onClick={() => void error.refetch()}>Coba lagi</button>
            </p>
          ) : eventQuery.isPending || (selectedEv && !ready) ? (
            <div className="panel p-8 text-text-muted" role="status">
              Memuat daftar kehadiran…
            </div>
          ) : !selectedEv ? (
            <p>
              {events.length
                ? 'Kegiatan tidak ditemukan. Pilih kegiatan lain.'
                : 'Belum ada kegiatan untuk direkap.'}
            </p>
          ) : !total ? (
            <p>Belum ada anggota terdaftar.</p>
          ) : (
            <>
              <div className="report-actions">
                <span>Ekspor semua anggota</span>
                <div>
                  <button className="action" onClick={handleExportPdf} disabled={!!exportingType}>
                    {exportingType === 'pdf' ? (
                      <Loader2 className="animate-spin" size={16} />
                    ) : (
                      <FileText size={16} />
                    )}
                    PDF
                  </button>
                  <button className="action" onClick={handleExportExcel} disabled={!!exportingType}>
                    {exportingType === 'excel' ? (
                      <Loader2 className="animate-spin" size={16} />
                    ) : (
                      <FileSpreadsheet size={16} />
                    )}
                    Excel
                  </button>
                  <button className="action" onClick={handleExportCsv}>
                    <FileDown size={16} />
                    CSV
                  </button>
                  <button className="action primary" onClick={handleShare}>
                    <Share2 size={16} />
                    WhatsApp
                  </button>
                </div>
              </div>
              {isAdmin && izin.some((row) => row.note) && (
                <label className="share-note">
                  <input
                    type="checkbox"
                    checked={shareNotes}
                    onChange={(e) => setShareNotes(e.target.checked)}
                  />
                  Sertakan alasan izin saat membagikan rekap ke WhatsApp
                </label>
              )}
              <section className="panel roster" aria-label="Daftar anggota">
                <div className="roster-controls">
                  <div className="roster-title">
                    <h2>Daftar anggota</h2>
                    <p role="status">
                      {filteredEntries.length} dari {total} anggota
                      {filterStatus !== 'all' && ' · ' + statusNames[filterStatus]}
                    </p>
                  </div>
                  <div className="search-field">
                    <Search size={17} />
                    <input
                      aria-label="Cari anggota"
                      placeholder={isAdmin ? 'Cari nama, RT, atau catatan' : 'Cari nama atau RT'}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                      <button aria-label="Hapus pencarian" onClick={() => setSearch('')}>
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {groups.length > 0 && (
                    <label className="group-picker">
                      <ListFilter size={17} />
                      <select
                        aria-label="Filter RT atau divisi"
                        value={group}
                        onChange={(e) => setGroup(e.target.value)}
                      >
                        <option value="">Semua grup</option>
                        {groups.map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    className="icon-btn sort-names"
                    aria-label={descending ? 'Urutkan nama A sampai Z' : 'Urutkan nama Z sampai A'}
                    title={descending ? 'Urutkan nama A sampai Z' : 'Urutkan nama Z sampai A'}
                    onClick={() => setDescending(!descending)}
                  >
                    {descending ? <ArrowUpZA size={19} /> : <ArrowDownAZ size={19} />}
                  </button>
                </div>
                {filteredEntries.length === 0 ? (
                  <div className="grid justify-items-center py-10 px-4 gap-4 text-center">
                    Tidak ada anggota yang cocok.
                    <button className="action" onClick={resetFilters}>
                      Hapus filter
                    </button>
                  </div>
                ) : (
                  <table key={selectedEvent + filterStatus + group + descending}>
                    <caption className="sr-only">
                      Kehadiran {selectedEv.title} pada {dayLabel(selectedEv.date)}
                    </caption>
                    <thead>
                      <tr>
                        <th aria-sort={descending ? 'descending' : 'ascending'}>Anggota</th>
                        <th>RT/RW atau divisi</th>
                        <th>Status</th>
                        {isAdmin && <th>Catatan</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEntries.map((entry) => (
                        <tr key={entry.id}>
                          <th scope="row">
                            <button
                              className="person-link"
                              aria-haspopup="dialog"
                              aria-label={'Riwayat ' + entry.name}
                              onClick={() => setPerson(entry)}
                            >
                              <span aria-hidden="true">{getInitials(entry.name)}</span>
                              {entry.name}
                              <ChevronRight size={14} aria-hidden />
                            </button>
                          </th>
                          <td>{entry.group || '—'}</td>
                          <td>
                            <span className={'status-mark ' + entry.status}>
                              {statusNames[entry.status]}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className={entry.note ? 'note' : 'no-note'}>{entry.note || '—'}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
              {person && (
                <MemberHistory
                  member={person}
                  events={events}
                  onDismiss={() => setPerson(null)}
                  onSelect={(id) => {
                    chooseActivity(id)
                    const picker = document.getElementById('event')
                    picker?.focus({ preventScroll: true })
                    picker?.scrollIntoView({ block: 'center' })
                  }}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
