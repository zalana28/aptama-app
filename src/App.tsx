import { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AdminProvider } from './hooks/AdminProvider'
import { ThemeProvider } from './hooks/ThemeContext'
import { AppShell, MenuPage } from './layouts/AppShell'
import { AdminGate } from './components/AdminGate'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Logo } from './components/Logo'
import { isConfigured } from './lib/supabase'

// Lazy-load pages to reduce initial bundle size.
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })))
const ScanQrPage = lazy(() => import('./pages/ScanQrPage').then((m) => ({ default: m.ScanQrPage })))
const RekapPage = lazy(() => import('./pages/RekapPage').then((m) => ({ default: m.RekapPage })))
const PengurusPage = lazy(() => import('./pages/PengurusPage').then((m) => ({ default: m.PengurusPage })))
const Sorting = lazy(() => import('./pages/Sorting'))
const Members = lazy(() => import('./pages/Members').then((m) => ({ default: m.Members })))
const Events = lazy(() => import('./pages/Events').then((m) => ({ default: m.Events })))
const Attendance = lazy(() => import('./pages/Attendance').then((m) => ({ default: m.Attendance })))
const AjukanIzin = lazy(() => import('./pages/AjukanIzin').then((m) => ({ default: m.AjukanIzin })))
const GenerateQR = lazy(() => import('./pages/GenerateQR').then((m) => ({ default: m.GenerateQR })))
const ScanPage = lazy(() => import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })))
const ImportData = lazy(() => import('./pages/ImportData').then((m) => ({ default: m.ImportData })))
const Fines = lazy(() => import('./pages/Fines').then((m) => ({ default: m.Fines })))
const ChangePin = lazy(() => import('./pages/ChangePin').then((m) => ({ default: m.ChangePin })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function SetupNotice() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-4">
        <Logo size={64} className="mx-auto rounded-2xl" />
        <h1 className="text-xl font-heading font-bold text-primary">APTAMA</h1>
        <p className="text-text-secondary text-sm">
          Aplikasi belum dikonfigurasi. Set environment variables Supabase di Vercel.
        </p>
      </div>
    </div>
  )
}

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-label="Memuat halaman">
      <div className="h-10 w-10 rounded-full border-2 border-border border-t-primary animate-spin" />
    </div>
  )
}

function NotFound() {
  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
      <div className="text-5xl">🔍</div>
      <h1 className="text-xl font-bold">Halaman Tidak Ditemukan</h1>
      <p className="text-text-muted text-sm">
        URL yang kamu buka tidak valid.
      </p>
      <a href="/" className="inline-block text-primary text-sm hover:underline">
        ← Kembali ke Beranda
      </a>
    </div>
  )
}

function MainApp() {
  if (!isConfigured) return <SetupNotice />

  return (
    <AdminProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/" element={<AppShell />}>
              <Route index element={<HomePage />} />
              <Route path="home" element={<HomePage />} />
              <Route path="scan-qr" element={<ScanQrPage />} />
              <Route path="rekap" element={<RekapPage />} />
              <Route path="pengurus" element={<PengurusPage />} />
              <Route path="denda" element={<Fines />} />
              <Route path="pemilahan" element={<AdminGate><Sorting /></AdminGate>} />
              <Route path="anggota" element={<AdminGate><Members /></AdminGate>} />
              <Route path="kegiatan" element={<Events />} />
              <Route path="absensi" element={<AdminGate><Attendance /></AdminGate>} />
              <Route path="generate-qr" element={<AdminGate><GenerateQR /></AdminGate>} />
              <Route path="izin" element={<AjukanIzin />} />
              <Route path="checkin" element={<Navigate to="/scan-qr" replace />} />
              <Route path="scan" element={<ScanPage />} />
              <Route path="import" element={<AdminGate><ImportData /></AdminGate>} />
              <Route path="ganti-pin" element={<AdminGate><ChangePin /></AdminGate>} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AdminProvider>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ErrorBoundary>
          <MainApp />
        </ErrorBoundary>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
