import { useEffect, useRef, useState, type RefObject } from 'react'
import { ArrowLeft, Bell, Check, X } from 'lucide-react'
import { Button, Card, CardHeader, Dialog, PageHeader, StatusChip, cx, type ChipStatus } from '../components/ui'
import { TD, TH, Table } from '../components/DataTable'
import { navigate, type Route } from '../lib/router'
import { defaultRouteFor, type Role } from '../lib/roles'
import { isLow, replenishmentItems } from '../lib/inventory'
import { orderContact, type ShortageDecision } from '../lib/ops'
import { useStore, type ReplenishmentRequest } from '../lib/store'
import { RequestDetails } from './Replenishment'

type AlertRow = {
  id: string
  type: ChipStatus
  itemType: ChipStatus
  details: string
  raised: string
  action: string
  to?: string
  readOnly?: boolean
  typeLabel?: string
  requests?: ReplenishmentRequest[]
  shortage?: { orderId: string; hasPickedItems: boolean }
}

const EXPIRY: AlertRow = { id: 'expiry', type: 'Near expiry', itemType: 'Raw Material', details: 'Neoprene 3mm Roll (ING-1003) · lot ROLL-NP-07 at C-01-1 expires in 23 days. Use this lot first.', raised: 'Today 07:00', action: 'View stock', to: '/inventory?type=raw&q=ING-1003' }
const DELIVERY: AlertRow = { id: 'delivery', type: 'Delivery difference', itemType: 'Raw Material', details: 'PO-2026-0418 from supplier Apex Performance Textiles: Elastic Band (ING-1002) is 4 short; 25 rolls rejected.', raised: 'Today 09:14', action: 'View details' }
const SUBTITLES: Partial<Record<Role, string>> = {
  'Warehouse Manager': 'Warehouse stock, expiry, receiving, and stocktaking alerts requiring manager oversight.',
  'Manufacturing Representative': 'Production requests and stock alerts routed to Manufacturing.',
  'Procurement Officer': 'Purchase replenishment requests and supplier delivery discrepancies routed to Procurement.',
  'Warehouse Worker': 'Active floor tasks, FEFO lot handling, and assigned stock counts.',
  'Finance Officer': 'Financial reconciliation, receiving discrepancies, and audit variance alerts.',
  'Sales Representative': 'Picking shortages that need a decision before Sales orders can ship.',
  'Customer Service Agent': 'Replacement stock referrals and picking shortages that need a decision.',
}

const SAMPLE_STOCK_ALERT_TIMES = new Map([
  ['ING-1002', 'Today 10:02'],
  ['PRD-2003', 'Today 09:30'],
  ['ING-1003', 'Today 08:40'],
])

