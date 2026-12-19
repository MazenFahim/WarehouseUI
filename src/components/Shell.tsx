import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bell, Check, ChevronDown, Lock, LogOut, Menu, Repeat2, ShieldCheck, UserRound, X } from 'lucide-react'
import { MODULES, ROLES, ROLE_SUMMARY, canAccess, defaultRouteFor, modulesFor, type Role } from '../lib/roles'
import { AlertDrawer, useAlertRows } from '../screens/Alerts'
import { formatLastLogin, useStore } from '../lib/store'
import { href, navigate } from '../lib/router'
import { Avatar, ICON, cx } from './ui'

function useOutside<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])
  return ref
}

function Notifications() {
  const { notifications, markAllRead, markRead, activeRole } = useStore()
  const alertRows = useAlertRows()
  const [open, setOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const alertTrigger = useRef<HTMLButtonElement>(null)
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false))
  if (activeRole && canAccess(activeRole, '/alerts')) {
    const alertCount = alertRows.length
    return (
      <>
        <button
          ref={alertTrigger}
          type="button"
          onClick={() => setAlertsOpen(true)}
          aria-label={`Alerts, ${alertCount} open`}
          aria-haspopup="dialog"
          aria-expanded={alertsOpen}
          aria-controls={alertsOpen ? 'header-alerts-drawer' : undefined}
          className="bg-tint border border-brand-hover text-brand rounded-lg px-3 min-h-11 flex items-center gap-2 text-sm font-semibold hover:bg-brand-selected transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <Bell {...ICON} />
          <span className="hidden sm:inline">Alerts ({alertCount})</span>
          <span className="sm:hidden min-w-5 rounded-full bg-brand px-1 text-xs font-bold text-white">{alertCount}</span>
        </button>
        {alertsOpen && (
          <AlertDrawer rows={alertRows} onClose={() => setAlertsOpen(false)} trigger={alertTrigger} />
        )}
      </>
    )
  }
  const unread = notifications.filter((n) => n.unread).length
  const dot = { warning: 'bg-warn-line', error: 'bg-err', info: 'bg-info', success: 'bg-ok' }
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        className="bg-tint border border-brand-hover text-brand rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs font-semibold hover:bg-brand-selected transition-colors cursor-pointer"
      >
        <Bell {...ICON} />
        <span className="hidden sm:inline">Alerts</span>
        {unread > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-white text-[10px] font-bold grid place-items-center">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[360px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-5rem)] flex flex-col bg-white rounded-xl border border-line/70 shadow-xl z-40 animate-pop overflow-hidden">
          <div className="flex shrink-0 items-center justify-between px-4 py-3 border-b border-thead">
            <p className="font-heading text-sm text-ink">Notifications</p>
            <button onClick={markAllRead} disabled={!unread} className="text-xs font-semibold text-brand hover:underline disabled:text-muted disabled:no-underline cursor-pointer">
              Mark all as read
            </button>
          </div>
          <ul className="min-h-0 flex-1 max-h-[360px] overflow-auto overscroll-contain divide-y divide-thead menu-scroll">
            {notifications.map((n) => (
              <li key={n.id}>
                <button onClick={() => markRead(n.id)} className={cx('w-full text-left flex gap-3 px-4 py-3 hover:bg-subtle cursor-pointer', n.unread && 'bg-brand-selected/40')}>
                  <span className={cx('mt-1.5 size-2 rounded-full shrink-0', n.unread ? dot[n.tone] : 'bg-thead')} />
                  <span className="min-w-0">
                    <span className={cx('block text-sm text-ink', n.unread && 'font-semibold')}>{n.title}</span>
                    <span className="block text-[13px] text-muted mt-0.5 leading-snug">{n.body}</span>
                    <span className="block text-[11px] text-muted mt-1">{n.time}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function ProfileMenu() {
  const { currentUser, activeRole, switchRole, signOut, toast } = useStore()
  const [open, setOpen] = useState(false)
  const [rolesOpen, setRolesOpen] = useState(false)
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false))
  const panelRef = useRef<HTMLDivElement>(null)
  const rolesListRef = useRef<HTMLUListElement>(null)
  const footerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || !rolesOpen || !panelRef.current || !rolesListRef.current) return
    const panel = panelRef.current
    const list = rolesListRef.current
    const footerHeight = footerRef.current?.offsetHeight ?? 49
    const listBottom = list.offsetTop + list.offsetHeight
    const usableHeight = panel.clientHeight - footerHeight
    const visibleBottom = panel.scrollTop + usableHeight
    if (listBottom > visibleBottom) {
      const maxNeeded = listBottom - usableHeight
      panel.scrollTop = Math.min(Math.max(0, list.offsetTop - 8), maxNeeded)
    }
  }, [open, rolesOpen])

  if (!currentUser || !activeRole) return null

  const pick = (r: Role) => {
    switchRole(r)
    setOpen(false)
    const dest = defaultRouteFor(r)
    toast({ tone: 'info', title: `Active role: ${r}`, message: 'Navigation and permissions updated for this session.' })
    navigate(dest)
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-2.5 rounded-lg pl-1 pr-2 py-1 hover:bg-subtle transition-colors cursor-pointer"
      >
        <Avatar name={currentUser.name} />
        <span className="hidden md:flex flex-col items-start leading-tight text-left">
          <span className="text-sm font-semibold text-ink">{currentUser.name}</span>
          <span className="text-xs text-muted">{activeRole}</span>
        </span>
        <ChevronDown {...ICON} className={cx('text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div
          ref={panelRef}
          className="absolute right-0 mt-2 w-[320px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-5rem)] bg-white rounded-xl border border-line/70 shadow-xl z-40 animate-pop overflow-y-auto overflow-x-hidden overscroll-contain scroll-pb-14 menu-scroll"
        >
          <div className="p-4 [@media(max-height:760px)]:p-3 bg-subtle border-b border-thead rounded-t-xl">
            <div className="flex items-center gap-3">
              <Avatar name={currentUser.name} className="size-11 [@media(max-height:760px)]:size-10 text-sm" />
              <div className="min-w-0">
                <p className="font-heading text-sm text-ink truncate">{currentUser.name}</p>
                <p className="text-[13px] text-muted truncate">{currentUser.email}</p>
              </div>
            </div>
            <dl className="mt-3 [@media(max-height:760px)]:mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 [@media(max-height:760px)]:gap-y-0.5 text-xs">
              <dt className="text-muted">Assigned role</dt>
              <dd className="text-ink font-semibold">{currentUser.role}</dd>
              <dt className="text-muted">Active role</dt>
              <dd className="text-brand font-semibold">{activeRole}</dd>
              <dt className="text-muted">Last sign-in</dt>
              <dd className="text-ink">{formatLastLogin(currentUser.lastLogin)}</dd>
            </dl>
            <p className="mt-3 [@media(max-height:760px)]:mt-2 text-xs text-muted leading-snug flex gap-1.5">
              <ShieldCheck size={14} strokeWidth={1.75} className="text-brand shrink-0 mt-px" />
              {ROLE_SUMMARY[activeRole]}
            </p>
          </div>
          <div className="p-1.5">
            <button onClick={() => setRolesOpen((v) => !v)} aria-expanded={rolesOpen} className="w-full flex items-center gap-3 min-h-9 py-1.5 px-3 rounded-lg text-sm text-ink hover:bg-subtle cursor-pointer">
              <Repeat2 {...ICON} className="text-muted" />
              <span className="flex-1 text-left">Switch active role</span>
              <ChevronDown {...ICON} className={cx('text-muted transition-transform', rolesOpen && 'rotate-180')} />
            </button>
            {rolesOpen && (
              <ul ref={rolesListRef} className="py-1 pl-4">
                {ROLES.map((r) => (
                  <li key={r}>
                    <button onClick={() => pick(r)} className={cx('w-full flex items-center gap-2 min-h-8 py-1 px-3 rounded-md text-[13px] cursor-pointer', r === activeRole ? 'bg-brand-selected text-brand font-semibold' : 'text-ink hover:bg-subtle')}>
                      <span className="flex-1 text-left">{r}</span>
                      {r === activeRole && <Check size={14} strokeWidth={2} />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <a href={href(defaultRouteFor(activeRole))} onClick={() => setOpen(false)} className="flex items-center gap-3 min-h-9 py-1.5 px-3 rounded-lg text-sm text-ink hover:bg-subtle">
              <UserRound {...ICON} className="text-muted" />
              My workspace
            </a>
            {!canAccess(activeRole, '/putaway') && (
              <button
                onClick={() => {
                  setOpen(false)
                  navigate('/putaway')
                }}
                className="w-full flex items-center gap-3 min-h-9 py-1.5 px-3 rounded-lg text-xs font-semibold text-muted hover:text-ink hover:bg-subtle cursor-pointer"
              >
                <Lock {...ICON} className="text-muted" />
                <span className="flex-1 text-left">Test Unauthorized Route (RBAC Guard)</span>
              </button>
            )}
          </div>
          <div ref={footerRef} className="sticky bottom-0 p-1.5 border-t border-thead bg-white rounded-b-xl">
            <button
              onClick={() => {
                signOut()
                navigate('/login?signedOut=1')
              }}
              className="w-full flex items-center gap-3 min-h-9 py-1.5 px-3 rounded-lg text-sm font-semibold text-err hover:bg-err-bg cursor-pointer"
            >
              <LogOut {...ICON} />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Sidebar({
  path,
  collapsed = false,
  onToggle,
  onNavigate,
}: {
  path: string
  collapsed?: boolean
  onToggle?: () => void
  onNavigate?: () => void
}) {
  const { activeRole } = useStore()
  const [tooltip, setTooltip] = useState<{ label: string; left: number; top: number } | null>(null)
  if (!activeRole) return null
  const mods = modulesFor(activeRole)
  const rawHash = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : path
  const sections: [string, typeof mods][] = []
  for (const m of mods) {
    const last = sections[sections.length - 1]
    if (last && last[0] === m.section) last[1].push(m)
    else sections.push([m.section, [m]])
  }
  return (
    <nav
      aria-label="Primary"
      className={cx(
        "sidebar-shell h-full overflow-hidden rounded-none border border-[#234D2B] bg-[#1E4D2B] p-4 font-['Inter:Regular'] text-white flex flex-col gap-6 shrink-0 transition-[width] duration-250 ease-in-out",
        collapsed ? 'w-[72px]' : 'w-64',
      )}
    >
      <div className={cx('flex shrink-0 rounded-lg w-full', collapsed ? 'h-[84px] flex-col items-center justify-center gap-4' : 'items-center justify-between')}>
        <a href={href('/workspace')} className="shrink-0 overflow-hidden" aria-label="RMO workspace">
          <span
            role="img"
            aria-label="RMO Ridgeline Mountain Outfitters"
            className={cx('block bg-white transition-[width,height] duration-250 ease-in-out [mask-repeat:no-repeat] [mask-size:100%_100%]', collapsed ? 'h-[16.825px] w-10' : 'h-[60.571px] w-36')}
            style={{ maskImage: `url(${collapsed ? '/assets/95cef.png' : '/assets/b2609.png'})` }}
          />
        </a>
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          aria-expanded={!collapsed}
          className="size-10 shrink-0 grid place-items-center rounded-xl text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand cursor-pointer"
        >
          <img src="/assets/78cf6.svg" alt="" className="size-6 max-w-none" />
        </button>
      </div>
      <div className="sidebar-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden rounded-lg">
        {sections.map(([section, items]) => (
          <div key={section || 'root'}>
            {section && (
              <p
                className={cx(
                  'text-[11px] leading-4 font-medium tracking-[0.06em] text-[#E1E3DE] uppercase whitespace-nowrap overflow-hidden transition-[max-height,opacity,padding] duration-200',
                  collapsed ? 'max-h-0 opacity-0 px-0 py-0' : 'max-h-10 opacity-100 px-2 pt-4 pb-1',
                )}
              >
                {section}
              </p>
            )}
            <ul className="flex flex-col gap-1">
              {items.map((m) => {
                const active = m.path.includes('?') ? rawHash === m.path : path === m.path && (m.path !== '/stocktaking' || !rawHash.includes('view=review'))
                const I = m.icon
                return (
                  <li key={m.path}>
                    <a
                      href={href(m.path)}
                      onClick={onNavigate}
                      onMouseEnter={(event) => {
                        if (!collapsed) return
                        const rect = event.currentTarget.getBoundingClientRect()
                        setTooltip({ label: m.label, left: rect.right + 10, top: rect.top + rect.height / 2 })
                      }}
                      onMouseLeave={() => setTooltip(null)}
                      aria-current={active ? 'page' : undefined}
                      aria-label={collapsed ? m.label : undefined}
                      title={collapsed ? m.label : undefined}
                      className={cx(
                        "h-10 w-full rounded-lg p-2 flex items-center text-sm leading-5 text-white transition-colors",
                        collapsed ? 'justify-start' : 'gap-3',
                        active ? "bg-[#1C3E23] font-['Inter:Medium'] font-medium" : "font-['Inter:Medium'] font-medium hover:bg-white/5",
                      )}
                    >
                      <I size={24} strokeWidth={2} className="shrink-0" />
                      <span className={cx('truncate transition-[max-width,opacity] duration-200', collapsed ? 'max-w-0 opacity-0' : 'max-w-[180px] opacity-100')}>{m.label}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="shrink-0 rounded-lg w-full text-[#D4E1CE]">
        <div className={cx('flex items-center', collapsed ? '' : 'gap-2')}>
          <span className="size-5 shrink-0 flex items-center rounded-lg">
            <img src="/assets/cf032.svg" alt="" className="size-6 max-w-none" />
          </span>
          <p className={cx("text-xs font-['Inter:Regular'] font-normal leading-4 whitespace-nowrap overflow-hidden transition-[max-width,opacity] duration-200", collapsed ? 'max-w-0 opacity-0' : 'max-w-[180px] opacity-100')}>
            Department #8
          </p>
        </div>
        {!collapsed && (
          <>
            <p className="mt-1 pl-7 text-xs leading-snug">Activewear &amp; Sportswear Facility · Obour City</p>
            <p className="mt-2 pl-7 text-[10px] text-[#D4E1CE]/70 tracking-wide">RMO WIO · v1.0 · {MODULES.length - 1} modules</p>
          </>
        )}
      </div>
      {tooltip && collapsed && (
        <div
          role="tooltip"
          className="fixed z-50 -translate-y-1/2 rounded-lg bg-brand-deep/95 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg pointer-events-none whitespace-nowrap"
          style={{ left: tooltip.left, top: tooltip.top }}
        >
          {tooltip.label}
        </div>
      )}
    </nav>
  )
}

export function AppShell({ path, children }: { path: string; children: ReactNode }) {
  const [mobileNav, setMobileNav] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  useEffect(() => setMobileNav(false), [path])
  return (
    <div className="max-w-[1440px] min-h-screen mx-auto bg-page flex shadow-[0_0_0_1px_#E1E3DE]">
      <div className="hidden lg:block sticky top-0 h-screen z-40">
        <Sidebar path={path} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((value) => !value)} />
      </div>
      <div className={cx('flex flex-1 min-w-0 flex-col', sidebarCollapsed ? '[--alerts-content-offset:136px]' : '[--alerts-content-offset:320px]')}>
        <header className="h-16 bg-white border-b border-thead px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMobileNav(true)} aria-label="Open navigation" className="lg:hidden grid place-items-center size-9 rounded-lg text-ink hover:bg-subtle cursor-pointer">
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <a href={href('/workspace')} className="flex items-center min-w-0">
            <span className="flex flex-col leading-tight min-w-0">
              <span className="font-heading font-semibold text-base text-ink truncate">Warehouse &amp; Inventory Operations</span>
              <span className="hidden sm:block text-[11px] text-muted tracking-wide">RMO · Department #8</span>
            </span>
          </a>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Notifications />
            <span className="hidden sm:block h-6 w-px bg-thead" />
            <ProfileMenu />
          </div>
        </header>
        {mobileNav && (
          <div className="lg:hidden fixed inset-0 z-40">
            <div className="absolute inset-0 bg-brand-deep/40 animate-fade" onClick={() => setMobileNav(false)} />
            <div className="absolute inset-y-0 left-0 animate-pop flex">
              <Sidebar path={path} onToggle={() => setMobileNav(false)} onNavigate={() => setMobileNav(false)} />
              <button onClick={() => setMobileNav(false)} aria-label="Close navigation" className="m-2 grid place-items-center size-9 rounded-lg bg-white text-ink cursor-pointer">
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}
        <main className="flex-1 min-w-0 p-6 md:p-8 max-w-[1120px]">{children}</main>
      </div>
    </div>
  )
}
