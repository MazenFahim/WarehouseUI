import { useState, type FormEvent } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight, CalendarClock, ClipboardCheck, FileWarning, Layers, PackageMinus, Plus, Search, Shirt } from 'lucide-react'
import { Button, Card, CardHeader, Checkbox, Dialog, Field, PageHeader, RadioGroup, Select, TextInput } from '../components/ui'
import { MovementsTable } from '../components/DataTable'
import { COUNT_ITEMS, itemsForStocktake, type Stocktake } from '../lib/ops'
import { href, navigate } from '../lib/router'
import { useStore } from '../lib/store'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function ActionTile({ value, title, action, to }: { value: string; title: string; action: string; to: string }) {
  return (
    <a
      href={href(to)}
      className="group flex flex-col bg-white rounded-xl border border-line/70 p-5 shadow-[0_1px_2px_rgba(24,62,44,0.04)] hover:border-brand/50 hover:shadow-md transition-[box-shadow,border-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand"
    >
      <span className="font-heading font-semibold text-[32px] leading-none text-ink tracking-tight tabular-nums">{value}</span>
      <span className="mt-2 text-[15px] font-semibold text-ink">{title}</span>
      <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand group-hover:text-brand-deep">
        <span className="group-hover:underline underline-offset-4">{action}</span>
        <ArrowRight size={15} strokeWidth={1.75} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </a>
  )
}

export function WorkerHome() {
  const { putawayStored, orders, stocktake, pendingReceipts, awaitingStorage, movements } = useStore()
  const toPick = orders.filter((o) => o.status === 'Submitted').length
  const countDone = COUNT_ITEMS.filter((i) => /^\d+$/.test(stocktake.counts[i.code] ?? '')).length
  const [q, setQ] = useState('')
  const search = (e: FormEvent) => {
    e.preventDefault()
    navigate(q.trim() ? `/inventory?q=${encodeURIComponent(q.trim())}` : '/inventory')
  }
  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Home' }]} title={`${greeting()}. Here’s today’s work.`} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ActionTile value="2" title="Raw material POs expected" action="Receive Raw Materials" to="/receiving" />
        <ActionTile value="2" title="Final product receipts expected" action="1 Production Batch · 1 Supplier PO" to="/receiving-final" />
        <ActionTile
          value={String(pendingReceipts.length)}
          title="Receipts pending inspection"
          action={pendingReceipts.length ? 'Inspect received items' : 'Inspection queue is clear'}
          to="/inspection"
        />
        {putawayStored ? (
          <ActionTile value="0" title="Accepted items waiting for a shelf" action="All items stored · View locations" to="/putaway" />
        ) : (
          <ActionTile value={String(awaitingStorage.length)} title="Accepted items waiting for a shelf" action="Open Store Items queue" to="/putaway" />
        )}
        <ActionTile value={String(toPick)} title={`Customer order${toPick === 1 ? '' : 's'} to pick`} action="Final products queue" to="/picking" />
        <ActionTile value="1" title="Customer return to check" action="Final products return" to="/returns" />
        <ActionTile value={`${countDone} / ${COUNT_ITEMS.length}`} title="Items counted in ST-2026-014" action="Stocktaking" to="/stocktaking" />
      </div>

      <Card className="mt-6 p-5">
        <form onSubmit={search} className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label htmlFor="quick-search" className="block text-xs font-semibold text-ink mb-1.5">
              Quick stock search
            </label>
            <TextInput id="quick-search" icon={Search} placeholder="Item name or code" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Button type="submit" icon={Search}>
            Search
          </Button>
        </form>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Recent stock movements" description="Today’s receipts, issues and returns on the floor." />
        <MovementsTable rows={movements.slice(-5).reverse()} />
      </Card>
    </>
  )
}

