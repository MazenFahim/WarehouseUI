import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, CellInput, Checkbox, Chip, Dialog, Field, PageHeader, Stepper, TextInput, cx } from '../components/ui'
import { Meta, TD, TH, Table } from '../components/DataTable'
import { EXPIRY_WARNING_DAYS } from '../lib/catalog'
import { navigate, type Route } from '../lib/router'
import { useStore, type ReceiptTracking } from '../lib/store'

const STEPS = ['Retrieve Purchase Order', 'Delivery & Tracking', 'Review & Confirm']
const RECEIVING_BUSINESS_DATE = '2026-12-18'

type TrackingMode = 'roll' | 'batch'
type PoLine = {
  code: string
  name: string
  category: string
  unit: string
  ordered: number
  trackingRequired: boolean
  tracking: TrackingMode
  shelfLife: boolean
  shadeRequired: boolean
}

const PO: {
  number: string
  supplier: string
  status: 'Approved'
  lifecycle: 'Open'
  expected: string
  lines: PoLine[]
} = {
  number: 'PO-2026-0418',
  supplier: 'Apex Performance Textiles',
  status: 'Approved',
  lifecycle: 'Open',
  expected: '28 Oct 2026',
  lines: [
    { code: 'ING-1001', name: 'Nylon Spandex Fabric', category: 'Activewear Fabric', unit: 'meter', ordered: 100, trackingRequired: true, tracking: 'roll', shelfLife: true, shadeRequired: true },
    { code: 'ING-1002', name: 'Chlorine-Resistant Elastic Band', category: 'Elastic & Trims', unit: 'roll', ordered: 40, trackingRequired: true, tracking: 'batch', shelfLife: true, shadeRequired: true },
    { code: 'ING-1003', name: 'Neoprene 3mm Roll', category: 'Technical Fabric', unit: 'roll', ordered: 20, trackingRequired: true, tracking: 'roll', shelfLife: true, shadeRequired: true },
  ],
}

type TrackingDraft = {
  id: string
  batch: string
  roll: string
  shade: string
  qty: string
  productionDate: string
  shelfLifeMonths: string
}

type DeliveryLine = {
  delivered: string
  deliveryNote: string
  discrepancyNote: string
  tracking: TrackingDraft[]
}

const tracking = (id: string, batch: string, roll: string, shade: string, qty: string, months: string): TrackingDraft => ({
  id,
  batch,
  roll,
  shade,
  qty,
  productionDate: '2026-10-01',
  shelfLifeMonths: months,
})

const INITIAL_LINES: Record<string, DeliveryLine> = {
  'ING-1001': {
    delivered: '100',
    deliveryNote: 'DN-APT-4418',
    discrepancyNote: '',
    tracking: [
      tracking('t-1001-a', 'BATCH-NS-2610', 'ROLL-26-88A', 'SHADE-NVY-04', '60', '24'),
      tracking('t-1001-b', 'BATCH-NS-2610', 'ROLL-26-88B', 'SHADE-NVY-04', '40', '24'),
    ],
  },
  'ING-1002': {
    delivered: '36',
    deliveryNote: 'DN-APT-4418',
    discrepancyNote: 'Supplier backordered 4 rolls; Procurement follow-up required.',
    tracking: [tracking('t-1002-a', 'LOT-EL-402', '', 'SHADE-BLK-01', '36', '14')],
  },
  'ING-1003': {
    delivered: '20',
    deliveryNote: 'DN-APT-4418',
    discrepancyNote: '',
    tracking: [tracking('t-1003-a', 'BATCH-NP-2610', 'ROLL-NP-19', 'SHADE-BLK-02', '20', '20')],
  },
}

type PoError = {
  kind: 'not-found' | 'not-approved' | 'closed'
  title: string
  message: string
}

const numberValue = (value: string) => (value.trim() === '' ? NaN : Number(value))

function expiryDate(productionDate: string, shelfLifeMonths: string) {
  const months = numberValue(shelfLifeMonths)
  if (!validManufacturingDate(productionDate) || !Number.isSafeInteger(months) || months <= 0) return ''
  const date = new Date(`${productionDate}T00:00:00Z`)
  const day = date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth() + months, 1)
  if (Number.isNaN(date.getTime())) return ''
  const monthEnd = new Date(date)
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0)
  date.setUTCDate(Math.min(day, monthEnd.getUTCDate() || 31))
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().split('T')[0]
}

function validManufacturingDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function manufacturingDateError(value: string) {
  if (!value) return 'Manufacturing Date is required.'
  if (!validManufacturingDate(value)) return 'Enter a valid date.'
  if (value > RECEIVING_BUSINESS_DATE) return 'Cannot be in the future.'
  return ''
}

function expiryState(expiry: string): { status: 'Valid' | 'Near-Expiry' | 'Expired'; days: number } | null {
  if (!expiry) return null
  const expiryTime = Date.parse(`${expiry}T00:00:00Z`)
  const businessTime = Date.parse(`${RECEIVING_BUSINESS_DATE}T00:00:00Z`)
  const days = (expiryTime - businessTime) / 86_400_000
  return {
    status: days < 0 ? 'Expired' : days <= EXPIRY_WARNING_DAYS ? 'Near-Expiry' : 'Valid',
    days,
  }
}

function ExpiryChip({ expiry }: { expiry: string }) {
  const state = expiryState(expiry)
  if (!state) return <Chip tone="neutral">Not calculated</Chip>
  return <Chip tone={state.status === 'Valid' ? 'ok' : state.status === 'Near-Expiry' ? 'warn' : 'err'}>{state.status}</Chip>
}

