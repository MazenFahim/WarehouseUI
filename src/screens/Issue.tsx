import { useState } from 'react'
import { CheckCircle2, Plus, RotateCcw, Send, Trash2 } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Chip, Field, PageHeader, RadioGroup, Select, TextInput, cx } from '../components/ui'
import { TD, TH, Table } from '../components/DataTable'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { bomStatusOf, fmtRev } from '../lib/catalog'

type Party = 'mfg' | 'sales'
type Manual = { id: string; code: string; qty: string }

export function fmtQty(n: number, unit: string) {
  const v = Math.round(n * 100) / 100
  if (unit === 'meter' || unit === 'm') return `${v} m`
  if (unit === 'piece' || unit === 'pcs') return `${v} pcs`
  return `${v} ${unit}${v === 1 ? '' : 's'}`
}

export function Issue() {
  const { products, rawMaterials, qtyOf, adjustStock, toast } = useStore()
  const [party, setParty] = useState<Party>('mfg')
  const [repId, setRepId] = useState('MFG-017')
  const [batch, setBatch] = useState('BATCH-2026-094')
  const [reference, setReference] = useState('')
  const manufactured = products.filter((p) => p.source === 'Manufactured' && !p.archived)
  const [productCode, setProductCode] = useState('PRD-2001')
  const [planned, setPlanned] = useState('12')
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [manual, setManual] = useState<Manual[]>([])
  const [mCode, setMCode] = useState('')
  const [mQty, setMQty] = useState('')
  const [mError, setMError] = useState<string | null>(null)
  const [attempted, setAttempted] = useState(false)
  const [issued, setIssued] = useState<null | { id: string; bomVersion: number | null; lines: { code: string; name: string; qty: number; unit: string; before: number }[] }>(null)

  const mfg = party === 'mfg'
  const product = products.find((p) => p.code === productCode)
  const undefinedBom = mfg && (!product || bomStatusOf(product) === 'Undefined' || !product.bom?.length)
  const plannedN = Number(planned)
  const plannedOk = /^\d+$/.test(planned) && plannedN > 0
  const item = (code: string) => rawMaterials.find((m) => m.code === code) ?? products.find((p) => p.code === code)

  const bomRows =
    mfg && !undefinedBom && product?.bom
      ? product.bom.map((l) => {
          const m = rawMaterials.find((x) => x.code === l.code)
          const unitQty = Number(l.qty)
          const required = plannedOk ? Math.round(unitQty * plannedN * 100) / 100 : 0
          const actualStr = overrides[l.code] ?? String(required)
          const actual = Number(actualStr)
          const available = qtyOf(l.code)
          const invalid = actualStr.trim() === '' || !Number.isFinite(actual) || actual < 0
          const short = !invalid && actual > available
          return { code: l.code, name: m?.name ?? l.code, unit: m?.unit ?? '', archived: !!m?.archived, unitQty, required, actualStr, actual, available, invalid, short }
        })
      : []

  const manualRows = manual.map((r) => {
    const it = item(r.code)!
    const q = Number(r.qty)
    const available = qtyOf(r.code)
    const invalid = !r.qty.trim() || !Number.isFinite(q) || q <= 0
    return { ...r, name: it.name, unit: it.unit, q, available, invalid, short: !invalid && q > available }
  })

  const shortages = bomRows.filter((r) => r.short || r.archived)
  const errorsPresent = undefinedBom || !plannedOk && mfg || bomRows.some((r) => r.invalid || r.short || r.archived) || manualRows.some((r) => r.invalid || r.short)
  const headerMissing = !repId.trim() || (mfg ? !batch.trim() : !reference.trim())
  const nothing = bomRows.length + manualRows.length === 0

  const addManual = () => {
    const code = mCode.trim().toUpperCase()
    const it = item(code)
    const q = Number(mQty)
    if (!code) return setMError('Enter a raw material code.')
    if (!it || it.archived) return setMError(`${code} isn’t an active item in the catalogs.`)
    if (mfg && !code.startsWith('ING-')) return setMError('Production issues accept raw materials (ING codes) only.')
    if (!mQty.trim() || !Number.isFinite(q) || q <= 0) return setMError('Quantity must be greater than 0.')
    setManual((m) => [...m, { id: `${code}-${Date.now()}`, code, qty: mQty.trim() }])
    setMCode('')
    setMQty('')
    setMError(null)
  }

  const issue = () => {
    setAttempted(true)
    if (errorsPresent || headerMissing || nothing) return window.scrollTo({ top: 0, behavior: 'smooth' })
    const lines = [
      ...bomRows.filter((r) => r.actual > 0).map((r) => ({ code: r.code, name: r.name, qty: r.actual, unit: r.unit, before: r.available })),
      ...manualRows.map((r) => ({ code: r.code, name: r.name, qty: r.q, unit: r.unit, before: r.available })),
    ]
    const deltas: Record<string, number> = {}
    for (const l of lines) deltas[l.code] = (deltas[l.code] ?? 0) - l.qty
    adjustStock(deltas)
    const id = 'ISS-2026-0118'
    setIssued({ id, bomVersion: mfg ? product?.bomRev ?? null : null, lines })
    toast({ tone: 'success', title: `Issue ${id} recorded`, message: mfg ? `Logged against ${batch} using ${fmtRev(product?.bomRev ?? null)}` : `Issued to ${repId}` })
    window.scrollTo({ top: 0 })
  }

  const reset = () => {
    setIssued(null)
    setOverrides({})
    setManual([])
    setAttempted(false)
  }

  if (issued)
    return (
      <>
        <PageHeader breadcrumb={[{ label: 'Fulfillment' }, { label: 'Issue items' }]} title="Items issued" />
        <AlertBanner
          className="mb-5"
          variant="success"
          title="Issue saved"
          message={`Transaction ${issued.id} issued ${issued.lines.length} item${issued.lines.length > 1 ? 's' : ''} to ${repId}${mfg ? ` for production batch ${batch} (${plannedN} × ${productCode}) using ${fmtRev(issued.bomVersion)}` : ''}. Quantities were deducted from stock. This issue remains associated with that BOM version if the BOM changes later.`}
        />
        <Card className="overflow-hidden">
          <CardHeader title="Stock deducted" />
          <Table
            head={
              <>
                <th className={cx(TH, 'pl-6')}>Item</th>
                <th className={cx(TH, 'text-right')}>Issued</th>
                <th className={cx(TH, 'text-right')}>Stock before</th>
                <th className={cx(TH, 'pr-6 text-right')}>Stock after</th>
              </>
            }
          >
            {issued.lines.map((l) => (
              <tr key={l.code}>
                <td className={cx(TD, 'pl-6')}>
                  <span className="font-semibold text-muted mr-2 tabular-nums">{l.code}</span>
                  <span className="font-semibold">{l.name}</span>
                </td>
                <td className={cx(TD, 'text-right tabular-nums font-semibold text-err')}>−{fmtQty(l.qty, l.unit)}</td>
                <td className={cx(TD, 'text-right tabular-nums')}>{fmtQty(l.before, l.unit)}</td>
                <td className={cx(TD, 'pr-6 text-right tabular-nums font-heading font-semibold')}>{fmtQty(l.before - l.qty, l.unit)}</td>
              </tr>
            ))}
          </Table>
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-thead bg-subtle/60">
            <Button variant="secondary" icon={RotateCcw} onClick={reset}>
              Start a new issue
            </Button>
            <Button onClick={() => navigate('/workspace')}>Back to Home</Button>
          </div>
        </Card>
      </>
    )

  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Fulfillment' }, { label: 'Issue items' }]} title="Issue items" description="Issue raw materials to Manufacturing for a production batch, or items to a Sales Representative. Stock is deducted when the issue is saved." />

      {attempted && headerMissing && <AlertBanner className="mb-5" variant="error" title="Missing details" message={mfg ? 'Enter the Representative ID and the target production batch.' : 'Enter the Representative ID and a purpose / reference.'} />}
      {attempted && nothing && !undefinedBom && <AlertBanner className="mb-5" variant="error" title="Nothing to issue" message="Add at least one item before issuing." />}

      <Card>
        <CardHeader
          title="Requesting party"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setParty('mfg')
                  setProductCode('PRD-2001')
                  setPlanned('50')
                  setOverrides({})
                }}
              >
                Fill sample invalid data
              </Button>
              <button
                type="button"
                onClick={() => {
                  setParty('mfg')
                  setProductCode('PRD-2004')
                }}
                className="text-xs font-semibold text-brand hover:underline underline-offset-4 cursor-pointer"
              >
                Undefined BOM (PRD-2004)
              </button>
            </div>
          }
        />
        <div className="p-6 space-y-5">
          <RadioGroup
            label="Requested by"
            name="party"
            value={party}
            onChange={(v) => {
              setParty(v)
              setRepId(v === 'mfg' ? 'MFG-017' : 'SAL-004')
              setManual([])
              setAttempted(false)
            }}
            options={[
              { value: 'mfg', label: 'Manufacturing Representative (Internal Production — enables BOM calculator)' },
              { value: 'sales', label: 'Sales Representative' },
            ]}
          />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Field label="Representative ID" htmlFor="is-rep" required error={attempted && !repId.trim() ? 'Required.' : null}>
              <TextInput id="is-rep" value={repId} invalid={attempted && !repId.trim()} onChange={(e) => setRepId(e.target.value.toUpperCase())} />
            </Field>
            {mfg ? (
              <>
                <Field label="Target Production Batch ID" htmlFor="is-batch" required error={attempted && !batch.trim() ? 'Required.' : null}>
                  <TextInput id="is-batch" value={batch} invalid={attempted && !batch.trim()} onChange={(e) => setBatch(e.target.value.toUpperCase())} />
                </Field>
                <Field label="Manufactured Final Product" htmlFor="is-prod">
                  <Select id="is-prod" value={productCode} invalid={undefinedBom} onChange={(e) => (setProductCode(e.target.value), setOverrides({}))}>
                    {manufactured.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code} {p.name} {bomStatusOf(p) === 'Defined' && p.bom?.length ? `(${fmtRev(p.bomRev)} · Defined · ${p.bom.length} raw materials)` : `(${fmtRev(p.bomRev)} · Undefined — blocked)`}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Planned production quantity (units)" htmlFor="is-planned" error={!plannedOk ? 'Enter a whole number greater than 0.' : null}>
                  <TextInput id="is-planned" inputMode="numeric" value={planned} invalid={!plannedOk} onChange={(e) => (setPlanned(e.target.value.replace(/[^\d]/g, '')), setOverrides({}))} disabled={undefinedBom} />
                </Field>
              </>
            ) : (
              <div className="md:col-span-1 lg:col-span-3">
                <Field label="Purpose / reference" htmlFor="is-ref" required error={attempted && !reference.trim() ? 'Required.' : null}>
                  <TextInput id="is-ref" placeholder="e.g. Showroom samples for Peak Mountain Retail" value={reference} invalid={attempted && !reference.trim()} onChange={(e) => setReference(e.target.value)} />
                </Field>
              </div>
            )}
          </div>
        </div>
      </Card>

      {mfg && (
        <Card className="mt-6 overflow-hidden">
          <CardHeader title="Production BOM calculator" description={product && !undefinedBom ? `${product.code} ${product.name} · ${fmtRev(product.bomRev)} · Defined` : undefined} />
          <div className="px-6 pt-5 space-y-3">
            {undefinedBom ? (
              <AlertBanner
                variant="error"
                title="BOM undefined"
                message={`Target product ${productCode} ${product?.name} has an Undefined BOM (${fmtRev(product?.bomRev ?? null)}). Production material issues are unavailable because the system has no completed, approved material formula to calculate from. Reopen the draft, correct any errors, and save it as Defined.`}
                action={
                  <Button size="sm" variant="secondary" onClick={() => navigate(`/catalog/final?edit=${productCode}`)}>
                    Define BOM in Final Products
                  </Button>
                }
              />
            ) : (
              <>
                <AlertBanner variant="info" title={`${fmtRev(product?.bomRev ?? null)} · Defined BOM`} message={`Issue Items calculates Total Required Quantity = Quantity per ONE unit × Planned Production Quantity. This issue will be permanently associated with ${fmtRev(product?.bomRev ?? null)}; newer BOM versions apply only to future issues.`} />
                {shortages.length > 0 && (
                  <AlertBanner
                    variant="error"
                    title="Insufficient raw-material stock"
                    message={
                      shortages.length === 1 ? (
                        shortText(shortages[0], plannedN, productCode)
                      ) : (
                        <ul className="list-disc pl-5 space-y-0.5">
                          {shortages.map((r) => (
                            <li key={r.code}>{shortText(r, plannedN, productCode)}</li>
                          ))}
                        </ul>
                      )
                    }
                  />
                )}
              </>
            )}
          </div>
          {!undefinedBom && (
            <div className="mt-5">
              <Table
                head={
                  <>
                    <th className={cx(TH, 'pl-6')}>Ingredient ID</th>
                    <th className={TH}>Raw Material name</th>
                    <th className={cx(TH, 'text-right')}>Qty per 1 unit</th>
                    <th className={cx(TH, 'text-right')}>Required qty (× {plannedOk ? plannedN : '—'} units)</th>
                    <th className={cx(TH, 'text-right')}>Available stock</th>
                    <th className={TH}>Actual qty to issue</th>
                    <th className={cx(TH, 'pr-6')}>Stock check</th>
                  </>
                }
              >
                {bomRows.map((r) => {
                  const bad = r.short || r.archived || r.invalid
                  return (
                    <tr key={r.code} className={cx('align-top', bad ? 'bg-warn-bg' : 'hover:bg-subtle/60')}>
                      <td className={cx(TD, 'pl-6 pt-[18px] font-semibold tabular-nums', bad && 'shadow-[inset_3px_0_0_#B0772D]')}>{r.code}</td>
                      <td className={cx(TD, 'pt-[18px] font-semibold text-ink min-w-[180px]')}>{r.name}</td>
                      <td className={cx(TD, 'pt-[18px] text-right tabular-nums')}>{fmtQty(r.unitQty, r.unit)}</td>
                      <td className={cx(TD, 'pt-[18px] text-right tabular-nums font-semibold')}>{fmtQty(r.required, r.unit)}</td>
                      <td className={cx(TD, 'pt-[18px] text-right tabular-nums', r.short && 'text-err font-semibold')}>{fmtQty(r.available, r.unit)}</td>
                      <td className={TD}>
                        <CellInput
                          aria-label={`Actual quantity to issue for ${r.code}`}
                          inputMode="decimal"
                          value={r.actualStr}
                          invalid={bad}
                          onChange={(e) => setOverrides((o) => ({ ...o, [r.code]: e.target.value.replace(/[^\d.]/g, '') }))}
                          className="w-[84px] text-right"
                        />
                      </td>
                      <td className={cx(TD, 'pr-6 pt-4 min-w-[170px]')}>
                        {r.archived ? (
                          <span className="text-xs font-semibold text-err">Archived raw material — can’t be issued</span>
                        ) : r.invalid ? (
                          <span className="text-xs font-semibold text-err">Enter a quantity</span>
                        ) : r.short ? (
                          <span className="text-xs font-semibold text-err">Not enough stock: {Math.round(r.available * 100) / 100} available</span>
                        ) : (
                          <Chip tone="ok">Enough stock</Chip>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </Table>
            </div>
          )}
        </Card>
      )}

      <Card className="mt-6 overflow-hidden">
        <CardHeader title={mfg ? 'Manual fallback items' : 'Items to issue'} description={mfg ? 'Add raw materials that aren’t on the Standard BOM (e.g. replacement fabric for a re-cut).' : 'Add raw materials or final products by code.'} />
        <div className="px-6 py-5 border-b border-thead bg-subtle/50">
          <div className="grid gap-3 md:grid-cols-[1.2fr_0.8fr_auto] md:items-end">
            <Field label={mfg ? 'Manual raw material code' : 'Item code'} htmlFor="m-code">
              <TextInput id="m-code" list="m-codes" placeholder={mfg ? 'ING-1005' : 'PRD-2002'} value={mCode} invalid={!!mError} onChange={(e) => (setMCode(e.target.value.toUpperCase()), setMError(null))} />
              <datalist id="m-codes">
                {[...rawMaterials.filter((m) => !m.archived), ...(mfg ? [] : products.filter((p) => !p.archived))].map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.name}
                  </option>
                ))}
              </datalist>
            </Field>
            <Field label="Quantity" htmlFor="m-qty">
              <TextInput id="m-qty" inputMode="decimal" value={mQty} invalid={!!mError} onChange={(e) => (setMQty(e.target.value.replace(/[^\d.]/g, '')), setMError(null))} onKeyDown={(e) => e.key === 'Enter' && addManual()} />
            </Field>
            <Button variant="secondary" icon={Plus} onClick={addManual}>
              Add manual item
            </Button>
          </div>
          {mError && <p className="mt-2 text-xs font-semibold text-err">{mError}</p>}
        </div>
        {manualRows.length > 0 ? (
          <Table
            head={
              <>
                <th className={cx(TH, 'pl-6')}>Code</th>
                <th className={TH}>Name</th>
                <th className={cx(TH, 'text-right')}>Quantity</th>
                <th className={cx(TH, 'text-right')}>Available stock</th>
                <th className={TH}>Stock check</th>
                <th className={cx(TH, 'pr-6 text-right')}>Action</th>
              </>
            }
          >
            {manualRows.map((r) => (
              <tr key={r.id} className={r.short ? 'bg-warn-bg' : 'hover:bg-subtle/60'}>
                <td className={cx(TD, 'pl-6 font-semibold tabular-nums')}>{r.code}</td>
                <td className={cx(TD, 'font-semibold')}>{r.name}</td>
                <td className={cx(TD, 'text-right tabular-nums')}>{fmtQty(r.q, r.unit)}</td>
                <td className={cx(TD, 'text-right tabular-nums')}>{fmtQty(r.available, r.unit)}</td>
                <td className={TD}>{r.short ? <span className="text-xs font-semibold text-err">Not enough stock: {r.available} available</span> : <Chip tone="ok">Enough stock</Chip>}</td>
                <td className={cx(TD, 'pr-6 text-right')}>
                  <Button size="sm" variant="danger-outline" icon={Trash2} onClick={() => setManual((m) => m.filter((x) => x.id !== r.id))}>
                    Remove
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="px-6 py-5 text-sm text-muted">No manual items added.</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-thead bg-subtle/60">
          <p className="text-xs text-muted">{errorsPresent ? 'Resolve the highlighted problems before issuing. Nothing is deducted until you issue.' : 'Issuing deducts the actual quantities from stock and logs the transaction.'}</p>
          <Button icon={errorsPresent ? Send : CheckCircle2} onClick={issue} disabled={errorsPresent}>
            Issue items
          </Button>
        </div>
      </Card>
    </>
  )
}

function shortText(r: { code: string; name: string; unit: string; required: number; available: number; archived: boolean; actual: number }, planned: number, productCode: string) {
  if (r.archived) return `${r.name} (${r.code}) is archived/inactive in the Master Catalog and can’t be issued. Nothing has been issued.`
  return `Insufficient raw-material stock for ${r.name} (${r.code}): ${fmtQty(Math.max(r.required, r.actual), r.unit)} required for ${planned} units of ${productCode}, but only ${fmtQty(r.available, r.unit)} available. Nothing has been issued.`
}
