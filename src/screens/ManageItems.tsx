import { useMemo, useState } from 'react'
import { AlertTriangle, Eye, PackagePlus, Pencil, Plus, Search, X } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, Chip, Dialog, Field, PageHeader, RadioGroup, Select, TextInput, cx } from '../components/ui'
import { Meta, TD, TH, Table } from '../components/DataTable'
import { EXPIRY_WARNING_DAYS, type FinalProduct, type RawMaterial } from '../lib/catalog'
import { navigate, type Route } from '../lib/router'
import { useStore } from '../lib/store'

type CatalogItem =
  | ({ itemType: 'Raw Material' } & RawMaterial)
  | ({ itemType: 'Final Product' } & FinalProduct)

export function ManageItems({ route }: { route: Route }) {
  const view = route.query.get('view')
  const isNew = route.query.get('new') === '1'
  if (view) return <ItemDetails code={view} />
  if (isNew) return <ChooseItemType />
  return <ItemCatalog saved={route.query.get('saved')} />
}

function allItems(rawMaterials: RawMaterial[], products: FinalProduct[]): CatalogItem[] {
  return [
    ...rawMaterials.map((item) => ({ ...item, itemType: 'Raw Material' as const })),
    ...products.map((item) => ({ ...item, itemType: 'Final Product' as const })),
  ]
}

