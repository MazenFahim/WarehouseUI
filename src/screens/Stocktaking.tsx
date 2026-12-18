import { useState } from 'react'
import { CheckCircle2, ClipboardCheck, Save, Send, XCircle } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Chip, Dialog, Field, PageHeader, RadioGroup, StatusChip, cx } from '../components/ui'
import { Meta, TD, TH, Table } from '../components/DataTable'
import { COUNT_ITEMS, itemsForStocktake, nowTime, type Stocktake } from '../lib/ops'
import { matchesType, type TypeFilter } from '../lib/inventory'
import { navigate, type Route } from '../lib/router'
import { useStore } from '../lib/store'

const SCOPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'Both Raw Materials & Final Products' },
  { value: 'raw', label: 'Raw Materials (Ingredients) only' },
  { value: 'final', label: 'Final Products only' },
]

export function Stocktaking({ route }: { route: Route }) {
  const { activeRole } = useStore()
  const canReview = activeRole === 'Warehouse Manager'
  if (route.query.get('view') === 'review' && canReview) return <Review />
  return <Count canReview={canReview} />
}

function scopeLabel(scope: Stocktake['scope']) {
  return scope === 'raw' ? 'Raw Materials only' : scope === 'final' ? 'Final Products only' : 'Both Raw Materials & Final Products'
}

function zoneLabel(zone: Stocktake['zone']) {
  return zone && zone !== 'all' ? `Zone ${zone}` : 'Zones A–D'
}

function Header({ counted, stocktake }: { counted: number; stocktake: Stocktake }) {
  const items = itemsForStocktake(stocktake)
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line/70 bg-white px-5 py-3 text-sm">
      <span className="font-heading font-semibold text-ink">Count {stocktake.id}</span>
      <span className="text-line">·</span>
      <span>
        <span className="text-muted">Started by:</span> <span className="font-semibold">{stocktake.startedBy ?? 'W. Manager'}, {stocktake.startedAt?.toLowerCase() ?? 'today 08:00'}</span>
      </span>
      <span className="text-line">·</span>
      <span>
        <span className="text-muted">Area:</span> <span className="font-semibold">{zoneLabel(stocktake.zone)}</span>
      </span>
      <span className="text-line">·</span>
      <span>
        <span className="text-muted">Counted:</span> <span className="font-semibold">{counted} of {items.length} items</span>
      </span>
    </div>
  )
}

function Count({ canReview }: { canReview: boolean }) {
  const { stocktake, setStocktake, toast } = useStore()
  const [counts, setCounts] = useState(stocktake.counts)
  const [scope, setScope] = useState<TypeFilter>(stocktake.scope ?? 'all')
  const [attempted, setAttempted] = useState(false)
  const locked = stocktake.status !== 'Counting'
  const valid = (s: string | undefined) => !!s && /^\d+$/.test(s)
  const sessionItems = itemsForStocktake(stocktake)
  const counted = sessionItems.filter((i) => valid(counts[i.code])).length
  const missing = sessionItems.filter((i) => !valid(counts[i.code]))
  const rows = sessionItems.filter((i) => matchesType(i.type, scope))

  const submit = () => {
    setAttempted(true)
    if (missing.length) return
    setStocktake({ ...stocktake, counts, status: 'Submitted', submittedAt: `Today ${nowTime()}`, rejectedNote: undefined })
    toast({ tone: 'success', title: 'Counts submitted', message: `${stocktake.id} sent to the Warehouse Manager for review.` })
    if (canReview) navigate('/stocktaking?view=review')
  }

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Audit & Reports' }, { label: 'Stocktaking' }]}
        title="Stocktaking"
        description="Count what is on each shelf and type the number. Recorded quantities are hidden during the count, so they don’t influence it."
        actions={
          canReview && stocktake.status !== 'Counting' ? (
            <Button variant="secondary" icon={ClipboardCheck} onClick={() => navigate('/stocktaking?view=review')}>
              {stocktake.status === 'Approved' ? 'View approved correction' : 'Review differences'}
            </Button>
          ) : undefined
        }
      />
      <Header counted={counted} stocktake={stocktake} />

      {stocktake.status === 'Submitted' && <AlertBanner className="mb-5" variant="info" title="Counts submitted" message={`Submitted ${stocktake.submittedAt?.toLowerCase()} and waiting for the Warehouse Manager’s review. Counts are locked.`} />}
      {stocktake.status === 'Approved' && <AlertBanner className="mb-5" variant="success" title="Count closed" message="The Warehouse Manager approved the correction. Stock records now match the counted quantities." />}
      {stocktake.rejectedNote && stocktake.status === 'Counting' && <AlertBanner className="mb-5" variant="warning" title="Recount requested" message={`The Warehouse Manager rejected the previous submission: “${stocktake.rejectedNote}”`} />}
      {attempted && missing.length > 0 && <AlertBanner className="mb-5" variant="error" title="Count incomplete" message={`Count every item before submitting: ${missing.map((m) => `${m.name} (${m.code})`).join(', ')}.`} />}

      <Card className="overflow-hidden">
        <div className="px-6 py-5 border-b border-thead">
          <RadioGroup label="Scope" name="st-scope" value={scope} onChange={setScope} options={SCOPE_OPTIONS} />
        </div>
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Item code</th>
              <th className={TH}>Item name</th>
              <th className={TH}>Item type</th>
              <th className={TH}>Location</th>
              <th className={cx(TH, 'pr-6')}>Counted quantity</th>
            </>
          }
        >
          {rows.map((i) => {
            const bad = attempted && !valid(counts[i.code])
            return (
              <tr key={i.code} className={cx('align-top', bad ? 'bg-warn-bg' : 'hover:bg-subtle/60')}>
                <td className={cx(TD, 'pl-6 pt-[18px] font-semibold tabular-nums', bad && 'shadow-[inset_3px_0_0_#B0772D]')}>{i.code}</td>
                <td className={cx(TD, 'pt-[18px] font-semibold min-w-[170px]')}>{i.name}</td>
                <td className={cx(TD, 'pt-4')}>
                  <StatusChip status={i.type} />
                </td>
                <td className={cx(TD, 'pt-[18px] font-semibold tabular-nums')}>{i.location}</td>
                <td className={cx(TD, 'pr-6')}>
                  <div className="flex items-center gap-2">
                    <CellInput aria-label={`Counted quantity for ${i.code}`} inputMode="numeric" placeholder="Count" value={counts[i.code] ?? ''} disabled={locked} invalid={bad} onChange={(e) => setCounts((c) => ({ ...c, [i.code]: e.target.value.replace(/[^\d]/g, '') }))} className="w-[90px] text-right" />
                    <span className="text-xs text-muted">{i.unit}</span>
                  </div>
                  {bad && <p className="mt-1 text-xs font-semibold text-err">Enter the counted quantity</p>}
                </td>
              </tr>
            )
          })}
        </Table>
        {!locked && (
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-thead bg-subtle/60">
            <Button
              variant="secondary"
              icon={Save}
              onClick={() => {
                setStocktake({ ...stocktake, counts })
                toast({ tone: 'success', title: 'Draft saved', message: `${counted} of ${sessionItems.length} items counted.` })
              }}
            >
              Save draft
            </Button>
            <Button icon={Send} onClick={submit}>
              Submit counts
            </Button>
          </div>
        )}
      </Card>
    </>
  )
}

