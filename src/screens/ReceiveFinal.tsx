import { useState, type FormEvent, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight, CheckCircle2, CircleSlash, Factory, FileText, Search, Truck } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Checkbox, Chip, Field, PageHeader, Select, StatusChip, TextInput, cx } from '../components/ui'
import { Meta, TD, TH, Table } from '../components/DataTable'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'

type Mode = 'batch' | 'po'
type Qty = { arrived: string }

type Batch = { product: string; rep: string; doc: string; qc: 'Pass' | 'Fail'; qcNote?: string; declared: number; qty: Qty }
const BATCHES: Record<string, Batch> = {
  'BATCH-2026-089': { product: 'PRD-2001', rep: 'Tarek Mansour (MFG-017)', doc: 'QC-PASS-2026-089.pdf', qc: 'Pass', declared: 50, qty: { arrived: '50' } },
  'BATCH-2026-091': { product: 'PRD-2003', rep: 'Tarek Mansour (MFG-017)', doc: 'QC-FAIL-2026-091.pdf', qc: 'Fail', qcNote: 'stitching defects', declared: 40, qty: { arrived: '40' } },
}

const PO = { number: 'PO-2026-0510', supplier: 'Alpine Gear Gearworks', date: '28 Oct 2026', lot: 'LOT-AG-2026-89', doc: 'INV-AG-9941.pdf', product: 'PRD-2002', ordered: 60 }
const num = (s: string) => (s.trim() === '' ? NaN : Number(s))

function check(q: Qty) {
  const r = num(q.arrived)
  const complete = Number.isFinite(r)
  return { r, complete, ok: complete }
}

type PoError = { title: string; message: string; action?: { label: string; to?: string; mode?: Mode } }

