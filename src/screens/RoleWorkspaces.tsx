import { useEffect, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight, ClipboardCheck, FileSearch, FileText, Layers, ReceiptText, Send, ShieldAlert } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, Chip, Dialog, Field, PageHeader, Select, TextInput, cx, type ChipTone } from '../components/ui'
import { TD, TH, Table } from '../components/DataTable'
import { UNIT_COST, type ClaimStatus, type ClaimType } from '../lib/ops'
import { bomStatusOf, fmtRev } from '../lib/catalog'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'

function KpiTile({ icon: I, value, label, tone, onClick }: { icon: LucideIcon; value: string; label: string; tone: 'warn' | 'err' | 'brand' | 'ok'; onClick: () => void }) {
  const t = { warn: 'bg-warn-bg text-warn-line', err: 'bg-err-bg text-err', brand: 'bg-brand-selected text-brand', ok: 'bg-ok-bg text-ok' }[tone]
  return (
    <button onClick={onClick} className="group text-left flex flex-col bg-white rounded-xl border border-line/70 p-5 hover:border-brand/50 hover:shadow-md transition-[box-shadow,border-color] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand">
      <div className="flex items-start justify-between gap-3">
        <span className="font-heading font-semibold text-[32px] leading-none text-ink tabular-nums">{value}</span>
        <span className={cx('grid place-items-center size-9 rounded-lg shrink-0', t)}>
          <I size={18} strokeWidth={1.75} />
        </span>
      </div>
      <span className="mt-2 text-[15px] font-semibold text-ink">{label}</span>
      <span className="mt-auto pt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-brand group-hover:underline underline-offset-4">
        View <ArrowRight size={14} strokeWidth={1.75} />
      </span>
    </button>
  )
}

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/* ---------------- Finance (S-26) ---------------- */

type Slip = {
  id: string
  ref: string
  source: string
  date: string
  doc: string
  invoiceStatus: string
  delivery: { label: string; tone: ChipTone }
  received: string
  issue: string
  match: { label: string; tone: ChipTone }
  receipt: string
  lines: { item: string; ordered: string; received: string; accepted: string; rejected: string; invoice: string }[]
}

const SLIPS: Slip[] = [
  {
    id: 'SLIP-2026-0087', ref: 'PO-2026-0418', source: 'Supplier PO · Apex Performance Textiles', date: '28 Oct 2026', doc: 'INV-APT-4418.pdf', invoiceStatus: 'Hold — Discrepancy credit note requested', delivery: { label: 'Partially Received', tone: 'warn' }, received: '131 / 160 units', issue: '4 short · 25 damaged', match: { label: 'Hold Payment · Discrepancy', tone: 'warn' }, receipt: 'REC-2026-0087',
    lines: [
      { item: 'ING-1001 Nylon Spandex Fabric', ordered: '100 m', received: '100 m', accepted: '95 m', rejected: '5 m damaged', invoice: 'Billed 100 m (5 m credit needed)' },
      { item: 'ING-1002 Chlorine-Resistant Elastic Band', ordered: '40 rolls', received: '36 rolls', accepted: '36 rolls', rejected: '4 short', invoice: 'Billed 40 rolls (4 rolls short)' },
      { item: 'ING-1003 Neoprene 3mm Roll', ordered: '20 rolls', received: '20 rolls', accepted: '0 rolls', rejected: '20 damaged', invoice: 'Hold — 20 rolls rejected' },
    ],
  },
  {
    id: 'SLIP-2026-0092', ref: 'PO-2026-0510', source: 'Supplier PO · Alpine Gear Gearworks', date: '28 Oct 2026', doc: 'INV-AG-9941.pdf', invoiceStatus: 'Pending 3-Way Match Approval (59 pairs payable)', delivery: { label: 'Fully Received', tone: 'ok' }, received: '59 / 60 pairs', issue: '1 damaged', match: { label: 'Three-Way Match Sent', tone: 'info' }, receipt: 'REC-2026-0092',
    lines: [{ item: 'PRD-2002 Pro Swim Goggles', ordered: '60 pairs', received: '60 pairs', accepted: '59 pairs', rejected: '1 damaged', invoice: 'INV-AG-9941 · 59 pairs matched' }],
  },
  {
    id: 'SLIP-2026-0093', ref: 'BATCH-2026-089', source: 'Manufacturing Dept · In-house', date: '28 Oct 2026', doc: 'QC-PASS-2026-089.pdf', invoiceStatus: 'Internal production transfer verified (no external invoice)', delivery: { label: 'Pass (QC Verified)', tone: 'ok' }, received: '48 / 50 pcs', issue: '2 rejected', match: { label: 'Internal Transfer Verified', tone: 'ok' }, receipt: 'REC-2026-0092',
    lines: [{ item: 'PRD-2001 RMO Thermal Ski Jacket', ordered: '50 pcs (declared)', received: '50 pcs', accepted: '48 pcs', rejected: '2 damaged', invoice: 'QC-PASS-2026-089 · 48 pcs capitalized' }],
  },
]