function AttentionTile({ icon: I, value, title, action, to }: { icon: LucideIcon; value: string; title: string; action: string; to: string }) {
  return (
    <a
      href={href(to)}
      className="group relative flex flex-col bg-white rounded-xl border border-warn-line/35 p-5 overflow-hidden hover:border-warn-line hover:shadow-md transition-[box-shadow,border-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand"
    >
      <span className="absolute inset-x-0 top-0 h-[3px] bg-warn-line" aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <span className="font-heading font-semibold text-[32px] leading-none text-ink tabular-nums">{value}</span>
        <span className="grid place-items-center size-9 rounded-lg bg-warn-bg text-warn-line shrink-0">
          <I size={18} strokeWidth={1.75} />
        </span>
      </div>
      <span className="mt-2 text-[15px] font-semibold text-ink">{title}</span>
      <span className="mt-auto pt-4 inline-flex items-start gap-1.5 text-[13px] font-semibold text-warn group-hover:text-[#5e4431]">
        <span className="group-hover:underline underline-offset-4">{action}</span>
        <ArrowRight size={14} strokeWidth={1.75} className="mt-0.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
      </span>
    </a>
  )
}

const QUICK_LINKS: { label: string; icon: LucideIcon; to: string }[] = [
  { label: 'Check stock', icon: Search, to: '/inventory' },
  { label: 'Raw Materials (Ingredients)', icon: Layers, to: '/catalog/raw' },
  { label: 'Final Products & BOM', icon: Shirt, to: '/catalog/final' },
]

