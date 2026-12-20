import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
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
  ArrowLeft,
} from 'lucide-react'
import { useAdmin } from '../hooks/useAdmin'
import { useTheme } from '../hooks/useTheme'
import { SkipLink } from '../components/SkipLink'
import './shell.css'

const home = { to: '/', label: 'Beranda', icon: House }
const scan = { to: '/scan-qr', label: 'Scan QR', icon: ScanLine }
const report = { to: '/rekap', label: 'Rekap', icon: ChartColumn }
const fines = { to: '/denda', label: 'Rekap denda', icon: ReceiptText }
const dashboard = { to: '/pengurus', label: 'Dashboard pengurus', icon: LayoutDashboard }
const login = { to: '/pengurus', label: 'Mode pengurus', icon: ShieldCheck }
const events = { to: '/kegiatan', label: 'Kegiatan', icon: CalendarDays }
const leave = { to: '/izin', label: 'Ajukan izin', icon: FilePenLine }
const management = [
  dashboard,
  events,
  { to: '/anggota', label: 'Anggota', icon: Users },
  { to: '/absensi', label: 'Absensi manual', icon: ClipboardCheck },
  { to: '/generate-qr', label: 'QR presensi', icon: QrCode },
  report,
  fines,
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

function ThemeSwitch() {
  const { toggleTheme, resolvedTheme } = useTheme()
  const Icon = resolvedTheme === 'dark' ? Sun : Moon
  return (
    <button className="icon-btn" onClick={toggleTheme} aria-label="Ganti mode terang atau gelap">
      <Icon size={20} />
    </button>
  )
}

export function MenuPage() {
  const { isAdmin, logout } = useAdmin()
  const navigate = useNavigate()
  const { state } = useLocation()
  const sections = isAdmin
    ? [
        { title: 'Pengelolaan', items: management },
        { title: 'Menu anggota', items: [home, scan, leave] },
      ]
    : [{ title: 'Menu anggota', items: [home, scan, leave, events, report, login] }]

  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
  }, [])

  return (
    <main ref={main} className="menu-page" tabIndex={-1} aria-labelledby="menu-title">
      <header className="menu-header">
        <button className="icon-btn" aria-label="Kembali" onClick={() => {
          if (state?.fromApp) navigate(-1)
          else navigate('/', { replace: true })
        }}>
          <ArrowLeft size={21} />
        </button>
        <Brand />
        <ThemeSwitch />
      </header>
      <div className="menu-body">
        <h1 id="menu-title" className="page-title">{isAdmin ? 'Menu pengurus' : 'Menu anggota'}</h1>
        {sections.map(({title, items}, index) => (
          <nav key={title} aria-label={title}>
            {index > 0 && <h2>{title}</h2>}
            <div className="menu-grid">
              {items.map(({to, label, icon: Icon}) => (
                <Link key={to} to={to}>
                  <Icon aria-hidden size={25} strokeWidth={1.75} />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          </nav>
        ))}
        {isAdmin && (
          <button className="menu-logout" onClick={() => { logout(); navigate('/', { replace: true }) }}>
            <LogOut size={17} /> Keluar mode pengurus
          </button>
        )}
      </div>
    </main>
  )
}

export function AppShell() {
  const { pathname } = useLocation()
  const { isAdmin } = useAdmin()
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (!document.querySelector(':focus')) main.current?.focus({ preventScroll: true })
  }, [pathname])
  return (
    <div className="shell">
      <SkipLink />
      <header className="mobile-head">
        <Brand />
        <ThemeSwitch />
      </header>
      <main ref={main} tabIndex={-1} id="main-content" className="workspace">
        <Outlet />
      </main>
      <nav className="thumb" aria-label="Navigasi cepat">
        {[
          home,
          scan,
          report,
          isAdmin ? { ...dashboard, label: 'Pengurus' } : { ...login, label: 'Pengurus' },
        ].map((item) => (
          <NavItem key={item.to} item={item} />
        ))}
        <Link to="/menu" state={{ fromApp: true }}>
          <Menu size={20} />
          Menu
        </Link>
      </nav>
    </div>
  )
}
