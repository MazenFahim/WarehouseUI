import { useState } from 'react'
import { Plus, RotateCcw, Send, Trash2 } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Chip, Field, PageHeader, Select, StatusChip, TextInput, cx } from '../components/ui'
import { TD, TH, Table } from '../components/DataTable'
import { canAccess } from '../lib/roles'
import { nowTime } from '../lib/ops'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'

type Line = { code: string; qty: string }

export function NewOrder() {
  const { products, orders, saveOrder, activeRole, toast } = useStore()
  const nextId = `ORD-2026-${String(Math.max(...orders.map((o) => Number(o.id.slice(-4)))) + 1).padStart(4, '0')}`
  const [customer, setCustomer] = useState('Peak Mountain Retail')
  const [address, setAddress] = useState('12 Nile St, Cairo')
  const [lines, setLines] = useState<Line[]>([
    { code: 'PRD-2001', qty: '20' },
    { code: 'PRD-2002', qty: '10' },
    { code: 'PRD-2003', qty: '30' },
  ])
  const activeProducts = products.filter((product) => !product.archived)
  const [addCode, setAddCode] = useState(activeProducts[0]?.code ?? '')
  const [addQty, setAddQty] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [attempted, setAttempted] = useState(false)
  const [submitted, setSubmitted] = useState<string | null>(null)

  const prod = (c: string) => products.find((p) => p.code === c)
  const rows = lines.map((l) => {
    const p = prod(l.code)!
    const q = Number(l.qty)
    const invalid = !/^\d+$/.test(l.qty) || q <= 0
    const short = !invalid && q > p.qty
    return { ...l, p, q, invalid, short }
  })
  const shortRows = rows.filter((r) => r.short)
  const blocked = rows.some((r) => r.invalid || r.short) || !customer.trim() || !address.trim() || rows.length === 0

  const add = () => {
    const q = Number(addQty)
    if (lines.some((l) => l.code === addCode)) return setAddError(`${addCode} is already on this order — change its quantity in the table.`)
    if (!/^\d+$/.test(addQty) || q <= 0) return setAddError('Enter a quantity greater than 0.')
    setLines((ls) => [...ls, { code: addCode, qty: addQty }])
    setAddQty('')
    setAddError(null)
  }

  const submit = () => {
    setAttempted(true)
    if (blocked) return window.scrollTo({ top: 0, behavior: 'smooth' })
    const time = nowTime()
    saveOrder({
      id: nextId,
      customer: customer.trim(),
      address: address.trim(),
      submittedAt: `Today ${time}`,
      status: 'Submitted',
      lines: rows.map((r) => ({ code: r.code, name: r.p.name, location: r.p.location, ordered: r.q })),
    })
    toast({ tone: 'success', title: `${nextId} submitted to warehouse`, message: `${rows.length} Final Products for ${customer.trim()}` })
    if (activeRole && canAccess(activeRole, '/picking')) navigate(`/picking?new=${nextId}`)
    else setSubmitted(nextId)
  }

  if (submitted)
    return (
      <>
        <PageHeader breadcrumb={[{ label: 'Sales' }, { label: 'New customer order' }]} title="Order submitted" />
        <AlertBanner className="mb-5" variant="success" title="Sent to the warehouse" message={`${submitted} for ${customer} was submitted at ${nowTime()}. The warehouse team has been notified and will start picking.`} />
        <Button
          icon={RotateCcw}
          onClick={() => {
            setSubmitted(null)
            setLines([])
            setAttempted(false)
          }}
        >
          Create another order
        </Button>
      </>
    )

  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Sales' }, { label: 'New customer order' }]} title="New customer order" description="Add the Final Products the customer wants. Stock is checked live so the warehouse only receives orders it can fulfil." />

      {shortRows.map((r) => (
        <AlertBanner
          key={r.code}
          className="mb-3"
          variant="warning"
          title="Not enough stock"
          message={`Not enough Final Product stock for ${r.p.name} (${r.code}): ${r.q} ordered, ${r.p.qty} available. Lower the quantity or remove it before submitting to the warehouse.`}
        />
      ))}
      {attempted && (!customer.trim() || !address.trim()) && <AlertBanner className="mb-3" variant="error" title="Customer details missing" message="Enter the customer and delivery address." />}
      {attempted && rows.length === 0 && <AlertBanner className="mb-3" variant="error" title="No products" message="Add at least one Final Product to the order." />}

      <Card className="mt-2">
        <CardHeader title="Customer details" />
        <div className="grid gap-4 p-6 md:grid-cols-3">
          <Field label="Customer" htmlFor="no-cust" required error={attempted && !customer.trim() ? 'Required.' : null}>
            <TextInput id="no-cust" value={customer} invalid={attempted && !customer.trim()} onChange={(e) => setCustomer(e.target.value)} />
          </Field>
          <Field label="Delivery address" htmlFor="no-addr" required error={attempted && !address.trim() ? 'Required.' : null}>
            <TextInput id="no-addr" value={address} invalid={attempted && !address.trim()} onChange={(e) => setAddress(e.target.value)} />
          </Field>
          <Field label="Order number" htmlFor="no-id">
            <TextInput id="no-id" value={`${nextId} (assigned automatically)`} readOnly className="text-muted" />
          </Field>
        </div>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Final Products" />
        <div className="px-6 py-5 border-b border-thead bg-subtle/50">
          <div className="grid gap-3 md:grid-cols-[1.6fr_0.6fr_auto] md:items-end">
            <Field label="Final Product" htmlFor="no-add">
              <Select id="no-add" value={addCode} onChange={(e) => (setAddCode(e.target.value), setAddError(null))}>
                {activeProducts.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code} {p.name} ({p.qty} available)
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Quantity" htmlFor="no-qty">
              <TextInput id="no-qty" inputMode="numeric" value={addQty} invalid={!!addError} onChange={(e) => (setAddQty(e.target.value.replace(/[^\d]/g, '')), setAddError(null))} onKeyDown={(e) => e.key === 'Enter' && add()} />
            </Field>
            <Button variant="secondary" icon={Plus} onClick={add}>
              Add final product
            </Button>
          </div>
          {addError && <p className="mt-2 text-xs font-semibold text-err">{addError}</p>}
        </div>
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Product code</th>
              <th className={TH}>Product name</th>
              <th className={TH}>Item type</th>
              <th className={TH}>Quantity</th>
              <th className={cx(TH, 'text-right')}>Available</th>
              <th className={TH}>Stock check</th>
              <th className={cx(TH, 'pr-6 text-right')}>Action</th>
            </>
          }
        >
          {rows.map((r) => (
            <tr key={r.code} className={cx('align-top', r.short || r.invalid ? 'bg-warn-bg' : 'hover:bg-subtle/60')}>
              <td className={cx(TD, 'pl-6 pt-[18px] font-semibold tabular-nums', (r.short || r.invalid) && 'shadow-[inset_3px_0_0_#B0772D]')}>{r.code}</td>
              <td className={cx(TD, 'pt-[18px] font-semibold min-w-[160px]')}>{r.p.name}</td>
              <td className={cx(TD, 'pt-4')}>
                <StatusChip status="Final Product" />
              </td>
              <td className={TD}>
                <CellInput aria-label={`Quantity for ${r.code}`} inputMode="numeric" value={r.qty} invalid={r.short || r.invalid} onChange={(e) => setLines((ls) => ls.map((l) => (l.code === r.code ? { ...l, qty: e.target.value.replace(/[^\d]/g, '') } : l)))} className="w-[72px] text-right" />
              </td>
              <td className={cx(TD, 'pt-[18px] text-right tabular-nums')}>{r.p.qty}</td>
              <td className={cx(TD, 'pt-4 min-w-[170px]')}>
                {r.invalid ? <span className="text-xs font-semibold text-err">Enter a quantity</span> : r.short ? <span className="text-xs font-semibold text-err">Not enough stock: {r.p.qty} available</span> : <Chip tone="ok">Enough stock</Chip>}
              </td>
              <td className={cx(TD, 'pr-6 text-right')}>
                <Button size="sm" variant="danger-outline" icon={Trash2} onClick={() => setLines((ls) => ls.filter((l) => l.code !== r.code))}>
                  Remove
                </Button>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="px-6 py-10 text-center text-sm text-muted">
                No Final Products added yet.
              </td>
            </tr>
          )}
        </Table>
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-thead bg-subtle/60">
          <p className="text-xs text-muted">{blocked ? 'Fix the highlighted lines before submitting.' : `${rows.length} Final Products · ${rows.reduce((s, r) => s + r.q, 0)} units`}</p>
          <Button icon={Send} onClick={submit} disabled={rows.some((r) => r.short || r.invalid)}>
            Submit to warehouse
          </Button>
        </div>
      </Card>
    </>
  )
}