function ItemCatalog({ saved }: { saved: string | null }) {
  const { rawMaterials, products, saveRawMaterial, saveProduct, toast } = useStore()
  const items = useMemo(() => allItems(rawMaterials, products), [rawMaterials, products])
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState('all')
  const [deactivate, setDeactivate] = useState<CatalogItem | null>(null)
  const categories = [...new Set(items.map((item) => item.category))].sort()
  const needle = query.trim().toLowerCase()
  const rows = items.filter(
    (item) =>
      (!needle || `${item.code} ${item.name}`.toLowerCase().includes(needle)) &&
      (type === 'all' || item.itemType === type) &&
      (category === 'all' || item.category === category) &&
      (status === 'all' || (status === 'inactive') === !!item.archived),
  )

  const confirmDeactivate = () => {
    if (!deactivate) return
    if (deactivate.itemType === 'Raw Material') {
      const { itemType: _, ...item } = deactivate
      saveRawMaterial({ ...item, archived: true }, item.code)
    } else {
      const { itemType: _, ...item } = deactivate
      saveProduct({ ...item, archived: true }, item.code)
    }
    toast({
      tone: 'success',
      title: 'Item deactivated',
      message: `${deactivate.code} remains in the catalog but is unavailable for new transactions and Standard BOMs.`,
    })
    setDeactivate(null)
  }

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Manage Items' }]}
        title="Item Catalog / Manage Items"
        description="Maintain raw materials and final products, including tracking, reorder levels, and lifecycle status."
        actions={<Button icon={Plus} onClick={() => navigate('/catalog/items?new=1')}>Add New Item</Button>}
      />
      {saved && <AlertBanner className="mb-5" variant="success" title="Item changes saved" message={`${saved} is up to date in the item catalog.`} />}
      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b border-thead px-5 py-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <Field label="Search by Item Code or Name" htmlFor="item-search">
            <TextInput
              id="item-search"
              icon={Search}
              value={query}
              placeholder="e.g. ING-1002 or elastic"
              onChange={(event) => setQuery(event.target.value)}
              trailing={query ? <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="grid size-7 place-items-center rounded-md text-muted hover:bg-subtle"><X size={14} /></button> : undefined}
            />
          </Field>
          <Field label="Item Type" htmlFor="item-type">
            <Select id="item-type" value={type} onChange={(event) => setType(event.target.value)}>
              <option value="all">All item types</option>
              <option>Raw Material</option>
              <option>Final Product</option>
            </Select>
          </Field>
          <Field label="Category" htmlFor="item-category">
            <Select id="item-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="all">All categories</option>
              {categories.map((value) => <option key={value}>{value}</option>)}
            </Select>
          </Field>
          <Field label="Status" htmlFor="item-status">
            <Select id="item-status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        </div>
        <div className="flex items-center justify-between border-b border-thead bg-subtle/50 px-5 py-2.5 text-xs text-muted">
          <span>{rows.length} of {items.length} items</span>
          <span>Inactive items remain visible for historical reference</span>
        </div>
        <Table
          head={
            <>
              <th className={cx(TH, 'pl-5')}>Item Code</th>
              <th className={TH}>Item Name</th>
              <th className={TH}>Type</th>
              <th className={TH}>Category</th>
              <th className={TH}>Unit</th>
              <th className={TH}>Source</th>
              <th className={cx(TH, 'text-right')}>Reorder Level</th>
              <th className={TH}>Tracking</th>
              <th className={TH}>Status</th>
              <th className={cx(TH, 'pr-5 text-right')}>Actions</th>
            </>
          }
        >
          {rows.map((item) => (
            <tr key={item.code} className={cx('transition-colors hover:bg-subtle/60', saved === item.code && 'bg-brand-selected', item.archived && 'bg-subtle/40 text-muted')}>
              <td className={cx(TD, 'pl-5 font-semibold tabular-nums')}>{item.code}</td>
              <td className={cx(TD, 'min-w-[170px] font-semibold text-ink')}>{item.name}</td>
              <td className={TD}><Chip tone={item.itemType === 'Final Product' ? 'brand' : 'neutral'}>{item.itemType}</Chip></td>
              <td className={TD}>{item.category}</td>
              <td className={TD}>{item.unit}</td>
              <td className={TD}>{item.itemType === 'Final Product' ? item.source : '—'}</td>
              <td className={cx(TD, 'text-right tabular-nums')}>{item.reorder}</td>
              <td className={TD}>
                <Chip tone={item.tracking ? 'info' : 'neutral'}>
                  {item.tracking ? item.itemType === 'Raw Material' ? `Required · ${item.trackingMode === 'roll' ? 'Roll' : 'Batch'}` : 'Required · Batch / lot' : 'Not required'}
                </Chip>
              </td>
              <td className={TD}><Chip tone={item.archived ? 'neutral' : 'ok'}>{item.archived ? 'Inactive' : 'Active'}</Chip></td>
              <td className={cx(TD, 'pr-5')}>
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" icon={Eye} onClick={() => navigate(`/catalog/items?view=${item.code}`)}>View</Button>
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => navigate(`/catalog/${item.itemType === 'Raw Material' ? 'raw' : 'final'}?edit=${item.code}`)}>Edit</Button>
                  <Button size="sm" variant="danger-outline" disabled={!!item.archived} onClick={() => setDeactivate(item)}>Deactivate</Button>
                </div>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr><td colSpan={10} className="px-6 py-14 text-center">
              <PackagePlus className="mx-auto mb-3 text-muted" size={28} strokeWidth={1.5} />
              <p className="font-semibold text-ink">No items match these filters</p>
              <p className="mt-1 text-sm text-muted">Clear the search or change one of the catalog filters.</p>
            </td></tr>
          )}
        </Table>
      </Card>
      <Dialog
        open={!!deactivate}
        onClose={() => setDeactivate(null)}
        title={`Deactivate ${deactivate?.code}?`}
        description={deactivate ? `${deactivate.name} will be marked Inactive. This does not permanently delete the item or its history.` : undefined}
        tone="danger"
        icon={AlertTriangle}
        footer={<><Button variant="secondary" onClick={() => setDeactivate(null)}>Cancel</Button><Button variant="danger" onClick={confirmDeactivate}>Confirm Deactivation</Button></>}
      >
        <AlertBanner variant="warning" title="Unavailable for new activity" message="The item will no longer be available in new receipts, issues, orders, or Standard BOMs. Existing records remain unchanged." />
      </Dialog>
    </>
  )
}