export function ReceiveFinal() {
  const { products, toast, addPendingReceipt } = useStore()
  const [mode, setMode] = useState<Mode>('po')

  // Production batch (S-22)
  const [batchInput, setBatchInput] = useState('BATCH-2026-089')
  const [batchNo, setBatchNo] = useState<string | null>('BATCH-2026-089')
  const [batchError, setBatchError] = useState<string | null>(null)
  const [product, setProduct] = useState('PRD-2001')
  const [receiptDate, setReceiptDate] = useState('2026-10-28')
  const [handover, setHandover] = useState(true)
  const [bq, setBq] = useState<Qty>(BATCHES['BATCH-2026-089'].qty)

  // External supplier PO (S-22p)
  const [poInput, setPoInput] = useState('PO-2026-0510')
  const [poLoaded, setPoLoaded] = useState(true)
  const [poError, setPoError] = useState<PoError | null>(null)
  const [pq, setPq] = useState<Qty>({ arrived: '60' })
  const [poDocument, setPoDocument] = useState(PO.doc)
  const [poLot, setPoLot] = useState(PO.lot)

  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<null | { batch: boolean; po: boolean }>(null)

  const batch = batchNo ? BATCHES[batchNo] : null
  const prod = (code: string) => products.find((p) => p.code === code)
  const selected = prod(product)
  const sourceError =
    batch && selected
      ? selected.source === 'Purchased'
        ? { kind: 'purchased' as const, message: `${selected.code} is a Purchased product. Receive it against its supplier’s Purchase Order instead.` }
        : selected.code !== batch.product
          ? { kind: 'mismatch' as const, message: `${batchNo} was produced as ${batch.product} ${prod(batch.product)?.name}. Select the product on the batch record.` }
          : null
      : null
  const bc = check(bq)
  const pc = check(pq)
  const qcFail = batch?.qc === 'Fail'

  const batchReason = !batch ? 'No completed batch loaded' : qcFail ? 'Final QC failed' : sourceError ? 'Product doesn’t match the batch' : !handover ? 'Hand-over not confirmed' : !bc.complete ? 'Arrived quantity required' : null
  const poReason = !poLoaded ? 'No approved PO loaded' : !poDocument.trim() ? 'Delivery document reference required' : !poLot.trim() ? 'Batch / lot required' : !pc.complete ? 'Arrived quantity required' : null
  const included = { batch: mode === 'batch' && !batchReason, po: mode === 'po' && !poReason }

  const loadBatch = (e?: FormEvent, value = batchInput) => {
    e?.preventDefault()
    const v = value.trim().toUpperCase()
    setBatchInput(v)
    const b = BATCHES[v]
    if (!b) {
      setBatchNo(null)
      setBatchError(v || 'This batch')
      return
    }
    setBatchError(null)
    setBatchNo(v)
    setProduct(b.product)
    setBq(b.qty)
    setHandover(b.qc === 'Pass')
  }

  const findPo = (e?: FormEvent, value = poInput) => {
    e?.preventDefault()
    const v = value.trim().toUpperCase()
    setPoInput(v)
    setPoLoaded(false)
    if (v === PO.number) {
      setPoError(null)
      setPoLoaded(true)
    } else if (v === 'PO-2026-0888') {
      setPoError({ title: 'PO not approved', message: 'PO-2026-0888 is Pending Approval. It can’t be received until Procurement approves it.' })
    } else if (v === 'PO-2026-0418') {
      setPoError({ title: 'Wrong PO type', message: 'PO-2026-0418 is a Raw Materials PO. Receive it in Receive Raw Materials instead.', action: { label: 'Open Receive Raw Materials', to: '/receiving?po=PO-2026-0418' } })
    } else {
      setPoError({ title: 'PO not found', message: `${v || 'This PO'} wasn’t found among approved Final Product purchase orders. Check the number on the supplier’s delivery note.` })
    }
  }

  const confirm = () => {
    if (!included.batch && !included.po) return
    setSaving(true)
    setTimeout(() => {
      setSaving(false)
      if (included.po) {
        addPendingReceipt({
          id: 'REC-2026-0092',
          slip: 'SLIP-2026-0092',
          source: 'Supplier PO',
          sourceRef: PO.number,
          sourceName: PO.supplier,
          documentRef: poDocument.trim(),
          date: PO.date,
          status: 'Pending Inspection',
          lines: [
            {
              code: PO.product,
              name: prod(PO.product)?.name ?? 'Pro Swim Goggles',
              type: 'Final Product',
              unit: 'pairs',
              received: pc.r,
              batch: poLot.trim(),
              trackingRecords: [{ id: `track-${PO.product}-${poLot.trim()}`, batch: poLot.trim(), qty: pc.r }],
            },
          ],
        })
      } else if (included.batch) {
        addPendingReceipt({
          id: 'REC-2026-0093',
          slip: 'HANDOVER-2026-0093',
          source: 'Production Batch',
          sourceRef: batchNo!,
          sourceName: 'Manufacturing Department',
          documentRef: batch?.doc ?? '',
          date: receiptDate,
          status: 'Pending Inspection',
          lines: [
            {
              code: product,
              name: selected?.name ?? '',
              type: 'Final Product',
              unit: 'pcs',
              received: bc.r,
              batch: batchNo!,
              trackingRecords: [{ id: `track-${product}-${batchNo}`, batch: batchNo!, qty: bc.r }],
            },
          ],
        })
      }
      setSaved(included)
      toast({ tone: 'success', title: `Receipt ${included.po ? 'REC-2026-0092' : 'REC-2026-0093'} recorded`, message: 'Receiving slip dispatched and receipt added to the inspection queue.' })
      window.scrollTo({ top: 0 })
    }, 550)
  }

  if (saved) return <Saved saved={saved} bc={bc} pc={pc} batchNo={batchNo!} productCode={product} productName={selected?.name ?? ''} poDocument={poDocument} poLot={poLot} />

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Receiving & Storage' }, { label: 'Receive final products' }]}
        title="Receive final products"
        description="Receive finished goods from a Manufacturing production batch or from an external supplier against an approved Final Products PO."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (mode === 'batch') {
                  if (batchNo === 'BATCH-2026-091') {
                    loadBatch(undefined, 'BATCH-2026-089')
                    setBq({ ...bq, arrived: '' })
                  } else {
                    loadBatch(undefined, 'BATCH-2026-091')
                  }
                } else {
                  findPo(undefined, poInput === 'PO-2026-0888' ? 'PO-2026-0418' : 'PO-2026-0888')
                }
              }}
            >
              Fill sample invalid data
            </Button>
          </div>
        }
      />

      <Card className="p-5">
        <p className="text-xs font-semibold text-ink mb-2">Receipt source</p>
        <div role="radiogroup" className="grid gap-3 md:grid-cols-2">
          <SourceCard icon={Factory} active={mode === 'batch'} onClick={() => setMode('batch')} title="Production Batch (from Manufacturing Department)" desc="Completed batches handed over after final quality inspection." status={included.batch} />
          <SourceCard icon={Truck} active={mode === 'po'} onClick={() => setMode('po')} title="External Supplier (against Approved PO)" desc="Purchased finished goods delivered by a supplier." status={included.po} />
        </div>
      </Card>

      {mode === 'batch' ? (
        <div className="mt-5 space-y-5">
          <Card className="p-5">
            <form onSubmit={loadBatch} className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 max-w-md">
                <Field label="Production batch number" htmlFor="batch-no">
                  <TextInput id="batch-no" icon={Search} value={batchInput} invalid={!!batchError} onChange={(e) => (setBatchInput(e.target.value), setBatchError(null))} />
                </Field>
              </div>
              <Button type="submit" icon={Search} variant="secondary">
                Load batch
              </Button>
            </form>
            <p className="mt-3 text-xs text-muted">
              Awaiting hand-over:{' '}
              {Object.keys(BATCHES).map((b, i) => (
                <span key={b}>
                  {i > 0 && ' · '}
                  <button type="button" onClick={() => loadBatch(undefined, b)} className="font-semibold text-brand hover:underline underline-offset-4 tabular-nums cursor-pointer">
                    {b}
                  </button>
                </span>
              ))}
            </p>
          </Card>

          {batchError && <AlertBanner variant="error" title="Batch not available" message={`${batchError} wasn’t found, or Manufacturing hasn’t marked it as completed. Check the batch number with the Manufacturing Representative.`} />}

          {batch && (
            <>
              {qcFail && (
                <AlertBanner
                  variant="error"
                  title="QC failed"
                  message={`Production batch ${batchNo} final inspection status is 'Fail' (${batch.qcNote}). System blocks receipt and hand-over confirmation. Batch returned to production.`}
                />
              )}
              <Card className="overflow-hidden">
                <CardHeader title={`Batch ${batchNo}`} />
                <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Production batch number" htmlFor="b-no">
                    <TextInput id="b-no" value={batchNo ?? ''} readOnly className="font-semibold" />
                  </Field>
                  <Field label="Manufacturing Representative" htmlFor="b-rep">
                    <TextInput id="b-rep" value={batch.rep} readOnly />
                  </Field>
                  <Field label="Receipt date" htmlFor="b-date">
                    <TextInput id="b-date" type="date" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} disabled={qcFail} />
                  </Field>
                  <Field label="Supporting document" htmlFor="b-doc">
                    <TextInput id="b-doc" icon={FileText} value={batch.doc} readOnly />
                  </Field>
                  <Meta label="Tracking Configuration" value={selected?.tracking ? 'Required · Production batch linked to receipt and inspection' : 'Not required'} />
                  <div className="sm:col-span-2">
                    <Field label="Manufactured Final Product" htmlFor="b-prod" error={sourceError && sourceError.kind === 'mismatch' ? sourceError.message : null}>
                      <Select id="b-prod" value={product} invalid={!!sourceError} onChange={(e) => setProduct(e.target.value)} disabled={qcFail}>
                        {products.filter((p) => !p.archived).map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.code} {p.name} (Source: {p.source})
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                </div>
                {sourceError?.kind === 'purchased' && (
                  <div className="px-6 pb-5">
                    <AlertBanner
                      variant="error"
                      title="Wrong receiving source"
                      message={sourceError.message}
                      action={
                        <Button size="sm" variant="secondary" icon={Truck} onClick={() => (setMode('po'), setProduct(batch.product))}>
                          Switch to External Supplier
                        </Button>
                      }
                    />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4 border-y border-thead bg-subtle/60">
                  <span className="inline-flex items-center gap-2 text-sm">
                    <span className="font-semibold text-ink">Final Quality Inspection Status:</span>
                    {qcFail ? <Chip tone="err">Fail (Returned to production)</Chip> : <Chip tone="ok">Pass (QC Verified)</Chip>}
                  </span>
                  <span className={cx(qcFail && 'opacity-50 pointer-events-none')}>
                    <Checkbox label="Warehouse hand-over confirmed with Manufacturing Department" checked={handover && !qcFail} onChange={setHandover} />
                  </span>
                </div>
                <InspectionTable
                  disabled={qcFail}
                  code={product}
                  name={selected?.name ?? ''}
                  source={selected?.source ?? 'Manufactured'}
                  expectedLabel="Declared qty"
                  expected={batch.declared}
                  q={bq}
                  setQ={setBq}
                  c={bc}
                  compareLabel="Comparison"
                  compare={(r) => (r === batch.declared ? 'Matches declared' : r < batch.declared ? `${batch.declared - r} short of declared` : `${r - batch.declared} over declared`)}
                />
              </Card>
            </>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <Card className="p-5">
            <form onSubmit={findPo} className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 max-w-md">
                <Field label="Approved Final Product PO number" htmlFor="fp-po">
                  <TextInput id="fp-po" icon={Search} value={poInput} invalid={!!poError} onChange={(e) => (setPoInput(e.target.value), setPoError(null))} />
                </Field>
              </div>
              <Button type="submit" icon={Search} variant="secondary">
                Find PO
              </Button>
            </form>
            <p className="mt-3 text-xs text-muted">
              Recent lookups:{' '}
              {['PO-2026-0510', 'PO-2026-0888', 'PO-2026-0418'].map((p, i) => (
                <span key={p}>
                  {i > 0 && ' · '}
                  <button type="button" onClick={() => findPo(undefined, p)} className="font-semibold text-brand hover:underline underline-offset-4 tabular-nums cursor-pointer">
                    {p}
                  </button>
                </span>
              ))}
            </p>
          </Card>

          {poError && (
            <AlertBanner
              variant="error"
              title={poError.title}
              message={poError.message}
              action={
                poError.action?.to ? (
                  <Button size="sm" variant="secondary" onClick={() => navigate(poError.action!.to!)}>
                    {poError.action.label}
                  </Button>
                ) : undefined
              }
            />
          )}

          {poLoaded && (
            <Card className="overflow-hidden">
              <CardHeader title={`Purchase Order ${PO.number}`} />
              <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 px-6 py-4 text-sm border-b border-thead">
                <Meta label="PO number" value={<span className="font-semibold tabular-nums">{PO.number}</span>} />
                <Meta label="PO type" value={<Chip tone="brand">Final Products (Purchased)</Chip>} />
                <Meta label="Supplier" value={PO.supplier} />
                <Meta label="Receipt Date" value={PO.date} />
                <Meta label="Tracking Configuration" value={prod(PO.product)?.tracking ? 'Required · Supplier batch / lot linked to receipt and inspection' : 'Not required'} />
                <div>
                  <Field label="Batch / Lot" htmlFor="fp-lot" required error={!poLot.trim() ? 'Batch / lot is required.' : null}>
                    <TextInput id="fp-lot" value={poLot} invalid={!poLot.trim()} onChange={(event) => setPoLot(event.target.value.toUpperCase())} />
                  </Field>
                </div>
                <div>
                  <Field label="Delivery document reference" htmlFor="fp-doc" required error={!poDocument.trim() ? 'Delivery document reference is required.' : null}>
                    <TextInput id="fp-doc" icon={FileText} value={poDocument} invalid={!poDocument.trim()} onChange={(event) => setPoDocument(event.target.value)} />
                  </Field>
                </div>
                <Meta label="PO Delivery Status" value={pc.complete && pc.r >= PO.ordered ? <Chip tone="ok">Fully Received</Chip> : <Chip tone="warn">Partially Received</Chip>} />
              </dl>
              <InspectionTable
                code={PO.product}
                name={prod(PO.product)?.name ?? 'Pro Swim Goggles'}
                source="Purchased"
                expectedLabel="Ordered"
                expected={PO.ordered}
                q={pq}
                setQ={setPq}
                c={pc}
                compareLabel="Difference"
                compare={(r) => (r === PO.ordered ? '0' : r < PO.ordered ? `${PO.ordered - r} short` : `${r - PO.ordered} over`)}
              />
            </Card>
          )}
        </div>
      )}

      <Card className="mt-6">
        <CardHeader title="This receipt will record" description="Each source is included once it is loaded and its arrived quantity and tracking details are complete." />
        <ul className="divide-y divide-thead">
          <SummaryRow label={`Production batch ${batchNo ?? '—'}`} detail={included.batch ? `${selected?.code} · ${bc.r} arrived · Pending Inspection` : mode !== 'batch' ? 'Another receipt source is selected' : batchReason!} ok={included.batch} />
          <SummaryRow label={`Supplier PO ${poLoaded ? PO.number : '—'}`} detail={included.po ? `${PO.product} · ${pc.r} arrived · Pending Inspection` : mode !== 'po' ? 'Another receipt source is selected' : poReason!} ok={included.po} />
        </ul>
        <div className="flex justify-end px-6 py-4 border-t border-thead bg-subtle/60">
          <Button iconRight={ArrowRight} onClick={confirm} loading={saving} disabled={!included.batch && !included.po}>
            Confirm final product receipt
          </Button>
        </div>
      </Card>
    </>
  )
}

function SourceCard({ icon: I, active, onClick, title, desc, status }: { icon: LucideIcon; active: boolean; onClick: () => void; title: string; desc: string; status: boolean }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cx(
        'flex items-start gap-3 rounded-lg border p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand',
        active ? 'border-brand bg-brand-selected shadow-[inset_3px_0_0_#2A5D34]' : 'border-line bg-white hover:border-field hover:bg-subtle',
      )}
    >
      <span className={cx('mt-0.5 size-4 rounded-full border shrink-0', active ? 'border-[5px] border-brand bg-white' : 'border-field bg-white')} />
      <span className={cx('grid place-items-center size-9 rounded-lg shrink-0', active ? 'bg-brand text-white' : 'bg-subtle text-brand')}>
        <I size={18} strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block text-sm', active ? 'font-semibold text-brand-deep' : 'font-semibold text-ink')}>{title}</span>
        <span className="block text-[13px] text-muted mt-0.5">{desc}</span>
      </span>
      {status && <CheckCircle2 size={16} strokeWidth={2} className="text-ok shrink-0 mt-0.5" aria-label="Ready to include" />}
    </button>
  )
}