export function useAlertRows() {
  const { requests, activeRole, notifications, qtyOf, products, stocktake, orders } = useStore()
  const manager = activeRole === 'Warehouse Manager'
  const worker = activeRole === 'Warehouse Worker'
  const manufacturing = activeRole === 'Manufacturing Representative'
  const procurement = activeRole === 'Procurement Officer'
  const roleKey = worker ? 'worker' : manager ? 'manager' : null
  const expiryAlerts: AlertRow[] = roleKey
    ? notifications
        .filter((notification) => notification.id.startsWith(`expiry-${roleKey}-`))
        .map((notification) => ({
          id: notification.id,
          type: notification.tone === 'error' ? 'Expired' : 'Near expiry',
          itemType: 'Raw Material',
          details: notification.body,
          raised: notification.time,
          action: worker ? 'Inspect receipt' : 'View details',
          to: worker ? '/inspection' : undefined,
        }))
    : []
  const count: AlertRow = {
    id: 'stocktaking', type: 'Stocktaking', itemType: 'Both types',
    details: stocktake.id === 'ST-2026-014' ? `Count ${stocktake.id} submitted with 2 differences` : `Count ${stocktake.id} · ${stocktake.status}`,
    raised: stocktake.submittedAt ?? 'Today 15:20', action: 'Review differences', to: '/stocktaking?view=review',
  }
  if (worker) {
    const zone = stocktake.zone && stocktake.zone !== 'all' ? `Zone ${stocktake.zone}` : 'Zones A–D'
    return [
      ...orders.filter((order) => order.integrated && order.status === 'Submitted').map<AlertRow>((order) => ({
        id: `incoming-${order.id}`, type: 'Pending', typeLabel: 'New order', itemType: 'Final Product',
        details: `${order.id} · ${order.customer} · ${order.replacementRef ? `Replacement (${order.replacementRef})` : 'Sales Order'} is ready for picking.`,
        raised: order.submittedAt, action: 'Start picking', to: `/picking?order=${order.id}&step=pick`,
      })),
      ...expiryAlerts,
      { ...EXPIRY, details: 'Neoprene 3mm Roll (ING-1003) · lot ROLL-NP-07 at C-01-1: pick/issue this lot first.', action: 'Issue items', to: '/issue' },
      ...(stocktake.status === 'Counting' ? [{ ...count, details: `Active count ${stocktake.id} assigned for ${zone}.`, action: 'Open stocktaking', to: '/stocktaking' }] : []),
    ]
  }
  if (activeRole === 'Finance Officer') return [
    { ...DELIVERY, details: 'PO-2026-0418: 4 short, 25 rejected (Three-Way Match discrepancy).', action: 'Review 3-Way Match', to: '/workspace?section=slips' },
    { ...count, details: 'Count ST-2026-014 variances ready for financial audit review.', action: 'View audit summary', to: '/workspace?section=audit' },
  ]
  if (activeRole === 'Sales Representative' || activeRole === 'Customer Service Agent') {
    const shortages = orders.flatMap<AlertRow>((order) => {
      if (order.status !== 'Partially picked' || orderContact(order) !== activeRole || !order.shortage || order.shortage.decision) return []
      const shortages = order.lines.filter((line) => (line.picked ?? 0) < line.ordered).map((line) => `${line.code}: ${line.picked ?? 0} of ${line.ordered} picked`)
      return [{
        id: `pick-shortage-${order.id}`, type: 'Pending', typeLabel: 'Picking shortage', itemType: 'Final Product',
        details: `${order.id} · ${order.customer}. ${shortages.join('; ')}.`,
        raised: order.shortage.raised, action: 'Review shortage',
        shortage: { orderId: order.id, hasPickedItems: order.lines.some((line) => (line.picked ?? 0) > 0) },
      }]
    })
    const referrals = activeRole === 'Customer Service Agent' ? notifications.filter((entry) => entry.id.startsWith('order-referral-')).map<AlertRow>((entry) => ({
      id: entry.id, type: 'Pending', typeLabel: 'Replacement shortage', itemType: 'Final Product',
      details: entry.body, raised: entry.time, action: 'View details', readOnly: true,
    })) : []
    return [...shortages, ...referrals]
  }
  if (!manager && !manufacturing && !procurement) return []
  const stockItems = replenishmentItems(qtyOf, products)
  const ordered = [
    ...stockItems.filter((item) => !SAMPLE_STOCK_ALERT_TIMES.has(item.code)),
    ...[...SAMPLE_STOCK_ALERT_TIMES.keys()].flatMap((code) => stockItems.filter((item) => item.code === code)),
  ]
  const stockAlerts = ordered.flatMap<AlertRow>((item) => {
    const routed = requests
      .filter((request) => request.code === item.code && request.status === 'Pending Review' && (manager || activeRole === request.recipient))
      .sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt))
    if (!manager && item.recipient !== activeRole && !routed.length) return []
    const out = item.qty === 0
    const low = isLow(item)
    if (!out && !low && !routed.length) return []
    const manufactured = item.source === 'Manufactured'
    return [{
      id: `low-${item.code.toLowerCase()}`,
      type: out || low ? 'Low stock' : 'Pending',
      typeLabel: out ? 'Out of stock' : low ? undefined : 'Replenishment request',
      itemType: item.type,
      details: `${item.name} (${item.code}${manufactured ? ' · Manufactured' : procurement ? ` · ${item.type === 'Raw Material' ? 'Raw Material' : 'Purchased'}` : ''}): ${item.qty} ${item.unit} left${out ? ' (Out of stock)' : ''}, reorder level ${item.reorder}`,
      raised: SAMPLE_STOCK_ALERT_TIMES.get(item.code) ?? 'Live stock',
      action: manager ? routed.length ? 'View request' : 'Request replenishment' : manufacturing ? 'View production request' : 'View purchase request',
      to: manager
        ? !routed.length ? `/replenishment?item=${item.code}` : undefined
        : `/inventory?type=${manufacturing ? 'final' : 'raw'}&highlight=${encodeURIComponent(item.code)}`,
      requests: routed,
    }]
  })
  if (manufacturing) return stockAlerts
  if (procurement) return [...stockAlerts, { ...DELIVERY, details: `${DELIVERY.details} Supplier follow-up required.`, readOnly: true }]
  return [...expiryAlerts, ...stockAlerts, EXPIRY, DELIVERY, count]
}

function alertDestination(row: AlertRow, requestId = row.requests?.[0]?.id) {
  if (!row.to) return undefined
  return requestId ? `${row.to}&request=${encodeURIComponent(requestId)}` : row.to
}

function EarlierRequests({ count }: { count: number }) {
  return count > 0 ? <span className="block text-sm">+{count} earlier pending {count === 1 ? 'request' : 'requests'}</span> : null
}

