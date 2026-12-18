import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, Search } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Chip, PageHeader, Stepper, TextInput, cx } from '../components/ui'
import { ItemCell, Meta, TD, TH, Table } from '../components/DataTable'
import { navigate } from '../lib/router'
import { EXPIRY_WARNING_DAYS } from '../lib/catalog'
import { useStore, type InspectionResult, type PendingReceipt } from '../lib/store'

const STEPS = ['Select pending receipt', 'Record inspection results', 'Confirmation']

type Draft = Record<string, { accepted: string; damaged: string; incorrect: string; notes: string }>

const numberValue = (value: string) => (value.trim() === '' ? NaN : Number(value))
const expiredQuantity = (line: PendingReceipt['lines'][number]) =>
  line.trackingRecords?.filter((record) => record.expiryStatus === 'Expired').reduce((sum, record) => sum + record.qty, 0) ?? 0
const nearExpiryQuantity = (line: PendingReceipt['lines'][number]) =>
  line.trackingRecords?.filter((record) => record.expiryStatus === 'Near-Expiry').reduce((sum, record) => sum + record.qty, 0) ?? 0

function initialDraft(receipt: PendingReceipt): Draft {
  return Object.fromEntries(
    receipt.lines.map((line) => {
      const expired = expiredQuantity(line)
      return [
        line.code,
        {
          accepted: String(line.received - expired),
          damaged: String(expired),
          incorrect: '0',
          notes: expired ? `${expired} expired ${line.unit} quarantined; remaining quantity pending physical inspection.` : 'Inspection passed.',
        },
      ]
    }),
  )
}