function SummaryRow({ label, detail, ok }: { label: string; detail: string; ok: boolean }) {
  return (
    <li className="flex items-center gap-3 px-6 py-3">
      {ok ? <CheckCircle2 size={17} strokeWidth={1.75} className="text-ok shrink-0" /> : <CircleSlash size={17} strokeWidth={1.75} className="text-muted shrink-0" />}
      <span className="text-sm font-semibold text-ink tabular-nums">{label}</span>
      <span className={cx('text-sm', ok ? 'text-ink/80' : 'text-muted')}>— {ok ? detail : `Not included: ${detail}`}</span>
    </li>
  )
}

function InspectionTable({
  code,
  name,
  source,
  expectedLabel,
  expected,
  q,
  setQ,
  c,
  compareLabel,
  compare,
  disabled,
}: {
  code: string
  name: string
  source: 'Manufactured' | 'Purchased'
  expectedLabel: string
  expected: number
  q: Qty
  setQ: (q: Qty) => void
  c: ReturnType<typeof check>
  compareLabel: string
  compare: (arrived: number) => string
  disabled?: boolean
}) {
  const field = (k: keyof Qty, label: string) => (
    <CellInput
      aria-label={`${label} for ${code}`}
      inputMode="numeric"
      value={q[k]}
      disabled={disabled}
      invalid={!disabled && q[k].trim() === ''}
      onChange={(e) => setQ({ ...q, [k]: e.target.value.replace(/[^\d]/g, '') })}
      className="w-[68px] text-right"
    />
  )
  return (
    <>
      <div>
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Product code</th>
              <th className={TH}>Product name</th>
              <th className={TH}>Source</th>
              <th className={cx(TH, 'text-right')}>{expectedLabel}</th>
              <th className={TH}>Received / Arrived</th>
              <th className={cx(TH, 'pr-6')}>{compareLabel}</th>
            </>
          }
        >
          <tr className={cx('align-top', disabled && 'opacity-60')}>
            <td className={cx(TD, 'pl-6 pt-[18px] font-semibold tabular-nums')}>{code}</td>
            <td className={cx(TD, 'pt-[18px] font-semibold text-ink min-w-[160px]')}>{name}</td>
            <td className={cx(TD, 'pt-4')}>
              <Chip tone={source === 'Manufactured' ? 'brand' : 'sand'}>{source}</Chip>
            </td>
            <td className={cx(TD, 'pt-[18px] text-right font-semibold tabular-nums')}>{expected}</td>
            <td className={TD}>{field('arrived', 'Arrived quantity')}</td>
            <td className={cx(TD, 'pr-6 pt-[18px] min-w-[190px]')}>
              {disabled ? <span className="text-muted">Receipt blocked</span> : Number.isFinite(c.r) ? <span className="font-semibold text-ink">{compare(c.r)}</span> : <span className="text-muted">—</span>}
            </td>
          </tr>
        </Table>
      </div>
    </>
  )
}

