import { useState } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, PackageCheck, Printer, Tag, Truck } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Checkbox, Chip, Dialog, Field, PageHeader, Select, StatusChip, Stepper, TextInput, cx, type ChipTone } from '../components/ui'
import { TD, TH, Table } from '../components/DataTable'
import { canPackOrder, LOGISTICS_COORDINATORS, nowTime, orderContact, type IncomingOrder, type Order, type OrderStatus } from '../lib/ops'
import { href, navigate, type Route } from '../lib/router'
import { useStore, type OrderFeedback } from '../lib/store'

const STATUS_TONE: Record<OrderStatus, ChipTone> = { Submitted: 'info', Picked: 'brand', 'Partially picked': 'warn', Packed: 'sand', 'Handed over': 'ok', Cancelled: 'neutral' }
const STEPS = ['Pick Final Products', 'Pack & label', 'Hand over']

export function Fulfillment({ route }: { route: Route }) {
  const id = route.query.get('order')
  const { orders } = useStore()
  if (id) {
    const order = orders.find((o) => o.id === id)
    if (order) return <Wizard key={order.id + order.status} order={order} retry={route.query.get('step') === 'repick'} />
  }
  return <Queue highlight={route.query.get('new')} />
}

/* ---------------- Queue (S-13) ---------------- */

type Filter = 'All' | 'Submitted' | 'Picked' | 'Packed' | 'Handed over'

const SALES_DEMO: IncomingOrder = { customer: 'Peak Mountain Retail', address: '12 Nile St, Cairo', lines: [{ code: 'PRD-2001', ordered: 2 }] }
const REPLACEMENT_DEMO: IncomingOrder = { customer: 'Delta Sports Mart', address: '45 Corniche Rd, Alexandria', replacementRef: 'EXC-2026-104', lines: [{ code: 'PRD-2002', ordered: 1 }] }

function OrderOutage() {
  return <AlertBanner className="mb-5" variant="error" title="Order system unavailable" message="Incoming orders and fulfillment actions are paused. Restore availability in the simulation toolbar to continue." />
}

function IntegrationToolbar({ onSubmitted }: { onSubmitted: () => void }) {
  const { submitIncomingOrder, qtyOf, orderUnavailable, setOrderUnavailable } = useStore()
  const [results, setResults] = useState<OrderFeedback[]>([])
  const [draft, setDraft] = useState<IncomingOrder | null>(null)
  const [canCorrect, setCanCorrect] = useState(false)
  const submit = (incoming: IncomingOrder) => {
    const result = submitIncomingOrder(incoming)
    setCanCorrect(false)
    setResults([result])
    if (result.variant === 'success') onSubmitted()
  }
  const testShortage = () => {
    const line = { code: 'PRD-2003', ordered: Math.max(1, qtyOf('PRD-2003') + 1) }
    const sale = submitIncomingOrder({ ...SALES_DEMO, lines: [line, ...SALES_DEMO.lines] })
    const replacement = submitIncomingOrder({ ...REPLACEMENT_DEMO, replacementRef: 'EXC-2026-105', lines: [line] })
    setResults([sale, replacement])
    setCanCorrect(sale.title === 'Sales order blocked: insufficient stock')
  }
  const scenarios = [
    { label: '+ Sales Order', run: () => submit(SALES_DEMO) },
    { label: '+ Replacement Order', run: () => submit(REPLACEMENT_DEMO) },
    { label: 'Test Alt Flow 1 (Insufficient Stock)', run: testShortage },
    { label: 'Test Alt Flow 2 (Non-Final Product)', run: () => submit({ ...SALES_DEMO, lines: [{ code: 'ING-1001', ordered: 1 }] }) },
    { label: 'Test Alt Flow 3 (Cancel Draft)', run: () => { setCanCorrect(false); setResults([]); setDraft(SALES_DEMO) } },
  ]
  return (
    <details className="group border-b border-thead bg-subtle/50">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-6 py-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
        <span>Simulate Incoming Integration</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-6 pb-4">
        <p className="text-sm text-muted">Run sample Sales and Customer Service events in this browser session. No external system is connected.</p>
        <div className="flex flex-wrap gap-2">
          {scenarios.map(({ label, run }) => (
            <Button key={label} type="button" variant="secondary" className="min-h-11 max-w-full whitespace-normal text-left" onClick={run} disabled={orderUnavailable || !!draft}>{label}</Button>
          ))}
          <Button type="button" variant="secondary" aria-pressed={orderUnavailable} className="min-h-11 max-w-full whitespace-normal text-left" onClick={() => { setOrderUnavailable(!orderUnavailable); setResults([]); setCanCorrect(false) }}>
            {orderUnavailable ? 'Restore system availability' : 'Toggle System Unavailable (Exception Flow 1)'}
          </Button>
        </div>
        {draft && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-3 text-sm">
            <p><strong>Unsaved Sales order draft</strong> · {draft.customer} · {draft.lines[0].code} × {draft.lines[0].ordered}</p>
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => { setDraft(null); setResults([{ variant: 'info', title: 'Draft cancelled', message: 'No order number was assigned and nothing was added to the queue.' }]) }}>Cancel draft</Button>
          </div>
        )}
        {results.map((result) => <AlertBanner key={result.title} {...result} />)}
        {canCorrect && <Button type="button" variant="secondary" className="min-h-11" onClick={() => submit(SALES_DEMO)}>Remove PRD-2003 and submit Sales order</Button>}
      </div>
    </details>
  )
}