function lineCheck(poLine: PoLine, line: DeliveryLine) {
  const delivered = numberValue(line.delivered)
  const variance = Number.isFinite(delivered) ? delivered - poLine.ordered : null
  const recordErrors = poLine.trackingRequired ? line.tracking.map((record) => {
    const quantity = numberValue(record.qty)
    const errors: string[] = []
    if (!record.batch.trim()) errors.push('Batch number is required.')
    if (poLine.tracking === 'roll' && !record.roll.trim()) errors.push('Roll number is required for this material.')
    if (poLine.shadeRequired && !record.shade.trim()) errors.push('Color Shade Lot is required by the item configuration.')
    if (!record.qty.trim() || !Number.isFinite(quantity) || quantity <= 0) errors.push('Quantity must be greater than zero.')
    const dateError = poLine.shelfLife ? manufacturingDateError(record.productionDate) : ''
    if (dateError) errors.push(dateError)
    if (poLine.shelfLife && !record.shelfLifeMonths.trim()) errors.push('Shelf Life is required.')
    else if (poLine.shelfLife && (!Number.isInteger(numberValue(record.shelfLifeMonths)) || numberValue(record.shelfLifeMonths) <= 0)) errors.push('Shelf Life must be a positive whole number of months.')
    return errors
  }) : []
  const trackingTotal = line.tracking.reduce((sum, record) => {
    const quantity = numberValue(record.qty)
    return sum + (Number.isFinite(quantity) ? quantity : 0)
  }, 0)
  const errors: string[] = []
  if (!line.delivered.trim() || !Number.isFinite(delivered) || delivered < 0) errors.push('Enter a valid delivered quantity.')
  if (!line.deliveryNote.trim()) errors.push('Delivery Note Reference is required.')
  if (poLine.trackingRequired && line.tracking.length === 0) errors.push(`Add at least one ${poLine.tracking} record.`)
  if (poLine.trackingRequired && line.tracking.length > 0 && Number.isFinite(delivered) && trackingTotal !== delivered) errors.push(`Tracking total (${trackingTotal}) must equal delivered quantity (${delivered}).`)
  if (variance !== 0 && !line.discrepancyNote.trim()) errors.push('Explain the quantity discrepancy before continuing.')
  if (recordErrors.some((record) => record.length)) errors.push('Complete the highlighted tracking records.')
  return { delivered, variance, trackingTotal, recordErrors, errors }
}

function varianceLabel(variance: number | null) {
  if (variance == null) return '—'
  if (variance < 0) return `${Math.abs(variance)} short`
  if (variance > 0) return `${variance} over`
  return '0'
}

function lineStatus(variance: number | null) {
  if (variance == null) return <Chip tone="neutral">Incomplete</Chip>
  if (variance < 0) return <Chip tone="warn">Partially delivered</Chip>
  if (variance > 0) return <Chip tone="err">Discrepant</Chip>
  return <Chip tone="ok">Fully delivered</Chip>
}

