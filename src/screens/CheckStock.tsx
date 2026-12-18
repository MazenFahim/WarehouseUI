import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, PackagePlus, Search, X } from 'lucide-react'
import { AlertBanner, Button, Card, Chip, PageHeader, RadioGroup, StatusChip, TextInput, cx } from '../components/ui'
import { TD, TH, Table } from '../components/DataTable'
import { STOCK, TYPE_OPTIONS, isLow, matchesType, type TypeFilter } from '../lib/inventory'
import { WAREHOUSE_ROLES, canAccess } from '../lib/roles'
import { href, navigate, type Route } from '../lib/router'
import { formatLastLogin, useStore } from '../lib/store'

export function CheckStock({ route }: { route: Route }) {
  const { activeRole, qtyOf, requests } = useStore()
  const procurement = activeRole === 'Procurement Officer'
  const manufacturing = activeRole === 'Manufacturing Representative'
  const routedRole = procurement || manufacturing
  const roleScope = procurement ? 'raw' : manufacturing ? 'final' : null
  const initialType = route.query.get('type')
  const [q, setQ] = useState(route.query.get('q') ?? '')
  const [selectedType, setType] = useState<TypeFilter>(initialType === 'raw' || initialType === 'final' ? initialType : 'all')
  const type = roleScope ?? selectedType
  const highlight = routedRole ? route.query.get('highlight') : null
  const highlightedRow = useRef<HTMLTableRowElement>(null)
  useEffect(() => {
    if (highlight) highlightedRow.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [highlight, roleScope])
  if (!activeRole) return null

  const readOnly = !WAREHOUSE_ROLES.includes(activeRole)
  const canReplenish = !readOnly && canAccess(activeRole, '/replenishment')
  const needle = q.trim().toLowerCase()
  const scopedStock = roleScope ? STOCK.filter((s) => matchesType(s.type, roleScope)) : STOCK
  const rows = scopedStock
    .filter((s) => matchesType(s.type, type) && (!needle || s.code.toLowerCase().includes(needle) || s.name.toLowerCase().includes(needle)))
    .map((s) => ({ ...s, qty: qtyOf(s.code) }))
  const lowCount = rows.filter(isLow).length
  const focusedItem = scopedStock.find((s) => s.code === highlight)
  const itemRequests = requests.filter((r) => r.code === focusedItem?.code && r.recipient === activeRole)
  const request = itemRequests.find((r) => r.id === route.query.get('request')) ?? itemRequests[0]

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Check stock' }]}
        title={routedRole ? 'Check stock (Read-Only)' : 'Check stock'}
        description="Current quantities, locations and reorder levels for Raw Materials (Ingredients) and Final Products."
        actions={
          readOnly ? null : canReplenish ? (
            <Button variant="secondary" icon={PackagePlus} onClick={() => navigate('/replenishment')}>
              Low stock &amp; replenishment
            </Button>
          ) : (
            <Button variant="secondary" icon={ArrowDownToLine} onClick={() => navigate('/putaway')}>
              Store items
            </Button>
          )
        }
      />

      {readOnly && (
        <AlertBanner className="mb-5" variant="info" title="Read-only view" message="You can see stock levels, item types, locations and reorder levels. Only the warehouse team can change them." />
      )}
      {focusedItem && (
        <AlertBanner
          className="mb-5"
          variant="info"
          title={`${focusedItem.code} · ${focusedItem.name}`}
          message={request ? (
            <>
              <span className="font-semibold">{request.id}</span> · <StatusChip status="Pending" label={request.status} /> · Qty: {request.qty} {request.unit}
              <span className="block whitespace-pre-wrap break-words">Shortage reason: {request.shortageReason}</span>
              {request.note && <span className="block whitespace-pre-wrap break-words">Note: {request.note}</span>}
              <span className="block">Submitted: <time dateTime={request.submittedAt}>{formatLastLogin(request.submittedAt)}</time></span>
            </>
          ) : 'No pending request has been submitted for this item.'}
        />
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-end gap-4 px-6 py-5 border-b border-thead">
          <div className="lg:w-[300px]">
            <label htmlFor="stock-q" className="block text-xs font-semibold text-ink mb-1.5">
              Search
            </label>
            <TextInput
              id="stock-q"
              icon={Search}
              placeholder="All items or type code/name"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              trailing={
                q ? (
                  <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="grid place-items-center size-7 rounded-md text-muted hover:text-ink hover:bg-subtle cursor-pointer">
                    <X size={14} strokeWidth={1.75} />
                  </button>
                ) : undefined
              }
            />
          </div>
          <RadioGroup label="Filter by item type" name="stock-type" value={type} options={roleScope ? TYPE_OPTIONS.filter((option) => option.value === roleScope) : TYPE_OPTIONS} onChange={setType} />
        </div>
        <div className="flex items-center justify-between px-6 py-2.5 text-xs text-muted bg-subtle/60 border-b border-thead">
          <span>
            Showing <span className="font-semibold text-ink">{rows.length}</span> of {scopedStock.length} items
          </span>
          {lowCount > 0 && (
            <span className="font-semibold text-warn">
              {lowCount} at or below reorder level
            </span>
          )}
        </div>
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Item code</th>
              <th className={TH}>Item name</th>
              <th className={TH}>Item type</th>
              <th className={TH}>Category / Source</th>
              <th className={cx(TH, 'text-right')}>Current quantity</th>
              <th className={TH}>Location (zone-aisle-shelf)</th>
              <th className={cx(TH, 'text-right')}>Reorder level</th>
              <th className={cx(TH, 'pr-6')}>Status</th>
            </>
          }
        >
          {rows.map((s) => {
            const out = s.qty === 0
            const low = isLow(s)
            const highlighted = s.code === highlight
            return (
              <tr key={s.code} ref={highlighted ? highlightedRow : undefined} aria-current={highlighted ? 'true' : undefined} className={cx('transition-colors', out ? 'bg-err-bg/60' : low ? 'bg-warn-bg' : 'hover:bg-subtle/60', highlighted && 'outline outline-2 -outline-offset-2 outline-brand')}>
                <td className={cx(TD, 'pl-6 font-semibold tabular-nums whitespace-nowrap', out ? 'shadow-[inset_3px_0_0_#A70C0C]' : low && 'shadow-[inset_3px_0_0_#B0772D]')}>{s.code}</td>
                <td className={cx(TD, 'font-semibold text-ink min-w-[170px]')}>{s.name}</td>
                <td className={TD}>
                  <StatusChip status={s.type} />
                </td>
                <td className={cx(TD, 'text-ink/85 min-w-[150px]')}>{s.category}</td>
                <td className={cx(TD, 'text-right font-semibold tabular-nums whitespace-nowrap', out ? 'text-err' : low && 'text-warn')}>
                  {s.qty} {s.unit}
                </td>
                <td className={cx(TD, 'tabular-nums font-semibold')}>{s.location}</td>
                <td className={cx(TD, 'text-right tabular-nums whitespace-nowrap text-muted')}>
                  {s.reorder} {s.unit}
                </td>
                <td className={cx(TD, 'pr-6')}>
                  <div className="flex flex-wrap items-center gap-2">
                    {out ? <Chip tone="err">Out of stock</Chip> : <StatusChip status={low ? 'At or below reorder level' : 'OK'} />}
                    {low && canReplenish && (
                      <a href={href(`/replenishment?item=${s.code}`)} className="text-xs font-semibold text-brand hover:underline underline-offset-4 whitespace-nowrap">
                        Request →
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={8} className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-ink">No items match “{q}”</p>
                <p className="mt-1 text-sm text-muted">{roleScope ? 'Check the item code or name.' : 'Check the item code or name, or change the item type filter.'}</p>
              </td>
            </tr>
          )}
        </Table>
      </Card>
    </>
  )
}