function Queue({ highlight }: { highlight: string | null }) {
  const { orders, orderUnavailable } = useStore()
  const [filter, setFilter] = useState<Filter>('All')
  const [labelOrder, setLabelOrder] = useState<Order | null>(null)
  const group = (s: OrderStatus) => (s === 'Partially picked' ? 'Picked' : s)
  const latest = orders.find((o) => o.status === 'Submitted')
  const hl = highlight ?? latest?.id
  const counts = (f: Filter) => (f === 'All' ? orders.length : orders.filter((o) => group(o.status) === f).length)
  const rows = orders.filter((o) => filter === 'All' || group(o.status) === filter)

  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Fulfillment' }, { label: 'Orders queue' }]} title="Orders queue" description="Sales and Customer Service replacement orders, from picking through hand-over to Logistics." />
      {orderUnavailable && <OrderOutage />}
      {latest && (
        <AlertBanner
          className="mb-5"
          variant="info"
          title="New order"
          message={`${latest.id} for ${latest.customer} (${latest.lines.length} Final Products) was submitted by ${latest.replacementRef ? 'Customer Service' : 'Sales'} at ${latest.submittedAt.replace('Today ', '')}.`}
        />
      )}
      <Card className="overflow-hidden">
        <IntegrationToolbar onSubmitted={() => setFilter('Submitted')} />
        <div role="tablist" aria-label="Filter by status" className="flex flex-wrap gap-2 px-6 py-4 border-b border-thead">
          {(['All', 'Submitted', 'Picked', 'Packed', 'Handed over'] as Filter[]).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cx('h-8 px-3.5 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer', filter === f ? 'bg-brand text-white border-brand' : 'bg-white text-ink border-line hover:bg-subtle')}
            >
              {f} ({counts(f)})
            </button>
          ))}
        </div>
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Order</th>
              <th className={TH}>Customer</th>
              <th className={TH}>Origin</th>
              <th className={TH}>Products</th>
              <th className={TH}>Submitted</th>
              <th className={TH}>Status</th>
              <th className={cx(TH, 'pr-6 text-right')}>Action</th>
            </>
          }
        >
          {rows.map((o) => {
            const go = (step: string) => navigate(`/picking?order=${o.id}&step=${step}`)
            return (
              <tr key={o.id} className={cx('transition-colors', o.id === hl && o.status === 'Submitted' ? 'bg-brand-selected' : 'hover:bg-subtle/60')}>
                <td className={cx(TD, 'pl-6 font-semibold tabular-nums', o.id === hl && o.status === 'Submitted' && 'shadow-[inset_3px_0_0_#2A5D34]')}>{o.id}</td>
                <td className={cx(TD, 'font-semibold')}>{o.customer}</td>
                <td className={cx(TD, 'min-w-32')}>{o.replacementRef ? <>Customer Service · Replacement <span className="whitespace-nowrap">(Ref: {o.replacementRef})</span></> : 'Sales Order'}</td>
                <td className={TD}>{o.lines.length} products</td>
                <td className={cx(TD, 'text-muted whitespace-nowrap')}>{o.submittedAt}</td>
                <td className={TD}>
                  <Chip tone={STATUS_TONE[o.status]}>{o.status}</Chip>
                  {o.status === 'Partially picked' && o.shortage && o.shortage.decision !== 'partial' && <p className="mt-1 text-sm text-muted">{o.shortage.decision === 'wait' ? 'Waiting for stock' : 'Awaiting decision'}</p>}
                </td>
                <td className={cx(TD, 'pr-6 text-right')}>
                  <div className="flex items-center justify-end gap-2">
                    {o.status !== 'Cancelled' && <Button size="sm" variant="secondary" icon={Printer} onClick={() => setLabelOrder(o)} disabled={orderUnavailable || (o.status === 'Partially picked' && !canPackOrder(o))}>
                      Print Label
                    </Button>}
                    {o.status === 'Submitted' ? (
                      <Button size="sm" onClick={() => go('pick')} disabled={orderUnavailable}>
                        Start picking
                      </Button>
                    ) : o.status === 'Partially picked' && o.shortage?.decision === 'wait' ? (
                      <Button size="sm" variant="secondary" onClick={() => go('repick')} disabled={orderUnavailable}>
                        Resume picking
                      </Button>
                    ) : canPackOrder(o) ? (
                      <Button size="sm" variant="secondary" onClick={() => go('pack')} disabled={orderUnavailable}>
                        Pack
                      </Button>
                    ) : o.status === 'Packed' ? (
                      <Button size="sm" variant="secondary" onClick={() => go('handover')} disabled={orderUnavailable}>
                        Hand over
                      </Button>
                    ) : (
                      <a href={href(`/picking?order=${o.id}`)} className="text-sm font-semibold text-brand hover:underline underline-offset-4">
                        View
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="px-6 py-10 text-center text-sm text-muted">
                No orders with this status.
              </td>
            </tr>
          )}
        </Table>
      </Card>
      <ShippingLabelDialog key={labelOrder?.id ?? 'closed'} order={labelOrder} onClose={() => setLabelOrder(null)} />
    </>
  )
}

/* ---------------- Wizard (S-14 → S-16) ---------------- */

const DEFAULT_PICK: Record<string, Record<string, string>> = { 'ORD-2026-0731': { 'PRD-2003': '10' } }
const PROBLEMS = ['Not enough on the shelf', 'Damaged on the shelf', 'Wrong item at location', 'Location empty']

function Wizard({ order, retry }: { order: Order; retry: boolean }) {
  const { orderUnavailable } = useStore()
  const waiting = order.status === 'Partially picked' && order.shortage?.decision === 'wait'
  const step = order.status === 'Submitted' || (retry && waiting) ? 1 : order.status === 'Picked' || order.status === 'Partially picked' ? 2 : order.status === 'Packed' ? 3 : 4
  const [labelOpen, setLabelOpen] = useState(false)
  const canPrint = !orderUnavailable && order.status !== 'Cancelled' && (order.status !== 'Partially picked' || canPackOrder(order))
  const unavailable = orderUnavailable && order.status !== 'Cancelled' && order.status !== 'Handed over'
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Fulfillment' }, { label: 'Orders queue', to: '/picking' }, { label: order.id }]}
        title={`${order.id} · ${order.customer}`}
        description={`${order.lines.length} Final Products · deliver to ${order.address}`}
        actions={canPrint ? <Button variant="secondary" icon={Printer} onClick={() => setLabelOpen(true)}>Print Label</Button> : undefined}
      />
      {unavailable ? <><OrderOutage /><Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/picking')}>Back to queue</Button></> : order.status === 'Cancelled' ? (
        <>
          <AlertBanner className="mb-5" variant="info" title="Order cancelled" message={`${orderContact(order)} cancelled ${order.id} after a picking shortage. Nothing was shipped.`} />
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/picking')}>Back to queue</Button>
        </>
      ) : (
        <>
          <Stepper steps={STEPS} current={step} />
          {step === 1 && <PickStep order={order} />}
          {step === 2 && (canPackOrder(order) ? <PackStep order={order} /> : (
            <>
              <AlertBanner className="mb-5" variant="warning" title={waiting ? 'Waiting for stock' : 'Awaiting shortage decision'} message={waiting ? 'Packing is paused. Resume picking when stock is available.' : `${orderContact(order)} must choose how to proceed in Alerts before packing can begin.`} />
              <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/picking')}>Back to queue</Button>
            </>
          ))}
          {step === 3 && <HandoverStep order={order} />}
          {step === 4 && <DoneView order={order} />}
        </>
      )}
      <ShippingLabelDialog key={labelOpen ? order.id : 'closed'} order={labelOpen && canPrint ? order : null} onClose={() => setLabelOpen(false)} />
    </>
  )
}

