import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import {
  Bell,
  BellOff,
  Inbox,
  LayoutDashboard,
  LogOut,
  Package,
  ReceiptText,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../../useAuth'
import { isAdminEmail } from '../../admin'
import { Logo } from '../Logo'
import { Button } from '../Button'
import { ToastProvider } from './toast'
import { useToast } from './toast-context'
import { ScrollToTop } from '../ScrollToTop'
import {
  useProjectRequestAlerts,
  type ProjectRequestAlert,
} from './useProjectRequestAlerts'

const DESKTOP_ALERTS_KEY = 'careershelf:admin-desktop-alerts'

type NavItem = {
  to: string
  label: string
  icon: LucideIcon
  end: boolean
}

const NAV_ITEMS: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package, end: false },
  { to: '/admin/services', label: 'Services', icon: Wrench, end: false },
  { to: '/admin/orders', label: 'Orders', icon: ReceiptText, end: false },
  { to: '/admin/requests', label: 'Requests', icon: Inbox, end: false },
]

function navClasses(isActive: boolean, mobile: boolean): string {
  const base = mobile
    ? 'inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors duration-150'
    : 'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-150'
  return `${base} ${
    isActive
      ? 'bg-brand-600 text-white shadow-sm'
      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
  }`
}

function supportsDesktopAlerts(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

function readDesktopAlertPreference(): boolean {
  if (!supportsDesktopAlerts()) return false
  return (
    window.localStorage.getItem(DESKTOP_ALERTS_KEY) === 'on' &&
    Notification.permission === 'granted'
  )
}

type AdminShellProps = {
  email: string
  onSignOut: () => void
}

function AdminShell({ email, onSignOut }: AdminShellProps) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [desktopAlerts, setDesktopAlerts] = useState(
    readDesktopAlertPreference,
  )

  const announce = (arrivals: ProjectRequestAlert[]) => {
    for (const request of arrivals) {
      const detail = request.project_type ? ` · ${request.project_type}` : ''
      toast('info', `New project request from ${request.full_name}${detail}`)

      if (
        desktopAlerts &&
        supportsDesktopAlerts() &&
        Notification.permission === 'granted' &&
        document.visibilityState !== 'visible'
      ) {
        const notification = new Notification(
          'New CareerShelf project request',
          {
            body: `${request.full_name}${detail}`,
            icon: `${import.meta.env.BASE_URL}favicon.svg`,
            tag: request.id,
          },
        )
        notification.onclick = () => {
          window.focus()
          navigate('/admin/requests')
          notification.close()
        }
      }
    }
  }

  const { newCount } = useProjectRequestAlerts({ onNew: announce })

  const toggleDesktopAlerts = async () => {
    if (!supportsDesktopAlerts()) {
      toast('error', 'This browser does not support desktop notifications.')
      return
    }

    if (desktopAlerts) {
      window.localStorage.setItem(DESKTOP_ALERTS_KEY, 'off')
      setDesktopAlerts(false)
      toast('info', 'Desktop alerts turned off.')
      return
    }

    if (Notification.permission === 'denied') {
      toast(
        'error',
        'Notifications are blocked. Allow them in your browser site settings, then try again.',
      )
      return
    }

    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission()

    if (permission === 'granted') {
      window.localStorage.setItem(DESKTOP_ALERTS_KEY, 'on')
      setDesktopAlerts(true)
      toast('success', 'Desktop alerts enabled for new project requests.')
    } else {
      toast('info', 'Desktop alerts were not enabled.')
    }
  }

  const badgeFor = (to: string) => (to === '/admin/requests' ? newCount : 0)

  const alertButton = (compact: boolean) => (
    <button
      type="button"
      onClick={() => void toggleDesktopAlerts()}
      aria-label={
        desktopAlerts ? 'Disable desktop alerts' : 'Enable desktop alerts'
      }
      title={
        desktopAlerts
          ? 'Desktop alerts are on'
          : 'Enable desktop alerts for new project requests'
      }
      className={
        compact
          ? 'inline-flex size-9 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900'
          : 'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-gray-700 transition-colors hover:border-gray-400 hover:bg-gray-50'
      }
    >
      {desktopAlerts ? (
        <Bell className="size-4" />
      ) : (
        <BellOff className="size-4" />
      )}
      {compact ? null : (
        <span>{desktopAlerts ? 'Desktop alerts on' : 'Enable desktop alerts'}</span>
      )}
    </button>
  )

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 lg:flex-row">
      {/* Mobile header */}
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo />
          <div className="flex items-center gap-1">
            {alertButton(true)}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 transition-colors hover:text-gray-900"
            >
              <LogOut className="size-4" />
              Sign out
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-gray-100 px-3 py-2">
          {NAV_ITEMS.map((item) => {
            const badge = badgeFor(item.to)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => navClasses(isActive, true)}
              >
                <item.icon className="size-4" />
                {item.label}
                {badge > 0 ? (
                  <span className="ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                ) : null}
              </NavLink>
            )
          })}
        </nav>
      </header>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-gray-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-gray-100 px-6">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const badge = badgeFor(item.to)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => navClasses(isActive, false)}
              >
                <item.icon className="size-4.5" />
                {item.label}
                {badge > 0 ? (
                  <span className="ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                ) : null}
              </NavLink>
            )
          })}
        </nav>
        <div className="border-t border-gray-100 p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <ShieldCheck className="size-4.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-gray-900">
                {email}
              </p>
              <p className="text-xs text-gray-400">Owner · Admin</p>
            </div>
          </div>
          <div className="mt-3">{alertButton(false)}</div>
          <Button
            variant="outline"
            size="sm"
            className="mt-2 w-full"
            onClick={onSignOut}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <ScrollToTop />
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export function AdminLayout() {
  const { user, loading, signOut } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (loading) return
    if (!user || !isAdminEmail(user.email)) {
      navigate('/', { replace: true })
    }
  }, [loading, user, navigate])

  if (loading || !user || !isAdminEmail(user.email)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <span role="status" aria-label="Checking access" className="spinner" />
      </div>
    )
  }

  const handleSignOut = () => {
    void signOut().then(() => navigate('/'))
  }

  return (
    <ToastProvider>
      <AdminShell
        email={user.email ?? ''}
        onSignOut={handleSignOut}
      />
    </ToastProvider>
  )
}