function Saved({
  saved,
  bc,
  pc,
  batchNo,
  productCode,
  productName,
  poDocument,
  poLot,
}: {
  saved: { batch: boolean; po: boolean }
  bc: ReturnType<typeof check>
  pc: ReturnType<typeof check>
  batchNo: string
  productCode: string
  productName: string
  poDocument: string
  poLot: string
}) {
  const rows: { code: string; name: string; source: ReactNode; supplier: string; c: ReturnType<typeof check> }[] = []
  if (saved.batch) rows.push({ code: productCode, name: productName, source: `Production Batch (${batchNo})`, supplier: '— (made in-house)', c: bc })
  if (saved.po) rows.push({ code: PO.product, name: 'Pro Swim Goggles', source: `External Supplier (${PO.number})`, supplier: PO.supplier, c: pc })
  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Receiving & Storage' }, { label: 'Receive final products' }]} title="Final product receipt saved" />
      <AlertBanner
        className="mb-5"
        variant="success"
        title="Receipt saved"
        message={`Final Product receipt ${saved.po ? 'REC-2026-0092' : 'REC-2026-0093'} recorded with status Pending Inspection. ${saved.po ? 'Electronic Receiving Slip SLIP-2026-0092 was dispatched to Procurement and Finance for three-way matching.' : 'Internal Hand-Over Slip HANDOVER-2026-0093 was sent to the Manufacturing Representative.'}`}
      />
      <Card className="mb-6">
        <CardHeader title="Three-Way Match" description="Purchase order, receiving slip and supplier invoice are matched before payment is authorized." />
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 px-6 py-5 text-sm">
          <Meta label="Electronic Slip" value={<span className="inline-flex items-center gap-1.5 font-semibold tabular-nums"><FileText size={14} strokeWidth={1.75} className="text-muted" />SLIP-2026-0092</span>} />
          <Meta label="Three-Way Match" value={<Chip tone="info">Three-Way Match Sent</Chip>} />
          <Meta label="Dispatched To" value="Procurement & Finance Officers" />
          <Meta label="Payment Status" value={<span className="font-semibold text-warn">Pending 3-Way Match Approval</span>} />
        </dl>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title="Pending inspection summary" description="Stock remains unchanged until warehouse inspection accepts the received quantities." />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Product</th>
              <th className={TH}>Item type</th>
              <th className={TH}>Receipt source</th>
              <th className={TH}>Supplier</th>
              <th className={TH}>Batch / lot</th>
              <th className={TH}>Delivery document</th>
              <th className={cx(TH, 'text-right')}>Received</th>
              <th className={cx(TH, 'pr-6')}>Receipt status</th>
            </>
          }
        >
          {rows.map((r) => {
            return (
              <tr key={r.code}>
                <td className={cx(TD, 'pl-6')}>
                  <span className="block text-xs font-semibold text-muted">{r.code}</span>
                  <span className="block font-semibold text-ink">{r.name}</span>
                </td>
                <td className={TD}>
                  <StatusChip status="Final Product" />
                </td>
                <td className={cx(TD, 'text-[13px] min-w-[180px]')}>{r.source}</td>
                <td className={cx(TD, 'text-[13px]')}>{r.supplier}</td>
                <td className={cx(TD, 'text-[13px] tabular-nums')}>{saved.po ? poLot : batchNo}</td>
                <td className={cx(TD, 'text-[13px]')}>{saved.po ? poDocument : 'QC hand-over document'}</td>
                <td className={cx(TD, 'text-right tabular-nums font-semibold')}>{r.c.r}</td>
                <td className={cx(TD, 'pr-6')}>
                  <Chip tone="warn">Pending Inspection</Chip>
                </td>
              </tr>
            )
          })}
        </Table>
        <div className="flex flex-wrap justify-end gap-2 px-6 py-4 border-t border-thead bg-subtle/60">
          <Button variant="secondary" onClick={() => navigate('/workspace')}>
            Back to Home
          </Button>
          <Button iconRight={ArrowRight} onClick={() => navigate('/inspection')}>
            Inspect received products
          </Button>
        </div>
      </Card>
    </>
  )
}
