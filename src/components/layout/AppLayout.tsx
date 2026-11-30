import { Suspense, useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { hasRole } from '../../api/session'
import { useAuth } from '../../auth/context'
import { Icon, Loading } from '../ui/basics'
import { AlertsDropdown } from './AlertsDropdown'
import { Sidebar } from './Sidebar'
import { useDropdown } from './useDropdown'

const MOBILE_BREAKPOINT = 1140
const MENU_KEY = 'ldc-admin-menu'
const THEME_KEY = 'ldc-admin-theme'
const YEAR = new Date().getFullYear()

function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // preferences are best effort
  }
}

/** Larkon menu behaviour: desktop toggles default/condensed (data-menu-size); mobile slides the menu in. */
function useMenu() {
  const html = document.documentElement
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= MOBILE_BREAKPOINT)
  const [condensed, setCondensed] = useState(() => readPref(MENU_KEY) === 'condensed')
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= MOBILE_BREAKPOINT)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    html.setAttribute('data-menu-size', isMobile ? 'hidden' : condensed ? 'condensed' : 'default')
  }, [html, isMobile, condensed])

  useEffect(() => {
    html.classList.toggle('sidebar-enable', isMobile && mobileOpen)
    document.body.style.overflow = isMobile && mobileOpen ? 'hidden' : ''
  }, [html, isMobile, mobileOpen])

  const toggle = useCallback(() => {
    if (isMobile) {
      setMobileOpen((v) => !v)
    } else {
      setCondensed((v) => {
        writePref(MENU_KEY, v ? 'default' : 'condensed')
        return !v
      })
    }
  }, [isMobile])

  const closeMobile = useCallback(() => setMobileOpen(false), [])
  return { toggle, mobileOpen: isMobile && mobileOpen, closeMobile }
}

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light',
  )
  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    writePref(THEME_KEY, theme)
  }, [theme])
  return { theme, toggle: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) }
}

function UserMenu() {
  const { user, logout } = useAuth()
  const dd = useDropdown()
  const role = hasRole(user, 'SUPER_USER') ? 'Super utilizador' : 'Administrador'
  return (
    <div className="dropdown topbar-item" ref={dd.ref}>
      <button type="button" className="topbar-button d-flex align-items-center gap-2" onClick={dd.toggle} aria-expanded={dd.open}>
        <span className="avatar-sm rounded-circle bg-primary bg-opacity-10 d-flex align-items-center justify-content-center">
          <span className="fw-semibold text-primary">{(user?.firstName ?? '?').slice(0, 1).toUpperCase()}</span>
        </span>
        <span className="d-none d-md-flex flex-column text-start lh-sm">
          <span className="fw-medium text-dark">{user?.firstName}</span>
          <span className="fs-12 text-muted">{role}</span>
        </span>
      </button>
      <div className={`dropdown-menu dropdown-menu-end${dd.open ? ' show' : ''}`} style={{ right: 0, top: '100%' }}>
        <h6 className="dropdown-header">Olá, {user?.firstName}</h6>
        <Link className="dropdown-item" to="/account/password" onClick={() => dd.setOpen(false)}>
          <Icon name="bx-key" className="text-muted fs-18 align-middle me-1" /> Alterar palavra-passe
        </Link>
        <div className="dropdown-divider my-1" />
        <button type="button" className="dropdown-item text-danger" onClick={() => void logout()}>
          <Icon name="bx-log-out" className="fs-18 align-middle me-1" /> Terminar sessão
        </button>
      </div>
    </div>
  )
}

export function AppLayout() {
  const menu = useMenu()
  const theme = useTheme()
  const location = useLocation()
  const { closeMobile } = menu

  useEffect(() => {
    closeMobile()
  }, [location.pathname, closeMobile])

  return (
    <div className="wrapper">
      <header className="topbar">
        <div className="container-fluid">
          <div className="navbar-header">
            <div className="d-flex align-items-center">
              <div className="topbar-item">
                <button type="button" className="button-toggle-menu me-2" onClick={menu.toggle} aria-label="Menu">
                  <Icon name="bx-menu" className="fs-24 align-middle" />
                </button>
              </div>
              <div className="topbar-item d-none d-sm-flex">
                <h4 className="fw-bold topbar-button pe-none text-uppercase mb-0">Backoffice</h4>
              </div>
            </div>
            <div className="d-flex align-items-center gap-1">
              <div className="topbar-item">
                <button type="button" className="topbar-button" onClick={theme.toggle} aria-label="Alternar tema">
                  <Icon name={theme.theme === 'dark' ? 'bx-sun' : 'bx-moon'} className="fs-24 align-middle" />
                </button>
              </div>
              <AlertsDropdown />
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      <Sidebar />
      {menu.mobileOpen && <div className="offcanvas-backdrop fade show" onClick={menu.closeMobile} />}

      <div className="page-content">
        <div className="container-fluid">
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </div>
        <footer className="footer">
          <div className="container-fluid">
            <div className="row">
              <div className="col-12 text-center text-muted fs-13">
                {YEAR} © Loja das Coisas — Backoffice da plataforma
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