const SHORTAGE_ACTIONS: { label: string; decision: ShortageDecision }[] = [
  { label: 'Wait for stock', decision: 'wait' },
  { label: 'Send partial order', decision: 'partial' },
  { label: 'Cancel order', decision: 'cancel' },
]

function ShortageActions({ shortage }: { shortage: NonNullable<AlertRow['shortage']> }) {
  const { orderUnavailable, decideOrderShortage, toast } = useStore()
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {SHORTAGE_ACTIONS.map(({ label, decision }) => (
        <Button key={decision} type="button" variant={decision === 'cancel' ? 'danger-outline' : 'secondary'} className="min-h-11" disabled={orderUnavailable || (decision === 'partial' && !shortage.hasPickedItems)}
          onClick={(event) => {
            event.currentTarget.closest('table')?.querySelector('th')?.focus({ preventScroll: true })
            decideOrderShortage(shortage.orderId, decision)
            toast({ tone: 'success', title: `${shortage.orderId} · ${decision === 'wait' ? 'Waiting for stock' : decision === 'partial' ? 'Partial shipment approved' : 'Cancelled'}` })
          }}>
          {label}
        </Button>
      ))}
      {(orderUnavailable || !shortage.hasPickedItems) && <p className="w-full text-sm text-muted">{orderUnavailable ? 'Order system unavailable.' : 'No items were picked to send.'}</p>}
    </div>
  )
}

function AlertsTable({ rows, highlight, onShow, overlay = false }: {
  rows: AlertRow[]
  highlight?: string | null
  onShow: (row: AlertRow, source: HTMLButtonElement, requestId?: string) => void
  overlay?: boolean
}) {
  return (
    <Table
      className={overlay ? 'overflow-visible! bg-white' : undefined}
      head={
        <>
          <th className={cx(TH, 'pl-6 focus-visible:outline-2 focus-visible:outline-brand')} tabIndex={-1}>Alert type</th>
          <th className={TH}>Item type</th>
          <th className={TH}>Details</th>
          <th className={TH}>Raised</th>
          <th className={cx(TH, 'pr-6 text-right')}>Action</th>
        </>
      }
    >
      {rows.map((row) => {
        const latest = row.requests?.[0]
        return (
          <tr key={row.id} className={cx('transition-colors', highlight === row.id ? 'bg-brand-selected' : 'hover:bg-subtle/60')}>
            <td className={cx(TD, 'pl-6')}><StatusChip status={row.type} label={row.typeLabel} /></td>
            <td className={TD}><StatusChip status={row.itemType} /></td>
            <td className={cx(TD, 'text-ink min-w-[300px] max-w-[440px] leading-snug', overlay && 'break-words')}>
              {row.details}
              {latest && (
                <div>
                  <button type="button" onClick={(event) => onShow(row, event.currentTarget, latest.id)} className="min-h-11 cursor-pointer rounded-sm text-left font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand">
                    {latest.id} · {latest.status}
                  </button>
                  {overlay ? <span className="block">Requested quantity: {latest.qty} {latest.unit}</span> : <RequestDetails request={latest} />}
                  <EarlierRequests count={(row.requests?.length ?? 0) - 1} />
                </div>
              )}
            </td>
            <td className={cx(TD, 'whitespace-nowrap text-muted tabular-nums')}>{row.raised}</td>
            <td className={cx(TD, 'pr-6 text-right')}>
              {row.shortage ? <ShortageActions shortage={row.shortage} /> : row.readOnly ? <span className="text-xs text-muted">Read only</span> : (
                <Button type="button" size="sm" variant="secondary" className={overlay ? 'min-h-11 text-sm' : undefined} onClick={(event) => onShow(row, event.currentTarget)}>
                  {row.action}
                </Button>
              )}
            </td>
          </tr>
        )
      })}
      {!rows.length && <tr><td colSpan={5} className="px-6 py-8 text-center text-sm text-muted">No open alerts for this role.</td></tr>}
    </Table>
  )
}

