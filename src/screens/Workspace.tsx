import { ArrowUpRight, Lock, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react'
import { Button, Card, CardHeader, PageHeader, StatusChip, cx, type ChipStatus } from '../components/ui'
import { ROLE_SUMMARY, defaultRouteFor, modulesFor, moduleFor, type Role } from '../lib/roles'
import { useStore } from '../lib/store'
import { href, navigate } from '../lib/router'

type Kpi = { label: string; value: string; unit?: string; delta: string; up: boolean; good: boolean }

const KPIS: Record<Role, Kpi[]> = {
  'Warehouse Worker': [
    { label: 'Shipments to receive', value: '6', delta: '2 since 07:00', up: true, good: true },
    { label: 'Items awaiting put-away', value: '184', unit: 'units', delta: '−32 vs. yesterday', up: false, good: true },
    { label: 'Pick lines assigned', value: '27', delta: '4 urgent', up: true, good: false },
  ],
  'Warehouse Manager': [
    { label: 'Stock accuracy', value: '98.6', unit: '%', delta: '+0.4 pts this week', up: true, good: true },
    { label: 'Low stock SKUs', value: '14', delta: '+3 since Monday', up: true, good: false },
    { label: 'Open delivery differences', value: '5', delta: '−2 vs. last week', up: false, good: true },
  ],
  'Sales Representative': [
    { label: 'Open sales orders', value: '42', delta: '+6 today', up: true, good: true },
    { label: 'Available final products', value: '12,480', unit: 'units', delta: '−3.1% this week', up: false, good: false },
    { label: 'Orders awaiting stock', value: '3', delta: 'Unchanged', up: false, good: true },
  ],
  'Procurement Officer': [
    { label: 'Open stock alerts', value: '3', delta: '2 raw materials', up: true, good: false },
    { label: 'Catalog items', value: '9', delta: 'Read-only access', up: false, good: true },
    { label: 'Low-stock raw materials', value: '2', delta: 'Needs replenishment', up: true, good: false },
  ],
  'Manufacturing Representative': [
    { label: 'Open stock alerts', value: '3', delta: '1 final product', up: true, good: false },
    { label: 'Catalog items', value: '9', delta: 'Read-only access', up: false, good: true },
    { label: 'Low-stock final products', value: '1', delta: 'Needs production', up: true, good: false },
  ],
  'Finance Officer': [
    { label: 'Inventory value', value: 'EGP 18.4', unit: 'M', delta: '+2.2% MoM', up: true, good: true },
    { label: 'Invoices pending match', value: '11', delta: '−4 since Monday', up: false, good: true },
    { label: 'Variance exposure', value: 'EGP 63.2', unit: 'K', delta: '+EGP 8.1K', up: true, good: false },
  ],
  'Customer Service Agent': [
    { label: 'Open inquiries', value: '18', delta: '−5 today', up: false, good: true },
    { label: 'Returns in inspection', value: '9', delta: '+2 today', up: true, good: false },
    { label: 'Avg. resolution time', value: '6.4', unit: 'h', delta: '−0.8 h this week', up: false, good: true },
  ],
  'Logistics Coordinator': [
    { label: 'Dispatches today', value: '23', delta: '8 completed', up: true, good: true },
    { label: 'Orders packed', value: '61', unit: '%', delta: '+12 pts since 09:00', up: true, good: true },
    { label: 'Carrier delays', value: '2', delta: '1 resolved', up: false, good: true },
  ],
  'System Administrator': [
    { label: 'Active accounts', value: '7', delta: '1 suspended', up: false, good: true },
    { label: 'Sign-ins today', value: '31', delta: '+9 vs. yesterday', up: true, good: true },
    { label: 'Failed sign-in attempts', value: '4', delta: 'Last 24 h', up: true, good: false },
  ],
}

const WATCHLIST: { sku: string; name: string; type: ChipStatus; status: ChipStatus; qty: string }[] = [
  { sku: 'RM-1042', name: 'Polyester Spandex 4-Way Stretch', type: 'Raw Material', status: 'Low Stock', qty: '120 m' },
  { sku: 'FP-2210', name: 'AeroDry Training Tee · M · Black', type: 'Final Product', status: 'OK / Active', qty: '1,284 pcs' },
  { sku: 'RM-0877', name: 'Bonding Adhesive Lot B-221', type: 'Raw Material', status: 'Near Expiry', qty: '36 kg' },
  { sku: 'FP-3305', name: 'Flex Compression Legging · S · Navy', type: 'Final Product', status: 'Delivery Difference', qty: '460 pcs' },
]

export function Workspace() {
  const { currentUser, activeRole } = useStore()
  if (!currentUser || !activeRole) return null
  const mods = modulesFor(activeRole).filter((m) => m.path !== '/workspace')
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <>
      <PageHeader
        eyebrow={`${activeRole} · S-01`}
        title={`${greet}, ${currentUser.name.split(' ')[0]}`}
        description={ROLE_SUMMARY[activeRole]}
        actions={
          activeRole === 'System Administrator' ? (
            <Button onClick={() => navigate('/admin/users')}>Manage User Accounts</Button>
          ) : mods[0] ? (
            <Button onClick={() => navigate(mods[0].path)}>Open {mods[0].label}</Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        {KPIS[activeRole].map((k) => {
          const T = k.up ? TrendingUp : TrendingDown
          return (
            <Card key={k.label} className="p-5">
              <p className="text-[13px] font-semibold text-muted">{k.label}</p>
              <p className="mt-2 font-heading font-semibold text-[30px] leading-none text-ink tracking-tight">
                {k.value}
                {k.unit && <span className="text-base text-muted ml-1">{k.unit}</span>}
              </p>
              <p className={cx('mt-3 inline-flex items-center gap-1.5 text-xs font-semibold', k.good ? 'text-ok' : 'text-warn')}>
                <T size={14} strokeWidth={1.75} />
                {k.delta}
              </p>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Your modules" description="Screens available to your active role." />
          <ul className="grid sm:grid-cols-2 gap-px bg-thead">
            {mods.map((m) => {
              const I = m.icon
              return (
                <li key={m.path} className="bg-white">
                  <a href={href(m.path)} className="group flex gap-3 p-4 h-full hover:bg-brand-selected/50 transition-colors">
                    <span className="grid place-items-center size-9 rounded-lg bg-subtle border border-thead text-brand shrink-0 group-hover:bg-white">
                      <I size={17} strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                        {m.label}
                        <ArrowUpRight size={14} strokeWidth={1.75} className="text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                      <span className="block text-[13px] text-muted leading-snug mt-0.5">{m.description}</span>
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Stock watchlist" description="Items needing attention today." />
            <ul className="divide-y divide-thead">
              {WATCHLIST.map((w) => (
                <li key={w.sku} className="px-6 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{w.name}</p>
                      <p className="text-xs text-muted mt-0.5">
                        {w.sku} · {w.qty}
                      </p>
                    </div>
                    <StatusChip status={w.status} />
                  </div>
                  <StatusChip status={w.type} className="mt-2" />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}

export function Unauthorized({ path }: { path: string }) {
  const { activeRole, toast } = useStore()
  if (!activeRole) return null
  const mod = moduleFor(path)
  const allowed = modulesFor(activeRole)
  const home = defaultRouteFor(activeRole)
  return (
    <div className="max-w-3xl mx-auto pt-4">
      <Card className="overflow-hidden">
        <div className="px-8 pt-10 pb-8 text-center bg-[radial-gradient(ellipse_at_top,#EFE7E9_0%,#FFFFFF_65%)]">
          <span className="mx-auto grid place-items-center size-16 rounded-2xl bg-white border border-err/30 text-err shadow-sm">
            <Lock size={28} strokeWidth={1.75} />
          </span>
          <p className="mt-5 text-[11px] font-bold tracking-[0.18em] uppercase text-err">Error 403 · Access Denied</p>
          <h1 className="mt-2 font-heading text-2xl text-ink tracking-tight">You don’t have permission to view this page</h1>
          <p className="mt-2 text-[15px] text-muted max-w-xl mx-auto">
            Your active role, <span className="font-semibold text-ink">{activeRole}</span>, does not include access to{' '}
            <span className="font-semibold text-ink">{mod ? `${mod.label} (${mod.code})` : path}</span>. This attempt has been recorded in the security audit log.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => navigate(home)}>Return to My Workspace</Button>
            <Button
              variant="secondary"
              onClick={() => toast({ tone: 'success', title: 'Access request submitted', message: `Your System Administrator will review access to ${mod?.label ?? path}.` })}
            >
              Request Access
            </Button>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 border-t border-thead">
          <div className="p-6 sm:border-r border-thead">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
              <ShieldCheck size={14} strokeWidth={1.75} className="text-brand" /> Your role can access
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {allowed.map((m) => (
                <li key={m.path}>
                  <a href={href(m.path)} className="inline-flex items-center h-7 px-2.5 rounded-md bg-brand-selected text-brand-deep text-xs font-semibold hover:bg-[#d8e3dc]">
                    {m.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Requested resource</p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted">Path</dt>
              <dd className="font-mono text-[13px] text-ink">{path}</dd>
              <dt className="text-muted">Module</dt>
              <dd className="text-ink">{mod?.section || '—'}</dd>
              <dt className="text-muted">Time</dt>
              <dd className="text-ink">{new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</dd>
            </dl>
          </div>
        </div>
      </Card>
    </div>
  )
}

export function NotFound() {
  const { activeRole } = useStore()
  const home = activeRole ? defaultRouteFor(activeRole) : '/workspace'
  return (
    <Card className="max-w-xl mx-auto mt-6 p-10 text-center">
      <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-muted">Error 404</p>
      <h1 className="mt-2 font-heading text-xl text-ink">Page not found</h1>
      <p className="mt-2 text-sm text-muted">The address you followed doesn’t match any screen in this system.</p>
      <Button className="mt-5" onClick={() => navigate(home)}>
        Return to My Workspace
      </Button>
    </Card>
  )
}