function ChooseItemType() {
  const [type, setType] = useState<'raw' | 'final'>('raw')
  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Manage Items', to: '/catalog/items' }, { label: 'Add New Item' }]} title="Add New Item" description="Step 1 of 2 · Select the item type to show the appropriate catalog fields." />
      <Card className="max-w-2xl">
        <CardHeader title="1. Select Item Type" description="The item type determines its code format and whether Source and Standard BOM fields apply." />
        <div className="p-6">
          <RadioGroup
            label="Item Type"
            name="new-item-type"
            value={type}
            onChange={setType}
            options={[
              { value: 'raw', label: 'Raw Material' },
              { value: 'final', label: 'Final Product' },
            ]}
          />
          <div className="mt-5 rounded-lg border border-thead bg-subtle/60 p-4 text-sm text-muted">
            {type === 'raw' ? 'Ingredients and supplies used in receiving, issues, and Standard BOMs.' : 'Purchased or manufactured finished goods; manufactured items can include a Standard BOM.'}
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-thead bg-subtle/60 px-6 py-4">
          <Button variant="secondary" onClick={() => navigate('/catalog/items')}>Cancel</Button>
          <Button onClick={() => navigate(`/catalog/${type}?new=1`)}>Continue to Item Details</Button>
        </div>
      </Card>
    </>
  )
}

function ItemDetails({ code }: { code: string }) {
  const { rawMaterials, products } = useStore()
  const item = allItems(rawMaterials, products).find((candidate) => candidate.code === code)
  if (!item) return <AlertBanner variant="error" title="Item not found" message={`${code} is not in the item catalog.`} action={<Button variant="secondary" onClick={() => navigate('/catalog/items')}>Back to catalog</Button>} />
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Stock Check & Items' }, { label: 'Manage Items', to: '/catalog/items' }, { label: item.code }]}
        title={item.name}
        description={`${item.code} · ${item.itemType}`}
        actions={<><Button variant="secondary" icon={Pencil} onClick={() => navigate(`/catalog/${item.itemType === 'Raw Material' ? 'raw' : 'final'}?edit=${item.code}`)}>Edit</Button><Button onClick={() => navigate('/catalog/items')}>Back to Catalog</Button></>}
      />
      {item.archived && <AlertBanner className="mb-5" variant="warning" title="Inactive item" message="This item is retained for historical reference and cannot be selected in new transactions or Standard BOMs." />}
      {item.qty < item.reorder && <AlertBanner className="mb-5" variant="warning" title="Low Stock Warning" message={`Current stock (${item.qty} ${item.unit}) is below the reorder level (${item.reorder} ${item.unit}).`} />}
      <Card>
        <CardHeader title="Item Details" actions={<Chip tone={item.archived ? 'neutral' : 'ok'}>{item.archived ? 'Inactive' : 'Active'}</Chip>} />
        <dl className="grid gap-x-8 gap-y-5 p-6 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Meta label="Item Code" value={<span className="font-semibold tabular-nums">{item.code}</span>} />
          <Meta label="Item Name" value={<span className="font-semibold">{item.name}</span>} />
          <Meta label="Item Type" value={item.itemType} />
          <Meta label="Category" value={item.category} />
          <Meta label="Unit of Measure" value={item.unit} />
          <Meta label="Source" value={item.itemType === 'Final Product' ? item.source : 'Not applicable'} />
          <Meta label="Storage Conditions" value={item.storage || 'Not specified'} />
          <Meta label="Reorder Level" value={`${item.reorder} ${item.unit}`} />
          <Meta label="Current Stock" value={<span className={cx('font-semibold', item.qty < item.reorder && 'text-warn')}>{item.qty} {item.unit}</span>} />
          <Meta
            label="Batch / Shelf-Life Tracking"
            value={
              item.tracking
                ? item.itemType === 'Raw Material'
                  ? `Required · ${item.trackingMode === 'roll' ? 'Batch + Roll Number' : 'Batch Number'}${item.shadeLotRequired ? ' · Shade Lot required' : ''}${item.shelfLifeRequired ? ' · Shelf life required' : ''}`
                  : 'Required · Batch / lot linked through receiving and inspection'
                : 'Not required'
            }
          />
          {item.itemType === 'Raw Material' && item.tracking && (
            <Meta label="Near-Expiry Warning" value={`Uses the configured warehouse system setting (${EXPIRY_WARNING_DAYS} days)`} />
          )}
          <Meta label="Status" value={item.archived ? 'Inactive' : 'Active'} />
          <Meta label="Storage Location" value={item.location} />
        </dl>
      </Card>
    </>
  )
}