export function AlertDrawer({ rows, onClose, trigger }: { rows: AlertRow[]; onClose: () => void; trigger: RefObject<HTMLButtonElement | null> }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const lastAction = useRef<HTMLButtonElement>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = rows.find((row) => row.id === selectedId)
  const request = selected?.requests?.[0]

  useEffect(() => {
    const panel = dialog.current
    const opener = trigger.current
    panel?.showModal()
    closeButton.current?.focus()
    return () => {
      panel?.close()
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [trigger])

  useEffect(() => {
    window.addEventListener('hashchange', onClose)
    return () => window.removeEventListener('hashchange', onClose)
  }, [onClose])

  useEffect(() => {
    if (selected) backButton.current?.focus()
    else lastAction.current?.focus({ preventScroll: true })
  }, [selected?.id])

  const go = (to: string) => {
    onClose()
    navigate(to)
  }

  return (
    <dialog
      ref={dialog}
      id="header-alerts-drawer"
      aria-labelledby="header-alerts-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="fixed inset-0 m-auto h-fit max-h-[82dvh] w-[calc(100%_-_2rem)] max-w-[960px] flex-col overflow-hidden rounded-xl border border-line/70 bg-white p-0 text-ink shadow-2xl open:flex backdrop:bg-brand-deep/40 sm:w-[85vw] lg:w-[calc((100vw_-_var(--alerts-content-offset))_*_0.85)]"
    >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-thead px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-tint text-brand"><Bell size={19} aria-hidden="true" /></span>
            <div>
              <h2 id="header-alerts-title" className="font-heading text-lg font-semibold">Alerts ({rows.length})</h2>
              <p className="text-sm text-muted">Open alerts for your active role.</p>
            </div>
          </div>
          <button ref={closeButton} type="button" aria-label="Close alerts" onClick={onClose} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand">
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div hidden={!!selected} role="region" aria-label="Open alerts table" tabIndex={0} className="min-h-0 flex-auto overflow-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand motion-safe:scroll-smooth">
          <AlertsTable rows={rows} overlay onShow={(row, source, requestId) => {
            const to = alertDestination(row, requestId)
            if (to) go(to)
            else {
              lastAction.current = source
              setSelectedId(row.id)
            }
          }} />
        </div>

        {selected && (
          <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain p-4 motion-safe:scroll-smooth sm:p-5">
            <button ref={backButton} type="button" onClick={() => setSelectedId(null)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand">
              <ArrowLeft size={16} aria-hidden="true" /> Back to alerts
            </button>
            <div className="mt-3 space-y-3 rounded-lg border border-line/70 p-4 text-sm">
              <StatusChip status={selected.type} label={selected.typeLabel} />
              <h3 className="font-heading text-base font-semibold">{request ? `${request.id} · ${request.status}` : selected.action}</h3>
              <p className="break-words">{selected.details}</p>
              {request && <><p className="font-semibold">{request.recipient}</p><RequestDetails request={request} /></>}
            </div>
          </div>
        )}

        <footer className="flex shrink-0 justify-end border-t border-thead px-4 py-3 sm:px-5">
          <Button type="button" variant="secondary" className="min-h-11" onClick={() => go('/alerts')}>Open full Alerts view</Button>
        </footer>
    </dialog>
  )
}

export function Alerts({ route }: { route: Route }) {
  const { activeRole } = useStore()
  const rows = useAlertRows()
  const highlight = route.query.get('highlight')
  const [selection, setSelection] = useState<{ rowId: string; requestId?: string; role: Role | null } | null>(null)
  const selectedRow = selection && selection.role === activeRole ? rows.find((row) => row.id === selection.rowId) : undefined
  const selectedRequest = selectedRow?.requests?.find((request) => request.id === selection?.requestId)
  const show = (row: AlertRow, requestId = row.requests?.[0]?.id) => {
    const to = alertDestination(row, requestId)
    if (to) {
      navigate(to)
      return
    }
    setSelection({ rowId: row.id, requestId, role: activeRole })
  }
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Home', to: activeRole ? defaultRouteFor(activeRole) : '/workspace' }, { label: 'Alerts' }]}
        title="Alerts"
        description={(activeRole && SUBTITLES[activeRole]) || 'Alerts assigned to your role.'}
      />
      <Card className="overflow-hidden">
        <CardHeader title={`Open alerts (${rows.length})`} description="Alerts assigned to your active role." />
        <AlertsTable rows={rows} highlight={highlight} onShow={(row, _source, requestId) => show(row, requestId)} />
      </Card>
      {selectedRow && <AlertDetail row={selectedRow} request={selectedRequest} onClose={() => setSelection(null)} />}
    </>
  )
}

function AlertDetail({ row, request, onClose }: { row: AlertRow; request?: ReplenishmentRequest; onClose: () => void }) {
  const content = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement
    const dialog = content.current?.closest<HTMLElement>('[role="dialog"]')
    const buttons = Array.from(dialog?.querySelectorAll<HTMLButtonElement>('button') ?? [])
    const first = buttons[0]
    const last = buttons.at(-1)
    first?.focus()
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    dialog?.addEventListener('keydown', trap)
    return () => {
      dialog?.removeEventListener('keydown', trap)
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  return (
    <Dialog open onClose={onClose} title={request ? `${request.id} · ${request.status}` : row.action} description={row.details} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <div ref={content} className="max-h-[50vh] overflow-y-auto text-sm">
        {request && <><span className="inline-flex items-center gap-1.5 font-semibold text-ok"><Check size={14} /> {request.recipient}</span><RequestDetails request={request} /></>}
      </div>
    </Dialog>
  )
}
