import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { CalendarDays, Check, Copy, PenLine, QrCode } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAdmin } from '../hooks/useAdmin'
import { dayLabel } from '../lib/attendanceSummary'
import type { Event } from '../types'

export function ScanQrPage() {
  const { isAdmin } = useAdmin()
  const [result, setResult] = useState('')
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['active-qr-events'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_active_checkin_qr')
      if (error) throw error
      return ((Array.isArray(data) ? data[0] : data) ?? null) as
        (Event & { checkin_token: string; checkin_expires_at: string }) | null
    },
    staleTime: 0,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  })
  const current = data && Date.parse(data.checkin_expires_at) > Date.now() ? data : null
  const path = current ? '/scan?token=' + encodeURIComponent(current.checkin_token) : ''
  const url = window.location.origin + path

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setResult('Tautan disalin')
    } catch {
      setResult('Gagal menyalin tautan')
    }
    window.setTimeout(() => setResult(''), 2500)
  }

  return (
    <div className="task-page">
      <h1 className="page-title">Presensi QR</h1>
      {isLoading ? (
        <p role="status">Memeriksa sesi…</p>
      ) : isError ? (
        <div role="alert">
          Sesi belum dapat dimuat.{' '}
          <button className="action" onClick={() => void refetch()}>
            Coba lagi
          </button>
        </div>
      ) : current ? (
        <section className="panel task-form grid justify-items-center text-center gap-4">
          <h2 className="text-xl">{current.title}</h2>
          <p className="text-sm text-text-muted">
            {[dayLabel(current.date), current.time?.slice(0, 5), current.location]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <div className="p-4 bg-white rounded-xl max-w-full">
            <QRCodeSVG
              value={url}
              title="QR untuk mengisi presensi"
              size={220}
              level="M"
              style={{ maxWidth: '100%', height: 'auto' }}
            />
          </div>
          <p className="text-sm">
            Berlaku sampai{' '}
            {new Date(current.checkin_expires_at).toLocaleString('id-ID', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </p>
          <Link to={path} className="action primary w-full">
            <PenLine size={18} />
            Absen sekarang
          </Link>
          <button className="action w-full" onClick={copyLink} aria-live="polite">
            {result === 'Tautan disalin' ? <Check size={18} /> : <Copy size={18} />}
            {result || 'Salin tautan presensi'}
          </button>
          {isAdmin && (
            <Link to="/generate-qr" className="action">
              Kelola sesi QR
            </Link>
          )}
        </section>
      ) : (
        <section className="panel overflow-hidden">
          <img src="/pucanganom.webp" alt="" className="w-full aspect-[4/1] object-cover" />
          <div className="task-form space-y-4">
            <h2 className="text-xl">Presensi belum dibuka</h2>
            <p className="text-text-muted text-sm">
              {isAdmin
                ? 'Aktifkan QR untuk mulai mencatat kehadiran.'
                : 'QR akan muncul di sini saat pengurus membuka sesi presensi.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <Link className="action primary" to="/generate-qr">
                  <QrCode size={17} />
                  Buat QR
                </Link>
              )}
              <Link className="action" to="/kegiatan">
                <CalendarDays size={17} />
                Lihat jadwal
              </Link>
            </div>
          </div>
        </section>
      )}
      <h2 className="text-lg">Cara mengisi presensi</h2>
      <ol className="list-decimal pl-5 text-text-muted leading-7 text-sm">
        <li>Pindai QR panitia dengan kamera HP atau buka tautan presensi.</li>
        <li>Cari dan pilih namamu.</li>
        <li>Buat tanda tangan di layar, lalu kirim.</li>
      </ol>
    </div>
  )
}
