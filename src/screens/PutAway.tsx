import { useState } from 'react'
import { CheckCircle2, Info, MapPin, Save } from 'lucide-react'
import { AlertBanner, Button, Card, PageHeader, StatusChip, cx } from '../components/ui'
import { ItemCell, TD, TH, Table } from '../components/DataTable'
import type { ItemType } from '../lib/inventory'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'

type Row = { code: string; name: string; type: ItemType; receipt: string; conditions: string; qty: string }
type Loc = { zone: string; aisle: string; shelf: string }
type FieldKey = keyof Loc

const INITIAL: Record<string, Loc> = {
  'ING-1001': { zone: 'A', aisle: '03', shelf: '2' },
  'ING-1002': { zone: 'B', aisle: '01', shelf: '' },
  'PRD-2001': { zone: 'D', aisle: '02', shelf: '1' },
}

const FIELDS: { key: FieldKey; label: string; max: number }[] = [
  { key: 'zone', label: 'Zone', max: 2 },
  { key: 'aisle', label: 'Aisle', max: 2 },
  { key: 'shelf', label: 'Shelf', max: 2 },
]

export function PutAway() {
  const { putawayStored, setPutawayStored, awaitingStorage, toast } = useStore()
  const rows: Row[] = awaitingStorage.map((item) => ({
    code: item.code,
    name: item.name,
    type: item.type,
    receipt: `${item.receipt} · ${item.batch}`,
    conditions: item.conditions,
    qty: `${item.qty} ${item.unit}`,
  }))
  const [locs, setLocs] = useState<Record<string, Loc>>(() =>
    Object.fromEntries(rows.map((row) => [row.code, INITIAL[row.code] ?? { zone: row.type === 'Final Product' ? 'D' : 'A', aisle: '', shelf: '' }])),
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const missing = rows.flatMap((r) => FIELDS.filter((f) => !locs[r.code]?.[f.key].trim()).map((f) => ({ row: r, field: f })))

  const update = (code: string, key: FieldKey, v: string) => {
    setLocs((l) => ({ ...l, [code]: { ...l[code], [key]: v.toUpperCase().replace(/[^A-Z0-9]/g, '') } }))
    setError(null)
  }

  const save = () => {
    if (missing.length) {
      const first = missing[0]
      const more = missing.length - 1
      setError(`Enter the ${first.field.label.toLowerCase()} for ${first.row.name} (${first.row.code}) before saving${more ? ` (${more} more location field${more > 1 ? 's' : ''} also empty)` : ''}.`)
      document.getElementById(`loc-${first.row.code}-${first.field.key}`)?.focus()
      return
    }
    setSaving(true)
    setTimeout(() => {
      setSaving(false)
      const out: Record<string, string> = {}
      for (const r of rows) out[r.code] = `${locs[r.code].zone}-${locs[r.code].aisle}-${locs[r.code].shelf}`
      setPutawayStored(out)
      toast({ tone: 'success', title: 'Storage locations saved', message: `${rows.length} items moved to their shelves.` })
    }, 450)
  }

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Receiving & Storage' }, { label: 'Store items' }]}
        title="Store items"
        description="Accepted Raw Materials (Ingredients) and Final Products waiting for a shelf. Enter the zone, aisle and shelf for each one."
        actions={
          !putawayStored && rows.length ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const sample = rows.find((row) => row.code === 'ING-1002') ?? rows[0]
                setLocs((locations) => ({ ...locations, [sample.code]: { ...locations[sample.code], shelf: '' } }))
                setError(`Enter the shelf for ${sample.name} (${sample.code}) before saving.`)
                document.getElementById(`loc-${sample.code}-shelf`)?.focus()
              }}
            >
              Fill sample invalid data
            </Button>
          ) : undefined
        }
      />

      {putawayStored && <AlertBanner className="mb-5" variant="success" title="Storage locations saved" message="All accepted items are on their shelves and available in Check Stock." />}
      {error && !putawayStored && <AlertBanner className="mb-5" variant="error" title="Location incomplete" message={error} onClose={() => setError(null)} />}

      <Card className="overflow-hidden">
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Item code</th>
              <th className={TH}>Item name</th>
              <th className={TH}>Item type</th>
              <th className={TH}>Receipt &amp; Batch</th>
              <th className={TH}>Storage conditions</th>
              <th className={cx(TH, 'text-right')}>Accepted qty</th>
              {putawayStored ? (
                <th className={cx(TH, 'pr-6')}>Location</th>
              ) : (
                FIELDS.map((f, i) => (
                  <th key={f.key} className={cx(TH, i === FIELDS.length - 1 && 'pr-6')}>
                    {f.label}
                  </th>
                ))
              )}
            </>
          }
        >
          {rows.map((r) => {
            const loc = locs[r.code]
            const flagged = !putawayStored && FIELDS.some((f) => !loc[f.key].trim())
            return (
              <tr key={r.code} className={cx('transition-colors', flagged ? 'bg-warn-bg' : 'hover:bg-subtle/60')}>
                <td className={cx(TD, 'pl-6 font-semibold tabular-nums whitespace-nowrap', flagged && 'shadow-[inset_3px_0_0_#B0772D]')}>{r.code}</td>
                <td className={cx(TD, 'font-semibold text-ink min-w-[170px]')}>{r.name}</td>
                <td className={TD}>
                  <StatusChip status={r.type} />
                </td>
                <td className={cx(TD, 'text-[13px] text-ink/85 min-w-[170px] tabular-nums')}>{r.receipt}</td>
                <td className={cx(TD, 'text-[13px] text-ink/85 min-w-[150px]')}>{r.conditions}</td>
                <td className={cx(TD, 'text-right font-semibold tabular-nums whitespace-nowrap')}>{r.qty}</td>
                {putawayStored ? (
                  <td className={cx(TD, 'pr-6')}>
                    <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-ink">
                      <MapPin size={14} strokeWidth={1.75} className="text-brand" />
                      {putawayStored[r.code]}
                    </span>
                  </td>
                ) : (
                  FIELDS.map((f, i) => {
                    const empty = !loc[f.key].trim()
                    return (
                      <td key={f.key} className={cx(TD, 'align-top', i === FIELDS.length - 1 && 'pr-6')}>
                        <input
                          id={`loc-${r.code}-${f.key}`}
                          aria-label={`${f.label} for ${r.code}`}
                          aria-invalid={empty || undefined}
                          value={loc[f.key]}
                          maxLength={f.max}
                          onChange={(e) => update(r.code, f.key, e.target.value)}
                          className={cx(
                            'h-9 w-[60px] rounded-lg border px-2 text-center text-sm font-semibold tabular-nums uppercase text-ink transition-[box-shadow,border-color] focus:outline-none focus:ring-2',
                            empty ? 'border-err bg-white focus:ring-err/20' : 'border-field bg-subtle focus:bg-white focus:border-brand focus:ring-brand/25',
                          )}
                        />
                        {empty && <p className="mt-1 text-[11px] font-semibold text-err whitespace-nowrap">{f.label} is required</p>}
                      </td>
                    )
                  })
                )}
              </tr>
            )
          })}
        </Table>
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-thead bg-subtle/60">
          <p className="flex items-start gap-2 text-[13px] text-muted">
            <Info size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
            Rejected items (20 Neoprene 3mm Rolls, 5 Nylon Spandex Fabric, 2 Ski Jackets) are excluded from storage.
          </p>
          {putawayStored ? (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => navigate('/inventory')}>
                Check stock
              </Button>
              <Button icon={CheckCircle2} onClick={() => navigate('/workspace')}>
                Back to Home
              </Button>
            </div>
          ) : (
            <Button icon={Save} onClick={save} loading={saving}>
              Save locations
            </Button>
          )}
        </div>
      </Card>
    </>
  )
}