const AUDIT = [
  { code: 'ING-1001', name: 'Nylon Spandex Fabric', recorded: '115 m', physical: '113 m', diff: '-2 m (shortage)', impact: -29, note: 'Inventory shrinkage' },
  { code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', recorded: '78 pcs', physical: '79 pcs', diff: '+1 pc (overage)', impact: 85, note: 'Surplus adjustment' },
]

const money = (n: number) => `${n < 0 ? '-' : n > 0 ? '+' : ''}$${Math.abs(n).toFixed(2)}`
const unitShort = (u: string) => (u === 'meter' ? 'm' : u)

export function FinanceHome({ section }: { section?: string | null }) {
  const { products, rawMaterials, stocktake } = useStore()
  const [slip, setSlip] = useState<Slip | null>(null)
  const boms = products.filter((p) => p.source === 'Manufactured' && bomStatusOf(p) === 'Defined' && p.bom?.length && p.bomRev != null)
  const reconciled = stocktake.status === 'Approved'
  useEffect(() => {
    if (section === 'slips' || section === 'audit') document.getElementById(`fin-${section}`)?.scrollIntoView({ block: 'start' })
  }, [section])

  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Home' }]} title="Finance overview" description="Receiving slips awaiting Three-Way Match, Standard BOM material costs, and stocktaking reconciliation." />
      <AlertBanner
        className="mb-6"
        variant="info"
        title="Read-only access"
        message="As a Finance Officer, you have read-only access to electronic receiving slips, active Standard BOM ratios, current inventory levels, and audit discrepancy reports. Direct stock modification is disabled."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-8">
        <KpiTile icon={ReceiptText} value="2" label="Receiving slips pending 3-Way Match" tone="warn" onClick={() => scrollTo('fin-slips')} />
        <KpiTile icon={ShieldAlert} value="1" label="Damage / Discrepancy report (Hold invoice payment)" tone="err" onClick={() => scrollTo('fin-slips')} />
        <KpiTile icon={Layers} value={String(boms.length)} label="Active Standard BOM configurations" tone="brand" onClick={() => scrollTo('fin-bom')} />
        <KpiTile icon={ClipboardCheck} value="1" label="Reconciled stocktaking audit" tone="ok" onClick={() => scrollTo('fin-audit')} />
      </div>

      <Card className="overflow-hidden">
        <div id="fin-slips" className="scroll-mt-24" />
        <CardHeader title="Electronic receiving slips & Three-Way Match" description="Purchase order, receiving slip and supplier invoice must match before payment is authorized." />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Slip</th>
              <th className={TH}>PO / Batch</th>
              <th className={TH}>Source</th>
              <th className={TH}>Date</th>
              <th className={TH}>Delivery</th>
              <th className={cx(TH, 'text-right')}>Accepted</th>
              <th className={TH}>Discrepancy</th>
              <th className={TH}>Match status</th>
              <th className={cx(TH, 'pr-6 text-right')}>Action</th>
            </>
          }
        >
          {SLIPS.map((s) => (
            <tr key={s.id} className="hover:bg-subtle/60">
              <td className={cx(TD, 'pl-6 font-semibold tabular-nums whitespace-nowrap')}>{s.id}</td>
              <td className={cx(TD, 'tabular-nums whitespace-nowrap')}>{s.ref}</td>
              <td className={cx(TD, 'text-[13px] min-w-[180px]')}>{s.source}</td>
              <td className={cx(TD, 'whitespace-nowrap text-muted')}>{s.date}</td>
              <td className={TD}>
                <Chip tone={s.delivery.tone}>{s.delivery.label}</Chip>
              </td>
              <td className={cx(TD, 'text-right tabular-nums whitespace-nowrap font-semibold')}>{s.received}</td>
              <td className={TD}>
                <Chip tone="err">{s.issue}</Chip>
              </td>
              <td className={TD}>
                <Chip tone={s.match.tone}>{s.match.label}</Chip>
              </td>
              <td className={cx(TD, 'pr-6 text-right')}>
                <Button size="sm" variant="secondary" icon={FileSearch} onClick={() => setSlip(s)}>
                  Inspect Slip
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <div id="fin-bom" className="scroll-mt-24" />
        <CardHeader title="Active Standard BOM ratios for material cost auditing" description="Material cost per unit at standard unit costs. BOMs are maintained by the Warehouse Manager." />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Raw material</th>
              <th className={cx(TH, 'text-right')}>Qty per unit</th>
              <th className={cx(TH, 'text-right')}>Standard unit cost</th>
              <th className={cx(TH, 'pr-6 text-right')}>Material cost per unit</th>
            </>
          }
        >
          {boms.map((p) => {
            const lines = p.bom!.map((l) => {
              const m = rawMaterials.find((x) => x.code === l.code)
              const c = UNIT_COST[l.code]
              const q = Number(l.qty)
              return { ...l, m, c, q, cost: c ? c.cost * q : 0 }
            })
            const total = lines.reduce((s, l) => s + l.cost, 0)
            return (
              <BomGroup key={p.code} title={`${p.code} ${p.name}`} sub={`${fmtRev(p.bomRev)} · Active BOM`} total={`$${total.toFixed(2)}`}>
                {lines.map((l) => (
                  <tr key={l.id}>
                    <td className={cx(TD, 'pl-10')}>
                      <span className="font-semibold text-muted mr-2 tabular-nums">{l.code}</span>
                      {l.m?.name}
                    </td>
                    <td className={cx(TD, 'text-right tabular-nums')}>
                      {l.q.toFixed(1)} {unitShort(l.m?.unit ?? '')}
                    </td>
                    <td className={cx(TD, 'text-right tabular-nums')}>{l.c ? `$${l.c.cost.toFixed(2)}/${l.c.per}` : '—'}</td>
                    <td className={cx(TD, 'pr-6 text-right tabular-nums')}>${l.cost.toFixed(2)}</td>
                  </tr>
                ))}
              </BomGroup>
            )
          })}
        </Table>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <div id="fin-audit" className="scroll-mt-24" />
        <CardHeader
          title="Inventory audit & reconciliation review · ST-2026-014"
          actions={reconciled ? <Chip tone="ok">Reconciled · correction approved</Chip> : <Chip tone="warn">Awaiting Warehouse Manager approval</Chip>}
        />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Item</th>
              <th className={cx(TH, 'text-right')}>Recorded</th>
              <th className={cx(TH, 'text-right')}>Physical</th>
              <th className={TH}>Difference</th>
              <th className={cx(TH, 'pr-6 text-right')}>Financial impact</th>
            </>
          }
        >
          {AUDIT.map((a) => (
            <tr key={a.code} className="hover:bg-subtle/60">
              <td className={cx(TD, 'pl-6')}>
                <span className="font-semibold text-muted mr-2 tabular-nums">{a.code}</span>
                <span className="font-semibold">{a.name}</span>
              </td>
              <td className={cx(TD, 'text-right tabular-nums')}>{a.recorded}</td>
              <td className={cx(TD, 'text-right tabular-nums font-semibold')}>{a.physical}</td>
              <td className={cx(TD, 'font-semibold', a.impact < 0 ? 'text-err' : 'text-info')}>{a.diff}</td>
              <td className={cx(TD, 'pr-6 text-right')}>
                <span className={cx('font-heading font-semibold tabular-nums', a.impact < 0 ? 'text-err' : 'text-ok')}>{money(a.impact)}</span>
                <span className="block text-xs text-muted">{a.note}</span>
              </td>
            </tr>
          ))}
          <tr className="bg-subtle/70">
            <td colSpan={4} className={cx(TD, 'pl-6 font-semibold')}>
              Net adjustment
            </td>
            <td className={cx(TD, 'pr-6 text-right font-heading font-semibold tabular-nums')}>{money(AUDIT.reduce((s, a) => s + a.impact, 0))}</td>
          </tr>
        </Table>
      </Card>

      <Dialog
        open={!!slip}
        onClose={() => setSlip(null)}
        size="xl"
        icon={FileText}
        title={slip ? `Three-Way Match Breakdown · ${slip.id}` : ''}
        description={slip && `${slip.ref} · ${slip.source} · receipt ${slip.receipt} · ${slip.date}`}
        footer={<Button onClick={() => setSlip(null)}>Close</Button>}
      >
        {slip && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-thead bg-subtle/60 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-muted">Finance status:</span>
                <Chip tone={slip.match.tone}>{slip.match.label}</Chip>
                <Chip tone={slip.delivery.tone}>{slip.delivery.label}</Chip>
              </div>
              <div className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <FileText size={14} strokeWidth={1.75} className="text-brand" />
                <span>Supporting document:</span>
                <code className="rounded bg-white px-1.5 py-0.5 border border-line text-xs">{slip.doc}</code>
              </div>
            </div>
            <div className="rounded-lg border border-thead overflow-hidden">
              <table className="w-full text-[13px]">
                <thead className="bg-thead">
                  <tr>
                    <th className="h-9 px-3 text-left font-semibold border-b border-[#C6C7C2]">Item</th>
                    <th className="h-9 px-3 text-right font-semibold border-b border-[#C6C7C2]">PO Ordered Qty</th>
                    <th className="h-9 px-3 text-left font-semibold border-b border-[#C6C7C2]">Warehouse Accepted / Damaged</th>
                    <th className="h-9 px-3 text-left font-semibold border-b border-[#C6C7C2]">Supplier Invoice Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-thead">
                  {slip.lines.map((l) => (
                    <tr key={l.item} className="bg-warn-bg/60">
                      <td className="px-3 py-2.5 font-semibold text-ink">{l.item}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{l.ordered}</td>
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-ok tabular-nums">{l.accepted} accepted</span>
                        <span className="block text-xs font-semibold text-err">{l.rejected}</span>
                      </td>
                      <td className="px-3 py-2.5 text-xs font-semibold text-ink">{l.invoice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted">
              <span className="font-semibold text-ink">Invoice disposition:</span> {slip.invoiceStatus}. Read-only access for Finance Officer.
            </p>
          </div>
        )}
      </Dialog>
    </>
  )
}

function BomGroup({ title, sub, total, children }: { title: string; sub: string; total: string; children: ReactNode }) {
  return (
    <>
      <tr className="bg-brand-selected/60">
        <td colSpan={3} className={cx(TD, 'pl-6')}>
          <span className="font-semibold text-ink">{title}</span>
          <span className="ml-2 text-xs text-brand font-semibold">({sub})</span>
        </td>
        <td className={cx(TD, 'pr-6 text-right font-heading font-semibold tabular-nums')}>{total}</td>
      </tr>
      {children}
    </>
  )
}

/* ---------------- Customer Service (S-27) ---------------- */

const CLAIM_TYPES: { label: string; type: ClaimType }[] = [
  { label: 'Size / Color Exchange', type: 'Size Exchange' },
  { label: 'Customer Return', type: 'Customer Return' },
  { label: 'Warranty Claim', type: 'Warranty Claim' },
]
const CLAIM_TONE: Record<ClaimType, ChipTone> = { 'Size Exchange': 'info', 'Warranty Claim': 'sand', 'Customer Return': 'brand' }
const STATUS_TONE: Record<ClaimStatus, ChipTone> = { 'Awaiting Warehouse Receipt': 'warn', 'Replaced & Dispatched': 'info', 'Restocked to Inventory': 'ok' }

const COMPOSITION: Record<string, { part: string; code: string; name: string; spec: string; qty: string; warranty: string }[]> = {
  'PRD-2001': [
    { part: 'Shell Fabric', code: 'ING-1001', name: 'Nylon Spandex Fabric', spec: 'SHADE-NVY-04 · DWR Water Resistant · 2028-10 Shelf Life', qty: '2.0 m / unit', warranty: 'Covered under 2-year weatherproofing warranty' },
    { part: 'Waist & Cuff Band', code: 'ING-1002', name: 'Chlorine-Resistant Elastic', spec: 'LOT-EL-402 · UV Protected', qty: '1.0 roll / unit', warranty: 'Covered against elasticity degradation' },
    { part: 'Seam Stitching', code: 'ING-1004', name: 'Polyester Lockstitch Thread', spec: 'High-tensile weatherproof bonding', qty: '1.0 spool / unit', warranty: 'Covered under seam integrity warranty' },
  ],
  'PRD-2003': [
    { part: 'Shell Fabric', code: 'ING-1001', name: 'Nylon Spandex Fabric', spec: 'SHADE-NVY-04 · Quick-dry 4-way stretch', qty: '1.2 m / unit', warranty: 'Covered under 1-year fabric warranty' },
    { part: 'Waistband', code: 'ING-1002', name: 'Chlorine-Resistant Elastic', spec: 'LOT-EL-402 · UV Protected', qty: '0.5 roll / unit', warranty: 'Covered against elasticity degradation' },
  ],
}

export function CustomerServiceHome() {
  const { orders, products, csRequests, addCsRequest, toast } = useStore()
  const [orderNo, setOrderNo] = useState('ORD-2026-0720')
  const [claim, setClaim] = useState<ClaimType>('Size Exchange')
  const [product, setProduct] = useState('PRD-2001')
  const [qty, setQty] = useState('5')
  const [notes, setNotes] = useState('Customer requested size exchange from Medium to Large. Jackets unopened.')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [highlight, setHighlight] = useState<string | null>(null)
  const bomProducts = products.filter((p) => COMPOSITION[p.code] && bomStatusOf(p) === 'Defined' && p.bom?.length)
  const [lookup, setLookup] = useState(bomProducts[0]?.code ?? 'PRD-2001')
  const [shown, setShown] = useState(lookup)

  const order = orders.find((o) => o.id === orderNo.trim().toUpperCase())
  const orderLine = order?.lines.find((l) => l.code === product)
  const returnable = orderLine ? (orderLine.picked ?? orderLine.ordered) - (orderLine.returned ?? 0) : 0

  const submit = () => {
    const e: Record<string, string> = {}
    if (!order) e.order = `No customer order ${orderNo.trim() || '(blank)'} was found.`
    else if (order.status !== 'Handed over') e.order = `${order.id} hasn’t been handed over yet (status: ${order.status}).`
    if (order && !orderLine) e.product = `${product} isn’t on ${order.id}.`
    const q = Number(qty)
    if (!/^\d+$/.test(qty) || q <= 0) e.qty = 'Enter a quantity greater than 0.'
    else if (orderLine && q > returnable) e.qty = `Only ${returnable} can be returned for this order.`
    if (!notes.trim()) e.notes = 'Add the customer’s reason.'
    setErrors(e)
    if (Object.keys(e).length) return
    const p = products.find((x) => x.code === product)!
    const req = addCsRequest({ order: order!.id, customer: order!.customer, type: claim, product, qty: q, unit: p.unit === 'pair' ? 'pairs' : 'pcs', submitted: `Today ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`, status: 'Awaiting Warehouse Receipt', note: 'Pending physical inspection at dock' })
    setHighlight(req.id)
    toast({ tone: 'success', title: `${req.id} submitted`, message: 'Added to the warehouse returns queue.' })
  }

  const latestForOrder = csRequests.find((r) => r.order === order?.id && r.status === 'Awaiting Warehouse Receipt')

  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Home' }]} title="Customer service desk" description="Submit approved claims to the warehouse, track them through inspection, and verify garment materials for warranty decisions." />
      <AlertBanner
        className="mb-6"
        variant="info"
        title="CS permissions"
        message="Customer Service Agents can submit approved return, exchange, and warranty claims, track fulfillment status through the warehouse, verify BOM fabric specifications, and check stock levels."
      />

      <Card>
        <CardHeader title="Submit approved return, exchange or warranty request" />
        <div className="grid gap-4 p-6 md:grid-cols-2 lg:grid-cols-3">
          <Field label="Customer Order Number" htmlFor="cs-order" required error={errors.order}>
            <TextInput id="cs-order" value={orderNo} invalid={!!errors.order} onChange={(e) => (setOrderNo(e.target.value.toUpperCase()), setErrors({}))} />
          </Field>
          <Field label="Customer Name" htmlFor="cs-cust">
            <TextInput id="cs-cust" value={order?.customer ?? '— (enter a valid order)'} readOnly className="text-ink" />
          </Field>
          <Field label="Claim Type" htmlFor="cs-type">
            <Select id="cs-type" value={claim} onChange={(e) => setClaim(e.target.value as ClaimType)}>
              {CLAIM_TYPES.map((c) => (
                <option key={c.type} value={c.type}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Product to Return / Replace" htmlFor="cs-prod" required error={errors.product}>
            <Select id="cs-prod" value={product} invalid={!!errors.product} onChange={(e) => (setProduct(e.target.value), setErrors({}))}>
              {(order?.lines ?? products).map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code} {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Quantity to Return" htmlFor="cs-qty" required error={errors.qty} hint={orderLine ? `${returnable} returnable on this order` : undefined}>
            <TextInput id="cs-qty" inputMode="numeric" value={qty} invalid={!!errors.qty} onChange={(e) => (setQty(e.target.value.replace(/[^\d]/g, '')), setErrors({}))} />
          </Field>
          <div className="md:col-span-2 lg:col-span-3">
            <Field label="Customer Reason & Notes" htmlFor="cs-notes" required error={errors.notes}>
              <textarea
                id="cs-notes"
                rows={2}
                value={notes}
                onChange={(e) => (setNotes(e.target.value), setErrors({}))}
                className={cx('w-full rounded-lg border bg-subtle px-3 py-2 text-sm focus:outline-none focus:bg-white focus:ring-2', errors.notes ? 'border-err focus:ring-err/20' : 'border-field focus:border-brand focus:ring-brand/25')}
              />
            </Field>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 px-6 py-4 border-t border-thead bg-subtle/60">
          <Button variant="secondary" iconRight={ArrowRight} onClick={() => navigate(`/returns?order=${order?.id ?? orderNo}&req=${latestForOrder?.id ?? ''}`)}>
            Preview Warehouse Receiving Inspection
          </Button>
          <Button icon={Send} onClick={submit}>
            Submit Claim to Warehouse Queue
          </Button>
        </div>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Return & warranty fulfillment tracker" description="Live status from the warehouse returns desk." />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Request</th>
              <th className={TH}>Order</th>
              <th className={TH}>Customer</th>
              <th className={TH}>Claim</th>
              <th className={TH}>Product · qty</th>
              <th className={TH}>Submitted</th>
              <th className={TH}>Status</th>
              <th className={cx(TH, 'pr-6')}>Latest update</th>
            </>
          }
        >
          {csRequests.map((r) => (
            <tr key={r.id} className={cx('transition-colors', highlight === r.id ? 'bg-brand-selected' : 'hover:bg-subtle/60')}>
              <td className={cx(TD, 'pl-6 font-semibold tabular-nums whitespace-nowrap')}>{r.id}</td>
              <td className={cx(TD, 'tabular-nums whitespace-nowrap')}>{r.order}</td>
              <td className={cx(TD, 'whitespace-nowrap')}>{r.customer}</td>
              <td className={TD}>
                <Chip tone={CLAIM_TONE[r.type]}>{r.type}</Chip>
              </td>
              <td className={cx(TD, 'tabular-nums whitespace-nowrap')}>
                {r.product} · {r.qty} {r.unit}
              </td>
              <td className={cx(TD, 'text-muted whitespace-nowrap')}>{r.submitted}</td>
              <td className={TD}>
                <Chip tone={STATUS_TONE[r.status]}>{r.status}</Chip>
              </td>
              <td className={cx(TD, 'pr-6 text-[13px] text-ink/85 min-w-[200px]')}>{r.note}</td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Active BOM & garment material verification" description="Confirm which materials a garment is made from before approving warranty claims." />
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 px-6 py-5 border-b border-thead bg-subtle/50">
          <div className="sm:w-[340px]">
            <Field label="Product" htmlFor="cs-bom">
              <Select id="cs-bom" value={lookup} onChange={(e) => setLookup(e.target.value)}>
                {bomProducts.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code} {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Button variant="secondary" icon={Layers} onClick={() => setShown(lookup)}>
            View Material Composition
          </Button>
        </div>
        {(() => {
          const p = products.find((x) => x.code === shown)
          if (!p) return null
          return (
            <>
              <div className="px-6 pt-4 pb-2 text-sm">
                <span className="font-semibold text-ink">
                  {p.code} {p.name}
                </span>{' '}
                <span className="text-brand font-semibold">({fmtRev(p.bomRev)} · Active BOM)</span>
              </div>
              <Table
                head={
                  <>
                    <th className={cx(TH, 'pl-6')}>Garment part</th>
                    <th className={TH}>Raw material</th>
                    <th className={TH}>Lot / specification</th>
                    <th className={cx(TH, 'text-right')}>Qty</th>
                    <th className={cx(TH, 'pr-6')}>Warranty coverage</th>
                  </>
                }
              >
                {COMPOSITION[p.code].map((c) => (
                  <tr key={c.part}>
                    <td className={cx(TD, 'pl-6 font-semibold whitespace-nowrap')}>{c.part}</td>
                    <td className={cx(TD, 'min-w-[180px]')}>
                      <span className="font-semibold text-muted mr-2 tabular-nums">{c.code}</span>
                      {c.name}
                    </td>
                    <td className={cx(TD, 'text-[13px] min-w-[200px]')}>{c.spec}</td>
                    <td className={cx(TD, 'text-right tabular-nums whitespace-nowrap')}>{c.qty}</td>
                    <td className={cx(TD, 'pr-6 text-[13px] text-ok font-semibold min-w-[180px]')}>{c.warranty}</td>
                  </tr>
                ))}
              </Table>
            </>
          )
        })()}
      </Card>
    </>
  )
}
