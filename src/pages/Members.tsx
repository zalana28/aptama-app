import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, UserPlus, Edit3, Trash2 } from 'lucide-react'
import { useSetMemberActive, useAdminMembers, useAddMember, useUpdateMember, useDeleteMember } from '../hooks/useMembers'
import { errorMessage } from '../lib/errors'
import type { AdminMember } from '../hooks/useMembers'

type FormData = { name: string; group: string; phone: string }

const emptyForm: FormData = { name: '', group: '', phone: '' }

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return (name[0] ?? '?').toUpperCase()
}

export function Members() {
  const { data: members = [], isLoading, isError, refetch } = useAdminMembers()
  const toggle = useSetMemberActive()
  const [filter, setFilter] = useState('Semua')
  const activeCount = members.filter(m => m.active).length
  const addMember = useAddMember()
  const updateMember = useUpdateMember()
  const deleteMember = useDeleteMember()

  const [search, setSearch] = useState('')
  const [form, setForm] = useState<FormData>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase()
    const matches = members.filter(m => filter === 'Semua' || m.active === (filter === 'Aktif'))
    return matches.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.group ?? '').toLowerCase().includes(q) ||
        (m.phone ?? '').toLowerCase().includes(q),
    )
  }, [members, search, filter])

  function clearError() {
    setErrorMsg('')
    addMember.reset()
    updateMember.reset()
    deleteMember.reset()
  }

  function startEdit(m: AdminMember) {
    window.scrollTo(0, 0)
    setEditingId(m.id)
    setForm({ name: m.name, group: m.group ?? '', phone: m.phone ?? '' })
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
    if (!form.name.trim()) return
    clearError()

    try {
      if (editingId) {
        await updateMember.mutateAsync({
          id: editingId,
          name: form.name.trim(),
          group: form.group.trim() || undefined,
          phone: form.phone.trim() || undefined,
        })
      } else {
        await addMember.mutateAsync({
          name: form.name.trim(),
          group: form.group.trim() || undefined,
          phone: form.phone.trim() || undefined,
        })
      }
      cancelForm()
    } catch (err) {
      setErrorMsg(errorMessage(err, 'Gagal menyimpan anggota.'))
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Hapus permanen "${name}"? Untuk menjaga riwayat, pilih Nonaktifkan.`)) return
    clearError()
    try {
      await deleteMember.mutateAsync(id)
    } catch (err) {
      setErrorMsg(errorMessage(err, 'Gagal menghapus anggota.'))
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h1 className="page-title">Anggota</h1>
          {!isError && !isLoading && (
            <p className="text-sm text-text-muted">{members.length} anggota terdaftar</p>
          )}
        </div>
        {!showForm && (
          <button onClick={() => setShowForm(true)} className="action primary">
            <UserPlus size={15} />
            <span>Tambah</span>
          </button>
        )}
      </div>

      {/* Form Drawer / Card */}
      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            onSubmit={handleSubmit}
            className="bg-bg-card rounded-2xl p-5 space-y-3.5 border border-primary/30 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-text">
                {editingId ? '✏️ Edit Data Anggota' : '➕ Tambah Anggota Baru'}
              </h2>
              <button type="button" onClick={cancelForm} className="text-text-muted hover:text-text p-1">
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-semibold text-text-muted mb-1 block">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Zaki Maulana"
                  aria-label="Nama anggota"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary shadow-sm"
                  required
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-text-muted mb-1 block">
                    RT / RW / Divisi
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: RT 01 / Anggota"
                    aria-label="RT/RW atau divisi"
                    value={form.group}
                    onChange={(e) => setForm({ ...form, group: e.target.value })}
                    className="w-full bg-bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary shadow-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-text-muted mb-1 block">
                    Nomor WhatsApp / HP
                  </label>
                  <input
                    type="tel"
                    placeholder="08..."
                    aria-label="Nomor HP"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full bg-bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary shadow-sm"
                  />
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="bg-danger/10 border border-danger/30 rounded-xl p-3">
                <p className="text-danger text-xs font-medium">⚠️ {errorMsg}</p>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={addMember.isPending || updateMember.isPending}
                className="flex-1 bg-primary text-white py-2.5 rounded-xl text-xs font-semibold hover:bg-primary-light transition disabled:opacity-50 shadow-md shadow-primary/20"
              >
                {editingId ? '💾 Simpan Perubahan' : '➕ Tambahkan Anggota'}
              </button>
              <button
                type="button"
                onClick={cancelForm}
                className="px-4 py-2.5 rounded-xl text-xs text-text-muted hover:text-text hover:bg-text/[0.05] transition"
              >
                Batal
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Search Input */}
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          type="search"
          aria-label="Cari anggota"
          placeholder="Cari nama, RT, atau HP"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-bg-input border border-border rounded-xl pl-10 pr-9 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary shadow-sm"
        />
        {search && (
          <button
            aria-label="Hapus pencarian"
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {['Semua', 'Aktif', 'Nonaktif'].map((label, i) =>
          <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
            className={filter === label ? 'action primary' : 'action'}>
            {label} · {[members.length, activeCount, members.length - activeCount][i]}
          </button>)}
      </div>
      {toggle.isError && <p role="alert">Status gagal diubah. Silakan coba lagi.</p>}
      {toggle.isSuccess && <p role="status">{toggle.variables.name} sudah {toggle.variables.active ? 'nonaktif' : 'aktif'}.</p>}
      {errorMsg && !showForm && (
        <p role="alert" className="text-danger">
          {errorMsg}
        </p>
      )}
      {isError ? (
        <p role="alert">
          Daftar anggota tidak bisa dimuat.{' '}
          <button className="action" onClick={() => void refetch()}>
            Coba lagi
          </button>
        </p>
      ) : isLoading ? (
        <div className="text-center py-12 space-y-2">
          <div className="mx-auto h-7 w-7 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-text-muted text-xs">Memuat daftar anggota...</p>
        </div>
      ) : filteredMembers.length > 0 ? (
        <div className="panel divide-y divide-border">
          {filteredMembers.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 px-3 sm:px-5 hover:bg-bg-card-hover"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1 basis-44">
                <div
                  className="hidden sm:grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary text-sm font-semibold"
                  aria-hidden
                >
                  {getInitials(m.name)}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-5 flex-1 text-sm wrap-anywhere">
                  <span className="font-semibold">{m.name}{!m.active && <small className="block text-text-muted">Nonaktif</small>}</span>
                  <span className="text-text-muted">{m.group}</span>
                  <span className="text-text-muted">{m.phone}</span>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button className="action" disabled={toggle.isPending}
                  aria-label={(m.active ? 'Nonaktifkan ' : 'Aktifkan ') + m.name}
                  onClick={() => {
                    const action = m.active ? 'Nonaktifkan' : 'Aktifkan kembali'
                    if (confirm(action + ' ' + m.name + '? Berlaku mulai hari ini (WIB). Riwayat presensi dan denda tetap tersimpan.')) toggle.mutate(m)
                  }}>
                  {m.active ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
                <button onClick={() => startEdit(m)} className="icon-btn" aria-label={'Edit ' + m.name}>
                  <Edit3 size={16} />
                </button>
                <button
                  onClick={() => handleDelete(m.id, m.name)}
                  className="icon-btn"
                  aria-label={'Hapus ' + m.name}
                >
                  <Trash2 size={16} className="text-danger" />
                </button>
              </div>
            </div>
          ))}
          <p className="text-text-muted text-sm text-center py-4">
            Menampilkan {filteredMembers.length} dari {members.length} anggota
          </p>
        </div>
      ) : (
        <div className="text-center py-12 space-y-2 rounded-2xl border border-dashed border-border bg-bg-card/50">
          <p className="text-text-muted text-sm font-medium">Tidak ada anggota ditemukan</p>
          <p className="text-text-muted text-xs">
            {search
              ? 'Coba cari dengan kata kunci lain'
              : 'Tekan tombol + Tambah untuk menambah anggota baru'}
          </p>
        </div>
      )}
    </div>
  )
}
