import { useSortingClock } from '../hooks/useSortingClock'
import { useSavedSchedules } from '../hooks/useSavedSchedules'
import { canShuffle, isSorting, wibDate } from '../lib/sorting'
import { Link } from 'react-router-dom'
import { CalendarDays, Pencil, Trash2, ArrowUpRight, Plus } from 'lucide-react'
import { needsDateCheck, dayLabel } from '../lib/attendanceSummary'
import { useState } from 'react'
import { useEvents, useAddEvent, useUpdateEvent, useDeleteEvent } from '../hooks/useEvents'
import { useAdmin } from '../hooks/useAdmin'
import { errorMessage } from '../lib/errors'
import type { Event } from '../types'

type FormData = { title: string; date: string; time: string; location: string }

const emptyForm: FormData = { title: '', date: '', time: '', location: '' }

export function Events() {
  const { isAdmin } = useAdmin()
  const { data: events, isLoading, isError, refetch } = useEvents()
  const now = useSortingClock(events)
  const today = wibDate(now)
  const saved = useSavedSchedules(isAdmin)
  function sisaHari(date: string) {
    if (needsDateCheck(date)) return NaN
    return (Date.parse(date) - Date.parse(today)) / 86_400_000
  }
  const addEvent = useAddEvent()
  const updateEvent = useUpdateEvent()
  const deleteEvent = useDeleteEvent()

  const [form, setForm] = useState<FormData>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  function clearError() {
    setErrorMsg('')
    addEvent.reset()
    updateEvent.reset()
    deleteEvent.reset()
  }

  function startEdit(ev: Event) {
    window.scrollTo(0, 0)
    setEditingId(ev.id)
    setForm({ title: ev.title, date: ev.date, time: ev.time ?? '', location: ev.location ?? '' })
    setShowForm(true)
    clearError()
  }

  function cancelForm() {
    setEditingId(null)
    setForm(emptyForm)
    setShowForm(false)
    clearError()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || !form.date) return
    clearError()

    try {
      if (editingId) {
        await updateEvent.mutateAsync({
          id: editingId,
          title: form.title.trim(),
          date: form.date,
          time: form.time.trim() || undefined,
          location: form.location.trim() || undefined,
        })
      } else {
        await addEvent.mutateAsync({
          title: form.title.trim(),
          date: form.date,
          time: form.time.trim() || undefined,
          location: form.location.trim() || undefined,
        })
      }
      cancelForm()
    } catch (err) {
      setErrorMsg(errorMessage(err, 'Gagal menyimpan kegiatan.'))
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Hapus kegiatan "${title}"? Data absensi terkait juga akan terhapus.`)) return
    clearError()
    try {
      await deleteEvent.mutateAsync(id)
    } catch (err) {
      setErrorMsg(errorMessage(err, 'Gagal menghapus kegiatan.'))
    }
  }

  // Pisahkan upcoming vs lampau
  const upcoming = events?.filter((ev) => sisaHari(ev.date) >= 0).reverse() ?? []
  const unchecked = events?.filter((ev) => needsDateCheck(ev.date)) ?? []
  const past = events?.filter((ev) => sisaHari(ev.date) < 0) ?? []

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Kegiatan</h1>
          <p className="text-sm text-text-muted mt-1">Jadwal kegiatan kepemudaan APTAMA</p>
        </div>
        {isAdmin && !showForm && (
          <button onClick={() => setShowForm(true)} className="action primary">
            <Plus size={17} /> Tambah
          </button>
        )}
      </div>

      {/* Form (Admin only) */}
      {isAdmin && showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-bg-card rounded-2xl p-4 space-y-3 border border-border shadow-sm"
        >
          <h2 className="font-semibold text-sm">{editingId ? 'Edit kegiatan' : 'Kegiatan baru'}</h2>
          <input
            type="text"
            aria-label="Nama kegiatan"
            placeholder="Nama kegiatan *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full bg-bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary"
            required
            autoFocus
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-text-muted mb-1 block">Tanggal *</label>
              <input
                type="date"
                aria-label="Tanggal"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full bg-bg-input border border-border rounded-xl px-3 py-2 text-sm text-text focus:outline-none focus:border-primary"
                required
              />
            </div>
            <div>
              <label className="text-xs text-text-muted mb-1 block">Jam Mulai</label>
              <input
                type="time"
                aria-label="Jam mulai"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full bg-bg-input border border-border rounded-xl px-3 py-2 text-sm text-text focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          <input
            type="text"
            aria-label="Lokasi"
            placeholder="Lokasi (opsional)"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="w-full bg-bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary"
          />
          {errorMsg && (
            <div className="bg-danger/10 border border-danger/30 rounded-xl px-3 py-2">
              <p className="text-danger text-xs">⚠️ {errorMsg}</p>
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={addEvent.isPending || updateEvent.isPending}
              className="bg-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-primary-light transition disabled:opacity-50 active:scale-95"
            >
              {editingId ? 'Simpan' : 'Tambah'}
            </button>
            <button
              type="button"
              onClick={cancelForm}
              className="px-4 py-2.5 rounded-xl text-sm text-text-muted hover:text-text hover:bg-bg-card-hover transition"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {errorMsg && !showForm && (
        <p role="alert" className="text-danger">
          {errorMsg}
        </p>
      )}
      {isLoading ? (
        <p role="status">Memuat kegiatan…</p>
      ) : isError ? (
        <button className="action" onClick={() => void refetch()}>
          Coba muat ulang kegiatan
        </button>
      ) : !events?.length ? (
        <p>Belum ada kegiatan terjadwal.</p>
      ) : (
        [
          { title: 'Agenda terdekat', items: upcoming },
          { title: 'Kegiatan sebelumnya', items: past },
          { title: 'Periksa tahun kegiatan', items: unchecked },
        ].map(
          (section) =>
            section.items.length > 0 && (
              <section key={section.title} className="panel">
                <h2 className="text-lg px-5 py-4">{section.title}</h2>
                {section.items.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center flex-wrap gap-3 border-t border-border px-5 py-4"
                  >
                    <div className="grow min-w-0">
                      <h3 className="font-semibold wrap-anywhere">{ev.title}</h3>
                      <p className="flex items-center gap-2 text-sm text-text-muted mt-1">
                        <CalendarDays size={16} />
                        {dayLabel(ev.date)}
                        {ev.time && ' · ' + ev.time.slice(0, 5) + ' WIB'}
                        {sisaHari(ev.date) === 0
                          ? ' · Hari ini'
                          : sisaHari(ev.date) > 0 && ' · ' + sisaHari(ev.date) + ' hari lagi'}
                      </p>
                      {isAdmin && isSorting(ev.title) && ev.date === today && !ev.time && (
                        <p className="mt-2 text-sm text-text-muted">Isi jam mulai lewat Edit untuk mengacak kelompok sebelum kegiatan.</p>
                      )}
                      {ev.location && (
                        <p className="mt-1 text-sm text-text-muted wrap-anywhere">{ev.location}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      {isAdmin && isSorting(ev.title) && canShuffle(ev, now) && (
                        <Link className="action primary" to={'/pemilahan?kegiatan=' + ev.id}>Acak kelompok</Link>
                      )}
                      {isAdmin && isSorting(ev.title) && !canShuffle(ev, now) && saved.data?.includes(ev.id) && (
                        <Link className="action" to={'/pemilahan?kegiatan=' + ev.id}>Lihat kelompok</Link>
                      )}
                      <Link className="action" to={'/rekap?kegiatan=' + ev.id}>
                        Rekap <ArrowUpRight size={16} />
                      </Link>
                      {isAdmin && (
                        <>
                          <button
                            onClick={() => startEdit(ev)}
                            className="icon-btn"
                            aria-label={'Edit ' + ev.title + ' ' + ev.date}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(ev.id, ev.title + ' · ' + ev.date)}
                            className="icon-btn"
                            aria-label={'Hapus ' + ev.title + ' ' + ev.date}
                          >
                            <Trash2 size={16} className="text-danger" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            ),
        )
      )}
    </div>
  )
}
