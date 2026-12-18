import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { History, Layers, Lock, Pencil, Plus, Save, Search, Tags, Trash2, X } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Chip, Field, PageHeader, RadioGroup, Select, TextInput, cx } from '../components/ui'
import { Meta, TD, TH, Table } from '../components/DataTable'
import {
  PRODUCT_UNITS,
  RAW_UNITS,
  bomId,
  bomStatusOf,
  bomVersionsOf,
  fmtRev,
  type BomLine,
  type BomVersion,
  type FinalProduct,
  type RawMaterial,
} from '../lib/catalog'
import { href, navigate, type Route } from '../lib/router'
import { useStore } from '../lib/store'

/* ---------------- Shared ---------------- */

function Switcher({ active }: { active: 'raw' | 'final' }) {
  const tabs = [
    { id: 'raw', label: 'Raw Materials (Ingredients)', icon: Layers, to: '/catalog/raw' },
    { id: 'final', label: 'Final Products & Standard BOM', icon: Tags, to: '/catalog/final' },
  ] as const
  return (
    <div role="tablist" aria-label="Item management" className="inline-flex flex-wrap gap-1 p-1 mb-6 rounded-xl bg-white border border-line/70">
      {tabs.map(({ id, label, icon: I, to }) => (
        <a
          key={id}
          role="tab"
          aria-selected={active === id}
          href={href(to)}
          className={cx('inline-flex items-center gap-2 h-9 px-4 rounded-lg text-sm transition-colors', active === id ? 'bg-brand text-white font-semibold shadow-sm' : 'text-ink hover:bg-subtle font-semibold')}
        >
          <I size={16} strokeWidth={1.75} />
          {label}
        </a>
      ))}
    </div>
  )
}

function SearchBar({ value, onChange, placeholder, action }: { value: string; onChange: (v: string) => void; placeholder: string; action: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-thead">
      <div className="sm:w-[320px]">
        <TextInput
          icon={Search}
          aria-label="Search catalog"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          trailing={
            value ? (
              <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="grid place-items-center size-7 rounded-md text-muted hover:bg-subtle cursor-pointer">
                <X size={14} strokeWidth={1.75} />
              </button>
            ) : undefined
          }
        />
      </div>
      {action}
    </div>
  )
}

const intOrNaN = (s: string) => (/^-?\d+$/.test(s.trim()) ? Number(s) : NaN)

function ErrorSummary({ errors }: { errors: string[] }) {
  if (!errors.length) return null
  return (
    <AlertBanner
      className="mb-5"
      variant="error"
      title={`${errors.length} problem${errors.length > 1 ? 's' : ''} to fix before saving`}
      message={
        <ul className="list-disc pl-5 space-y-0.5">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      }
    />
  )
}

/* ---------------- Raw materials ---------------- */

export function RawCatalog({ route }: { route: Route }) {
  const edit = route.query.get('edit')
  const isNew = route.query.get('new') === '1'
  if (edit || isNew) return <RawForm code={edit} />
  return <RawList highlight={route.query.get('saved')} />
}

function RawList({ highlight }: { highlight: string | null }) {
  const { rawMaterials } = useStore()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const rows = rawMaterials.filter((m) => !m.archived && (!needle || `${m.code} ${m.name} ${m.category}`.toLowerCase().includes(needle)))
  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Raw Materials (Ingredients)' }]} title="Raw Materials (Ingredients)" description="Master catalog of ingredients used in production. Quantities and last supplier come from receiving and are read-only here." />
      <Switcher active="raw" />
      <Card className="overflow-hidden">
        <SearchBar
          value={q}
          onChange={setQ}
          placeholder="Search by ID, name or category"
          action={
            <Button icon={Plus} onClick={() => navigate('/catalog/raw?new=1')}>
              Add raw material (ingredient)
            </Button>
          }
        />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Ingredient ID</th>
              <th className={TH}>Ingredient name</th>
              <th className={TH}>Category</th>
              <th className={TH}>Unit</th>
              <th className={TH}>Storage conditions</th>
              <th className={cx(TH, 'text-right')}>Reorder level</th>
              <th className={cx(TH, 'text-right')}>Current qty</th>
              <th className={TH}>Location</th>
              <th className={TH}>Last supplier</th>
              <th className={cx(TH, 'pr-6 text-right')}>Action</th>
            </>
          }
        >
          {rows.map((m) => {
            const low = m.qty <= m.reorder
            return (
              <tr key={m.code} className={cx('transition-colors', highlight === m.code ? 'bg-brand-selected' : low ? 'bg-warn-bg' : 'hover:bg-subtle/60')}>
                <td className={cx(TD, 'pl-6 font-semibold tabular-nums whitespace-nowrap', low && highlight !== m.code && 'shadow-[inset_3px_0_0_#B0772D]')}>{m.code}</td>
                <td className={cx(TD, 'font-semibold text-ink min-w-[170px]')}>{m.name}</td>
                <td className={cx(TD, 'whitespace-nowrap')}>{m.category}</td>
                <td className={TD}>{m.unit}</td>
                <td className={cx(TD, 'text-[13px] min-w-[150px]')}>{m.storage || '—'}</td>
                <td className={cx(TD, 'text-right tabular-nums')}>{m.reorder}</td>
                <td className={cx(TD, 'text-right tabular-nums font-semibold', low && 'text-warn')}>{m.qty}</td>
                <td className={cx(TD, 'tabular-nums')}>{m.location}</td>
                <td className={cx(TD, 'text-[13px] text-muted min-w-[150px]')}>{m.lastSupplier}</td>
                <td className={cx(TD, 'pr-6 text-right')}>
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => navigate(`/catalog/raw?edit=${m.code}`)}>
                    Edit
                  </Button>
                </td>
              </tr>
            )
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={10} className="px-6 py-12 text-center text-sm text-muted">
                No raw materials match “{q}”.
              </td>
            </tr>
          )}
        </Table>
      </Card>
    </>
  )
}