export function ManagerHome() {
  const { stocktake, setStocktake, qtyOf, movements, currentUser, toast } = useStore()
  const [startingCount, setStartingCount] = useState(false)
  const [zone, setZone] = useState<NonNullable<Stocktake['zone']>>('all')
  const [scope, setScope] = useState<NonNullable<Stocktake['scope']>>('all')
  const [selectedItems, setSelectedItems] = useState<string[]>([])
  const sessionItems = itemsForStocktake(stocktake)
  const countDone = sessionItems.filter((i) => /^\d+$/.test(stocktake.counts[i.code] ?? '')).length
  const countDiffs = sessionItems.filter((i) => Number(stocktake.counts[i.code]) !== qtyOf(i.code)).length
  const availableItems = COUNT_ITEMS.filter((item) => {
    const inZone = zone === 'all' || item.location.startsWith(`${zone}-`)
    const inScope = scope === 'all' || (scope === 'raw' ? item.type === 'Raw Material' : item.type === 'Final Product')
    return inZone && inScope
  })

  const launchCount = () => {
    const nextNumber = Number(stocktake.id.match(/\d+$/)?.[0] ?? 14) + 1
    const itemCodes = selectedItems.filter((code) => availableItems.some((item) => item.code === code))
    setStocktake({
      id: `ST-2026-${String(nextNumber).padStart(3, '0')}`,
      status: 'Counting',
      counts: {},
      zone,
      scope,
      itemCodes,
      startedBy: currentUser?.name ?? 'Warehouse Manager',
      startedAt: 'Today',
    })
    setStartingCount(false)
    toast({ tone: 'success', title: 'Blind count launched', message: `${itemCodes.length || availableItems.length} items assigned to the Warehouse Worker.` })
    navigate('/stocktaking?view=review')
  }

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Home' }]}
        title="Warehouse overview"
        actions={<Button icon={Plus} onClick={() => setStartingCount(true)}>Start Stock Count</Button>}
      />

      <section aria-labelledby="attention">
        <h2 id="attention" className="font-heading text-base text-ink mb-3">
          Needs your attention
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <AttentionTile icon={PackageMinus} value="3" title="Items at or below reorder level" action="2 Raw Materials · 1 Final Product" to="/replenishment" />
          {stocktake.status === 'Submitted' ? (
            <AttentionTile icon={ClipboardCheck} value="1" title="Count ready for review" action={`${stocktake.id} · ${countDiffs} difference${countDiffs === 1 ? '' : 's'}`} to="/stocktaking?view=review" />
          ) : stocktake.status === 'Approved' ? (
            <AttentionTile icon={ClipboardCheck} value="0" title="Counts awaiting review" action={`${stocktake.id} correction approved`} to="/stocktaking?view=review" />
          ) : (
            <AttentionTile icon={ClipboardCheck} value="1" title="Count in progress" action={`${stocktake.id} · ${countDone} of ${sessionItems.length} items counted`} to="/stocktaking?view=review" />
          )}
          <AttentionTile icon={FileWarning} value="1" title="Delivery difference sent to Procurement" action="PO-2026-0418 · Supplier: Apex Performance Textiles" to="/alerts?highlight=delivery" />
          <AttentionTile icon={CalendarClock} value="1" title="Raw-material lot near expiry" action="ING-1003 Neoprene · lot ROLL-NP-07 · 23 days left" to="/alerts?highlight=expiry" />
        </div>
      </section>

      <section aria-labelledby="quick" className="mt-8">
        <h2 id="quick" className="font-heading text-base text-ink mb-3">
          Quick links
        </h2>
        <div className="flex flex-wrap gap-2">
          {QUICK_LINKS.map(({ label, icon, to }) => (
            <Button key={label} variant="secondary" icon={icon} onClick={() => navigate(to)}>
              {label}
            </Button>
          ))}
        </div>
      </section>

      <Card className="mt-8 overflow-hidden">
        <CardHeader
          title="Latest stock movements"
          description="Most recent activity across raw materials and final products."
        />
        <MovementsTable rows={movements.slice(-4).reverse()} />
      </Card>

      <Dialog
        open={startingCount}
        onClose={() => setStartingCount(false)}
        icon={ClipboardCheck}
        size="lg"
        title="Start a new stock count"
        description="Set the count area and item scope. Recorded quantities stay hidden from the Warehouse Worker."
        footer={
          <>
            <Button variant="secondary" onClick={() => setStartingCount(false)}>Cancel</Button>
            <Button icon={ClipboardCheck} onClick={launchCount} disabled={availableItems.length === 0}>Launch Blind Count</Button>
          </>
        }
      >
        <div className="space-y-5">
          <Field label="Zone" htmlFor="stock-count-zone">
            <Select id="stock-count-zone" value={zone} onChange={(event) => { setZone(event.target.value as NonNullable<Stocktake['zone']>); setSelectedItems([]) }}>
              <option value="A">Zone A</option>
              <option value="B">Zone B</option>
              <option value="C">Zone C</option>
              <option value="D">Zone D</option>
              <option value="all">All Zones A–D</option>
            </Select>
          </Field>
          <RadioGroup
            label="Scope"
            name="new-count-scope"
            value={scope}
            onChange={(value) => { setScope(value); setSelectedItems([]) }}
            options={[
              { value: 'all', label: 'Both Raw Materials & Final Products' },
              { value: 'raw', label: 'Raw Materials only' },
              { value: 'final', label: 'Final Products only' },
            ]}
          />
          <fieldset>
            <legend className="text-xs font-semibold text-ink">Specific items <span className="font-normal text-muted">(optional)</span></legend>
            <p className="mt-1 text-xs text-muted">Leave all unchecked to count every item in the selected zone and scope.</p>
            <div className="mt-3 grid gap-2 rounded-lg border border-line bg-subtle/50 p-3 sm:grid-cols-2">
              {availableItems.map((item) => (
                <Checkbox
                  key={item.code}
                  checked={selectedItems.includes(item.code)}
                  onChange={(checked) => setSelectedItems((items) => checked ? [...items, item.code] : items.filter((code) => code !== item.code))}
                  label={<span><span className="font-semibold">{item.code}</span> · {item.name}</span>}
                />
              ))}
              {!availableItems.length && <p className="text-sm text-muted sm:col-span-2">No count items match this zone and scope.</p>}
            </div>
          </fieldset>
        </div>
      </Dialog>
    </>
  )
}
