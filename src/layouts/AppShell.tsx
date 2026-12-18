import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FilePenLine,
  House,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  QrCode,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Sun,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { useAdmin } from '../hooks/useAdmin'
import { useTheme } from '../hooks/useTheme'
import { SkipLink } from '../components/SkipLink'
import './shell.css'

const home = { to: '/', label: 'Beranda', icon: House }
const scan = { to: '/scan-qr', label: 'Scan QR', icon: ScanLine }
const report = { to: '/rekap', label: 'Rekap', icon: ChartColumn }
const fines = { to: '/denda', label: 'Rekap denda', icon: ReceiptText }
const dashboard = { to: '/pengurus', label: 'Dashboard ketua', icon: LayoutDashboard }
const login = { to: '/pengurus', label: 'Mode ketua', icon: ShieldCheck }
const events = { to: '/kegiatan', label: 'Kegiatan', icon: CalendarDays }
const leave = { to: '/izin', label: 'Ajukan izin', icon: FilePenLine }
const tools = [
  { to: '/generate-qr', label: 'QR presensi', icon: QrCode },
  { to: '/absensi', label: 'Absensi manual', icon: ClipboardCheck },
  { to: '/anggota', label: 'Anggota', icon: Users },
  { to: '/import', label: 'Impor rekap', icon: Upload },
  { to: '/ganti-pin', label: 'Ganti PIN', icon: KeyRound },
]

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Beranda APTAMA">
      <img className="crest" src="/logos/aptama-crest.svg" width="43" height="43" alt="" />
      <span>
        APTAMA<small>Presensi pemuda</small>
      </span>
    </Link>
  )
}

function NavItem({ item }: { item: typeof home }) {
  const { pathname } = useLocation()
  const Icon = item.icon
  return (
    <NavLink to={item.to} className={item === home && pathname === '/home' ? 'active' : undefined}>
      <Icon aria-hidden size={19} strokeWidth={1.8} />
      {item.label}
    </NavLink>
  )
}

function Navigation({ close }: { close?: () => void }) {
  const { isAdmin, logout } = useAdmin()
  const { toggleTheme, resolvedTheme } = useTheme()
  const ThemeIcon = resolvedTheme === 'dark' ? Sun : Moon
  return (
    <>
      <div className="brand-row">
        <Brand />
        {close && (
          <button className="icon-btn" onClick={close} aria-label="Tutup menu">
            <X size={21} />
          </button>
        )}
      </div>
      <nav aria-label="Menu utama" className="rail-links">
        {(isAdmin ? [dashboard, report, fines, events] : [home, scan, leave, events, report]).map((item) => (
          <NavItem item={item} key={item.to} />
        ))}
        {isAdmin && (
          <>
            <h2>Pengelolaan</h2>
            {tools.map((item) => (
              <NavItem item={item} key={item.to} />
            ))}
            <h2>Menu anggota</h2>
            {[home, scan, leave].map((item) => (
              <NavItem item={item} key={item.to} />
            ))}
          </>
        )}
      </nav>
      <div className="rail-end">
        <button onClick={toggleTheme}>
          <ThemeIcon size={19} />
          Mode {resolvedTheme === 'dark' ? 'terang' : 'gelap'}
        </button>
        {isAdmin ? (
          <button
            onClick={() => {
              close?.()
              logout()
            }}
          >
            <LogOut size={19} />
            Keluar mode ketua
          </button>
        ) : (
          <NavItem item={login} />
        )}
      </div>
    </>
  )
}

export function AppShell() {
  const { pathname } = useLocation()
  const { isAdmin } = useAdmin()
  const menu = useRef<HTMLDialogElement>(null)
  const main = useRef<HTMLElement>(null)
  const { toggleTheme, resolvedTheme } = useTheme()
  useEffect(() => {
    menu.current?.close()
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (!document.querySelector(':focus')) main.current?.focus({ preventScroll: true })
  }, [pathname])
  return (
    <div className="shell">
      <SkipLink />
      <aside className="rail">
        <Navigation />
      </aside>
      <header className="mobile-head">
        <Brand />
        <button className="icon-btn" aria-label="Ganti mode terang atau gelap" onClick={toggleTheme}>
          {resolvedTheme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </header>
      <main ref={main} tabIndex={-1} id="main-content" className="workspace">
        <Outlet />
      </main>
      <nav className="thumb" aria-label="Navigasi cepat">
        {[
          home,
          scan,
          report,
          isAdmin ? { ...dashboard, label: 'Ketua' } : { ...login, label: 'Ketua' },
        ].map((item) => (
          <NavItem key={item.to} item={item} />
        ))}
        <button aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
          <Menu size={20} />
          Menu
        </button>
      </nav>
      <dialog
        ref={menu}
        className="drawer"
        aria-label="Menu APTAMA"
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).closest('a')) menu.current?.close()
        }}
      >
        <div>
          <Navigation close={() => menu.current?.close()} />
        </div>
      </dialog>
    </div>
  )
}