export function InspectItems() {
  const { pendingReceipts, completeInspection, qtyOf, toast } = useStore()
  const [receipt, setReceipt] = useState<PendingReceipt | null>(null)
  const [draft, setDraft] = useState<Draft>({})
  const [attempted, setAttempted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<null | { receipt: PendingReceipt; results: InspectionResult[]; before: Record<string, number> }>(null)

  const checks = useMemo(
    () =>
      receipt?.lines.map((line) => {
        const row = draft[line.code] ?? { accepted: '', damaged: '', incorrect: '', notes: '' }
        const accepted = numberValue(row.accepted)
        const damaged = numberValue(row.damaged)
        const incorrect = numberValue(row.incorrect)
        const complete = [accepted, damaged, incorrect].every((value) => Number.isFinite(value) && value >= 0)
        const total = complete ? accepted + damaged + incorrect : NaN
        const expired = expiredQuantity(line)
        const error = !complete
          ? 'Enter all three quantities.'
          : total !== line.received
            ? `Accepted + Damaged + Incorrect must equal ${line.received} ${line.unit}.`
            : accepted > line.received - expired
              ? `${expired} expired ${line.unit} cannot be accepted into usable stock.`
              : damaged + incorrect < expired
                ? `Quarantine at least ${expired} expired ${line.unit}.`
            : !row.notes.trim()
              ? 'Add inspection notes.'
              : null
        return { line, row, accepted, damaged, incorrect, total, expired, error }
      }) ?? [],
    [draft, receipt],
  )

  const selectReceipt = (item: PendingReceipt) => {
    setReceipt(item)
    setDraft(initialDraft(item))
    setAttempted(false)
  }

  const update = (code: string, key: keyof Draft[string], value: string) => {
    const next = key === 'notes' ? value : value.replace(/[^\d]/g, '')
    setDraft((current) => ({ ...current, [code]: { ...current[code], [key]: next } }))
  }

  const confirm = () => {
    setAttempted(true)
    if (!receipt || checks.some((check) => check.error)) return
    const results = checks.map<InspectionResult>((check) => ({
      code: check.line.code,
      accepted: check.accepted,
      damaged: check.damaged,
      incorrect: check.incorrect,
      notes: check.row.notes.trim(),
    }))
    const before = Object.fromEntries(receipt.lines.map((line) => [line.code, qtyOf(line.code)]))
    setSaving(true)
    setTimeout(() => {
      completeInspection(receipt.id, results)
      setSaved({ receipt, results, before })
      setSaving(false)
      toast({ tone: 'success', title: `Inspection saved for ${receipt.id}`, message: 'Accepted stock is available and awaiting storage.' })
      window.scrollTo({ top: 0 })
    }, 450)
  }

  if (saved) return <InspectionSaved saved={saved} />

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Receiving & Storage' }, { label: 'Inspect items' }]}
        title="Inspect items"
        description="Inspect pending receipts, quarantine rejected quantities, and release accepted items into usable stock."
        actions={
          receipt ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const first = receipt.lines[0]
                setDraft((current) => ({ ...current, [first.code]: { ...current[first.code], accepted: String(first.received), damaged: '1', incorrect: '0', notes: '' } }))
                setAttempted(true)
              }}
            >
              Fill sample invalid data
            </Button>
          ) : undefined
        }
      />

      <Stepper steps={STEPS} current={receipt ? 2 : 1} />

      {!receipt && (
        <div className="space-y-5">
          {pendingReceipts.length === 0 ? (
            <AlertBanner
              variant="info"
              title="No receipts are pending inspection"
              message="Confirm a raw-material or final-product receipt first. It will appear here with its source, received quantities, and batch details."
              action={
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => navigate('/receiving')}>
                    Receive raw materials
                  </Button>
                  <Button size="sm" onClick={() => navigate('/receiving-final')}>
                    Receive final products
                  </Button>
                </div>
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <CardHeader title="Pending inspection queue" description={`${pendingReceipts.length} receipt${pendingReceipts.length === 1 ? '' : 's'} waiting for warehouse inspection.`} />
              <Table
                head={
                  <>
                    <th className={cx(TH, 'pl-6')}>Receipt</th>
                    <th className={TH}>Source</th>
                    <th className={TH}>Received items</th>
                    <th className={TH}>Status</th>
                    <th className={cx(TH, 'pr-6')}>Action</th>
                  </>
                }
              >
                {pendingReceipts.map((item) => (
                  <tr key={item.id} className="hover:bg-subtle/60">
                    <td className={cx(TD, 'pl-6')}>
                      <span className="block font-semibold text-ink tabular-nums">{item.id}</span>
                      <span className="block text-xs text-muted">{item.date}</span>
                    </td>
                    <td className={TD}>
                      <span className="block font-semibold text-ink">{item.sourceRef}</span>
                      <span className="block text-xs text-muted">{item.sourceName}</span>
                    </td>
                    <td className={TD}>{item.lines.map((line) => `${line.code} · ${line.received} ${line.unit}`).join(', ')}</td>
                    <td className={TD}>
                      <Chip tone="warn">Pending Inspection</Chip>
                    </td>
                    <td className={cx(TD, 'pr-6')}>
                      <Button size="sm" icon={Search} onClick={() => selectReceipt(item)}>
                        Inspect receipt
                      </Button>
                    </td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
        </div>
      )}

      {receipt && (
        <div className="space-y-5">
          <Card>
            <CardHeader
              title={`Receipt ${receipt.id}`}
              description="Confirm every quantity after physically inspecting the received goods."
              actions={<Chip tone="warn">Pending Inspection</Chip>}
            />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-6 py-4 text-sm md:grid-cols-3 lg:grid-cols-6">
              <Meta label="Receipt source" value={receipt.source} />
              <Meta label="Source reference" value={<span className="font-semibold tabular-nums">{receipt.sourceRef}</span>} />
              <Meta label="Supplier / department" value={receipt.sourceName} />
              <Meta label="Delivery document" value={receipt.documentRef} />
              <Meta label="Receiving slip" value={<span className="font-semibold tabular-nums">{receipt.slip}</span>} />
              <Meta label="Status" value="Pending Inspection" />
            </dl>
          </Card>

          {checks.some((check) => check.expired > 0) && (
            <AlertBanner
              variant="error"
              title="Expired batches require quarantine"
              message={`This receipt contains ${checks.reduce((sum, check) => sum + check.expired, 0)} expired units. Expired quantities are prefilled as Damaged/Quarantined and cannot be accepted into usable stock or issued to production.`}
            />
          )}
          {checks.some((check) => nearExpiryQuantity(check.line) > 0) && (
            <AlertBanner
              variant="warning"
              title="Near-Expiry batches · FEFO priority"
              message={`${checks.reduce((sum, check) => sum + nearExpiryQuantity(check.line), 0)} units are within the configured ${EXPIRY_WARNING_DAYS}-day expiry-warning period. If accepted, store and issue these batches first under FEFO. Warehouse Worker and Warehouse Manager alerts remain active.`}
            />
          )}

          {attempted && checks.some((check) => check.error) && (
            <AlertBanner variant="error" title="Complete the inspection results" message="Every line needs valid disposition quantities that equal the received total, plus inspection notes." />
          )}

          <Card className="overflow-hidden">
            <Table
              head={
                <>
                  <th className={cx(TH, 'pl-6')}>Received item</th>
                  <th className={TH}>Batch / lot details</th>
                  <th className={cx(TH, 'text-right')}>Received</th>
                  <th className={TH}>Accepted</th>
                  <th className={TH}>Damaged</th>
                  <th className={TH}>Incorrect</th>
                  <th className={cx(TH, 'pr-6')}>Inspection notes</th>
                </>
              }
            >
              {checks.map((check) => {
                const invalid = attempted && !!check.error
                return (
                  <tr key={check.line.code} className={cx('align-top', check.expired > 0 ? 'bg-err-bg/60' : invalid ? 'bg-warn-bg' : 'hover:bg-subtle/40')}>
                    <td className={cx(TD, 'pl-6', (invalid || check.expired > 0) && 'shadow-[inset_3px_0_0_#A70C0C]')}>
                      <ItemCell code={check.line.code} name={check.line.name} />
                      {check.expired > 0 && <span className="mt-1 block text-xs font-semibold text-err">{check.expired} expired · quarantine required</span>}
                    </td>
                    <td className={cx(TD, 'text-[13px]')}>
                      {check.line.trackingRecords?.length ? (
                        check.line.trackingRecords.map((record) => (
                          <span key={record.id} className="mb-1 block last:mb-0">
                            <span className="block font-semibold tabular-nums">{record.batch}{record.roll ? ` · ${record.roll}` : ''} · {record.qty} {check.line.unit}</span>
                            {(record.shade || record.expiry) && <span className="block text-xs text-muted">{record.shade ?? 'No shade lot'}{record.productionDate ? ` · Mfg ${record.productionDate}` : ''}{record.shelfLifeMonths ? ` · Shelf Life ${record.shelfLifeMonths} months` : ''}{record.expiry ? ` · Expiry ${record.expiry}` : ''}</span>}
                            {record.expiryStatus && (
                              <span className="mt-0.5 block">
                                <Chip tone={record.expiryStatus === 'Valid' ? 'ok' : record.expiryStatus === 'Near-Expiry' ? 'warn' : 'err'}>{record.expiryStatus}</Chip>
                                {record.expiryStatus === 'Near-Expiry' && <span className="ml-1.5 text-xs font-semibold text-warn">FEFO priority</span>}
                                {record.expiryStatus === 'Expired' && <span className="ml-1.5 text-xs font-semibold text-err">Quarantine · production blocked</span>}
                              </span>
                            )}
                          </span>
                        ))
                      ) : (
                        <>
                          <span className="block font-semibold tabular-nums">{check.line.batch}</span>
                          {check.line.shade && <span className="block text-xs text-muted">{check.line.shade}</span>}
                          {check.line.expiry && <span className="block text-xs text-muted">Expiry {check.line.expiry}</span>}
                        </>
                      )}
                    </td>
                    <td className={cx(TD, 'pt-[18px] text-right font-semibold tabular-nums whitespace-nowrap')}>
                      {check.line.received} {check.line.unit}
                    </td>
                    {(['accepted', 'damaged', 'incorrect'] as const).map((key) => (
                      <td key={key} className={TD}>
                        <CellInput
                          aria-label={`${key} quantity for ${check.line.code}`}
                          inputMode="numeric"
                          value={check.row[key]}
                          invalid={invalid}
                          onChange={(event) => update(check.line.code, key, event.target.value)}
                          className="w-[72px] text-right"
                        />
                      </td>
                    ))}
                    <td className={cx(TD, 'pr-6 min-w-[240px]')}>
                      <TextInput
                        aria-label={`Inspection notes for ${check.line.code}`}
                        value={check.row.notes}
                        invalid={invalid && !check.row.notes.trim()}
                        onChange={(event) => update(check.line.code, 'notes', event.target.value)}
                      />
                      {invalid && <p className="mt-1 text-xs font-semibold text-err">{check.error}</p>}
                    </td>
                  </tr>
                )
              })}
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-thead bg-subtle/60 px-6 py-4">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => (setReceipt(null), setAttempted(false))}>
                Back to queue
              </Button>
              <Button icon={ClipboardCheck} onClick={confirm} loading={saving}>
                Save inspection results
              </Button>
            </div>
          </Card>
        </div>
      )}
    </>
  )
}

function InspectionSaved({
  saved,
}: {
  saved: { receipt: PendingReceipt; results: InspectionResult[]; before: Record<string, number> }
}) {
  const resultByCode = Object.fromEntries(saved.results.map((result) => [result.code, result]))
  const rejected = saved.results.reduce((sum, result) => sum + result.damaged + result.incorrect, 0)
  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Receiving & Storage' }, { label: 'Inspect items' }]} title="Inspection saved" />
      <Stepper steps={STEPS} current={4} />
      <AlertBanner
        className="mb-5"
        variant="success"
        title={`Inspection completed for ${saved.receipt.id}`}
        message={`${saved.receipt.lines.length} line item${saved.receipt.lines.length === 1 ? '' : 's'} inspected. Accepted quantities were added to stock and moved to the Store Items queue${rejected ? `; ${rejected} rejected item${rejected === 1 ? ' was' : 's were'} quarantined for review` : ''}.`}
      />
      <Card className="overflow-hidden">
        <CardHeader title="Inspection and stock summary" description="Stock movements are permanent and include accepted quantities only." />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Item</th>
              <th className={cx(TH, 'text-right')}>Before</th>
              <th className={cx(TH, 'text-right')}>Accepted</th>
              <th className={cx(TH, 'text-right')}>Quarantined</th>
              <th className={cx(TH, 'pr-6 text-right')}>After</th>
            </>
          }
        >
          {saved.receipt.lines.map((line) => {
            const result = resultByCode[line.code]
            const quarantined = result.damaged + result.incorrect
            return (
              <tr key={line.code}>
                <td className={cx(TD, 'pl-6')}>
                  <ItemCell code={line.code} name={line.name} />
                </td>
                <td className={cx(TD, 'text-right tabular-nums')}>{saved.before[line.code]}</td>
                <td className={cx(TD, 'text-right font-semibold text-ok tabular-nums')}>+{result.accepted}</td>
                <td className={cx(TD, 'text-right tabular-nums', quarantined ? 'font-semibold text-err' : 'text-muted')}>{quarantined}</td>
                <td className={cx(TD, 'pr-6 text-right font-heading font-semibold tabular-nums')}>{saved.before[line.code] + result.accepted}</td>
              </tr>
            )
          })}
        </Table>
        <div className="flex flex-wrap justify-end gap-2 border-t border-thead bg-subtle/60 px-6 py-4">
          <Button variant="secondary" onClick={() => navigate('/workspace')}>
            Back to Home
          </Button>
          <Button iconRight={ArrowRight} onClick={() => navigate('/putaway')}>
            Store accepted items
          </Button>
        </div>
      </Card>
    </>
  )
}