function Review() {
  const { stocktake, setStocktake, qtyOf, adjustStock, toast } = useStore()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonErr, setReasonErr] = useState(false)

  const sessionItems = itemsForStocktake(stocktake)
  const rows = sessionItems.map((i) => {
    const recorded = qtyOf(i.code)
    const counted = Number(stocktake.counts[i.code])
    return { ...i, recorded, counted, diff: counted - recorded }
  })
  const diffs = rows.filter((r) => r.diff !== 0)

  const header = (
    <PageHeader breadcrumb={[{ label: 'Audit & Reports' }, { label: 'Stocktaking', to: '/stocktaking' }, { label: 'Review differences' }]} title="Review count differences" description="Compare counted quantities with stock records, then approve the correction or send the count back." />
  )

  if (stocktake.status === 'Counting')
    return (
      <>
        {header}
        <AlertBanner
          variant="info"
          title="Count still in progress"
          message={`${stocktake.id} hasn’t been submitted yet (${sessionItems.filter((i) => /^\d+$/.test(stocktake.counts[i.code] ?? '')).length} of ${sessionItems.length} items counted). Review opens once the counts are submitted.`}
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate('/stocktaking')}>
              Open count
            </Button>
          }
        />
      </>
    )

  if (stocktake.status === 'Approved' && stocktake.approved)
    return (
      <>
        {header}
        <AlertBanner
          className="mb-5"
          variant="success"
          title="Correction approved"
          message={`Correction for ${stocktake.id} saved. Stock records for ${stocktake.approved.length} item${stocktake.approved.length === 1 ? '' : 's'} were adjusted to the counted quantities and logged in the audit trail. Finance can see the reconciliation.`}
        />
        <Card className="overflow-hidden">
          <CardHeader title="Stock adjustment" />
          <Table
            head={
              <>
                <th className={cx(TH, 'pl-6')}>Item</th>
                <th className={TH}>Item type</th>
                <th className={cx(TH, 'text-right')}>Before</th>
                <th className={cx(TH, 'text-right')}>Adjustment</th>
                <th className={cx(TH, 'pr-6 text-right')}>After</th>
              </>
            }
          >
            {stocktake.approved.map((a) => {
              const it = sessionItems.find((i) => i.code === a.code)!
              const d = a.after - a.before
              return (
                <tr key={a.code}>
                  <td className={cx(TD, 'pl-6')}>
                    <span className="font-semibold text-muted mr-2 tabular-nums">{a.code}</span>
                    <span className="font-semibold">{it.name}</span>
                  </td>
                  <td className={TD}>
                    <StatusChip status={it.type} />
                  </td>
                  <td className={cx(TD, 'text-right tabular-nums')}>{a.before}</td>
                  <td className={cx(TD, 'text-right tabular-nums font-semibold', d < 0 ? 'text-err' : 'text-ok')}>{d > 0 ? `+${d}` : d}</td>
                  <td className={cx(TD, 'pr-6 text-right tabular-nums font-heading font-semibold')}>
                    {a.before} → {a.after}
                  </td>
                </tr>
              )
            })}
          </Table>
          <div className="flex justify-end px-6 py-4 border-t border-thead bg-subtle/60">
            <Button onClick={() => navigate('/workspace')}>Back to Home</Button>
          </div>
        </Card>
      </>
    )

  const approve = () => {
    const deltas: Record<string, number> = {}
    for (const r of diffs) deltas[r.code] = r.diff
    adjustStock(deltas)
    setStocktake({ ...stocktake, status: 'Approved', approved: diffs.map((r) => ({ code: r.code, before: r.recorded, after: r.counted })) })
    toast({ tone: 'success', title: 'Correction approved', message: `${diffs.length} stock record${diffs.length === 1 ? '' : 's'} adjusted.` })
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      {header}
      <Card className="mb-5">
        <dl className="grid gap-x-6 gap-y-3 px-6 py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Meta label="Counted by" value="W. Worker 1, W. Worker 2" />
          <Meta label="Scope" value={scopeLabel(stocktake.scope)} />
          <Meta label="Submitted" value={stocktake.submittedAt ?? '—'} />
          <Meta label="Differences" value={<span className={cx('font-semibold', diffs.length && 'text-warn')}>{diffs.length} of {rows.length} items</span>} />
        </dl>
      </Card>
      <Card className="overflow-hidden">
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Item code</th>
              <th className={TH}>Item name</th>
              <th className={TH}>Item type</th>
              <th className={TH}>Location</th>
              <th className={cx(TH, 'text-right')}>Recorded</th>
              <th className={cx(TH, 'text-right')}>Counted</th>
              <th className={TH}>Difference</th>
              <th className={cx(TH, 'pr-6')}>Result</th>
            </>
          }
        >
          {rows.map((r) => {
            const flag = r.diff !== 0
            return (
              <tr key={r.code} className={flag ? 'bg-warn-bg' : 'hover:bg-subtle/60'}>
                <td className={cx(TD, 'pl-6 font-semibold tabular-nums', flag && 'shadow-[inset_3px_0_0_#B0772D]')}>{r.code}</td>
                <td className={cx(TD, 'font-semibold min-w-[170px]')}>{r.name}</td>
                <td className={TD}>
                  <StatusChip status={r.type} />
                </td>
                <td className={cx(TD, 'tabular-nums')}>{r.location}</td>
                <td className={cx(TD, 'text-right tabular-nums')}>{r.recorded}</td>
                <td className={cx(TD, 'text-right tabular-nums font-semibold')}>{r.counted}</td>
                <td className={cx(TD, 'whitespace-nowrap font-semibold', r.diff < 0 ? 'text-err' : r.diff > 0 ? 'text-info' : 'text-muted')}>
                  {r.diff === 0 ? '0' : r.diff < 0 ? `${r.diff} (shortage)` : `+${r.diff} (overage)`}
                </td>
                <td className={cx(TD, 'pr-6')}>{flag ? <Chip tone="warn">Doesn’t match</Chip> : <Chip tone="ok">Matches</Chip>}</td>
              </tr>
            )
          })}
        </Table>
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-thead bg-subtle/60">
          <p className="text-xs text-muted">Approving sets each stock record to the counted quantity and logs the adjustment for Finance.</p>
          <div className="flex gap-2">
            <Button variant="danger-outline" icon={XCircle} onClick={() => setRejecting(true)}>
              Reject count
            </Button>
            <Button icon={CheckCircle2} onClick={approve}>
              Approve correction
            </Button>
          </div>
        </div>
      </Card>

      <Dialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        icon={XCircle}
        tone="danger"
        title="Reject this count?"
        description="The count goes back to the counting team for a recount. Stock records don’t change."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!reason.trim()) return setReasonErr(true)
                setStocktake({ ...stocktake, status: 'Counting', rejectedNote: reason.trim() })
                setRejecting(false)
                toast({ tone: 'info', title: 'Count sent back for recount', message: stocktake.id })
                navigate('/stocktaking')
              }}
            >
              Reject count
            </Button>
          </>
        }
      >
        <Field label="Reason for the counting team" htmlFor="rj-reason" required error={reasonErr ? 'Enter a reason.' : null}>
          <textarea
            id="rj-reason"
            rows={3}
            value={reason}
            onChange={(e) => (setReason(e.target.value), setReasonErr(false))}
            placeholder="e.g. Recount A-03-2 — rolls on the lower rack were missed."
            className={cx('w-full rounded-lg border bg-subtle px-3 py-2 text-sm focus:outline-none focus:bg-white focus:ring-2', reasonErr ? 'border-err focus:ring-err/20' : 'border-field focus:border-brand focus:ring-brand/25')}
          />
        </Field>
      </Dialog>
    </>
  )
}