function pickedQuantityError(value: string, ordered: number) {
  const qty = Number(value)
  if (Number.isFinite(qty) && qty < 0) return 'Quantity cannot be negative (minimum 0).'
  if (!/^\d+$/.test(value.trim()) || !Number.isSafeInteger(qty)) return 'Enter a valid number.'
  return qty > ordered ? `Can’t pick more than ${ordered}.` : null
}

function PickStep({ order }: { order: Order }) {
  const { saveOrder, toast } = useStore()
  const [picked, setPicked] = useState<Record<string, string>>(() => Object.fromEntries(order.lines.map((l) => [l.code, l.picked === undefined ? DEFAULT_PICK[order.id]?.[l.code] ?? String(l.ordered) : String(l.picked)])))
  const [problems, setProblems] = useState<Record<string, string>>(() => Object.fromEntries(order.lines.flatMap((line) => line.problem ? [[line.code, line.problem]] : [])))
  const [dialog, setDialog] = useState<null | { code: string; qty: string; reason: string }>(null)

  const rows = order.lines.map((l) => {
    const s = picked[l.code]
    const q = Number(s)
    const err = pickedQuantityError(s, l.ordered)
    return { ...l, s, q, err, short: !err ? l.ordered - q : 0 }
  })
  const shorts = rows.filter((r) => r.short > 0)
  const hasErr = rows.some((r) => r.err)

  const confirm = () => {
    if (hasErr) return
    const partial = shorts.length > 0
    saveOrder({ ...order, status: partial ? 'Partially picked' : 'Picked', shortage: partial ? { raised: `Today ${nowTime()}` } : undefined, lines: order.lines.map((l) => ({ ...l, picked: Number(picked[l.code]), problem: Number(picked[l.code]) < l.ordered ? problems[l.code] ?? 'Not enough on the shelf' : undefined })) })
    toast({ tone: partial ? 'info' : 'success', title: partial ? `${order.id} partially picked` : `${order.id} picked`, message: partial ? `Shortage sent to ${orderContact(order)} for a decision.` : 'Ready to pack.' })
    if (order.shortage?.decision === 'wait') navigate(`/picking?order=${order.id}`)
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      {shorts.map((r) => (
        <AlertBanner
          key={r.code}
          className="mb-3"
          variant="warning"
          title="Short pick"
          message={`${r.name} (${r.code}): only ${r.q} of ${r.ordered} picked. Confirming will mark the order Partially picked and alert the ${orderContact(order)} for a decision.`}
        />
      ))}
      <Card className="overflow-hidden mt-2">
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Final Product</th>
              <th className={TH}>Item type</th>
              <th className={TH}>Location</th>
              <th className={cx(TH, 'text-right')}>Ordered</th>
              <th className={TH}>Picked</th>
              <th className={cx(TH, 'pr-6')}>Problem</th>
            </>
          }
        >
          {rows.map((r) => {
            const flag = r.short > 0 || !!r.err
            const errorId = `picked-error-${r.code}`
            return (
              <tr key={r.code} className={cx('align-top', flag ? 'bg-warn-bg' : 'hover:bg-subtle/60')}>
                <td className={cx(TD, 'pl-6', flag && 'shadow-[inset_3px_0_0_#B0772D]')}>
                  <span className="block text-xs font-semibold text-muted">{r.code}</span>
                  <span className="block font-semibold text-ink">{r.name}</span>
                </td>
                <td className={cx(TD, 'pt-4')}>
                  <StatusChip status="Final Product" />
                </td>
                <td className={cx(TD, 'pt-[18px] font-semibold tabular-nums')}>{r.location}</td>
                <td className={cx(TD, 'pt-[18px] text-right tabular-nums')}>{r.ordered}</td>
                <td className={TD}>
                  <CellInput aria-label={`Picked quantity for ${r.code}`} aria-describedby={r.err ? errorId : undefined} value={r.s} invalid={!!r.err} onChange={(e) => setPicked((p) => ({ ...p, [r.code]: e.target.value }))} className="w-[68px] text-right" />
                  <p id={errorId} aria-live="polite" className={cx('text-xs font-semibold text-err', r.err && 'mt-1')}>{r.err}</p>
                </td>
                <td className={cx(TD, 'pr-6 pt-3.5')}>
                  {r.short > 0 ? (
                    <button onClick={() => setDialog({ code: r.code, qty: r.s, reason: problems[r.code] ?? PROBLEMS[0] })} className="text-left cursor-pointer group">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-warn">
                        <AlertTriangle size={14} strokeWidth={1.75} /> Unavailable: {r.short} short
                      </span>
                      <span className="block text-xs text-muted group-hover:text-brand group-hover:underline">{problems[r.code] ?? 'Not enough on the shelf'} · change</span>
                    </button>
                  ) : (
                    <Button size="sm" variant="ghost" icon={AlertTriangle} onClick={() => setDialog({ code: r.code, qty: String(Math.max(0, r.ordered - 2)), reason: PROBLEMS[0] })}>
                      Report problem
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </Table>
        <div className="flex justify-between gap-2 px-6 py-4 border-t border-thead bg-subtle/60">
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/picking')}>
            Back to queue
          </Button>
          <Button iconRight={ArrowRight} onClick={confirm} disabled={hasErr}>
            Confirm picking
          </Button>
        </div>
      </Card>

      <Dialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        icon={AlertTriangle}
        title="Report picking problem"
        description={dialog && `${order.lines.find((l) => l.code === dialog.code)?.name} at ${order.lines.find((l) => l.code === dialog.code)?.location}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!dialog) return
                setPicked((p) => ({ ...p, [dialog.code]: dialog.qty || '0' }))
                setProblems((p) => ({ ...p, [dialog.code]: dialog.reason }))
                setDialog(null)
              }}
            >
              Save problem
            </Button>
          </>
        }
      >
        {dialog && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Problem" htmlFor="pp-reason">
              <Select id="pp-reason" value={dialog.reason} onChange={(e) => setDialog({ ...dialog, reason: e.target.value })}>
                {PROBLEMS.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </Select>
            </Field>
            <Field label="Quantity you could pick" htmlFor="pp-qty">
              <TextInput id="pp-qty" inputMode="numeric" value={dialog.qty} onChange={(e) => setDialog({ ...dialog, qty: e.target.value.replace(/[^\d]/g, '') })} />
            </Field>
          </div>
        )}
      </Dialog>
    </>
  )
}

function printLabels(order: Order, count: number) {
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'
  document.body.appendChild(frame)
  const labels = Array.from({ length: count }, (_, i) => `<div class="l"><p class="h">RMO Warehouse &amp; Inventory Operations</p><p class="n">Label ${i + 1} of ${count}</p><p class="o">${order.id}</p><p>${order.customer}</p><p>${order.address}</p><p class="b">${order.id}-${String(i + 1).padStart(2, '0')}</p></div>`).join('')
  frame.contentDocument!.write(`<html><head><title>${order.id} labels</title><style>body{font-family:sans-serif;margin:0}.l{width:100mm;height:70mm;border:1px solid #000;padding:6mm;margin:5mm;box-sizing:border-box;page-break-inside:avoid}.h{font-size:9pt;margin:0 0 4mm}.n{font-size:9pt;margin:0}.o{font-size:20pt;font-weight:bold;margin:2mm 0}.b{font-family:monospace;letter-spacing:2px;margin-top:6mm}p{margin:1mm 0}</style></head><body>${labels}</body></html>`)
  frame.contentDocument!.close()
  setTimeout(() => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    setTimeout(() => frame.remove(), 1000)
  }, 100)
}

function Barcode({ value }: { value: string }) {
  const bars = [...value].flatMap((c) => {
    const n = c.charCodeAt(0)
    return [1 + (n % 3), 1 + ((n >> 2) % 2), 1 + ((n >> 1) % 3), 1]
  })
  let x = 0
  return (
    <svg viewBox={`0 0 ${bars.reduce((a, b) => a + b, 0)} 20`} className="h-9 w-full" preserveAspectRatio="none" aria-hidden>
      {bars.map((w, i) => {
        const r = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w} height={20} fill="#252925" /> : null
        x += w
        return r
      })}
    </svg>
  )
}

function ShippingLabelDialog({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const { toast } = useStore()
  const [packageCount, setPackageCount] = useState(String(order?.packages ?? 1))
  if (!order) return null
  const count = Number(packageCount)
  const countValid = /^\d+$/.test(packageCount) && count > 0 && count <= 20
  const barcodeValue = `${order.id}-${String(countValid ? count : 1).padStart(2, '0')}`

  return (
    <Dialog
      open
      onClose={onClose}
      icon={Printer}
      size="lg"
      title="Shipping label preview"
      description="Review the shipment details before sending the label to the warehouse printer."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            icon={Printer}
            disabled={!countValid}
            onClick={() => {
              printLabels(order, count)
              toast({ tone: 'success', title: `${count} shipping label${count === 1 ? '' : 's'} sent to Zebra Thermal Printer ZT411`, message: `${order.id} · ${order.customer}` })
              onClose()
            }}
          >
            Confirm &amp; Print
          </Button>
        </>
      }
    >
      <div className="grid gap-5 sm:grid-cols-[1fr_180px]">
        <div className="rounded-xl border-2 border-dashed border-line bg-white p-5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted">
            <span>RMO Shipping</span>
            <Truck size={16} strokeWidth={1.75} />
          </div>
          <p className="mt-3 font-heading text-2xl font-semibold text-ink tabular-nums">{order.id}</p>
          <dl className="mt-4 grid gap-3 text-sm">
            <div>
              <dt className="text-xs font-semibold text-muted">Destination / Logistics Route</dt>
              <dd className="mt-0.5 font-semibold text-ink">{order.customer}</dd>
              <dd className="text-muted">{order.address}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Package Count</dt>
              <dd className="mt-0.5 font-semibold text-ink">{countValid ? count : '—'}</dd>
            </div>
          </dl>
          <div className="mt-5 rounded-md border border-line/70 p-2">
            <Barcode value={barcodeValue} />
            <p className="mt-1 text-center font-mono text-[10px] tracking-[0.2em] text-muted">{barcodeValue}</p>
          </div>
        </div>
        <Field label="Package Count" htmlFor="shipping-package-count" error={countValid ? null : 'Enter 1–20.'}>
          <TextInput
            id="shipping-package-count"
            inputMode="numeric"
            value={packageCount}
            invalid={!countValid}
            onChange={(event) => setPackageCount(event.target.value.replace(/[^\d]/g, ''))}
          />
        </Field>
      </div>
    </Dialog>
  )
}

function PackStep({ order }: { order: Order }) {
  const { saveOrder, toast } = useStore()
  const lines = order.lines.filter((l) => (l.picked ?? 0) > 0)
  const [packed, setPacked] = useState<Record<string, boolean>>(() => Object.fromEntries(lines.map((l) => [l.code, true])))
  const [packages, setPackages] = useState('2')
  const [labels, setLabels] = useState<number>(2)
  const [attached, setAttached] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const n = Number(packages)
  const pkgOk = /^\d+$/.test(packages) && n > 0 && n <= 20
  const allPacked = lines.every((l) => packed[l.code])
  const labelsOk = pkgOk && labels === n

  const confirm = () => {
    setAttempted(true)
    if (!allPacked || !labelsOk || !attached) return
    saveOrder({ ...order, status: 'Packed', packages: n, logisticsNotifiedAt: `Today ${nowTime()}` })
    toast({ tone: 'success', title: `${order.id} packed`, message: 'Logistics has been notified for collection.' })
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      {attempted && (!allPacked || !labelsOk || !attached) && (
        <AlertBanner
          className="mb-5"
          variant="error"
          title="Packing not complete"
          message={[!allPacked && 'tick every Final Product as packed', !labelsOk && `create labels for all ${pkgOk ? n : ''} packages`, !attached && 'confirm the labels are attached'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()) + '.'}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Packing checklist" />
          <Table
            head={
              <>
                <th className={cx(TH, 'pl-6')}>Final Product</th>
                <th className={cx(TH, 'text-right')}>Picked</th>
                <th className={cx(TH, 'pr-6')}>Packed</th>
              </>
            }
          >
            {lines.map((l) => (
              <tr key={l.code} className={attempted && !packed[l.code] ? 'bg-warn-bg' : ''}>
                <td className={cx(TD, 'pl-6')}>
                  <span className="font-semibold text-muted mr-2 tabular-nums">{l.code}</span>
                  <span className="font-semibold">{l.name}</span>
                </td>
                <td className={cx(TD, 'text-right tabular-nums font-semibold')}>
                  {l.picked}
                  {(l.picked ?? 0) < l.ordered && <span className="block text-xs font-normal text-warn">of {l.ordered} ordered</span>}
                </td>
                <td className={cx(TD, 'pr-6')}>
                  <Checkbox label="Packed" checked={!!packed[l.code]} onChange={(v) => setPacked((p) => ({ ...p, [l.code]: v }))} />
                </td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card>
          <CardHeader title="Packages & shipping labels" />
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-[160px]">
                <Field label="Number of packages" htmlFor="pk-n" error={!pkgOk ? 'Enter 1–20.' : null}>
                  <TextInput id="pk-n" inputMode="numeric" value={packages} invalid={!pkgOk} onChange={(e) => setPackages(e.target.value.replace(/[^\d]/g, ''))} />
                </Field>
              </div>
              <Button variant="secondary" icon={Tag} disabled={!pkgOk} onClick={() => setLabels(n)}>
                Create labels
              </Button>
              <Button
                variant="secondary"
                icon={Printer}
                disabled={!labels}
                onClick={() => {
                  toast({
                    tone: 'success',
                    title: `${labels} shipping label${labels === 1 ? '' : 's'} sent to Zebra Thermal Printer ZT411`,
                    message: `${order.id} · ${order.customer}`,
                  })
                  printLabels(order, labels)
                }}
              >
                Print labels
              </Button>
            </div>
            {pkgOk && labels !== n && <p className="text-xs font-semibold text-warn">Package count changed — create labels again for {n} packages.</p>}
            <div className="grid gap-3 sm:grid-cols-2 max-h-[380px] overflow-auto pr-1">
              {Array.from({ length: labels }, (_, i) => (
                <div key={i} className="rounded-lg border-2 border-dashed border-line bg-white p-4">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <span>Label {i + 1} of {labels}</span>
                    <Truck size={14} strokeWidth={1.75} />
                  </div>
                  <p className="mt-2 font-heading font-semibold text-lg text-ink tabular-nums">{order.id}</p>
                  <p className="text-sm font-semibold text-ink">{order.customer}</p>
                  <p className="text-[13px] text-muted">{order.address}</p>
                  <div className="mt-3">
                    <Barcode value={`${order.id}-${i + 1}`} />
                    <p className="mt-1 text-center font-mono text-[10px] tracking-[0.2em] text-muted">
                      {order.id}-{String(i + 1).padStart(2, '0')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Checkbox label="All labels are attached to the packages" checked={attached} onChange={setAttached} />
          <Button icon={PackageCheck} onClick={confirm}>
            Confirm packed &amp; notify Logistics
          </Button>
        </div>
      </Card>
    </>
  )
}

function HandoverStep({ order }: { order: Order }) {
  const { saveOrder, qtyOf, adjustStock, toast } = useStore()
  const [coordinator, setCoordinator] = useState(LOGISTICS_COORDINATORS[0])
  const [at, setAt] = useState('2026-10-28T14:30')
  const shipped = order.lines.filter((l) => (l.picked ?? 0) > 0)

  const record = () => {
    if (!at) return
    const d = new Date(at)
    const label = d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    const deltas: Record<string, number> = {}
    for (const l of shipped) deltas[l.code] = -(l.picked ?? 0)
    adjustStock(deltas)
    saveOrder({ ...order, status: 'Handed over', handover: { coordinator, at: label }, handedOverOn: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) })
    toast({ tone: 'success', title: `${order.id} handed over`, message: `Collected by ${coordinator}` })
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line/70 bg-white px-5 py-3 text-sm">
        <span className="inline-flex items-center gap-2">
          <span className="text-muted">Status:</span> <Chip tone="sand">Packed</Chip>
        </span>
        <span className="text-line">·</span>
        <span>
          <span className="text-muted">Packages:</span> <span className="font-semibold">{order.packages}</span>
        </span>
        <span className="text-line">·</span>
        <span>
          <span className="text-muted">Logistics notified:</span> <span className="font-semibold">{order.logisticsNotifiedAt}</span>
        </span>
      </div>
      <Card>
        <CardHeader title="Hand over to Logistics" />
        <div className="grid gap-4 p-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Field label="Logistics Coordinator" htmlFor="ho-coord">
            <Select id="ho-coord" value={coordinator} onChange={(e) => setCoordinator(e.target.value)}>
              {LOGISTICS_COORDINATORS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Handover date and time" htmlFor="ho-at" error={!at ? 'Required.' : null}>
            <TextInput id="ho-at" type="datetime-local" value={at} invalid={!at} onChange={(e) => setAt(e.target.value)} />
          </Field>
          <Button icon={CheckCircle2} onClick={record} disabled={!at}>
            Record handover
          </Button>
        </div>
      </Card>
      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Stock deduction preview" description="Shipped quantities are deducted from Final Product stock when the handover is recorded." />
        <StockTable rows={shipped.map((l) => ({ code: l.code, name: l.name, shipped: l.picked ?? 0, before: qtyOf(l.code) }))} />
      </Card>
    </>
  )
}

function StockTable({ rows }: { rows: { code: string; name: string; shipped: number; before: number }[] }) {
  return (
    <Table
      head={
        <>
          <th className={cx(TH, 'pl-6')}>Final Product</th>
          <th className={cx(TH, 'text-right')}>Shipped</th>
          <th className={cx(TH, 'text-right')}>Stock before</th>
          <th className={cx(TH, 'pr-6 text-right')}>Stock after</th>
        </>
      }
    >
      {rows.map((r) => (
        <tr key={r.code}>
          <td className={cx(TD, 'pl-6')}>
            <span className="font-semibold text-muted mr-2 tabular-nums">{r.code}</span>
            <span className="font-semibold">{r.name}</span>
          </td>
          <td className={cx(TD, 'text-right tabular-nums font-semibold text-err')}>{r.shipped}</td>
          <td className={cx(TD, 'text-right tabular-nums')}>{r.before}</td>
          <td className={cx(TD, 'pr-6 text-right tabular-nums font-heading font-semibold')}>{r.before - r.shipped}</td>
        </tr>
      ))}
    </Table>
  )
}

function DoneView({ order }: { order: Order }) {
  return (
    <>
      <AlertBanner
        className="mb-5"
        variant="success"
        title="Handed over"
        message={`${order.id} for ${order.customer} was handed over to ${order.handover?.coordinator ?? 'Logistics'} on ${order.handover?.at ?? order.handedOverOn}. ${order.packages ?? ''} package${order.packages === 1 ? '' : 's'}; shipped quantities were deducted from Final Product stock.`}
      />
      <Card className="overflow-hidden">
        <CardHeader title="Shipped Final Products" />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Final Product</th>
              <th className={cx(TH, 'text-right')}>Ordered</th>
              <th className={cx(TH, 'text-right')}>Shipped</th>
              <th className={cx(TH, 'pr-6')}>Note</th>
            </>
          }
        >
          {order.lines.map((l) => (
            <tr key={l.code}>
              <td className={cx(TD, 'pl-6')}>
                <span className="font-semibold text-muted mr-2 tabular-nums">{l.code}</span>
                <span className="font-semibold">{l.name}</span>
              </td>
              <td className={cx(TD, 'text-right tabular-nums')}>{l.ordered}</td>
              <td className={cx(TD, 'text-right tabular-nums font-semibold')}>{l.picked ?? l.ordered}</td>
              <td className={cx(TD, 'pr-6 text-[13px]', (l.picked ?? l.ordered) < l.ordered ? 'text-warn font-semibold' : 'text-muted')}>
                {(l.picked ?? l.ordered) < l.ordered ? `${l.ordered - (l.picked ?? 0)} short · ${l.problem ?? 'Not enough on the shelf'}` : l.returned ? `${l.returned} returned later` : '—'}
              </td>
            </tr>
          ))}
        </Table>
        <div className="flex justify-end px-6 py-4 border-t border-thead bg-subtle/60">
          <Button icon={ArrowLeft} variant="secondary" onClick={() => navigate('/picking')}>
            Back to queue
          </Button>
        </div>
      </Card>
    </>
  )
}