export function ReceiveRaw({ route }: { route: Route }) {
  const { toast, addPendingReceipt, rawMaterials } = useStore()
  const poLines = PO.lines.map((line) => {
    const configuration = rawMaterials.find((material) => material.code === line.code)
    return {
      ...line,
      trackingRequired: configuration?.tracking ?? line.trackingRequired,
      tracking: configuration?.trackingMode ?? line.tracking,
      shelfLife: configuration?.shelfLifeRequired ?? line.shelfLife,
      shadeRequired: configuration?.shadeLotRequired ?? line.shadeRequired,
    }
  })
  const trackedPoLines = poLines.filter((line) => line.trackingRequired)
  const initialPo = route.query.get('po')
  const [step, setStep] = useState(1)
  const [poInput, setPoInput] = useState(initialPo ?? 'PO-2026-0418')
  const [poError, setPoError] = useState<PoError | null>(null)
  const [loaded, setLoaded] = useState(initialPo === PO.number)
  const [held, setHeld] = useState(false)
  const [lines, setLines] = useState(INITIAL_LINES)
  const [attempted, setAttempted] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [confirmError, setConfirmError] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [selectedTrackingCode, setSelectedTrackingCode] = useState(trackedPoLines[0]?.code ?? poLines[0].code)
  const [trackingSavedCode, setTrackingSavedCode] = useState<string | null>(null)
  const poRef = useRef<HTMLInputElement>(null)

  const checks = Object.fromEntries(poLines.map((line) => [line.code, lineCheck(line, lines[line.code])]))
  const incomplete = poLines.filter((line) => checks[line.code].errors.length)
  const hasVariance = poLines.some((line) => checks[line.code].variance !== 0)
  const hasShortage = poLines.some((line) => (checks[line.code].variance ?? 0) < 0)
  const hasOverage = poLines.some((line) => (checks[line.code].variance ?? 0) > 0)
  const poStatus: 'Fully Received' | 'Partially Received' | 'Discrepant' = hasShortage ? 'Partially Received' : hasOverage ? 'Discrepant' : 'Fully Received'
  const allTrackingRecords = trackedPoLines.flatMap((poLine) => lines[poLine.code].tracking.map((record) => ({ poLine, record, expiry: poLine.shelfLife ? expiryDate(record.productionDate, record.shelfLifeMonths) : '' })))
  const nearExpiryRecords = allTrackingRecords.filter(({ expiry }) => expiryState(expiry)?.status === 'Near-Expiry')
  const expiredRecords = allTrackingRecords.filter(({ expiry }) => expiryState(expiry)?.status === 'Expired')

  const find = (event?: FormEvent, value = poInput) => {
    event?.preventDefault()
    const po = value.trim().toUpperCase()
    setPoInput(po)
    setHeld(false)
    if (po === PO.number) {
      setPoError(null)
      setLoaded(true)
      return
    }
    setLoaded(false)
    if (po === 'PO-2026-0888') {
      setPoError({ kind: 'not-approved', title: 'Purchase Order is not approved', message: `${po} is Pending Approval. Receiving is blocked until Procurement approves and opens the PO.` })
    } else if (po === 'PO-2026-0301') {
      setPoError({ kind: 'closed', title: 'Purchase Order is already closed', message: `${po} was fully received and closed on 14 Oct 2026. Additional deliveries cannot be recorded against it.` })
    } else {
      setPoError({ kind: 'not-found', title: 'Purchase Order not found', message: `${po || 'This PO number'} does not exist in approved Raw Material purchase orders. Correct the number and try again.` })
    }
  }

  const updateLine = (code: string, key: 'delivered' | 'deliveryNote' | 'discrepancyNote', value: string) => {
    setLines((current) => ({
      ...current,
      [code]: {
        ...current[code],
        [key]: key === 'delivered' ? value.replace(/[^\d.]/g, '') : value,
      },
    }))
  }

  const updateTracking = (code: string, id: string, key: keyof Omit<TrackingDraft, 'id'>, value: string) => {
    const numeric = key === 'qty' || key === 'shelfLifeMonths'
    setLines((current) => ({
      ...current,
      [code]: {
        ...current[code],
        tracking: current[code].tracking.map((record) =>
          record.id === id ? { ...record, [key]: numeric ? value.replace(/[^\d.]/g, '') : key === 'productionDate' ? value : value.toUpperCase() } : record,
        ),
      },
    }))
  }

  const addTracking = (poLine: PoLine) => {
    const id = `${poLine.code}-${Date.now()}`
    setLines((current) => ({
      ...current,
      [poLine.code]: {
        ...current[poLine.code],
        tracking: [
          ...current[poLine.code].tracking,
          { id, batch: '', roll: '', shade: '', qty: '', productionDate: poLine.shelfLife ? '2026-10-01' : '', shelfLifeMonths: poLine.shelfLife ? '12' : '' },
        ],
      },
    }))
  }

  const removeTracking = (code: string, id: string) => {
    setLines((current) => ({
      ...current,
      [code]: { ...current[code], tracking: current[code].tracking.filter((record) => record.id !== id) },
    }))
  }

  const toReview = () => {
    setAttempted(true)
    if (incomplete.length) return window.scrollTo({ top: 0, behavior: 'smooth' })
    setStep(3)
    window.scrollTo({ top: 0 })
  }

  const requestConfirmation = () => {
    if (!confirmed) {
      setConfirmError(true)
      return
    }
    setConfirmOpen(true)
  }

  const confirmReceipt = () => {
    setSaving(true)
    setTimeout(() => {
      const firstDeliveryNote = lines[poLines[0].code].deliveryNote.trim()
      addPendingReceipt({
        id: 'REC-2026-0087',
        slip: 'SLIP-2026-0087',
        source: 'Supplier PO',
        sourceRef: PO.number,
        sourceName: PO.supplier,
        documentRef: firstDeliveryNote,
        date: PO.expected,
        status: 'Pending Inspection',
        poStatus,
        lines: poLines.map((poLine) => {
          const line = lines[poLine.code]
          const check = checks[poLine.code]
          const records: ReceiptTracking[] = (poLine.trackingRequired ? line.tracking : []).map((record) => ({
            id: record.id,
            batch: record.batch.trim(),
            roll: record.roll.trim() || undefined,
            shade: record.shade.trim() || undefined,
            qty: numberValue(record.qty),
            productionDate: poLine.shelfLife ? record.productionDate || undefined : undefined,
            shelfLifeMonths: poLine.shelfLife ? numberValue(record.shelfLifeMonths) : undefined,
            expiry: poLine.shelfLife ? expiryDate(record.productionDate, record.shelfLifeMonths) || undefined : undefined,
            expiryStatus: poLine.shelfLife ? expiryState(expiryDate(record.productionDate, record.shelfLifeMonths))?.status : undefined,
          }))
          return {
            code: poLine.code,
            name: poLine.name,
            type: 'Raw Material',
            unit: poLine.unit === 'meter' ? 'm' : poLine.unit,
            ordered: poLine.ordered,
            received: check.delivered,
            variance: check.variance ?? 0,
            deliveryNote: line.deliveryNote.trim(),
            discrepancyNote: line.discrepancyNote.trim() || undefined,
            batch: records.map((record) => record.roll || record.batch).join(', '),
            shade: records.map((record) => record.shade).filter(Boolean).join(', ') || undefined,
            manufacturingDate: records[0]?.productionDate,
            expiry: records[0]?.expiry,
            trackingRecords: records,
          }
        }),
      })
      setSaving(false)
      setConfirmOpen(false)
      setSaved(true)
      toast({
        tone: 'success',
        title: 'Receipt REC-2026-0087 confirmed',
        message: poLines.some((poLine) => lines[poLine.code].tracking.some((record) => expiryState(expiryDate(record.productionDate, record.shelfLifeMonths))?.status !== 'Valid'))
          ? 'Pending Inspection; expiry alerts sent to the Warehouse Worker and Warehouse Manager.'
          : hasVariance ? 'Pending Inspection; Procurement Officer notified of recorded discrepancies.' : 'Pending Inspection; available stock has not changed.',
      })
      window.scrollTo({ top: 0 })
    }, 500)
  }

  const restart = () => {
    setStep(1)
    setLoaded(false)
    setPoInput('')
    setPoError(null)
    setHeld(false)
    setLines(INITIAL_LINES)
    setAttempted(false)
    setConfirmed(false)
    setConfirmError(false)
    setSaved(false)
    setSelectedTrackingCode(trackedPoLines[0]?.code ?? poLines[0].code)
    setTrackingSavedCode(null)
    setTimeout(() => poRef.current?.focus())
  }

  const makeFullyDelivered = () => {
    setLines((current) => ({
      ...current,
      'ING-1002': {
        ...current['ING-1002'],
        delivered: '40',
        discrepancyNote: '',
        tracking: current['ING-1002'].tracking.map((record, index) => (index === 0 ? { ...record, qty: '40' } : record)),
      },
    }))
    setAttempted(false)
  }

  const setTrackingScenario = (scenario: 'valid' | 'near' | 'expired' | 'invalid') => {
    if (scenario === 'valid') {
      setLines((current) => Object.fromEntries(Object.entries(current).map(([code, line]) => [
        code,
        {
          ...line,
          tracking: line.tracking.map((record) => ({ ...record, productionDate: RECEIVING_BUSINESS_DATE, shelfLifeMonths: '24' })),
        },
      ])))
      setTrackingSavedCode(null)
      setAttempted(false)
      return
    }
    const poLine = poLines.find((line) => line.code === selectedTrackingCode)!
    setLines((current) => ({
      ...current,
      [selectedTrackingCode]: {
        ...current[selectedTrackingCode],
        tracking: current[selectedTrackingCode].tracking.map((record, index) =>
          index !== 0
            ? record
            : scenario === 'near'
              ? { ...record, productionDate: '2026-11-28', shelfLifeMonths: '1' }
              : scenario === 'expired'
                ? { ...record, productionDate: '2025-01-01', shelfLifeMonths: '12' }
                : { ...record, batch: '', roll: poLine.tracking === 'roll' ? '' : record.roll, shade: '', productionDate: '2026-12-19', shelfLifeMonths: '0' },
        ),
      },
    }))
    setTrackingSavedCode(null)
    setAttempted(scenario === 'invalid')
  }

  const saveSelectedTracking = () => {
    const check = checks[selectedTrackingCode]
    setAttempted(true)
    if (check.errors.length) return
    setTrackingSavedCode(selectedTrackingCode)
    toast({
      tone: 'success',
      title: `Tracking details saved for ${selectedTrackingCode}`,
      message: `Linked to receipt draft REC-DRAFT-0087 and ${PO.number}. Return to the delivery workflow when ready.`,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Receiving & Storage' }, { label: 'Receive raw materials' }]}
        title="Receive raw materials"
        description="Retrieve an approved, open Raw Material PO; record actual delivery and tracking details; then send the receipt to inspection."
        actions={
          !saved && step === 2 ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={makeFullyDelivered}>Show fully delivered example</Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLines((current) => ({ ...current, 'ING-1002': { ...current['ING-1002'], discrepancyNote: '', tracking: current['ING-1002'].tracking.map((record) => ({ ...record, qty: '30' })) } }))
                  setAttempted(true)
                }}
              >
                Show validation errors
              </Button>
            </div>
          ) : undefined
        }
      />

      <Stepper steps={STEPS} current={saved ? 4 : step} />

      {step === 1 && !saved && (
        <>
          <Card className="p-5">
            <form onSubmit={find} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="w-full max-w-md">
                <Field label="Purchase Order Number" htmlFor="po-no" required>
                  <TextInput ref={poRef} id="po-no" icon={Search} placeholder="PO-YYYY-NNNN" value={poInput} invalid={!!poError} onChange={(event) => (setPoInput(event.target.value), setPoError(null), setHeld(false))} />
                </Field>
              </div>
              <Button type="submit" icon={Search}>Search / Retrieve PO Details</Button>
            </form>
            <p className="mt-3 text-xs text-muted">
              Prototype scenarios:{' '}
              {[
                ['PO-2026-0418', 'Approved & Open'],
                ['PO-2026-0888', 'Not Approved'],
                ['PO-2026-0301', 'Closed'],
                ['PO-2026-0499', 'Not Found'],
              ].map(([value, label], index) => (
                <span key={value}>
                  {index > 0 && ' · '}
                  <button type="button" onClick={() => find(undefined, value)} className="font-semibold text-brand hover:underline underline-offset-4 cursor-pointer">
                    {label}
                  </button>
                </span>
              ))}
            </p>
          </Card>

          {poError && (
            <AlertBanner
              className="mt-5"
              variant="error"
              title={poError.title}
              message={poError.message}
              action={
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={Mail}
                    onClick={() => {
                      setHeld(true)
                      toast({ tone: 'success', title: 'Receiving placed on hold', message: `Procurement Officer notified: ${poError.title} for ${poInput}.` })
                    }}
                  >
                    Hold & Notify Procurement
                  </Button>
                  <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => (setPoError(null), setHeld(false), setPoInput(''), poRef.current?.focus())}>
                    Correct PO Number
                  </Button>
                </div>
              }
            />
          )}

          {held && <AlertBanner className="mt-5" variant="info" title="Receiving process on hold" message={`No receipt was created for ${poInput}. The Procurement Officer was notified and must resolve the PO before receiving can continue.`} />}

          {loaded && (
            <Card className="mt-5 overflow-hidden">
              <CardHeader title={`Purchase Order ${PO.number}`} description="Review the approved order and every raw material before recording this delivery." />
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-thead px-6 py-4 text-sm md:grid-cols-6">
                <Meta label="PO Number" value={<span className="font-semibold tabular-nums">{PO.number}</span>} />
                <Meta label="Supplier Name" value={PO.supplier} />
                <Meta label="Approval Status" value={<Chip tone="ok">{PO.status}</Chip>} />
                <Meta label="PO Lifecycle" value={<Chip tone="info">{PO.lifecycle}</Chip>} />
                <Meta label="PO Type" value="Raw Materials" />
                <Meta label="Expected Delivery" value={PO.expected} />
              </dl>
              <Table
                head={
                  <>
                    <th className={cx(TH, 'pl-6')}>Raw Material</th>
                    <th className={TH}>Category</th>
                    <th className={TH}>Tracking Requirement</th>
                    <th className={TH}>Unit of Measurement</th>
                    <th className={cx(TH, 'pr-6 text-right')}>Ordered Quantity</th>
                  </>
                }
              >
                {poLines.map((line) => (
                  <tr key={line.code} className="hover:bg-subtle/60">
                    <td className={cx(TD, 'pl-6')}>
                      <span className="block text-xs font-semibold text-muted">{line.code}</span>
                      <span className="font-semibold text-ink">{line.name}</span>
                    </td>
                    <td className={TD}>{line.category}</td>
                    <td className={TD}><Chip tone={line.trackingRequired ? 'info' : 'neutral'}>{line.trackingRequired ? line.tracking === 'roll' ? 'Batch + Roll' : 'Batch only' : 'Not required'}</Chip></td>
                    <td className={TD}>{line.unit}</td>
                    <td className={cx(TD, 'pr-6 text-right font-semibold tabular-nums')}>{line.ordered}</td>
                  </tr>
                ))}
              </Table>
              <div className="flex justify-end border-t border-thead bg-subtle/60 px-6 py-4">
                <Button iconRight={ArrowRight} onClick={() => (setStep(2), window.scrollTo({ top: 0 }))}>Enter Delivery Details</Button>
              </div>
            </Card>
          )}
        </>
      )}

      {step === 2 && !saved && (
        <>
          <ContextCard />
          <AlertBanner className="mb-5" variant="info" title="Receiving is separate from inspection" message="Record what physically arrived. Confirming this receipt will send it to Inspect Items as Pending Inspection; available warehouse stock will not increase yet." />
          {trackingSavedCode && (
            <AlertBanner
              className="mb-5"
              variant="success"
              title="Tracking saved · returned to receiving"
              message={`${trackingSavedCode} ${poLines.find((line) => line.code === trackingSavedCode)?.name} has ${lines[trackingSavedCode].tracking.length} saved tracking ${lines[trackingSavedCode].tracking.length === 1 ? 'record' : 'records'} linked to REC-DRAFT-0087 and ${PO.number}. Continue delivery entry or review the receipt; usable stock remains unchanged.`}
            />
          )}
          {attempted && incomplete.length > 0 && (
            <AlertBanner
              className="mb-5"
              variant="error"
              title="Complete delivery and tracking details"
              message={`Resolve the highlighted delivery note, discrepancy note, and batch/roll quantity problems for ${incomplete.map((line) => line.code).join(', ')}.`}
            />
          )}

          <Card className="overflow-hidden">
            <CardHeader title="Delivery quantities & references" description="Enter the actual delivered quantity independently for each PO line. Ordered quantities remain read-only." />
            <Table
              head={
                <>
                  <th className={cx(TH, 'pl-6')}>Raw Material</th>
                  <th className={cx(TH, 'text-right')}>Ordered</th>
                  <th className={TH}>Delivered Quantity</th>
                  <th className={TH}>Unit</th>
                  <th className={TH}>Difference / Status</th>
                  <th className={TH}>Delivery Note Reference</th>
                  <th className={cx(TH, 'pr-6')}>Discrepancy Note</th>
                </>
              }
            >
              {trackedPoLines.map((poLine) => {
                const line = lines[poLine.code]
                const check = checks[poLine.code]
                const invalid = attempted && check.errors.length > 0
                return (
                  <tr key={poLine.code} className={cx('align-top', check.variance !== 0 ? 'bg-warn-bg' : invalid ? 'bg-err-bg/60' : 'hover:bg-subtle/40')}>
                    <td className={cx(TD, 'pl-6', (invalid || check.variance !== 0) && 'shadow-[inset_3px_0_0_#B0772D]')}>
                      <span className="block text-xs font-semibold text-muted">{poLine.code}</span>
                      <span className="block min-w-[170px] font-semibold text-ink">{poLine.name}</span>
                    </td>
                    <td className={cx(TD, 'pt-[18px] text-right font-semibold tabular-nums')}>{poLine.ordered}</td>
                    <td className={TD}>
                      <CellInput aria-label={`Delivered quantity for ${poLine.code}`} value={line.delivered} inputMode="decimal" invalid={attempted && (!Number.isFinite(check.delivered) || check.delivered < 0)} onChange={(event) => updateLine(poLine.code, 'delivered', event.target.value)} className="w-[88px] text-right" />
                    </td>
                    <td className={cx(TD, 'pt-[18px]')}>{poLine.unit}</td>
                    <td className={cx(TD, 'pt-4 min-w-[150px]')}>
                      {lineStatus(check.variance)}
                      <span className={cx('mt-1 block text-xs font-semibold tabular-nums', check.variance === 0 ? 'text-ok' : 'text-warn')}>{varianceLabel(check.variance)}</span>
                    </td>
                    <td className={TD}>
                      <CellInput aria-label={`Delivery note for ${poLine.code}`} value={line.deliveryNote} invalid={attempted && !line.deliveryNote.trim()} onChange={(event) => updateLine(poLine.code, 'deliveryNote', event.target.value.toUpperCase())} className="w-[130px]" />
                    </td>
                    <td className={cx(TD, 'pr-6 min-w-[260px]')}>
                      {check.variance !== 0 ? (
                        <>
                          <TextInput aria-label={`Discrepancy note for ${poLine.code}`} value={line.discrepancyNote} invalid={attempted && !line.discrepancyNote.trim()} placeholder="Explain shortage or overage" onChange={(event) => updateLine(poLine.code, 'discrepancyNote', event.target.value)} />
                          {attempted && !line.discrepancyNote.trim() && <p className="mt-1 text-xs font-semibold text-err">A discrepancy note is required.</p>}
                        </>
                      ) : <span className="text-muted">Not required</span>}
                    </td>
                  </tr>
                )
              })}
            </Table>
          </Card>

          <Card className="mt-6 overflow-hidden">
            <CardHeader
              title="Batch / Roll Tracking & Shelf-Life"
              description={`Select a received PO line. Tracking requirements come from Manage Items. System near-expiry warning setting: ${EXPIRY_WARNING_DAYS} days.`}
            />
            <div className="flex flex-wrap gap-2 border-b border-thead bg-subtle/50 px-6 py-4" role="tablist" aria-label="Received items requiring tracking">
              {poLines.map((poLine) => {
                const check = checks[poLine.code]
                const selected = selectedTrackingCode === poLine.code
                return (
                  <Button
                    key={poLine.code}
                    type="button"
                    size="sm"
                    variant={selected ? 'primary' : 'secondary'}
                    onClick={() => {
                      setSelectedTrackingCode(poLine.code)
                      setTrackingSavedCode(null)
                    }}
                  >
                    {poLine.code} · {poLine.tracking === 'roll' ? `${lines[poLine.code].tracking.length} rolls` : `${lines[poLine.code].tracking.length} batch`}
                    {check.errors.length ? ' · Needs attention' : ''}
                  </Button>
                )
              })}
            </div>
            {(() => {
              const poLine = poLines.find((candidate) => candidate.code === selectedTrackingCode)!
              const line = lines[poLine.code]
              const check = checks[poLine.code]
              const nearCount = line.tracking.filter((record) => expiryState(expiryDate(record.productionDate, record.shelfLifeMonths))?.status === 'Near-Expiry').length
              const expiredCount = line.tracking.filter((record) => expiryState(expiryDate(record.productionDate, record.shelfLifeMonths))?.status === 'Expired').length
              return (
                <>
                  <div className="grid gap-4 border-b border-thead px-6 py-4 md:grid-cols-[1.3fr_1fr]">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                      <Meta label="Selected Item" value={<span className="font-semibold">{poLine.code} · {poLine.name}</span>} />
                      <Meta label="Linked Receipt / PO" value={<span className="font-semibold tabular-nums">REC-DRAFT-0087 · {PO.number}</span>} />
                      <Meta label="Tracking Configuration" value={`${poLine.tracking === 'roll' ? 'Batch + Roll Number' : 'Batch Number only'} · Shade Lot ${poLine.shadeRequired ? 'required' : 'optional'} · Shelf Life ${poLine.shelfLife ? 'required' : 'not required'}`} />
                      <Meta label="Quantity Reconciliation" value={<Chip tone={check.trackingTotal === check.delivered ? 'ok' : 'warn'}>Tracked {check.trackingTotal} / Delivered {Number.isFinite(check.delivered) ? check.delivered : 0}</Chip>} />
                    </dl>
                    <div>
                      <p className="text-xs font-semibold text-ink">Prototype expiry states</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="secondary" onClick={() => setTrackingScenario('valid')}>Valid</Button>
                        <Button type="button" size="sm" variant="secondary" onClick={() => setTrackingScenario('near')}>Near-Expiry</Button>
                        <Button type="button" size="sm" variant="secondary" onClick={() => setTrackingScenario('expired')}>Expired</Button>
                        <Button type="button" size="sm" variant="secondary" onClick={() => setTrackingScenario('invalid')}>Missing / Invalid</Button>
                      </div>
                    </div>
                  </div>

                  {nearCount > 0 && (
                    <div className="px-6 pt-5">
                      <AlertBanner
                        variant="warning"
                        title="Near-Expiry · FEFO priority"
                        message={`${nearCount} ${nearCount === 1 ? 'record falls' : 'records fall'} within the configured ${EXPIRY_WARNING_DAYS}-day warning period. Warehouse Worker and Warehouse Manager notifications will be created; prioritize this stock first under FEFO after inspection acceptance.`}
                      />
                    </div>
                  )}
                  {expiredCount > 0 && (
                    <div className="px-6 pt-5">
                      <AlertBanner
                        variant="error"
                        title="Expired tracking record · quarantine required"
                        message={`${expiredCount} expired ${expiredCount === 1 ? 'record can' : 'records can'} be saved for traceability, but cannot be accepted into usable stock or issued to production. Inspect Items must quarantine the expired quantity.`}
                      />
                    </div>
                  )}
                  {trackingSavedCode === poLine.code && (
                    <div className="px-6 pt-5">
                      <AlertBanner
                        variant="success"
                        title="Tracking details saved"
                        message={`${poLine.code} tracking records are linked to receipt draft REC-DRAFT-0087 and ${PO.number}. Usable stock has not increased; the item remains subject to Inspect Items.`}
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                    <div>
                      <p className="font-semibold text-ink">{poLine.name}</p>
                      <p className="text-sm text-muted">{poLine.tracking === 'roll' ? 'Roll-tracked material' : 'Batch-tracked material'} · quantities must total {line.delivered || '0'} {poLine.unit}</p>
                    </div>
                    <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => addTracking(poLine)}>Add {poLine.tracking === 'roll' ? 'Roll' : 'Batch'}</Button>
                  </div>
                  <Table
                    head={
                      <>
                        <th className={cx(TH, 'pl-6')}>Batch Number *</th>
                        {poLine.tracking === 'roll' && <th className={TH}>Roll Number *</th>}
                        <th className={TH}>Color Shade Lot {poLine.shadeRequired ? '*' : '(Optional)'}</th>
                        <th className={TH}>Quantity per {poLine.tracking === 'roll' ? 'Roll' : 'Batch'} *</th>
                        {poLine.shelfLife && <th className={TH}>Manufacturing Date *</th>}
                        {poLine.shelfLife && <th className={TH}>Shelf Life (months) *</th>}
                        {poLine.shelfLife && <th className={TH}>Calculated Expiry Date</th>}
                        {poLine.shelfLife && <th className={TH}>Expiry Status</th>}
                        <th className={cx(TH, 'pr-6 text-right')}>Action</th>
                      </>
                    }
                  >
                    {line.tracking.map((record, index) => {
                      const errors = check.recordErrors[index] ?? []
                      const invalid = attempted && errors.length > 0
                      const expiry = expiryDate(record.productionDate, record.shelfLifeMonths)
                      const dateError = manufacturingDateError(record.productionDate)
                      const shelfMissing = !record.shelfLifeMonths.trim()
                      const shelfInvalid = !shelfMissing && (!Number.isInteger(numberValue(record.shelfLifeMonths)) || numberValue(record.shelfLifeMonths) <= 0)
                      return (
                        <tr key={record.id} className={cx('align-top', expiryState(expiry)?.status === 'Expired' ? 'bg-err-bg/60' : expiryState(expiry)?.status === 'Near-Expiry' ? 'bg-warn-bg' : invalid ? 'bg-err-bg/60' : 'hover:bg-subtle/40')}>
                          <td className={cx(TD, 'pl-6', invalid && 'shadow-[inset_3px_0_0_#A70C0C]')}>
                            <CellInput aria-label={`Batch number ${index + 1} for ${poLine.code}`} value={record.batch} invalid={invalid && !record.batch.trim()} onChange={(event) => updateTracking(poLine.code, record.id, 'batch', event.target.value)} className="w-[124px]" />
                            {invalid && !record.batch.trim() && <p className="mt-1 text-[11px] font-semibold text-err">Batch Number is required.</p>}
                          </td>
                          {poLine.tracking === 'roll' && (
                            <td className={TD}>
                              <CellInput aria-label={`Roll number ${index + 1} for ${poLine.code}`} value={record.roll} invalid={invalid && !record.roll.trim()} onChange={(event) => updateTracking(poLine.code, record.id, 'roll', event.target.value)} className="w-[116px]" />
                              {invalid && !record.roll.trim() && <p className="mt-1 text-[11px] font-semibold text-err">Required for roll tracking.</p>}
                            </td>
                          )}
                          <td className={TD}>
                            <CellInput aria-label={`Shade lot ${index + 1} for ${poLine.code}`} value={record.shade} placeholder={poLine.shadeRequired ? 'Required' : 'Optional'} invalid={invalid && poLine.shadeRequired && !record.shade.trim()} onChange={(event) => updateTracking(poLine.code, record.id, 'shade', event.target.value)} className="w-[116px]" />
                            {invalid && poLine.shadeRequired && !record.shade.trim() && <p className="mt-1 text-[11px] font-semibold text-err">Color Shade Lot is required.</p>}
                          </td>
                          <td className={TD}>
                            <CellInput aria-label={`Tracking quantity ${index + 1} for ${poLine.code}`} value={record.qty} inputMode="decimal" invalid={invalid && !(numberValue(record.qty) > 0)} onChange={(event) => updateTracking(poLine.code, record.id, 'qty', event.target.value)} className="w-[90px] text-right" />
                            {invalid && !(numberValue(record.qty) > 0) && <p className="mt-1 text-[11px] font-semibold text-err">Enter a quantity above zero.</p>}
                          </td>
                          {poLine.shelfLife && (
                            <td className={TD}>
                              <CellInput aria-label={`Manufacturing date ${index + 1} for ${poLine.code}`} type="date" max={RECEIVING_BUSINESS_DATE} value={record.productionDate} invalid={invalid && !!dateError} onChange={(event) => updateTracking(poLine.code, record.id, 'productionDate', event.target.value)} className="w-[142px]" />
                              {invalid && dateError && <p className="mt-1 text-[11px] font-semibold text-err">{dateError}</p>}
                            </td>
                          )}
                          {poLine.shelfLife && (
                            <td className={TD}>
                              <CellInput aria-label={`Shelf-life months ${index + 1} for ${poLine.code}`} value={record.shelfLifeMonths} inputMode="numeric" invalid={invalid && (shelfMissing || shelfInvalid)} onChange={(event) => updateTracking(poLine.code, record.id, 'shelfLifeMonths', event.target.value)} className="w-[76px] text-right" />
                              {invalid && shelfMissing && <p className="mt-1 text-[11px] font-semibold text-err">Shelf Life is required.</p>}
                              {invalid && shelfInvalid && <p className="mt-1 text-[11px] font-semibold text-err">Enter a positive whole number.</p>}
                            </td>
                          )}
                          {poLine.shelfLife && (
                            <td className={cx(TD, 'pt-4 min-w-[145px]')}>
                              <span className="block font-semibold tabular-nums">{expiry || '—'}</span>
                              <span className="block text-[11px] text-muted">Read-only · auto-calculated</span>
                            </td>
                          )}
                          {poLine.shelfLife && (
                            <td className={cx(TD, 'pt-4')}>
                              <ExpiryChip expiry={expiry} />
                              {expiryState(expiry)?.status === 'Near-Expiry' && <span className="mt-1 block text-[11px] font-semibold text-warn">FEFO priority · {expiryState(expiry)?.days} days left</span>}
                              {expiryState(expiry)?.status === 'Expired' && <span className="mt-1 block text-[11px] font-semibold text-err">Quarantine at inspection</span>}
                            </td>
                          )}
                          <td className={cx(TD, 'pr-6 text-right')}>
                            <Button type="button" size="sm" variant="danger-outline" icon={Trash2} onClick={() => removeTracking(poLine.code, record.id)}>Remove</Button>
                          </td>
                        </tr>
                      )
                    })}
                    {line.tracking.length === 0 && (
                      <tr><td colSpan={(poLine.tracking === 'roll' ? 5 : 4) + (poLine.shelfLife ? 4 : 0)} className="px-6 py-8 text-center text-sm text-muted">No tracking records. Add at least one {poLine.tracking} for the delivered quantity.</td></tr>
                    )}
                  </Table>
                  {attempted && check.errors.length > 0 && (
                    <div className="border-t border-err/20 bg-err-bg/50 px-6 py-3">
                      <ul className="list-disc pl-5 text-xs font-semibold text-err">
                        {check.errors.map((error) => <li key={error}>{error}</li>)}
                      </ul>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-thead bg-subtle/60 px-6 py-4">
                    <p className="text-xs text-muted">Saving tracking records preserves traceability only. The received item still requires inspection before any usable-stock increase.</p>
                    <Button type="button" icon={CheckCircle2} onClick={saveSelectedTracking}>Save Tracking Details & Return to Delivery</Button>
                  </div>
                </>
              )
            })()}
          </Card>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/70 bg-white px-6 py-4">
            <p className="text-xs text-muted">Partial deliveries may continue once discrepancy notes are recorded and all batch/roll quantities match the delivered totals.</p>
            <div className="flex gap-2">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(1)}>Back</Button>
              <Button iconRight={ArrowRight} onClick={toReview}>Review Receipt Summary</Button>
            </div>
          </div>
        </>
      )}

      {step === 3 && !saved && (
        <>
          <ContextCard />
          <div className="mb-5 grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <Meta label="Receipt Status after confirmation" value={<Chip tone="warn">Pending Inspection</Chip>} />
              <p className="mt-2 text-sm text-muted">Received quantity is not available stock until Inspect Items accepts it.</p>
            </Card>
            <Card className="p-5">
              <Meta label="Purchase Order Status" value={<Chip tone={poStatus === 'Fully Received' ? 'ok' : poStatus === 'Partially Received' ? 'warn' : 'err'}>{poStatus}</Chip>} />
              <p className="mt-2 text-sm text-muted">{poStatus === 'Fully Received' ? 'Every PO line was delivered in full.' : poStatus === 'Partially Received' ? 'One or more quantities remain outstanding.' : 'An overage or other quantity discrepancy was recorded.'}</p>
            </Card>
          </div>

          {nearExpiryRecords.length > 0 && (
            <AlertBanner
              className="mb-5"
              variant="warning"
              title="Near-Expiry tracking records require FEFO priority"
              message={`${nearExpiryRecords.length} tracking ${nearExpiryRecords.length === 1 ? 'record is' : 'records are'} within the configured ${EXPIRY_WARNING_DAYS}-day warning period. Warehouse Worker and Warehouse Manager alerts will be created after confirmation.`}
            />
          )}
          {expiredRecords.length > 0 && (
            <AlertBanner
              className="mb-5"
              variant="error"
              title="Expired quantities must be quarantined"
              message={`${expiredRecords.reduce((sum, item) => sum + numberValue(item.record.qty), 0)} units are expired. The receipt may be saved for traceability, but Inspect Items will block acceptance of those quantities into usable stock.`}
            />
          )}

          {hasVariance ? (
            <AlertBanner
              className="mb-5"
              variant="warning"
              title="Quantity discrepancies recorded"
              message={`The receipt can continue with actual delivered quantities because every variance has an explanation. After confirmation, the Procurement Officer will be notified about ${poLines.filter((line) => checks[line.code].variance !== 0).map((line) => `${line.code} (${varianceLabel(checks[line.code].variance)})`).join(', ')}.`}
            />
          ) : (
            <AlertBanner className="mb-5" variant="success" title="Delivery matches the Purchase Order" message="Every line is fully delivered and all tracking totals match the delivered quantities." />
          )}

          <Card className="overflow-hidden">
            <CardHeader title="Complete Receipt Review" description={`${PO.number} · ${PO.supplier} · review actual quantities, delivery references, tracking, and discrepancy notes before confirmation.`} />
            <Table
              head={
                <>
                  <th className={cx(TH, 'pl-6')}>Raw Material</th>
                  <th className={cx(TH, 'text-right')}>Ordered</th>
                  <th className={cx(TH, 'text-right')}>Delivered</th>
                  <th className={TH}>Difference / Status</th>
                  <th className={TH}>Delivery Note</th>
                  <th className={TH}>Batch / Roll Details</th>
                  <th className={cx(TH, 'pr-6')}>Discrepancy Note</th>
                </>
              }
            >
              {poLines.map((poLine) => {
                const line = lines[poLine.code]
                const check = checks[poLine.code]
                return (
                  <tr key={poLine.code} className={cx('align-top', check.variance !== 0 ? 'bg-warn-bg' : 'hover:bg-subtle/40')}>
                    <td className={cx(TD, 'pl-6')}>
                      <span className="block text-xs font-semibold text-muted">{poLine.code}</span>
                      <span className="font-semibold text-ink">{poLine.name}</span>
                      <span className="block text-xs text-muted">{poLine.unit}</span>
                    </td>
                    <td className={cx(TD, 'pt-4 text-right tabular-nums')}>{poLine.ordered}</td>
                    <td className={cx(TD, 'pt-4 text-right font-semibold tabular-nums')}>{check.delivered}</td>
                    <td className={cx(TD, 'pt-4')}>{lineStatus(check.variance)}<span className="mt-1 block text-xs font-semibold">{varianceLabel(check.variance)}</span></td>
                    <td className={cx(TD, 'pt-4 font-semibold tabular-nums')}>{line.deliveryNote}</td>
                    <td className={cx(TD, 'pt-4 min-w-[210px]')}>
                      {poLine.trackingRequired && line.tracking.length ? line.tracking.map((record) => (
                        <span key={record.id} className="block text-[13px]">
                          <span className="font-semibold">{record.batch}{record.roll ? ` · ${record.roll}` : ''}</span> · {record.qty} {poLine.unit}
                          {expiryDate(record.productionDate, record.shelfLifeMonths) && (
                            <span className="block text-xs text-muted">
                              Manufacturing {record.productionDate} · Shelf Life {record.shelfLifeMonths} months · Expiry {expiryDate(record.productionDate, record.shelfLifeMonths)} · <ExpiryChip expiry={expiryDate(record.productionDate, record.shelfLifeMonths)} />
                            </span>
                          )}
                        </span>
                      )) : <span className="text-muted">Not required</span>}
                    </td>
                    <td className={cx(TD, 'pr-6 pt-4 min-w-[220px]')}>{line.discrepancyNote || <span className="text-muted">No discrepancy</span>}</td>
                  </tr>
                )
              })}
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-thead bg-subtle/60 px-6 py-4">
              <div>
                <Checkbox label="I confirm the delivered quantities, delivery notes, and batch/roll records reflect what physically arrived." checked={confirmed} onChange={(value) => (setConfirmed(value), setConfirmError(false))} />
                {confirmError && <p className="mt-1.5 text-xs font-semibold text-err">Confirm the review before submitting this receipt.</p>}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(2)}>Back to Edit</Button>
                <Button icon={CheckCircle2} onClick={requestConfirmation}>Confirm Receipt</Button>
              </div>
            </div>
          </Card>
        </>
      )}

      {saved && (
        <>
          <AlertBanner
            className="mb-5"
            variant="success"
            title="Receipt REC-2026-0087 confirmed"
            message={`The receipt was created against ${PO.number} for ${PO.supplier}. Receipt Status is Pending Inspection; PO Status is ${poStatus}. Available stock has not increased.${hasVariance ? ' The Procurement Officer was notified of the recorded quantity differences.' : ''}`}
          />
          <AlertBanner className="mb-5" variant="info" title="Next step: Inspect Items" message="All delivered quantities and batch/roll records are now in the inspection queue. Only quantities accepted during inspection will increase available stock." />
          <Card className="overflow-hidden">
            <CardHeader title="Pending Inspection Receipt Details" actions={<Chip tone="warn">Pending Inspection</Chip>} />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-thead px-6 py-5 text-sm md:grid-cols-3 lg:grid-cols-6">
              <Meta label="Receipt Number" value={<span className="font-semibold tabular-nums">REC-2026-0087</span>} />
              <Meta label="Related PO Number" value={<span className="font-semibold tabular-nums">{PO.number}</span>} />
              <Meta label="Supplier Name" value={PO.supplier} />
              <Meta label="Receipt Date" value={PO.expected} />
              <Meta label="Receipt Status" value={<Chip tone="warn">Pending Inspection</Chip>} />
              <Meta label="PO Status" value={<Chip tone={poStatus === 'Fully Received' ? 'ok' : poStatus === 'Partially Received' ? 'warn' : 'err'}>{poStatus}</Chip>} />
            </dl>
            <Table
              head={
                <>
                  <th className={cx(TH, 'pl-6')}>Raw Material</th>
                  <th className={TH}>Batch / Roll Records & Expiry Status</th>
                  <th className={cx(TH, 'text-right')}>Received</th>
                  <th className={cx(TH, 'text-right')}>Available Stock Increase</th>
                  <th className={cx(TH, 'pr-6')}>Inspection Queue</th>
                </>
              }
            >
              {poLines.map((poLine) => (
                <tr key={poLine.code}>
                  <td className={cx(TD, 'pl-6')}>
                    <span className="font-semibold text-muted tabular-nums mr-2">{poLine.code}</span>
                    <span className="font-semibold text-ink">{poLine.name}</span>
                  </td>
                  <td className={cx(TD, 'text-[13px]')}>
                    {poLine.trackingRequired ? lines[poLine.code].tracking.map((record) => {
                      const expiry = expiryDate(record.productionDate, record.shelfLifeMonths)
                      return (
                        <span key={record.id} className="mb-1 block last:mb-0">
                          <span className="flex items-center gap-2"><span className="font-semibold">{record.batch}{record.roll ? ` · ${record.roll}` : ''}</span><ExpiryChip expiry={expiry} /></span>
                          {expiry && <span className="block text-xs text-muted">Manufacturing {record.productionDate} · Shelf Life {record.shelfLifeMonths} months · Calculated Expiry {expiry}</span>}
                        </span>
                      )
                    }) : <span className="text-muted">Not required by item configuration</span>}
                  </td>
                  <td className={cx(TD, 'text-right font-semibold tabular-nums')}>{checks[poLine.code].delivered} {poLine.unit}</td>
                  <td className={cx(TD, 'text-right font-semibold text-muted')}>0 · Not inspected</td>
                  <td className={cx(TD, 'pr-6')}><Chip tone="warn">Pending Inspection</Chip></td>
                </tr>
              ))}
            </Table>
            <div className="flex flex-wrap justify-end gap-2 border-t border-thead bg-subtle/60 px-6 py-4">
              <Button variant="ghost" icon={RotateCcw} onClick={restart}>Receive Another PO</Button>
              <Button variant="secondary" onClick={() => navigate('/workspace')}>Back to Home</Button>
              <Button iconRight={ArrowRight} onClick={() => navigate('/inspection')}>Open Receipt in Inspect Items</Button>
            </div>
          </Card>
        </>
      )}

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm Raw Material Receipt?"
        description={`Create receipt REC-2026-0087 for ${PO.number} from ${PO.supplier}.`}
        icon={CheckCircle2}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button icon={CheckCircle2} loading={saving} onClick={confirmReceipt}>Confirm & Send to Inspection</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-thead bg-subtle/60 p-4 text-sm">
            <Meta label="Receipt Status" value={<Chip tone="warn">Pending Inspection</Chip>} />
            <Meta label="PO Status" value={<Chip tone={poStatus === 'Fully Received' ? 'ok' : poStatus === 'Partially Received' ? 'warn' : 'err'}>{poStatus}</Chip>} />
          </div>
          <AlertBanner variant="info" title="Stock remains unchanged" message="Confirmation records what arrived and places the receipt in Inspect Items. It does not add received quantities to available inventory." />
          {hasVariance && <AlertBanner variant="warning" title="Procurement notification" message="The Procurement Officer will be notified of all recorded shortages or overages after confirmation." />}
          {(nearExpiryRecords.length > 0 || expiredRecords.length > 0) && (
            <AlertBanner
              variant={expiredRecords.length > 0 ? 'error' : 'warning'}
              title="Expiry monitoring notification"
              message={`${nearExpiryRecords.length} Near-Expiry and ${expiredRecords.length} Expired tracking records will notify the Warehouse Worker and Warehouse Manager. Expired quantities must be quarantined during inspection.`}
            />
          )}
        </div>
      </Dialog>
    </>
  )
}

function ContextCard() {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line/70 bg-white px-5 py-3 text-sm">
      <span><span className="text-muted">PO:</span> <span className="font-semibold tabular-nums">{PO.number}</span></span>
      <span className="text-line">·</span>
      <span><span className="text-muted">Supplier:</span> <span className="font-semibold">{PO.supplier}</span></span>
      <span className="text-line">·</span>
      <span className="inline-flex items-center gap-2"><span className="text-muted">Precondition:</span> <Chip tone="ok">Approved & Open</Chip></span>
    </div>
  )
}
