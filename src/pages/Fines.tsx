import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Download, Search, X } from 'lucide-react'
import { useAdmin } from '../hooks/useAdmin'
import { ModeKetuaGate } from '../components/ModeKetuaGate'
import { getAdminToken } from '../lib/admin'
import { supabase } from '../lib/supabase'
import {
  fineReport,
  fineLabels,
  fineRate,
  formatFineDate,
  rupiah,
  type FineData,
  type FinePerson,
  type FineState,
} from '../lib/fines'
import './fines.css'

const states = Object.keys(fineLabels) as FineState[]
async function readFines() {
  const { data, error } = await supabase.rpc('admin_fines', { p_token: getAdminToken() })
  if (error || !data) throw new Error('Rekap denda tidak dapat dimuat.')
  return data as FineData
}

function FineEditor({
  person,
  close,
  refresh,
}: {
  person: FinePerson
  close: () => void
  refresh: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [values, setValues] = useState(() => person.charges.map((c) => c.state))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const remaining = values.filter((v) => v === 'open').length * fineRate
  const changes = person.charges.flatMap((c, i) =>
    c.state === values[i] ? [] : [{ event_id: c.event_id, revision: c.revision, state: values[i] }],
  )
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  async function save() {
    if (!changes.length || saving) return
    setSaving(true)
    setError('')
    try {
      const { error } = await supabase.rpc('admin_save_fines', {
        p_token: getAdminToken(),
        p_member_id: person.id,
        p_changes: changes,
      })
      if (error) {
        setError(
          error.message.includes('FINE_STALE')
            ? 'Data telah berubah. Tutup panel dan buka kembali untuk memeriksa status terbaru.'
            : 'Gagal menyimpan. Periksa koneksi dan sesi pengurus.',
        )
        refresh()
        return
      }
      refresh()
      close()
    } catch {
      setError('Gagal menyimpan. Periksa koneksi dan sesi pengurus.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <dialog
      className="fine-edit"
      ref={dialog}
      aria-labelledby="fine-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!saving) close()
      }}
    >
      <header>
        <div>
          <p>Kelola denda</p>
          <h2 id="fine-title">{person.name}</h2>
        </div>
        <button className="icon-btn" aria-label="Tutup" onClick={close} disabled={saving}>
          <X size={18} />
        </button>
      </header>
      <div className="fine-lines">
        {person.charges.length > 1 && (
          <div className="fine-bulk">
            <button
              className="action"
              disabled={saving || !remaining}
              onClick={() => setValues(values.map((v) => (v === 'open' ? 'paid' : v)))}
            >
              Lunasi sisa
            </button>
            <button
              className="action"
              disabled={saving || !remaining}
              onClick={() => setValues(values.map((v) => (v === 'open' ? 'waived' : v)))}
            >
              Bebaskan sisa
            </button>
          </div>
        )}
        {person.charges.map((charge, i) => (
          <label key={charge.event_id}>
            <span>
              <strong>{formatFineDate(charge.event.date)}</strong>
              <small>{charge.event.title}</small>
            </span>
            <select
              disabled={saving}
              value={values[i]}
              onChange={(e) =>
                setValues(values.map((v, j) => (j === i ? (e.target.value as FineState) : v)))
              }
            >
              {states.map((s) => (
                <option key={s} value={s}>
                  {fineLabels[s]}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <footer>
        <div>
          <span>Sisa dalam periode ini</span>
          <strong>{rupiah(remaining)}</strong>
        </div>
        {error && <p role="alert">{error}</p>}
        <div>
          <button className="action" disabled={saving} onClick={close}>
            Batal
          </button>
          <button className="action primary" disabled={saving || !changes.length} onClick={save}>
            {saving ? 'Menyimpan…' : 'Simpan perubahan'}
          </button>
        </div>
      </footer>
    </dialog>
  )
}

function FineLedger() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [filter, setFilter] = useState<FineState | 'all'>('all')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<FinePerson | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)
  const query = useQuery({
    queryKey: ['admin-fines'],
    queryFn: readFines,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  })
  if (query.isPending) return <p role="status">Memuat rekap denda…</p>
  if (query.isError)
    return (
      <p className="load-error" role="alert">
        Rekap denda belum dapat dimuat. Periksa koneksi dan sesi pengurus.{' '}
        <button onClick={() => void query.refetch()}>Coba lagi</button>
      </p>
    )
  const invalid = !!from && !!to && to < from
  const report = fineReport(query.data, from, to)
  const people = report.members.filter(
    (p) =>
      (filter === 'all' || p[filter] > 0) && p.name.toLowerCase().includes(search.toLowerCase().trim()),
  )
  async function download() {
    setExporting(true)
    setExportError(false)
    try {
      const [{ downloadFinePdf }, latest] = await Promise.all([
        import('../lib/finePdf'),
        query.refetch({ throwOnError: true }),
      ])
      const current = fineReport(latest.data!, from, to)
      if (!current.count) throw new Error()
      downloadFinePdf(current)
    } catch {
      setExportError(true)
    } finally {
      setExporting(false)
    }
  }
  return (
    <div className="fine-page">
      <header className="fine-header">
        <div>
          <h1 className="page-title">Rekap denda</h1>
          <p>{rupiah(fineRate)} per catatan tanpa izin (Alfa)</p>
        </div>
        <button className="action primary" disabled={!report.count || exporting} onClick={download}>
          <Download size={18} />
          {exporting ? 'Menyiapkan…' : 'Unduh PDF'}
        </button>
      </header>
      {exportError && <p role="alert">PDF gagal disiapkan. Coba lagi setelah memuat ulang data.</p>}
      <div className="fine-dates">
        <label>
          Dari
          <input
            type="date"
            disabled={exporting}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Sampai
          <input type="date" disabled={exporting} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        {(from || to) && (
          <button
            className="action"
            disabled={exporting}
            onClick={() => {
              setFrom('')
              setTo('')
            }}
          >
            Semua tanggal
          </button>
        )}
      </div>
      {invalid ? (
        <p role="alert">Tanggal akhir harus sama dengan atau setelah tanggal awal.</p>
      ) : (
        <>
          <section className="fine-overview" aria-label="Ringkasan denda">
            <div>
              <span>Sisa belum dibayar</span>
              <strong>{rupiah(report.open)}</strong>
              <p>{report.period}</p>
            </div>
            <dl>
              {(
                [
                  ['Denda awal', report.gross],
                  ['Dibebaskan', report.waived],
                  ['Sudah dibayar', report.paid],
                ] as const
              ).map(([title, v]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{rupiah(v)}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="panel fine-directory">
            <div className="fine-tools">
              <div>
                <h2>
                  {report.members.length} anggota · {report.count} kali tanpa izin
                </h2>
                <p>PDF mencakup semua nama dalam periode ini.</p>
              </div>
              <div className="fine-search">
                <label>
                  <Search size={17} />
                  <input
                    aria-label="Cari anggota"
                    type="search"
                    placeholder="Cari nama"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  value={filter}
                  aria-label="Filter status denda"
                  onChange={(e) => setFilter(e.target.value as typeof filter)}
                >
                  <option value="all">Semua status</option>
                  {states.map((s) => (
                    <option key={s} value={s}>
                      {fineLabels[s]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {people.length === 0 ? (
              <p className="fine-empty">
                {report.count ? 'Tidak ada anggota yang cocok.' : 'Tidak ada denda dalam periode ini.'}
              </p>
            ) : (
              <ul>
                {people.map((p) => {
                  const exempt = p.waived === p.charges.length * fineRate
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="fine-person"
                        aria-label={'Kelola denda ' + p.name}
                        onClick={() => setEditing(p)}
                      >
                        <span className="fine-person-name">
                          <strong>{exempt ? <s>{p.name}</s> : p.name}</strong>
                          <small>
                            {p.charges.length} kali · {rupiah(p.charges.length * fineRate)}
                          </small>
                        </span>
                        <span className="fine-tags">
                          {states
                            .filter((s) => p[s] > 0)
                            .map((s) => (
                              <span key={s} data-state={s}>
                                {p[s] / fineRate} {fineLabels[s].toLowerCase()}
                              </span>
                            ))}
                        </span>
                        <span className="fine-owed">
                          <small>Sisa</small>
                          <strong>{rupiah(p.open)}</strong>
                        </span>
                        <span className="fine-manage">
                          Kelola <ChevronRight size={16} />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          {editing && (
            <FineEditor
              person={editing}
              close={() => setEditing(null)}
              refresh={() => void query.refetch()}
            />
          )}
        </>
      )}
    </div>
  )
}
export function Fines() {
  const { isAdmin } = useAdmin()
  return isAdmin ? <FineLedger /> : <ModeKetuaGate />
}
