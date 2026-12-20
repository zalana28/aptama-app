import { useState } from 'react'
import { Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { useAdmin } from '../hooks/useAdmin'
import { loginErrorMessage } from '../lib/admin'

export function ModeKetuaGate() {
  const [pin, setPin] = useState('')
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAdmin()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || !pin.trim()) return
    setLoading(true)
    setError('')
    try {
      const result = await login(pin.trim())
      if (!result.ok) setError(loginErrorMessage(result))
    } catch {
      setError('PIN belum dapat diperiksa. Cek koneksi lalu coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-[70dvh] place-items-center">
      <div className="panel w-full max-w-md overflow-hidden">
        <img src="/pucanganom.webp" alt="" className="w-full aspect-[3/1] object-cover" />
        <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8">
          <h1 className="page-title">Mode pengurus</h1>
          <p className="text-text-muted text-sm">
            Masukkan PIN untuk mengelola kegiatan, anggota, dan presensi.
          </p>
          <div>
            <label htmlFor="pin" className="font-semibold text-sm">
              PIN pengurus
            </label>
            <div className="relative mt-2">
              <input
                id="pin"
                type={visible ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="current-password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value)
                  setError('')
                }}
                required
                aria-invalid={!!error}
                aria-describedby={error ? 'pin-error' : undefined}
                className="w-full border border-border rounded-xl bg-bg-input py-3 pl-4 pr-14 text-lg tracking-widest"
              />
              <button
                type="button"
                aria-label={visible ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                onClick={() => setVisible(!visible)}
                className="absolute inset-y-0 right-1 w-12 grid place-items-center text-text-muted"
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>
          {error && (
            <p role="alert" id="pin-error" className="text-danger text-sm">
              {error}
            </p>
          )}
          <button type="submit" disabled={loading || !pin.trim()} className="action primary w-full">
            <LockKeyhole size={17} />
            {loading ? 'Memeriksa PIN…' : 'Masuk mode pengurus'}
          </button>
        </form>
      </div>
    </div>
  )
}
