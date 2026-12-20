import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FilePenLine,
  MapPin,
  QrCode,
  ScanLine,
} from 'lucide-react'
import { useMembers } from '../hooks/useMembers'
import { useEvents } from '../hooks/useEvents'
import { useEventRecap } from '../hooks/useAttendance'
import {
  attendanceRate,
  byCheckedDate,
  needsDateCheck,
  dayLabel,
  localDate,
  nextActivity,
  type EventSummary,
} from '../lib/attendanceSummary'
import { supabase } from '../lib/supabase'
import './dashboard.css'

function reportPath(id: string) {
  return '/rekap?kegiatan=' + encodeURIComponent(id)
}

function Breakdown({ row }: { row: EventSummary }) {
  const total = row.hadir + row.izin + row.alfa
  const portions = [
    { status: 'hadir', label: 'Hadir', value: row.hadir, color: 'var(--attend)' },
    { status: 'izin', label: 'Izin', value: row.izin, color: 'var(--permit)' },
    { status: 'alfa', label: 'Belum hadir', value: row.alfa, color: 'var(--absent)' },
  ]
  let offset = 0
  return (
    <section className="panel distribution" id="activity-breakdown" aria-live="polite">
      <div className="panel-head">
        <h2>Rincian kehadiran</h2>
        <Link className="text-link" to={reportPath(row.event_id)}>
          Rekap <ArrowUpRight size={16} />
        </Link>
      </div>
      <p>
        {row.title} · {dayLabel(row.date, true)}
      </p>
      <div className="breakdown">
        <div className="attendance-ring">
          <svg viewBox="0 0 120 120" aria-hidden>
            <circle cx="60" cy="60" r="52" stroke="var(--absent)" />
            {total > 0 &&
              portions.map((part) => {
                const width = (part.value / total) * 100
                const start = offset
                offset += width
                return (
                  <circle
                    key={part.label}
                    cx="60"
                    cy="60"
                    r="52"
                    pathLength="100"
                    stroke={part.color}
                    strokeDasharray={width + ' 100'}
                    strokeDashoffset={-start}
                  />
                )
              })}
          </svg>
          <strong key={row.event_id}>{total ? attendanceRate(row) + '%' : '—'}</strong>
          <span>Hadir</span>
        </div>
        <dl>
          {portions.map((part) => (
            <div key={part.label}>
              <dt>
                <Link
                  to={reportPath(row.event_id) + '&status=' + part.status}
                  aria-label={'Lihat ' + part.value + ' anggota dengan status ' + part.label}
                >
                  <i style={{ background: part.color }} />
                  {part.label}
                </Link>
              </dt>
              <dd>
                {part.value} <ChevronRight size={13} aria-hidden />
              </dd>
            </div>
          ))}
          <div>
            <dt>Total anggota</dt>
            <dd>{total}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

function Reports({ rows }: { rows: EventSummary[] }) {
  const [selection, select] = useState('')
  const [limit, setLimit] = useState(8)
  const [expanded, setExpanded] = useState(false)
  function chooseEvent(id: string) {
    select(id)
    if (window.matchMedia('(max-width: 800px)').matches) {
      document.getElementById('activity-breakdown')?.scrollIntoView({
        block: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
  }
  const valid = rows.filter((row) => !needsDateCheck(row.date))
  const compact = valid.length <= 4
  const recent = compact ? rows.slice(0, 4) : valid.slice(0, limit)
  const selected = recent.find((row) => row.event_id === selection) ?? recent[0]
  return (
    <>
      <div className="analysis-grid">
        <section className="panel trend">
          <div className="panel-head">
            <h2>{compact ? 'Perbandingan kegiatan' : 'Tren kehadiran'}</h2>
            {valid.length > 4 && (
              <label className="range">
                <select
                  aria-label="Jumlah kegiatan pada grafik"
                  value={Math.min(limit, valid.length)}
                  onChange={(e) => {
                    setLimit(Number(e.target.value))
                    select('')
                  }}
                >
                  {[4, 8, 12]
                    .filter((_, i) => i * 4 < valid.length)
                    .map((n) => (
                      <option key={n} value={Math.min(n, valid.length)}>
                        {Math.min(n, valid.length)} kegiatan
                      </option>
                    ))}
                </select>
                <ChevronDown size={15} />
              </label>
            )}
          </div>
          {compact ? (
            <div className="comparisons">
              {recent.map((row) => {
                const total = row.hadir + row.izin + row.alfa
                return (
                  <button
                    type="button"
                    key={row.event_id}
                    aria-controls="activity-breakdown"
                    aria-pressed={row.event_id === selected.event_id}
                    aria-label={
                      row.title +
                      ', ' +
                      dayLabel(row.date) +
                      ', ' +
                      row.hadir +
                      ' hadir, ' +
                      row.izin +
                      ' izin, ' +
                      row.alfa +
                      ' belum hadir'
                    }
                    onClick={() => chooseEvent(row.event_id)}
                  >
                    <span>
                      {recent.some((other) => other.title !== row.title) && (
                        <span className="comparison-name">{row.title}</span>
                      )}
                      <span className={needsDateCheck(row.date) ? 'text-warning' : ''}>
                        {dayLabel(row.date)}
                      </span>
                    </span>
                    <span className="mini-plot">
                      {total > 0 && (
                        <>
                          <i
                            style={{
                              width: (100 * row.hadir) / total + '%',
                              background: 'var(--attend)',
                            }}
                          />
                          <i
                            style={{
                              width: (100 * row.izin) / total + '%',
                              background: 'var(--permit)',
                            }}
                          />
                        </>
                      )}
                    </span>
                    <strong key={row.event_id}>{total ? attendanceRate(row) + '%' : '—'}</strong>
                    <ChevronRight size={15} />
                  </button>
                )
              })}
            </div>
          ) : (
            <>
              <p>Pilih batang untuk melihat rincian kegiatan.</p>
              <div className="plot">
                {[100, 75, 50, 25, 0].map((tick) => (
                  <div className="guide" key={tick} style={{ bottom: tick + '%' }}>
                    <span>{tick}%</span>
                  </div>
                ))}
                <div className="bars">
                  {[...recent].reverse().map((row, i) => {
                    const value = attendanceRate(row)
                    const label = row.title + ', ' + dayLabel(row.date) + ', ' + value + '% hadir'
                    return (
                      <button
                        type="button"
                        key={row.event_id}
                        aria-controls="activity-breakdown"
                        aria-pressed={selected.event_id === row.event_id}
                        title={label}
                        aria-label={label}
                        onClick={() => chooseEvent(row.event_id)}
                      >
                        <span
                          className="bar"
                          style={{ height: value + '%', animationDelay: i * 35 + 'ms' }}
                        >
                          <strong>{value}%</strong>
                        </span>
                        <span className={'axis-label' + ((recent.length - i) % 2 === 0 ? ' odd' : '')}>
                          {dayLabel(row.date, true).replace(/\s+/, '\n')}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </section>
        <Breakdown row={selected} />
      </div>
      <section className="panel history">
        <div className="panel-head">
          <h2>Riwayat kegiatan</h2>
          {rows.length > 4 && (
            <button
              className="text-link"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? 'Tampilkan 4 terbaru' : 'Lihat semua (' + rows.length + ')'}
            </button>
          )}
        </div>
        <div className="history-grid column-labels" aria-hidden="true">
          <span>Kegiatan</span>
          <span>Tanggal</span>
          <span>Hadir</span>
          <span>Izin</span>
          <span>Belum hadir</span>
          <span>Kehadiran</span>
        </div>
        {(expanded ? rows : rows.slice(0, 4)).map((row) => (
          <Link key={row.event_id} to={reportPath(row.event_id)} className="history-grid history-row">
            <strong>{row.title}</strong>
            <time className={needsDateCheck(row.date) ? 'check-year' : undefined} dateTime={row.date}>
              {dayLabel(row.date)}
            </time>
            <span>
              {row.hadir}
              <span className="sr-only"> hadir</span>
            </span>
            <span>
              {row.izin}
              <span className="sr-only"> izin</span>
            </span>
            <span>
              {row.alfa}
              <span className="sr-only"> belum hadir</span>
            </span>
            <div className="rate">
              <i>
                <span style={{ width: attendanceRate(row) + '%' }} />
              </i>
              {attendanceRate(row)}%
            </div>
            <ChevronRight size={17} />
          </Link>
        ))}
      </section>
    </>
  )
}

export function AttendanceDashboard({ mode }: { mode: 'chair' | 'member' }) {
  const chair = mode === 'chair'
  const events = useEvents()
  const members = useMembers()
  const reports = useEventRecap()
  const active = useQuery({
    queryKey: ['active-qr-events'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_active_checkin_qr')
      if (error) throw error
      return (Array.isArray(data) ? data[0] : data) ?? null
    },
    refetchInterval: 15_000,
    staleTime: 0,
  })
  const now = new Date()
  const today = localDate(now)
  const qr =
    active.data && Date.parse(active.data.checkin_expires_at) > now.getTime() ? active.data : null
  const upcoming = nextActivity(events.data ?? [], today, qr?.event_id)
  const activity = qr ?? upcoming ?? events.data?.find((e) => !needsDateCheck(e.date))
  const past = (reports.data ?? [])
    .filter((row) => needsDateCheck(row.date) || row.date <= today || row.event_id === qr?.event_id)
    .sort(byCheckedDate)
  const summary = [
    members.data && members.data.length + ' anggota',
    events.data && events.data.length + ' kegiatan',
  ]
    .filter(Boolean)
    .join(' · ')
  const issue = [events, members, active, reports].some((q) => q.isError)
  const eventQuery = upcoming ? '?kegiatan=' + encodeURIComponent(upcoming.id) : ''
  const title =
    activity?.title ??
    (events.isPending
      ? 'Memuat kegiatan…'
      : events.isError
        ? 'Jadwal belum tersedia'
        : 'Belum ada jadwal baru')

  return (
    <div className="dashboard">
      <header className="board-title">
        <div>
          <h1 className="page-title">{chair ? 'Dashboard pengurus' : 'Beranda'}</h1>
          <p>{summary || 'Angkatan Pucanganom Tiga Muda'}</p>
        </div>
        <span>
          <CalendarDays size={17} />
          {now.toLocaleDateString('id-ID', { dateStyle: 'full' })}
        </span>
      </header>
      {issue && (
        <div className="load-error" role="alert">
          Beberapa data belum bisa diperbarui.
          <button
            onClick={() =>
              [events, members, active, reports].forEach((q) => {
                if (q.isError) void q.refetch()
              })
            }
          >
            Coba lagi
          </button>
        </div>
      )}
      <section className="event-scene">
        <div className="flock" aria-hidden="true">
          {[0, 1, 2].map((id) => (
            <svg key={id} viewBox="0 0 28 12">
              <path d="M0 3Q8 2 14 7Q20 0 28 1Q18 4 14 11Q10 5 0 3Z" />
            </svg>
          ))}
        </div>
        <div className="scene-content">
          <Link to="/kegiatan" className="event-link">
            {qr
              ? 'Presensi dibuka'
              : activity?.date === today
                ? 'Kegiatan hari ini'
                : upcoming
                  ? 'Kegiatan terdekat'
                  : activity
                    ? 'Kegiatan terakhir'
                    : 'Jadwal kegiatan'}{' '}
            <ChevronRight size={16} />
          </Link>
          <h2>{chair || !activity ? title : 'Presensi digital kegiatan APTAMA'}</h2>
          {activity && (
            <div className="event-details">
              <span>
                <CalendarDays size={16} />
                {dayLabel(activity.date)}
              </span>
              {activity.time && (
                <span>
                  <Clock3 size={16} />
                  {activity.time.slice(0, 5)}
                </span>
              )}
              {activity.location && (
                <span>
                  <MapPin size={16} />
                  {activity.location}
                </span>
              )}
            </div>
          )}
          <div className="event-actions">
            {chair ? (
              <>
                <Link className="action primary" to={'/generate-qr' + eventQuery}>
                  <QrCode size={18} />
                  {qr ? 'Lihat QR' : 'Buat QR presensi'}
                </Link>
                <Link
                  className="action"
                  to={
                    activity
                      ? '/absensi?kegiatan=' + encodeURIComponent(qr?.event_id ?? activity.id)
                      : '/absensi'
                  }
                >
                  <ClipboardCheck size={18} />
                  Absensi manual
                </Link>
              </>
            ) : (
              <>
                <Link
                  className="action primary"
                  to={qr ? '/scan?token=' + encodeURIComponent(qr.checkin_token) : '/scan-qr'}
                >
                  <ScanLine size={18} />
                  {qr ? 'Absen sekarang' : 'Scan QR'}
                </Link>
                <Link className="action" to="/izin">
                  <FilePenLine size={17} />
                  Ajukan izin
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
      {reports.isPending ? (
        <div className="panel empty-report" role="status">
          Memuat rekap…
        </div>
      ) : past.length ? (
        <Reports rows={past} />
      ) : (
        <div className="panel empty-report">
          <ChartNoAxesColumn size={25} />
          {reports.isError
            ? 'Rekap tidak dapat dimuat.'
            : 'Grafik kehadiran akan tersedia saat ada kegiatan.'}
          <Link className="text-link" to="/rekap">
            Buka rekap <ArrowUpRight size={16} />
          </Link>
        </div>
      )}
      {!chair && (
        <details className="panel help">
          <summary>Cara mencatat kehadiran</summary>
          <p>
            Buka QR atau tautan presensi dari pengurus, pilih namamu, lalu tanda tangani dan kirim bukti
            kehadiran.
          </p>
        </details>
      )}
    </div>
  )
}
