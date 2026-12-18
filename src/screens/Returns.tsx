import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, RotateCcw, Search } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Chip, Field, PageHeader, TextInput, cx } from '../components/ui'
import { TD, TH, Table } from '../components/DataTable'
import { navigate, type Route } from '../lib/router'
import { useStore } from '../lib/store'

type Condition = 'Undamaged' | 'Damaged'
type Line = { qty: string; condition: Condition; reason: string }

const DEFAULTS: Record<string, Record<string, Line>> = {
  'ORD-2026-0720': {
    'PRD-2001': { qty: '5', condition: 'Undamaged', reason: 'Size exchange' },
    'PRD-2002': { qty: '2', condition: 'Damaged', reason: 'Scratched lens' },
  },
}


export function Returns({ route }: { route: Route }) {
  const { orders, saveOrder, products, adjustStock, csRequests, updateCsRequest, toast } = useStore()
  const [reqRef, setReqRef] = useState(route.query.get('req') ?? 'REQ-CS-2026-041')
  const [returnedBy, setReturnedBy] = useState('CS-002 / SAL-004')
  const [orderInput, setOrderInput] = useState(route.query.get('order') ?? 'ORD-2026-0720')
  const [orderId, setOrderId] = useState<string | null>(null)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [lines, setLines] = useState<Record<string, Line>>({})
  const [attempted, setAttempted] = useState(false)
  const [saved, setSaved] = useState<null | { id: string; restocked: { code: string; name: string; qty: number; location: string; before: number }[]; damaged: { code: string; name: string; qty: number }[] }>(null)

  const order = orderId ? orders.find((o) => o.id === orderId) : undefined

  const find = (e?: FormEvent, value = orderInput) => {
    e?.preventDefault()
    const v = value.trim().toUpperCase()
    setOrderInput(v)
    setOrderId(null)
    setAttempted(false)
    const o = orders.find((x) => x.id === v)
    if (!o) return setLookupError(`No customer order ${v || '(blank)'} was found. Check the order number on the Customer Service request.`)
    if (o.status !== 'Handed over') return setLookupError(`Order ${o.id} can’t be returned yet: it hasn’t been handed over to Logistics (status: ${o.status}).`)
    setLookupError(null)
    setOrderId(o.id)
    const d = DEFAULTS[o.id]
    setLines(Object.fromEntries(o.lines.map((l) => [l.code, d?.[l.code] && !l.returned ? d[l.code] : { qty: '0', condition: 'Undamaged' as Condition, reason: '' }])))
  }

  // Load the referenced order once on entry (e.g. from a Customer Service request).
  useEffect(() => {
    if (orderInput) find()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows =
    order?.lines.map((l) => {
      const ln = lines[l.code] ?? { qty: '0', condition: 'Undamaged' as Condition, reason: '' }
      const handed = (l.picked ?? l.ordered) - (l.returned ?? 0)
      const q = Number(ln.qty)
      const qtyErr = ln.qty.trim() === '' || !/^\d+$/.test(ln.qty) ? 'Enter a whole number.' : q > handed ? `Returned quantity can’t be more than ${handed}` : null
      const reasonErr = q > 0 && !ln.reason.trim() ? 'Reason is required.' : null
      const location = ln.condition === 'Undamaged' ? l.location : '— (Excluded)'
      return { ...l, ln, handed, q, qtyErr, reasonErr, location }
    }) ?? []
  const returning = rows.filter((r) => r.q > 0 && !r.qtyErr)
  const undamaged = returning.filter((r) => r.ln.condition === 'Undamaged')
  const damaged = returning.filter((r) => r.ln.condition === 'Damaged')
  const hasErrors = rows.some((r) => r.qtyErr || r.reasonErr)

  const update = (code: string, patch: Partial<Line>) => setLines((ls) => ({ ...ls, [code]: { ...ls[code], ...patch } }))

  const record = () => {
    setAttempted(true)
    if (!order || hasErrors || returning.length === 0) return
    const deltas: Record<string, number> = {}
    const restocked = undamaged.map((r) => {
      deltas[r.code] = (deltas[r.code] ?? 0) + r.q
      return { code: r.code, name: r.name, qty: r.q, location: r.location, before: products.find((p) => p.code === r.code)?.qty ?? 0 }
    })
    adjustStock(deltas)
    saveOrder({ ...order, lines: order.lines.map((l) => ({ ...l, returned: (l.returned ?? 0) + (returning.find((r) => r.code === l.code)?.q ?? 0) })) })
    const req = csRequests.find((r) => r.id === reqRef.trim().toUpperCase())
    if (req) updateCsRequest(req.id, { status: 'Restocked to Inventory', note: undamaged.length ? `Undamaged items returned to Shelf ${undamaged.map((r) => r.location).join(', ')}` : 'Inspected at dock; damaged items excluded from stock' })
    const id = 'RET-2026-0044'
    setSaved({ id, restocked, damaged: damaged.map((r) => ({ code: r.code, name: r.name, qty: r.q })) })
    toast({ tone: 'success', title: `Return ${id} recorded`, message: req ? `${req.id} updated for Customer Service` : order.id })
    window.scrollTo({ top: 0 })
  }

  const summary = (
    <>
      {undamaged.length > 0 && (
        <>
          {undamaged.map((r, i) => (
            <span key={r.code}>
              {i > 0 && ' '}
              {r.q} × {r.name} ({r.code})
            </span>
          ))}{' '}
          {undamaged.length === 1 && undamaged[0].q === 1 ? 'is' : 'are'} undamaged and go back to available Final Product stock at location {[...new Set(undamaged.map((r) => r.location))].join(', ')}.{' '}
        </>
      )}
      {damaged.length > 0 && (
        <>
          {damaged.map((r) => `${r.q} × ${r.name} (${r.code})`).join(', ')} {damaged.length === 1 && damaged[0].q === 1 ? 'is' : 'are'} recorded as damaged and {damaged.length === 1 && damaged[0].q === 1 ? 'is' : 'are'} not added to stock.
        </>
      )}
    </>
  )

  if (saved)
    return (
      <>
        <PageHeader breadcrumb={[{ label: 'Fulfillment' }, { label: 'Customer returns' }]} title="Return recorded" />
        <AlertBanner
          className="mb-5"
          variant="success"
          title="Return saved"
          message={`Return ${saved.id} recorded for ${orderId} against ${reqRef}. ${saved.restocked.length ? 'Undamaged Final Products were added back to available stock.' : 'No items were restocked.'} ${saved.damaged.length ? 'Damaged items were recorded and excluded from stock.' : ''}`}
        />
        <Card className="overflow-hidden">
          <CardHeader title="Stock updated" />
          <Table
            head={
              <>
                <th className={cx(TH, 'pl-6')}>Final Product</th>
                <th className={TH}>Condition</th>
                <th className={cx(TH, 'text-right')}>Returned</th>
                <th className={TH}>Location</th>
                <th className={cx(TH, 'pr-6 text-right')}>Stock before → after</th>
              </>
            }
          >
            {saved.restocked.map((r) => (
              <tr key={r.code}>
                <td className={cx(TD, 'pl-6 font-semibold')}>
                  <span className="text-muted mr-2">{r.code}</span>
                  {r.name}
                </td>
                <td className={TD}>
                  <Chip tone="ok">Undamaged</Chip>
                </td>
                <td className={cx(TD, 'text-right tabular-nums font-semibold text-ok')}>+{r.qty}</td>
                <td className={cx(TD, 'tabular-nums')}>{r.location}</td>
                <td className={cx(TD, 'pr-6 text-right tabular-nums font-heading font-semibold')}>
                  {r.before} → {r.before + r.qty}
                </td>
              </tr>
            ))}
            {saved.damaged.map((r) => (
              <tr key={r.code}>
                <td className={cx(TD, 'pl-6 font-semibold')}>
                  <span className="text-muted mr-2">{r.code}</span>
                  {r.name}
                </td>
                <td className={TD}>
                  <Chip tone="err">Damaged</Chip>
                </td>
                <td className={cx(TD, 'text-right tabular-nums')}>{r.qty}</td>
                <td className={cx(TD, 'text-muted')}>— (Excluded)</td>
                <td className={cx(TD, 'pr-6 text-right text-muted')}>Not added to stock</td>
              </tr>
            ))}
          </Table>
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-thead bg-subtle/60">
            <Button variant="secondary" icon={RotateCcw} onClick={() => (setSaved(null), setOrderId(null), setLookupError(null), setOrderInput(''), setReqRef(''))}>
              Handle another return
            </Button>
            <Button iconRight={ArrowRight} onClick={() => navigate('/workspace')}>
              Back to Home
            </Button>
          </div>
        </Card>
      </>
    )

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Fulfillment' }, { label: 'Customer returns' }]}
        title="Handle customer returns"
        description="Inspect Final Products returned against a handed-over customer order. Undamaged items go back to stock; damaged items are recorded and excluded."
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              if (orderId === 'ORD-2026-0720') {
                update('PRD-2001', { qty: '25' })
              } else {
                find(undefined, 'ORD-2026-0720')
                setTimeout(() => update('PRD-2001', { qty: '25' }), 0)
              }
            }}
          >
            Fill sample invalid data
          </Button>
        }
      />

      <Card className="p-5">
        <form onSubmit={find} className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
          <Field label="Customer Service Request Ref" htmlFor="rt-req">
            <TextInput id="rt-req" value={reqRef} onChange={(e) => setReqRef(e.target.value.toUpperCase())} />
          </Field>
          <Field label="Returned by (Sales Rep / CS ID)" htmlFor="rt-by">
            <TextInput id="rt-by" value={returnedBy} onChange={(e) => setReturnedBy(e.target.value.toUpperCase())} />
          </Field>
          <Field label="Customer order number" htmlFor="rt-order">
            <TextInput id="rt-order" icon={Search} value={orderInput} invalid={!!lookupError} onChange={(e) => (setOrderInput(e.target.value), setLookupError(null))} />
          </Field>
          <Button type="submit" icon={Search}>
            Find order
          </Button>
        </form>
        <p className="mt-3 text-xs text-muted">
          Recent lookups:{' '}
          {['ORD-2026-0720', 'ORD-2026-0731', 'ORD-2026-9999'].map((o, i) => (
            <span key={o}>
              {i > 0 && ' · '}
              <button type="button" onClick={() => find(undefined, o)} className="font-semibold text-brand hover:underline underline-offset-4 tabular-nums cursor-pointer">
                {o}
              </button>
            </span>
          ))}
        </p>
      </Card>

      {lookupError && <AlertBanner className="mt-5" variant="error" title="Order can’t be returned" message={lookupError} />}

      {order && (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line/70 bg-white px-5 py-3 text-sm">
            <span>
              <span className="text-muted">Order:</span> <span className="font-semibold tabular-nums">{order.id}</span>
            </span>
            <span className="text-line">·</span>
            <span>
              <span className="text-muted">Customer:</span> <span className="font-semibold">{order.customer}</span>
            </span>
            <span className="text-line">·</span>
            <span className="inline-flex items-center gap-2">
              <span className="text-muted">Item type:</span> <Chip tone="brand">Final Products only</Chip>
            </span>
            <span className="text-line">·</span>
            <span>
              <span className="text-muted">Status:</span> <span className="font-semibold">Handed over on {order.handedOverOn ?? 'today'}</span>
            </span>
          </div>

          {attempted && returning.length === 0 && !hasErrors && <AlertBanner className="mt-5" variant="error" title="Nothing to return" message="Enter the returned quantity for at least one Final Product." />}

          <Card className="mt-5 overflow-hidden">
            <Table
              head={
                <>
                  <th className={cx(TH, 'pl-6')}>Product code</th>
                  <th className={TH}>Final Product name</th>
                  <th className={cx(TH, 'text-right')}>Handed over</th>
                  <th className={TH}>Returned quantity</th>
                  <th className={TH}>Condition</th>
                  <th className={TH}>Reason for return</th>
                  <th className={cx(TH, 'pr-6')}>Restock location</th>
                </>
              }
            >
              {rows.map((r) => {
                const bad = !!r.qtyErr || (attempted && !!r.reasonErr)
                return (
                  <tr key={r.code} className={cx('align-top', bad ? 'bg-warn-bg' : 'hover:bg-subtle/60')}>
                    <td className={cx(TD, 'pl-6 pt-[18px] font-semibold tabular-nums', bad && 'shadow-[inset_3px_0_0_#B0772D]')}>{r.code}</td>
                    <td className={cx(TD, 'pt-[18px] font-semibold text-ink min-w-[160px]')}>{r.name}</td>
                    <td className={cx(TD, 'pt-[18px] text-right tabular-nums')}>{r.handed}</td>
                    <td className={TD}>
                      <CellInput aria-label={`Returned quantity for ${r.code}`} inputMode="numeric" value={r.ln.qty} invalid={!!r.qtyErr} onChange={(e) => update(r.code, { qty: e.target.value.replace(/[^\d]/g, '') })} className="w-[68px] text-right" />
                      {r.qtyErr && <p className="mt-1 text-xs font-semibold text-err whitespace-nowrap">{r.qtyErr}</p>}
                    </td>
                    <td className={TD}>
                      <div role="radiogroup" aria-label={`Condition for ${r.code}`} className="inline-flex rounded-lg border border-line bg-white p-0.5">
                        {(['Undamaged', 'Damaged'] as Condition[]).map((c) => (
                          <label key={c} className={cx('inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors', r.ln.condition === c ? (c === 'Undamaged' ? 'bg-ok-bg text-ok' : 'bg-err-bg text-err') : 'text-muted hover:bg-subtle')}>
                            <input type="radio" className="sr-only" name={`cond-${r.code}`} checked={r.ln.condition === c} onChange={() => update(r.code, { condition: c })} />
                            {c}
                          </label>
                        ))}
                      </div>
                    </td>
                    <td className={TD}>
                      <CellInput aria-label={`Reason for ${r.code}`} value={r.ln.reason} invalid={attempted && !!r.reasonErr} onChange={(e) => update(r.code, { reason: e.target.value })} className="w-[170px]" placeholder="Reason" />
                      {attempted && r.reasonErr && <p className="mt-1 text-xs font-semibold text-err">{r.reasonErr}</p>}
                    </td>
                    <td className={cx(TD, 'pr-6 pt-[18px] tabular-nums', r.ln.condition === 'Damaged' ? 'text-muted' : 'font-semibold')}>{r.location}</td>
                  </tr>
                )
              })}
            </Table>
            <div className="px-6 py-4 border-t border-thead bg-subtle/60 space-y-4">
              {returning.length > 0 && <AlertBanner variant="info" title="Summary" message={summary} />}
              <div className="flex justify-end">
                <Button icon={CheckCircle2} onClick={record} disabled={hasErrors}>
                  Record return
                </Button>
              </div>
            </div>
          </Card>
        </>
      )}
    </>
  )
}
