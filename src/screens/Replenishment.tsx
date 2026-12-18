import { useState, type FormEvent } from 'react'
import { Factory, Send, ShoppingCart } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, Field, PageHeader, StatusChip, TextInput, cx } from '../components/ui'
import { TD, TH, Table } from '../components/DataTable'
import { isLow, replenishmentItems } from '../lib/inventory'
import { type Route } from '../lib/router'
import { formatLastLogin, useStore, type ReplenishmentRequest } from '../lib/store'

const DEFAULT_QTY = '100'
const DEFAULT_NOTE = 'Needed before Monday’s swimwear production run.'

export function RequestDetails({ request }: { request: ReplenishmentRequest }) {
  return (
    <span className="block break-words">
      <span className="block">Requested quantity: {request.qty} {request.unit}</span>
      <span className="block whitespace-pre-wrap">Shortage reason: {request.shortageReason}</span>
      {request.note && <span className="block whitespace-pre-wrap">Note: {request.note}</span>}
      <span className="block">Submitted: <time dateTime={request.submittedAt}>{formatLastLogin(request.submittedAt)}</time></span>
    </span>
  )
}

export function Replenishment({ route }: { route: Route }) {
  const { requests, addRequest, toast, qtyOf, products } = useStore()
  const items = replenishmentItems(qtyOf, products).filter((i) => isLow(i) || i.qty === 0 || requests.some((request) => request.code === i.code))
  const initial = route.query.get('item') ?? ''
  const [selected, setSelected] = useState(initial)
  const [qty, setQty] = useState(DEFAULT_QTY)
  const [note, setNote] = useState(DEFAULT_NOTE)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [qtyError, setQtyError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<ReplenishmentRequest | null>(null)
  const [confirmAdditional, setConfirmAdditional] = useState(false)

  const item = items.find((i) => i.code === selected) ?? items[0]
  const existing = requests.find((r) => r.code === item?.code && r.status === 'Pending Review')
  const unit = item?.unit ?? ''
  const RecipientIcon = item?.recipient === 'Procurement Officer' ? ShoppingCart : Factory

  const select = (code: string) => {
    setSelected(code)
    setQty(DEFAULT_QTY)
    setNote(DEFAULT_NOTE)
    setReason('')
    setReasonError(null)
    setQtyError(null)
    setConfirmAdditional(false)
  }

  const cancel = () => {
    setQty(DEFAULT_QTY)
    setNote(DEFAULT_NOTE)
    setReason('')
    setReasonError(null)
    setQtyError(null)
  }

  const sendRequest = (confirmButton?: HTMLButtonElement) => {
    if (confirmButton?.disabled) return
    if (!item || (!isLow(item) && item.qty !== 0)) return
    const n = Number(qty)
    const invalidQty = !qty.trim() || !Number.isSafeInteger(n) || n <= 0
    setQtyError(invalidQty ? 'Enter a whole quantity greater than 0.' : null)
    setReasonError(reason.trim() ? null : 'Enter the shortage reason.')
    if (invalidQty || !reason.trim()) return
    if (existing && !confirmButton) {
      setConfirmAdditional(true)
      return
    }
    if (confirmButton) confirmButton.disabled = true
    const req = addRequest({ code: item.code, qty: n, unit, recipient: item.recipient, note, shortageReason: reason })
    setConfirmAdditional(false)
    setConfirmation(req)
    toast({ tone: 'success', title: `Request ${req.id} sent`, message: `${n} ${unit} of ${item.name}` })
  }

  const send = (e: FormEvent) => {
    e.preventDefault()
    sendRequest()
  }

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Low stock & replenishment' }]}
        title="Low stock & replenishment"
        description="Items at or below their reorder level. Select an item to send a replenishment or production request — it’s routed to the right team automatically."
      />

      {confirmation && <AlertBanner className="mb-5" variant="success" title="Request sent" message={<><span>Request {confirmation.id} · {confirmation.status} · Sent to {confirmation.recipient} for {confirmation.code}.</span><RequestDetails request={confirmation} /></>} onClose={() => setConfirmation(null)} />}

      <Card className="overflow-hidden">
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6 w-16')}>Select</th>
              <th className={TH}>Item code</th>
              <th className={TH}>Item name</th>
              <th className={TH}>Item type</th>
              <th className={TH}>Source</th>
              <th className={cx(TH, 'text-right')}>Current qty</th>
              <th className={cx(TH, 'text-right')}>Reorder level</th>
              <th className={cx(TH, 'pr-6')}>Directed to</th>
            </>
          }
        >
          {items.map((i) => {
            const on = i.code === item?.code
            const req = requests.find((r) => r.code === i.code)
            return (
              <tr key={i.code} onClick={() => select(i.code)} className={cx('cursor-pointer transition-colors', on ? 'bg-brand-selected' : 'hover:bg-subtle/60')}>
                <td className={cx(TD, 'pl-6', on && 'shadow-[inset_3px_0_0_#2A5D34]')}>
                  <input
                    type="radio"
                    name="low-stock"
                    aria-label={`Select ${i.name}`}
                    checked={on}
                    onChange={() => select(i.code)}
                    className="appearance-none size-4 rounded-full border border-field bg-white checked:border-[5px] checked:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand cursor-pointer align-middle"
                  />
                </td>
                <td className={cx(TD, 'font-semibold tabular-nums whitespace-nowrap')}>{i.code}</td>
                <td className={cx(TD, 'font-semibold text-ink min-w-[170px]')}>{i.name}</td>
                <td className={TD}>
                  <StatusChip status={i.type} />
                </td>
                <td className={cx(TD, 'whitespace-nowrap')}>{i.source}</td>
                <td className={cx(TD, 'text-right font-semibold text-warn tabular-nums whitespace-nowrap')}>{i.qty} {i.unit}</td>
                <td className={cx(TD, 'text-right text-muted tabular-nums whitespace-nowrap')}>{i.reorder} {i.unit}</td>
                <td className={cx(TD, 'pr-6 min-w-[200px]')}>
                  <span className="block font-semibold text-ink">{i.recipient}</span>
                  {i.lastSupplied && <span className="block text-xs text-muted">Last supplied by: {i.lastSupplied}</span>}
                  {req && (
                    <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-warn">
                      <StatusChip status="Pending" label={req.status} className="h-5" /> {req.id}
                    </span>
                  )}
                </td>
              </tr>
            )
          })}
          {!items.length && <tr><td colSpan={8} className="px-6 py-8 text-center text-sm text-muted">No items at or below reorder level.</td></tr>}
        </Table>
      </Card>

      {item && <Card className="mt-6">
        <CardHeader
          title={item.recipient === 'Procurement Officer' ? 'Replenishment request' : 'Production request'}
          description="Review the routing summary, then confirm the quantity needed."
        />
        <form onSubmit={send} noValidate className="p-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="rounded-lg border border-thead bg-subtle/60 p-5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-sm">
              <dt className="text-muted">Selected item</dt>
              <dd className="font-semibold text-ink">
                {item.code} · {item.name}
              </dd>
              <dt className="text-muted">Item type</dt>
              <dd>
                <StatusChip status={item.type} />
              </dd>
              <dt className="text-muted">Current qty</dt>
              <dd className="font-semibold text-warn tabular-nums">{item.qty} {unit}</dd>
              <dt className="text-muted">Reorder level</dt>
              <dd className="tabular-nums text-ink">{item.reorder} {unit}</dd>
              {item.source === 'Supplier PO' && (
                <>
                  <dt className="text-muted">Last supplied by</dt>
                  <dd className="text-ink">{item.lastSupplied ?? 'No previous supplier PO on record'}</dd>
                </>
              )}
            </dl>
            <div className="mt-4 pt-4 border-t border-thead flex items-center gap-3">
              <span className="grid place-items-center size-9 rounded-lg bg-brand text-white shrink-0">
                <RecipientIcon size={17} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Auto-routed recipient</p>
                <p className="font-semibold text-ink">{item.recipient}</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted leading-relaxed">
              Raw Materials and purchased Final Products go to the Procurement Officer. Manufactured Final Products go to the Manufacturing Representative.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            {existing && (
              <AlertBanner variant="warning" title="Warning:" message={<><span className="block">Pending request {existing.id} ({existing.status}) already exists for this item. Submitting will create an additional request.</span><span>Sent to {existing.recipient}.</span><RequestDetails request={existing} /></>} />
            )}
            <Field label="Required quantity" htmlFor="rq-qty" required error={qtyError} hint={`Unit: ${unit}`}>
              <TextInput
                id="rq-qty"
                inputMode="numeric"
                value={qty}
                invalid={!!qtyError}
                onChange={(e) => {
                  setQty(e.target.value.replace(/[^\d]/g, ''))
                  setQtyError(null)
                  setConfirmAdditional(false)
                }}
                className="max-w-[180px] tabular-nums"
              />
            </Field>
            <Field label="Shortage reason" htmlFor="rq-reason" required error={reasonError}>
              <TextInput id="rq-reason" required value={reason} invalid={!!reasonError} onChange={(e) => { setReason(e.target.value); setReasonError(null); setConfirmAdditional(false) }} />
            </Field>
            <Field label="Note for recipient (optional)" htmlFor="rq-note">
              <textarea
                id="rq-note"
                rows={3}
                value={note}
                onChange={(e) => { setNote(e.target.value); setConfirmAdditional(false) }}
                className="w-full rounded-lg border border-field bg-subtle px-3 py-2 text-sm text-ink resize-y focus:outline-none focus:bg-white focus:border-brand focus:ring-2 focus:ring-brand/25"
              />
            </Field>
            <div className="mt-auto flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={confirmAdditional ? () => setConfirmAdditional(false) : cancel}>
                Cancel
              </Button>
              <Button key={confirmAdditional ? 'confirm' : 'send'} type={confirmAdditional ? 'button' : 'submit'} icon={Send} disabled={!isLow(item) && item.qty !== 0} onClick={confirmAdditional ? (event) => sendRequest(event.currentTarget) : undefined}>
                {confirmAdditional ? 'Confirm additional request' : 'Send request'}
              </Button>
            </div>
          </div>
        </form>
      </Card>}
    </>
  )
}