function RawForm({ code }: { code: string | null }) {
  const { rawMaterials, products, saveRawMaterial, toast } = useStore()
  const original = code ? rawMaterials.find((m) => m.code === code) : undefined
  const [f, setF] = useState({
    code: original?.code ?? '',
    name: original?.name ?? '',
    category: original?.category ?? '',
    unit: original?.unit ?? '',
    storage: original?.storage ?? '',
    reorder: original ? String(original.reorder) : '',
    tracking: original?.tracking === false ? 'No' : 'Yes',
    trackingMode: original?.trackingMode ?? 'batch',
    shadeLotRequired: original?.shadeLotRequired ? 'Yes' : 'No',
    shelfLifeRequired: original?.shelfLifeRequired === false ? 'No' : 'Yes',
  })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof f, string>>>({})
  const set = (k: keyof typeof f, v: string) => {
    setF((x) => ({ ...x, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  if (code && !original) return <NotInCatalog kind="raw" code={code} />

  const save = (e: FormEvent) => {
    e.preventDefault()
    const er: typeof errors = {}
    const c = f.code.trim().toUpperCase()
    if (!original) {
      const rawHit = rawMaterials.find((m) => m.code === c)
      const prodHit = products.find((p) => p.code === c)
      if (!c) er.code = 'Ingredient ID is required.'
      else if (!/^ING-\d{4}$/.test(c)) er.code = 'Use the format ING-0000.'
      else if (rawHit) er.code = `${c} already exists${rawHit.archived ? ' (archived)' : ''} — ${rawHit.name}.`
      else if (prodHit) er.code = `Code ${c} already belongs to Final Product “${prodHit.name}”.`
    }
    if (!f.name.trim()) er.name = 'Ingredient name is required.'
    if (!f.category.trim()) er.category = 'Category is required.'
    if (!f.unit) er.unit = 'Select a unit of measure.'
    const r = intOrNaN(f.reorder)
    if (!f.reorder.trim()) er.reorder = 'Reorder level is required.'
    else if (Number.isNaN(r)) er.reorder = 'Enter a whole number.'
    else if (r < 0) er.reorder = `Reorder level can’t be negative (${r}).`
    setErrors(er)
    if (Object.values(er).some(Boolean)) return window.scrollTo({ top: 0, behavior: 'smooth' })
    const m: RawMaterial = {
      ...(original ?? { qty: 0, location: '—', lastSupplier: '— (not yet received)' }),
      code: original?.code ?? c,
      name: f.name.trim(),
      category: f.category.trim(),
      unit: f.unit,
      storage: f.storage.trim(),
      reorder: r,
      tracking: f.tracking === 'Yes',
      trackingMode: f.tracking === 'Yes' ? f.trackingMode as RawMaterial['trackingMode'] : undefined,
      shadeLotRequired: f.tracking === 'Yes' && f.shadeLotRequired === 'Yes',
      shelfLifeRequired: f.tracking === 'Yes' && f.shelfLifeRequired === 'Yes',
    }
    saveRawMaterial(m, original?.code)
    const reorderChanged = !!original && original.reorder !== r
    toast({
      tone: 'success',
      title: original ? 'Raw material updated' : 'Raw material added',
      message: reorderChanged && m.qty < r ? `Reorder level saved. Low Stock Warning: ${m.qty} ${m.unit} on hand is below ${r}.` : `${m.code} ${m.name}`,
    })
    navigate(`/catalog/items?saved=${m.code}`)
  }

  const errs = Object.values(errors).filter(Boolean) as string[]
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Raw Materials (Ingredients)', to: '/catalog/raw' }, { label: original ? `Edit ${original.code}` : 'Add raw material' }]}
        title={original ? `Edit ${original.name}` : 'Add raw material (ingredient)'}
      />
      <Switcher active="raw" />
      {original && (
        <AlertBanner
          className="mb-5"
          variant={Number(f.reorder) > original.qty ? 'warning' : 'info'}
          title={Number(f.reorder) > original.qty ? 'Low Stock Warning' : 'Reorder stock comparison'}
          message={
            <span>
              Current Stock: <strong>{original.qty} {original.unit}</strong> · Current Reorder Level: <strong>{original.reorder}</strong> · New Reorder Level: <strong>{f.reorder || '—'}</strong>
            </span>
          }
        />
      )}
      <ErrorSummary errors={errs} />
      <Card>
        <CardHeader
          title="Ingredient details"
          description="Used by receiving, stock checks and Standard BOMs."
          actions={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setF({
                  code: 'ING-1002',
                  name: f.name || 'Chlorine-Resistant Elastic Band',
                  category: f.category || 'Elastic',
                  unit: '',
                  storage: f.storage || 'Away from UV / Heat',
                  reorder: '-5',
                  tracking: 'Yes',
                  trackingMode: 'roll',
                  shadeLotRequired: 'Yes',
                  shelfLifeRequired: 'Yes',
                })
                setErrors({
                  code: 'ING-1002 already exists — Chlorine-Resistant Elastic Band.',
                  unit: 'Select a unit of measure.',
                  reorder: 'Reorder level can’t be negative (-5).',
                })
              }}
            >
              Fill sample invalid data
            </Button>
          }
        />
        <form onSubmit={save} noValidate>
          <div className="grid gap-4 p-6 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Ingredient ID / code" htmlFor="rm-code" required error={errors.code} hint={original ? 'IDs can’t be changed after creation.' : 'Format ING-0000'}>
              <TextInput id="rm-code" value={f.code} readOnly={!!original} invalid={!!errors.code} placeholder="ING-1006" onChange={(e) => set('code', e.target.value.toUpperCase())} className={cx(original && 'font-semibold')} />
            </Field>
            <Field label="Ingredient name" htmlFor="rm-name" required error={errors.name}>
              <TextInput id="rm-name" value={f.name} invalid={!!errors.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="Category" htmlFor="rm-cat" required error={errors.category}>
              <TextInput id="rm-cat" value={f.category} invalid={!!errors.category} list="rm-cats" onChange={(e) => set('category', e.target.value)} />
              <datalist id="rm-cats">
                {[...new Set(rawMaterials.map((m) => m.category))].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="Unit of measure" htmlFor="rm-unit" required error={errors.unit}>
              <Select id="rm-unit" value={f.unit} invalid={!!errors.unit} onChange={(e) => set('unit', e.target.value)}>
                <option value="">Select unit</option>
                {RAW_UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </Select>
            </Field>
            <Field label="Storage conditions" htmlFor="rm-storage">
              <TextInput id="rm-storage" value={f.storage} placeholder="e.g. Dry & Cool, Horizontal Rack" onChange={(e) => set('storage', e.target.value)} />
            </Field>
            <Field label="Reorder level" htmlFor="rm-reorder" required error={errors.reorder} hint={f.unit ? `In ${f.unit}s` : undefined}>
              <TextInput id="rm-reorder" type="number" min="0" step="1" value={f.reorder} invalid={!!errors.reorder} onChange={(e) => set('reorder', e.target.value)} />
            </Field>
            <RadioGroup
              label="Batch / Shelf-Life Tracking Required"
              name="rm-tracking"
              value={f.tracking}
              onChange={(value) => set('tracking', value)}
              options={[{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]}
            />
            {f.tracking === 'Yes' && (
              <>
                <RadioGroup
                  label="Tracking Mode"
                  name="rm-tracking-mode"
                  value={f.trackingMode}
                  onChange={(value) => set('trackingMode', value)}
                  options={[{ value: 'batch', label: 'Batch Number' }, { value: 'roll', label: 'Batch + Roll Number' }]}
                />
                <RadioGroup
                  label="Color Shade Lot Required"
                  name="rm-shade-required"
                  value={f.shadeLotRequired}
                  onChange={(value) => set('shadeLotRequired', value)}
                  options={[{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]}
                />
                <RadioGroup
                  label="Shelf-Life Monitoring"
                  name="rm-shelf-life"
                  value={f.shelfLifeRequired}
                  onChange={(value) => set('shelfLifeRequired', value)}
                  options={[{ value: 'Yes', label: 'Required' }, { value: 'No', label: 'Not required' }]}
                />
              </>
            )}
            {original && <Field label="Current Status" htmlFor="rm-status"><TextInput id="rm-status" value={original.archived ? 'Inactive' : 'Active'} readOnly /></Field>}
          </div>
          <div className="mx-6 mb-6 flex items-start gap-3 rounded-lg border border-thead bg-subtle/70 px-4 py-3">
            <Lock size={15} strokeWidth={1.75} className="mt-0.5 text-muted shrink-0" />
            <div className="text-sm">
              <p className="text-xs font-semibold text-muted">Last supplier (read-only, from receiving)</p>
              <p className="text-ink mt-0.5">{original?.lastSupplierDetail ?? (original ? original.lastSupplier : 'Recorded automatically after the first receipt.')}</p>
            </div>
          </div>
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-thead bg-subtle/60">
            <Button type="button" variant="secondary" onClick={() => navigate('/catalog/items')}>
              Cancel
            </Button>
            <Button type="submit" icon={Save}>
              {original ? 'Save changes' : 'Add raw material'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  )
}

function NotInCatalog({ kind, code }: { kind: 'raw' | 'final'; code: string }) {
  return (
    <>
      <Switcher active={kind} />
      <AlertBanner
        variant="error"
        title="Item not found"
        message={`${code} isn’t in the ${kind === 'raw' ? 'Raw Materials' : 'Final Products'} catalog.`}
        action={
          <Button size="sm" variant="secondary" onClick={() => navigate(`/catalog/${kind}`)}>
            Back to catalog
          </Button>
        }
      />
    </>
  )
}

/* ---------------- Final products ---------------- */

export function FinalCatalog({ route }: { route: Route }) {
  const edit = route.query.get('edit')
  const isNew = route.query.get('new') === '1'
  if (edit || isNew) return <ProductForm code={edit} savedBom={route.query.get('bomSaved')} />
  return <ProductList highlight={route.query.get('saved')} />
}

function ProductList({ highlight }: { highlight: string | null }) {
  const { products, rawMaterials } = useStore()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const rows = products.filter((p) => !needle || `${p.code} ${p.name} ${p.category}`.toLowerCase().includes(needle))
  const archived = (p: FinalProduct) => (p.bom ?? []).filter((l) => rawMaterials.find((m) => m.code === l.code)?.archived).length

  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Final Products' }]} title="Final Products & Standard BOM" description="Finished goods catalog. Manufactured products carry a Standard Bill of Materials listing the raw materials needed per unit." />
      <Switcher active="final" />
      <Card className="overflow-hidden">
        <SearchBar
          value={q}
          onChange={setQ}
          placeholder="Search by code, name or category"
          action={
            <Button icon={Plus} onClick={() => navigate('/catalog/final?new=1')}>
              Add final product
            </Button>
          }
        />
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-6')}>Product code</th>
              <th className={TH}>Product name</th>
              <th className={TH}>Category</th>
              <th className={TH}>Unit</th>
              <th className={TH}>Source</th>
              <th className={TH}>Linked Raw Materials (BOM)</th>
              <th className={cx(TH, 'text-right')}>Reorder level</th>
              <th className={cx(TH, 'text-right')}>Current qty</th>
              <th className={TH}>Location</th>
              <th className={TH}>Last supplier</th>
              <th className={cx(TH, 'pr-6 text-right')}>Action</th>
            </>
          }
        >
          {rows.map((p) => {
            const low = p.qty <= p.reorder
            const undefinedBom = p.source === 'Manufactured' && bomStatusOf(p) === 'Undefined'
            const arch = archived(p)
            return (
              <tr key={p.code} className={cx('transition-colors', highlight === p.code ? 'bg-brand-selected' : low ? 'bg-warn-bg' : 'hover:bg-subtle/60')}>
                <td className={cx(TD, 'pl-6 font-semibold tabular-nums whitespace-nowrap', low && highlight !== p.code && 'shadow-[inset_3px_0_0_#B0772D]')}>{p.code}</td>
                <td className={cx(TD, 'font-semibold text-ink min-w-[160px]')}>{p.name}</td>
                <td className={TD}>{p.category}</td>
                <td className={TD}>{p.unit}</td>
                <td className={TD}>
                  <Chip tone={p.source === 'Manufactured' ? 'brand' : 'sand'}>{p.source}</Chip>
                </td>
                <td className={cx(TD, 'min-w-[170px]')}>
                  {p.source === 'Purchased' ? (
                    <span className="text-muted">— (Purchased finished good)</span>
                  ) : undefinedBom ? (
                    <>
                      <Chip tone="err">Undefined BOM</Chip>
                      <span className="block mt-1 text-xs text-muted">{fmtRev(p.bomRev)} · Draft</span>
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-ink">
                        {p.bom!.length} ingredient{p.bom!.length > 1 ? 's' : ''} linked
                      </span>
                      <span className="block text-xs text-muted">{fmtRev(p.bomRev)}</span>
                      {arch > 0 && <span className="block text-xs font-semibold text-err">{arch} archived ingredient — review BOM</span>}
                    </>
                  )}
                </td>
                <td className={cx(TD, 'text-right tabular-nums')}>{p.reorder}</td>
                <td className={cx(TD, 'text-right tabular-nums font-semibold', low && 'text-warn')}>{p.qty}</td>
                <td className={cx(TD, 'tabular-nums')}>{p.location}</td>
                <td className={cx(TD, 'text-[13px] text-muted min-w-[140px]')}>{p.lastSupplier}</td>
                <td className={cx(TD, 'pr-6 text-right')}>
                  <Button size="sm" variant={undefinedBom ? 'secondary' : 'ghost'} icon={undefinedBom ? Plus : Pencil} onClick={() => navigate(`/catalog/final?edit=${p.code}`)}>
                    {p.source === 'Purchased' ? 'Edit' : undefinedBom ? 'Define BOM' : 'Edit / Manage BOM'}
                  </Button>
                </td>
              </tr>
            )
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={11} className="px-6 py-12 text-center text-sm text-muted">
                No final products match “{q}”.
              </td>
            </tr>
          )}
        </Table>
      </Card>
    </>
  )
}

function ProductForm({ code, savedBom }: { code: string | null; savedBom: string | null }) {
  const { products, rawMaterials, saveProduct, toast, currentUser } = useStore()
  const original = code ? products.find((p) => p.code === code) : undefined
  const [f, setF] = useState({
    code: original?.code ?? '',
    name: original?.name ?? '',
    category: original?.category ?? '',
    unit: original?.unit ?? '',
    reorder: original ? String(original.reorder) : '',
    source: (original?.source ?? 'Manufactured') as FinalProduct['source'],
    storage: original?.storage ?? '',
    tracking: original?.tracking === false ? 'No' : 'Yes',
  })
  const [bom, setBom] = useState<BomLine[]>(original?.bom?.map((l) => ({ ...l })) ?? [])
  const [errors, setErrors] = useState<Partial<Record<'code' | 'name' | 'category' | 'unit' | 'reorder' | 'bom', string>>>({})
  const [submitted, setSubmitted] = useState(false)
  const active = rawMaterials.filter((m) => !m.archived)
  const [addCode, setAddCode] = useState(active[0]?.code ?? '')
  const [addQty, setAddQty] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [materialSearch, setMaterialSearch] = useState('')
  const [bomView, setBomView] = useState<'current' | 'history'>('current')
  const versions = original ? bomVersionsOf(original) : []
  const [selectedVersion, setSelectedVersion] = useState(versions.at(-1)?.version ?? 1)
  const filteredActive = active.filter((material) => `${material.code} ${material.name} ${material.unit}`.toLowerCase().includes(materialSearch.trim().toLowerCase()))

  const set = (k: keyof typeof f, v: string) => {
    setF((x) => ({ ...x, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  const raw = (c: string) => rawMaterials.find((m) => m.code === c)
  const counts = useMemo(() => bom.reduce<Record<string, number>>((acc, l) => ((acc[l.code] = (acc[l.code] ?? 0) + 1), acc), {}), [bom])
  const rowErrors = (l: BomLine) => {
    const out: string[] = []
    const m = raw(l.code)
    const q = Number(l.qty)
    if (m?.archived) out.push(`Raw material SKU ${l.code} ${m.name} is archived/inactive in Master Catalog.`)
    if (counts[l.code] > 1) out.push(`${l.code} added twice — keep one row.`)
    if (!l.qty.trim() || !Number.isFinite(q) || q <= 0) out.push('Quantity must be greater than 0.')
    return out
  }
  const manufactured = f.source === 'Manufactured'
  const bomErrorCount = manufactured ? bom.filter((l) => rowErrors(l).length).length : 0

  if (code && !original) return <NotInCatalog kind="final" code={code} />

  const addLine = () => {
    const q = Number(addQty)
    if (!addCode) return setAddError('Select a raw material.')
    if (bom.some((line) => line.code === addCode)) return setAddError(`${addCode} is already in this BOM. Edit its existing quantity instead.`)
    if (raw(addCode)?.archived) return setAddError(`${addCode} is inactive and cannot be added to a valid BOM.`)
    if (!addQty.trim() || !Number.isFinite(q) || q <= 0) return setAddError('Quantity required per 1 unit must be greater than 0.')
    setBom((b) => [...b, { id: bomId(), code: addCode, qty: addQty.trim() }])
    setAddQty('')
    setAddError(null)
    setErrors((e) => ({ ...e, bom: undefined }))
  }

  const save = (e: FormEvent | undefined, intent: 'defined' | 'draft' = 'defined') => {
    e?.preventDefault()
    setSubmitted(true)
    const er: typeof errors = {}
    const c = f.code.trim().toUpperCase()
    if (!original) {
      const rawHit = raw(c)
      if (!c) er.code = 'Product code is required.'
      else if (rawHit) er.code = `Code ${c} already belongs to Raw Material “${rawHit.name}”.`
      else if (products.some((p) => p.code === c)) er.code = `${c} already exists in Final Products.`
      else if (!/^PRD-\d{4}$/.test(c)) er.code = 'Use the format PRD-0000.'
    }
    if (!f.name.trim()) er.name = 'Product name is required.'
    if (!f.category.trim()) er.category = 'Category is required.'
    if (!f.unit) er.unit = 'Select a unit.'
    const r = intOrNaN(f.reorder)
    if (!f.reorder.trim()) er.reorder = 'Reorder level is required.'
    else if (Number.isNaN(r)) er.reorder = 'Enter a whole number.'
    else if (r < 0) er.reorder = `Reorder level can’t be negative (${r}).`
    if (manufactured && intent === 'defined' && bom.length === 0) er.bom = 'A Defined BOM requires at least one active raw material. Save as Draft to keep it Undefined.'
    else if (bomErrorCount) er.bom = `${bomErrorCount} BOM row${bomErrorCount > 1 ? 's have' : ' has'} errors. Correct them before saving.`
    setErrors(er)
    if (Object.values(er).some(Boolean)) return window.scrollTo({ top: 0, behavior: 'smooth' })

    const oldLines = original?.bom ?? []
    const bomChanged = JSON.stringify(oldLines.map((l) => [l.code, l.qty])) !== JSON.stringify(bom.map((l) => [l.code, l.qty]))
    const previousStatus = original ? bomStatusOf(original) : 'Undefined'
    const nextStatus = intent === 'defined' ? 'Defined' : 'Undefined'
    const statusChanged = manufactured && previousStatus !== nextStatus
    const previousVersions = original ? bomVersionsOf(original) : []
    const createsVersion = manufactured && (!original || bomChanged || statusChanged || previousVersions.length === 0)
    const nextRev = !manufactured ? null : createsVersion ? Math.max(0, ...previousVersions.map((version) => version.version)) + 1 : original?.bomRev ?? 1
    const nextVersions: BomVersion[] = !manufactured
      ? []
      : createsVersion
        ? [
            ...previousVersions,
            {
              version: nextRev!,
              status: nextStatus,
              lines: bom.map((line) => ({ ...line })),
              action: !previousVersions.length ? (intent === 'draft' ? 'Draft Saved' : 'Created') : intent === 'draft' ? 'Draft Saved' : 'Updated',
              user: currentUser?.name ?? 'Warehouse Manager',
              savedAt: new Date().toISOString(),
              changes: describeBomChanges(oldLines, bom, rawMaterials, intent),
            },
          ]
        : previousVersions
    const p: FinalProduct = {
      ...(original ?? { qty: 0, location: '—', lastSupplier: manufactured ? '— (made in-house)' : '— (not yet received)' }),
      code: original?.code ?? c,
      name: f.name.trim(),
      category: f.category.trim(),
      unit: f.unit,
      reorder: r,
      source: f.source,
      storage: f.storage.trim(),
      tracking: f.tracking === 'Yes',
      bom: manufactured ? bom : null,
      bomRev: nextRev,
      bomStatus: manufactured ? nextStatus : undefined,
      bomVersions: manufactured ? nextVersions : undefined,
    }
    saveProduct(p, original?.code)
    const reorderChanged = !!original && original.reorder !== r
    toast({
      tone: 'success',
      title: original ? `${p.code} saved` : `${p.code} added`,
      message: reorderChanged && p.qty < r
        ? `Reorder level saved. Low Stock Warning: ${p.qty} ${p.unit} on hand is below ${r}.`
        : manufactured && createsVersion
          ? intent === 'draft'
            ? `${fmtRev(nextRev)} saved as Undefined. Production material issues remain blocked.`
            : `${fmtRev(nextRev)} is Defined and applies to future production issues only.`
          : p.name,
    })
    if (original && manufactured) navigate(`/catalog/final?edit=${p.code}&bomSaved=${intent}`)
    else navigate(`/catalog/items?saved=${p.code}`)
  }

  const errs = Object.values(errors).filter(Boolean) as string[]
  const rev = original?.bomRev
  const status = original ? bomStatusOf(original) : 'Undefined'
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Final Products', to: '/catalog/final' }, { label: original ? `Edit ${original.code}` : 'Add final product' }]}
        title={original ? `Edit ${original.name}` : 'Add final product'}
      />
      <Switcher active="final" />
      <ErrorSummary errors={errs} />
      {savedBom && (
        <AlertBanner
          className="mb-5"
          variant={savedBom === 'defined' ? 'success' : 'info'}
          title={savedBom === 'defined' ? 'Standard BOM successfully saved' : 'Draft BOM saved'}
          message={
            savedBom === 'defined'
              ? `${fmtRev(rev ?? null)} is Defined and available to Issue Items for future production issues. Previous issues retain their original BOM version.`
              : `${fmtRev(rev ?? null)} is Undefined. Your draft is preserved, but production material issues for this product are blocked until the BOM is Defined.`
          }
        />
      )}
      {original && (
        <AlertBanner
          className="mb-5"
          variant={Number(f.reorder) > original.qty ? 'warning' : 'info'}
          title={Number(f.reorder) > original.qty ? 'Low Stock Warning' : 'Reorder stock comparison'}
          message={
            <span>
              Current Stock: <strong>{original.qty} {original.unit}</strong> · Current Reorder Level: <strong>{original.reorder}</strong> · New Reorder Level: <strong>{f.reorder || '—'}</strong>
            </span>
          }
        />
      )}

      {manufactured && (
        <Card className="mb-6">
          <div className="grid gap-4 border-b border-thead px-6 py-5 md:grid-cols-[1.4fr_1fr] md:items-end">
            <Field label="Manufactured Final Product" htmlFor="bom-product">
              <Select id="bom-product" value={original?.code ?? ''} disabled={!original} onChange={(event) => navigate(`/catalog/final?edit=${event.target.value}`)}>
                {!original && <option value="">New final product</option>}
                {products
                  .filter((product) => product.source === 'Manufactured' && !product.archived)
                  .map((product) => (
                    <option key={product.code} value={product.code}>
                      {product.code} · {product.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <div className="flex flex-wrap gap-2 md:justify-end" role="tablist" aria-label="BOM workspace views">
              <Button type="button" size="sm" variant={bomView === 'current' ? 'primary' : 'secondary'} onClick={() => setBomView('current')}>
                Current BOM
              </Button>
              <Button type="button" size="sm" variant={bomView === 'history' ? 'primary' : 'secondary'} icon={History} onClick={() => setBomView('history')}>
                Version History ({versions.length})
              </Button>
            </div>
          </div>
          <dl className="grid gap-x-6 gap-y-4 px-6 py-5 text-sm sm:grid-cols-2 lg:grid-cols-5">
            <Meta label="Product" value={<span className="font-semibold">{original ? `${original.code} · ${original.name}` : 'Saved after item creation'}</span>} />
            <Meta label="Source / Type" value={<span>Manufactured · Final Product</span>} />
            <Meta label="BOM Version" value={<span className="font-heading font-semibold text-base">{rev != null ? fmtRev(rev) : 'Not saved'}</span>} />
            <Meta label="Status" value={<Chip tone={status === 'Defined' ? 'ok' : 'err'}>{status}</Chip>} />
            <Meta
              label="Production eligibility"
              value={
                <span className="inline-flex items-start gap-1.5">
                  <History size={14} strokeWidth={1.75} className="mt-0.5 text-muted shrink-0" />
                  {status === 'Defined' ? 'Eligible · current version applies to future issues' : 'Blocked until BOM is Defined'}
                </span>
              }
            />
          </dl>
        </Card>
      )}

      <form onSubmit={save} noValidate className="space-y-6">
        <Card>
          <CardHeader
            title="1. Product details"
            actions={
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSubmitted(true)
                  setF({
                    code: 'ING-1001',
                    name: f.name || 'RMO Thermal Ski Jacket',
                    category: f.category || 'Outerwear',
                    unit: '',
                    reorder: '-10',
                    source: 'Manufactured',
                    storage: f.storage || 'Garment rail / Dry zone',
                    tracking: 'Yes',
                  })
                  setBom([
                    { id: 'err1', code: 'ING-1001', qty: '2' },
                    { id: 'err2', code: 'ING-1001', qty: '0' },
                    { id: 'err3', code: 'ING-1099', qty: '1' },
                  ])
                  setErrors({
                    code: 'Code ING-1001 already belongs to Raw Material “Nylon Spandex Fabric”.',
                    unit: 'Select a unit.',
                    reorder: 'Reorder level can’t be negative (-10).',
                    bom: '3 BOM rows have errors.',
                  })
                }}
              >
                Fill sample invalid data
              </Button>
            }
          />
          <div className="grid gap-4 p-6 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Product code" htmlFor="fp-code" required error={errors.code} hint={original ? 'Codes can’t be changed after creation.' : 'Format PRD-0000, unique across both catalogs'}>
              <TextInput id="fp-code" value={f.code} readOnly={!!original} invalid={!!errors.code} placeholder="PRD-2005" onChange={(e) => set('code', e.target.value.toUpperCase())} className={cx(original && 'font-semibold')} />
            </Field>
            <Field label="Product name" htmlFor="fp-name" required error={errors.name}>
              <TextInput id="fp-name" value={f.name} invalid={!!errors.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="Category" htmlFor="fp-cat" required error={errors.category}>
              <TextInput id="fp-cat" value={f.category} invalid={!!errors.category} onChange={(e) => set('category', e.target.value)} />
            </Field>
            <Field label="Unit" htmlFor="fp-unit" required error={errors.unit}>
              <Select id="fp-unit" value={f.unit} invalid={!!errors.unit} onChange={(e) => set('unit', e.target.value)}>
                <option value="">Select unit</option>
                {PRODUCT_UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </Select>
            </Field>
            <Field label="Reorder level" htmlFor="fp-reorder" required error={errors.reorder}>
              <TextInput id="fp-reorder" type="number" min="0" step="1" value={f.reorder} invalid={!!errors.reorder} onChange={(e) => set('reorder', e.target.value)} />
            </Field>
            <RadioGroup
              label="Product source"
              name="fp-source"
              value={f.source}
              onChange={(v) => {
                set('source', v)
                setErrors((e) => ({ ...e, bom: undefined }))
              }}
              options={[
                { value: 'Manufactured', label: 'Manufactured' },
                { value: 'Purchased', label: 'Purchased' },
              ]}
            />
            <Field label="Storage conditions" htmlFor="fp-storage">
              <TextInput id="fp-storage" value={f.storage} placeholder="e.g. Garment rail / Dry zone" onChange={(e) => set('storage', e.target.value)} />
            </Field>
            <RadioGroup
              label="Batch / Shelf-Life Tracking Required"
              name="fp-tracking"
              value={f.tracking}
              onChange={(value) => set('tracking', value)}
              options={[{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]}
            />
            {original && <Field label="Current Status" htmlFor="fp-status"><TextInput id="fp-status" value={original.archived ? 'Inactive' : 'Active'} readOnly /></Field>}
          </div>
        </Card>

        {bomView === 'current' ? (
        <Card className={cx(!manufactured && 'opacity-70')}>
          <CardHeader
            title="2. Link required raw materials per 1 unit"
            description={manufactured ? 'Every quantity below is the raw material required to manufacture ONE unit of this final product.' : undefined}
          />
          {!manufactured ? (
            <div className="px-6 py-5 text-sm text-muted">Purchased finished goods are bought ready-made and don’t use a Standard BOM. Switch the source to Manufactured to define one.</div>
          ) : (
            <>
              <div className="px-6 py-5 border-b border-thead bg-subtle/50">
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1fr_1.35fr_0.8fr_auto] lg:items-end">
                  <Field label="Search active raw materials" htmlFor="bom-search">
                    <TextInput
                      id="bom-search"
                      icon={Search}
                      value={materialSearch}
                      placeholder="Code, name, or unit"
                      onChange={(event) => {
                        const value = event.target.value
                        setMaterialSearch(value)
                        const first = active.find((material) => `${material.code} ${material.name} ${material.unit}`.toLowerCase().includes(value.trim().toLowerCase()))
                        setAddCode(first?.code ?? '')
                      }}
                    />
                  </Field>
                  <Field label="Raw material" htmlFor="bom-add">
                    <Select id="bom-add" value={addCode} onChange={(e) => (setAddCode(e.target.value), setAddError(null))}>
                      <optgroup label="Active raw materials">
                        {filteredActive.map((m) => (
                          <option key={m.code} value={m.code}>
                            {m.code} · {m.name} ({m.unit})
                          </option>
                        ))}
                      </optgroup>
                    </Select>
                  </Field>
                  <Field label="Quantity required per 1 unit (> 0)" htmlFor="bom-qty">
                    <TextInput
                      id="bom-qty"
                      inputMode="decimal"
                      placeholder={raw(addCode)?.unit ?? ''}
                      value={addQty}
                      invalid={!!addError}
                      onChange={(e) => (setAddQty(e.target.value.replace(/[^\d.]/g, '')), setAddError(null))}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addLine())}
                    />
                  </Field>
                  <Button type="button" variant="secondary" icon={Plus} onClick={addLine} disabled={filteredActive.length === 0}>
                    Add ingredient to BOM
                  </Button>
                </div>
                {materialSearch && filteredActive.length === 0 && <p className="mt-2 text-xs font-semibold text-warn">No active raw materials match “{materialSearch}”. Inactive items are not selectable.</p>}
                {addError && <p className="mt-2 text-xs font-semibold text-err">{addError}</p>}
              </div>
              {errors.bom && submitted && (
                <div className="px-6 pt-5">
                  <AlertBanner variant="error" title="Standard BOM incomplete" message={errors.bom} />
                </div>
              )}
              <div className={cx(errors.bom && submitted && 'mt-5')}>
                <Table
                  head={
                    <>
                      <th className={cx(TH, 'pl-6')}>Ingredient ID</th>
                      <th className={TH}>Ingredient name</th>
                      <th className={TH}>Unit</th>
                      <th className={TH}>Qty per 1 unit</th>
                      <th className={cx(TH, 'pr-6 text-right')}>Action</th>
                    </>
                  }
                >
                  {bom.map((l) => {
                    const m = raw(l.code)
                    const re = rowErrors(l)
                    return (
                      <tr key={l.id} className={cx('align-top', re.length ? 'bg-err-bg/60' : 'hover:bg-subtle/60')}>
                        <td className={cx(TD, 'pl-6 pt-[18px] font-semibold tabular-nums', re.length > 0 && 'shadow-[inset_3px_0_0_#A70C0C]')}>{l.code}</td>
                        <td className={cx(TD, 'pt-[18px] min-w-[220px]')}>
                          <span className="font-semibold text-ink">{m?.name ?? 'Unknown raw material'}</span>
                          {m?.archived && <Chip tone="neutral" className="ml-2 h-5">Archived</Chip>}
                          {re.map((r) => (
                            <p key={r} className="mt-1 text-xs font-semibold text-err">
                              {r}
                            </p>
                          ))}
                        </td>
                        <td className={cx(TD, 'pt-[18px]')}>{m?.unit}</td>
                        <td className={TD}>
                          <CellInput
                            aria-label={`Quantity per unit for ${l.code}`}
                            inputMode="decimal"
                            value={l.qty}
                            invalid={!l.qty.trim() || !(Number(l.qty) > 0)}
                            onChange={(e) => setBom((b) => b.map((x) => (x.id === l.id ? { ...x, qty: e.target.value.replace(/[^\d.-]/g, '') } : x)))}
                            className="w-[84px] text-right"
                          />
                        </td>
                        <td className={cx(TD, 'pr-6 text-right')}>
                          <Button type="button" size="sm" variant="danger-outline" icon={Trash2} onClick={() => setBom((b) => b.filter((x) => x.id !== l.id))}>
                            Remove
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                  {bom.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-muted">
                        <p className="font-semibold text-ink">No raw materials linked yet</p>
                        <p className="mt-1">Add each active ingredient and the quantity needed for ONE {f.unit || 'unit'}, or save this incomplete BOM as an Undefined draft.</p>
                      </td>
                    </tr>
                  )}
                </Table>
              </div>
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-thead bg-subtle/60">
            <p className="text-xs text-muted max-w-xl">
              Defining a changed BOM creates a new version for future production issues. Historical versions and issues are never overwritten.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate('/catalog/items')}>
              Cancel
            </Button>
            {manufactured && (
              <Button type="button" variant="secondary" icon={Save} onClick={() => save(undefined, 'draft')}>
                Save as Draft
              </Button>
            )}
            <Button type="submit" icon={Save}>
              {manufactured ? (status === 'Defined' ? 'Save as New Defined Version' : 'Define & Save BOM') : original ? 'Save product' : 'Add final product'}
            </Button>
            </div>
          </div>
        </Card>
        ) : (
          <BomHistory versions={versions} selected={selectedVersion} onSelect={setSelectedVersion} rawMaterials={rawMaterials} product={original} />
        )}
      </form>
    </>
  )
}

function describeBomChanges(previous: BomLine[], next: BomLine[], materials: RawMaterial[], intent: 'defined' | 'draft') {
  const changes: string[] = []
  const label = (code: string) => materials.find((material) => material.code === code)?.name ?? code
  for (const line of next) {
    const before = previous.find((candidate) => candidate.code === line.code)
    if (!before) changes.push(`${line.code} ${label(line.code)} added at ${line.qty} per unit.`)
    else if (before.qty !== line.qty) changes.push(`${line.code} quantity changed from ${before.qty} to ${line.qty} per unit.`)
  }
  for (const line of previous) {
    if (!next.some((candidate) => candidate.code === line.code)) changes.push(`${line.code} ${label(line.code)} removed.`)
  }
  if (!changes.length) {
    changes.push(intent === 'draft' ? 'Draft saved with no raw materials yet.' : 'BOM status changed to Defined; quantities are unchanged.')
  }
  return changes
}

function BomHistory({
  versions,
  selected,
  onSelect,
  rawMaterials,
  product,
}: {
  versions: BomVersion[]
  selected: number
  onSelect: (version: number) => void
  rawMaterials: RawMaterial[]
  product?: FinalProduct
}) {
  const inspected = versions.find((version) => version.version === selected) ?? versions.at(-1)
  const material = (code: string) => rawMaterials.find((item) => item.code === code)
  const timestamp = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Version History & Audit Log"
        description="Every saved BOM version is immutable. Previous production issues remain associated with the version used when they were created."
      />
      {versions.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <History size={28} strokeWidth={1.5} className="mx-auto text-muted" />
          <p className="mt-3 font-semibold text-ink">No saved BOM versions</p>
          <p className="mt-1 text-sm text-muted">Return to Current BOM to save the first draft or Defined version.</p>
        </div>
      ) : (
        <>
          <div className="border-b border-thead bg-subtle/50 px-6 py-4">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Saved BOM versions">
              {[...versions].reverse().map((version, index) => (
                <Button
                  key={version.version}
                  type="button"
                  size="sm"
                  variant={inspected?.version === version.version ? 'primary' : 'secondary'}
                  onClick={() => onSelect(version.version)}
                >
                  Version {version.version}{index === 0 ? ' · Current' : ''}
                </Button>
              ))}
            </div>
          </div>
          {inspected && (
            <div className="border-b border-thead">
              <div className="flex flex-wrap items-start justify-between gap-3 px-6 py-4">
                <div>
                  <p className="font-heading font-semibold text-lg text-ink">Version {inspected.version}</p>
                  <p className="mt-0.5 text-sm text-muted">{product?.code} · {product?.name} · saved {timestamp(inspected.savedAt)}</p>
                </div>
                <Chip tone={inspected.status === 'Defined' ? 'ok' : 'err'}>{inspected.status}</Chip>
              </div>
              <Table
                head={
                  <>
                    <th className={cx(TH, 'pl-6')}>Raw Material</th>
                    <th className={TH}>Unit</th>
                    <th className={cx(TH, 'pr-6 text-right')}>Quantity per ONE finished unit</th>
                  </>
                }
              >
                {inspected.lines.map((line) => {
                  const item = material(line.code)
                  return (
                    <tr key={`${inspected.version}-${line.code}`}>
                      <td className={cx(TD, 'pl-6')}>
                        <span className="font-semibold text-muted tabular-nums mr-2">{line.code}</span>
                        <span className="font-semibold text-ink">{item?.name ?? 'Unknown material'}</span>
                      </td>
                      <td className={TD}>{item?.unit ?? '—'}</td>
                      <td className={cx(TD, 'pr-6 text-right font-semibold tabular-nums')}>{line.qty}</td>
                    </tr>
                  )
                })}
                {inspected.lines.length === 0 && (
                  <tr><td colSpan={3} className="px-6 py-8 text-center text-sm text-muted">This Undefined draft contains no raw materials.</td></tr>
                )}
              </Table>
            </div>
          )}
          <div>
            <div className="px-6 py-4">
              <h3 className="font-heading font-semibold text-base text-ink">Audit Log</h3>
              <p className="mt-0.5 text-sm text-muted">Created, updated, and draft-save events with the responsible user and value changes.</p>
            </div>
            <Table
              head={
                <>
                  <th className={cx(TH, 'pl-6')}>Action</th>
                  <th className={TH}>Product</th>
                  <th className={TH}>Version / Status</th>
                  <th className={TH}>User</th>
                  <th className={TH}>Date & Time</th>
                  <th className={cx(TH, 'pr-6')}>Previous → New Values</th>
                </>
              }
            >
              {[...versions].reverse().map((version) => (
                <tr key={`audit-${version.version}`} className="align-top hover:bg-subtle/60">
                  <td className={cx(TD, 'pl-6 pt-4')}><Chip tone={version.action === 'Draft Saved' ? 'warn' : 'info'}>{version.action}</Chip></td>
                  <td className={cx(TD, 'pt-4 min-w-[170px]')}>
                    <span className="block text-xs font-semibold text-muted">{product?.code}</span>
                    <span className="font-semibold text-ink">{product?.name}</span>
                  </td>
                  <td className={cx(TD, 'pt-4')}>
                    <span className="font-semibold">Version {version.version}</span>
                    <span className="block mt-1"><Chip tone={version.status === 'Defined' ? 'ok' : 'err'}>{version.status}</Chip></span>
                  </td>
                  <td className={cx(TD, 'pt-4 whitespace-nowrap')}>{version.user}</td>
                  <td className={cx(TD, 'pt-4 whitespace-nowrap tabular-nums text-muted')}>{timestamp(version.savedAt)}</td>
                  <td className={cx(TD, 'pr-6 pt-4 min-w-[260px]')}>
                    <ul className="space-y-1 text-[13px]">
                      {version.changes.map((change) => <li key={change}>{change}</li>)}
                    </ul>
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        </>
      )}
    </Card>
  )
}
