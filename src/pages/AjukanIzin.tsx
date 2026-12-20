import { EventSelect } from '../components/EventSelect'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { LockKeyhole, CheckCircle2, ShieldCheck, Send } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useEvents } from '../hooks/useEvents'
import { useMembers } from '../hooks/useMembers'

const quickReasons = ['Sakit', 'Acara keluarga', 'Bekerja', 'Di luar kota', 'Kuliah atau ujian']

export function AjukanIzin() {
  const { data: events = [] } = useEvents()
  const [memberId, setMemberId] = useState('')
  const [eventId, setEventId] = useState('')
  const { data: members = [] } = useMembers(eventId, true)
  const [reason, setReason] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedMember = members.find((m) => m.id === memberId)
  const selectedEvent = events.find((e) => e.id === eventId)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedMember || !eventId) return
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setError('Alasan izin wajib diisi.')
      return
    }
    setError('')
    setLoading(true)

    const { error: rpcError } = await supabase.rpc('submit_izin', {
      p_event_id: eventId,
      p_member_id: memberId,
      p_reason: trimmedReason,
    })

    setLoading(false)
    if (rpcError) {
      setError(rpcError.message || 'Gagal kirim izin. Coba lagi.')
      return
    }
    setDone(true)
  }

  if (done) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md mx-auto px-4 py-12 text-center space-y-5"
      >
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-warning/15 text-warning shadow-lg shadow-warning/20">
          <CheckCircle2 size={44} />
        </div>
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-warning/15 text-warning">
            <ShieldCheck size={14} />
            <span>IZIN TERKONFIRMASI</span>
          </div>
          <h1 className="text-2xl font-bold text-text">Izin Berhasil Terkirim!</h1>
          <p className="text-text-muted text-xs max-w-xs mx-auto">
            Pengurus telah menerima alasan izinmu untuk kegiatan {selectedEvent?.title}.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-card p-4 text-left space-y-2.5 shadow-sm">
          <div className="flex justify-between text-xs">
            <span className="text-text-muted">Nama:</span>
            <span className="font-semibold text-text">{selectedMember?.name}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-text-muted">Kegiatan:</span>
            <span className="font-semibold text-text">{selectedEvent?.title}</span>
          </div>
          <div className="text-xs pt-1 border-t border-border/50">
            <span className="text-text-muted">Alasan:</span>
            <p className="font-medium text-text mt-0.5">{reason}</p>
          </div>
        </div>

        <div className="space-y-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 w-full bg-primary text-white py-3.5 px-4 rounded-xl text-sm font-semibold hover:bg-primary-light transition shadow-lg shadow-primary/20"
          >
            <span>Kembali ke Beranda</span>
          </Link>
          <button
            onClick={() => { setDone(false); setMemberId(''); setEventId(''); setReason('') }}
            className="w-full py-2.5 rounded-xl text-xs text-text-muted hover:text-text transition"
          >
            Kirim Izin Lagi
          </button>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="task-page"
    >
      <h1 className="page-title">Ajukan izin</h1>
      <p className="text-text-muted text-sm">Pilih kegiatan dan beri tahu pengurus alasanmu berhalangan hadir.</p>
      <form onSubmit={handleSubmit} className="panel task-form space-y-5">
        <div>
          <label className="text-xs font-semibold text-text-muted mb-1 block">Nama Anggota *</label>
          <select
            aria-label="Nama anggota" value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            className="w-full bg-bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-text focus:outline-none focus:border-primary shadow-sm"
            required
          >
            <option value="">— Pilih namamu —</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name} {m.group ? `(${m.group})` : ''}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-text-muted mb-1 block">Pilih Kegiatan *</label>
          <EventSelect events={events} required value={eventId} onChange={setEventId} />
        </div>

        <div>
          <label className="text-xs font-semibold text-text-muted mb-1 block">
            Alasan Izin <span className="text-danger">*</span>
          </label>

          {/* Quick reason tag selector */}
          <div className="flex flex-wrap gap-1.5 mb-2">
            {quickReasons.map((qr) => (
              <button
                key={qr}
                type="button"
                onClick={() => setReason(qr)}
                className={`min-h-11 text-sm px-3 py-2 rounded-lg border transition ${reason === qr ? 'bg-primary/10 border-primary text-text font-semibold' : 'bg-bg-card border-border text-text-muted hover:border-primary'}`}
              >
                {qr}
              </button>
            ))}
          </div>

          <textarea
            aria-label="Alasan izin" value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Tulis alasan izin secara spesifik..."
            rows={3}
            required
            className="w-full bg-bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary shadow-sm"
          />
          <p className="text-sm text-text-muted mt-1 flex items-center gap-1">
            <LockKeyhole size={15}/>
            <span>Pengurus dapat melihat alasan izinmu.</span>
          </p>
        </div>

        {error && (
          <div className="bg-danger/10 border border-danger/30 rounded-xl p-3">
            <p className="text-danger text-xs font-medium">⚠️ {error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !selectedMember || !eventId}
          className="action primary w-full"
        >
          <Send size={16} />
          <span>{loading ? 'Mengirim Izin...' : 'Kirim Pengajuan Izin'}</span>
        </button>
      </form>
    </motion.div>
  )
}
