import { EventSelect } from '../components/EventSelect'
import { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, X, Share2, FileSpreadsheet, FileText, FileDown, Loader2 } from 'lucide-react'
import { dayLabel, needsDateCheck, summarizeAttendance } from '../lib/attendanceSummary'
import './recap.css'
import { useMembers } from '../hooks/useMembers'
import { useEvents } from '../hooks/useEvents'
import { useAttendanceByEvent, useAdminAttendanceByEvent } from '../hooks/useAttendance'
import { useAdmin } from '../hooks/useAdmin'
import type { Member, Attendance } from '../types'

const emptyMembers: Member[] = []
const emptyRows: Attendance[] = []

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
  const memberQuery = useMembers()
  const members = memberQuery.data ?? emptyMembers
  const { isAdmin } = useAdmin()

  const [params, setParams] = useSearchParams()
  const requested = params.get('kegiatan')
  const selectedEv = requested ? events.find((e) => e.id === requested) : events[0]
  const selectedEvent = selectedEv?.id ?? ''
  const [filterStatus, setFilterStatus] = useState<'all' | 'hadir' | 'izin' | 'alfa'>('all')
  const [search, setSearch] = useState('')
  const [exportingType, setExportingType] = useState<'pdf' | 'excel' | null>(null)

  const publicQuery = useAttendanceByEvent(isAdmin ? '' : selectedEvent)
  const adminQuery = useAdminAttendanceByEvent(selectedEvent)
  const attendanceQuery = isAdmin ? adminQuery : publicQuery
  const attendanceRows = attendanceQuery.data ?? emptyRows

  const { hadir, izin, alfa, total, allEntries } = useMemo(
    () => summarizeAttendance(members, attendanceRows),
    [members, attendanceRows],
  )
  const [shareNotes, setShareNotes] = useState(false)
  const hadirPct = total > 0 ? Math.round((hadir.length / total) * 100) : 0
  // Filtered members list based on status tab & search query
  const filteredEntries = useMemo(() => {
    return allEntries.filter((item) => {
      if (filterStatus !== 'all' && item.status !== filterStatus) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        (item.group ?? '').toLowerCase().includes(q) ||
        (item.note ?? '').toLowerCase().includes(q)
      )
    })
  }, [allEntries, filterStatus, search])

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

  const filters = [
    { id: 'all', label: 'Semua', count: total },
    { id: 'hadir', label: 'Hadir', count: hadir.length },
    { id: 'izin', label: 'Izin', count: izin.length },
    { id: 'alfa', label: 'Belum hadir', count: alfa.length },
  ] as const
  const ready = selectedEv && attendanceQuery.isSuccess && memberQuery.isSuccess
  const error = [eventQuery, memberQuery, attendanceQuery].find((q) => q.isError)

  return (
    <div className="recap">
      <h1 className="page-title">Rekap kehadiran</h1>
      <section className="panel event-picker">
        <div>
          <label htmlFor="event">Kegiatan</label>
          <EventSelect
            events={eventQuery.data}
            value={selectedEvent}
            clearable={false}
            onChange={(id) => {
              setParams({ kegiatan: id }, { replace: true })
              setShareNotes(false)
              setSearch('')
              setFilterStatus('all')
            }}
          />
        </div>
        {ready && (
          <div className="progress-info">
            <p>
              {hadir.length} dari {total} anggota hadir <strong>{total ? hadirPct + '%' : '—'}</strong>
            </p>
            <div aria-hidden="true">
              <span style={{ width: hadirPct + '%' }} />
            </div>
          </div>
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
      ) : eventQuery.isPending || memberQuery.isPending || (selectedEv && attendanceQuery.isPending) ? (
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
          <section className="panel roster">
            <div className="roster-controls">
              <div role="group" aria-label="Filter status kehadiran">
                {filters.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setFilterStatus(filter.id)}
                    aria-pressed={filterStatus === filter.id}
                  >
                    {filter.label} <b>{filter.count}</b>
                  </button>
                ))}
              </div>
              <div className="search-field">
                <Search size={17} />
                <input
                  aria-label="Cari anggota"
                  placeholder="Cari nama, RT, atau catatan"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button aria-label="Hapus pencarian" onClick={() => setSearch('')}>
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
            <p role="status">
              {filteredEntries.length} dari {total} anggota
            </p>
            {filteredEntries.length === 0 ? (
              <div className="grid justify-items-center py-10 px-4 gap-4 text-center">
                Tidak ada anggota yang cocok.
                <button
                  className="action"
                  onClick={() => {
                    setSearch('')
                    setFilterStatus('all')
                  }}
                >
                  Hapus filter
                </button>
              </div>
            ) : (
              <table>
                <caption className="sr-only">
                  Kehadiran {selectedEv.title} pada {dayLabel(selectedEv.date)}
                </caption>
                <thead>
                  <tr>
                    <th>Anggota</th>
                    <th>RT/RW atau divisi</th>
                    <th>Status</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.map((entry) => (
                    <tr key={entry.id}>
                      <th scope="row">
                        <div>
                          <span aria-hidden="true">{getInitials(entry.name)}</span>
                          {entry.name}
                        </div>
                      </th>
                      <td>{entry.group || '—'}</td>
                      <td>
                        <span className={'status-mark ' + entry.status}>
                          {entry.status === 'hadir'
                            ? 'Hadir'
                            : entry.status === 'izin'
                              ? 'Izin'
                              : 'Belum hadir'}
                        </span>
                      </td>
                      <td className={entry.note ? '' : 'no-note'}>{entry.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  )
}
