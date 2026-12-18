import { useMemo, useState } from 'react'
import { Download, FileText, RefreshCw } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, Field, PageHeader, RadioGroup, Select, StatusChip, TextInput, cx } from '../components/ui'
import { ItemCell, MovementsTable, Qty, TD, TH, Table } from '../components/DataTable'
import { AUDIT_DIFFS, MOVEMENTS, STOCK, isLow, matchesType, type TypeFilter } from '../lib/inventory'
import { exportCsv, exportPdf } from '../lib/exporters'
import { useStore } from '../lib/store'

type ReportType = 'levels' | 'movements' | 'audit'
type Format = 'PDF' | 'CSV'

const REPORT_LABEL: Record<ReportType, string> = { levels: 'Stock Levels', movements: 'Stock Movements', audit: 'Audit Differences' }

const ITEM_OPTIONS = [
  { value: 'all', label: 'All items' },
  { value: 'ING-1001', label: 'ING-1001 · Nylon Spandex Fabric' },
  { value: 'ING-1002', label: 'ING-1002 · Chlorine-Resistant Elastic Band' },
  { value: 'PRD-2001', label: 'PRD-2001 · RMO Thermal Ski Jacket' },
  { value: 'PRD-2002', label: 'PRD-2002 · Pro Swim Goggles' },
  { value: 'PRD-2003', label: 'PRD-2003 · Trail Running Shorts' },
]

function nowLabel() {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function Reports() {
  const { toast, qtyOf } = useStore()
  const [report, setReport] = useState<ReportType>('movements')
  const [type, setType] = useState<TypeFilter>('all')
  const [item, setItem] = useState('all')
  const [from, setFrom] = useState('2026-10-01')
  const [to, setTo] = useState('2026-10-28')
  const [generatedAt, setGeneratedAt] = useState(nowLabel)
  const [generating, setGenerating] = useState(false)
  const [format, setFormat] = useState<Format>('PDF')
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<Format | null>(null)

  const dateError = from && to && from > to ? '“From” must be on or before “To”.' : null
  const inRange = (d: string) => !dateError && (!from || d >= from) && (!to || d <= to)
  const itemOk = (code: string) => item === 'all' || code === item

  const movements = useMemo(() => MOVEMENTS.filter((m) => matchesType(m.type, type) && itemOk(m.code) && inRange(m.date)), [type, item, from, to, dateError])
  const levels = useMemo(() => (dateError ? [] : STOCK.map((s) => ({ ...s, qty: qtyOf(s.code) })).filter((s) => matchesType(s.type, type) && itemOk(s.code))), [type, item, dateError, qtyOf])
  const audits = useMemo(() => AUDIT_DIFFS.filter((a) => matchesType(a.type, type) && itemOk(a.code) && inRange(a.date)), [type, item, from, to, dateError])

  const count = report === 'movements' ? movements.length : report === 'levels' ? levels.length : audits.length

  const table = (): { header: string[]; rows: string[][] } => {
    if (report === 'movements')
      return { header: ['Date', 'Time', 'Item', 'Item type', 'Quantity', 'Movement type & Receipt/Order source', 'User'], rows: movements.map((m) => [m.date, m.time, `${m.code} ${m.name}`, m.type, m.qty, m.source, m.user]) }
    if (report === 'levels')
      return {
        header: ['Item code', 'Item name', 'Item type', 'Category / Source', 'Current quantity', 'Location', 'Reorder level', 'Status'],
        rows: levels.map((s) => [s.code, s.name, s.type, s.category, `${s.qty} ${s.unit}`, s.location, `${s.reorder} ${s.unit}`, isLow(s) ? 'At or below reorder level' : 'OK']),
      }
    return { header: ['Date', 'Count', 'Item', 'Item type', 'System qty', 'Counted qty', 'Difference', 'Approved by'], rows: audits.map((a) => [a.date, a.count, `${a.code} ${a.name}`, a.type, a.system, a.counted, a.diff, a.user]) }
  }

  const generate = () => {
    setGenerating(true)
    setExportError(null)
    setTimeout(() => {
      setGenerating(false)
      setGeneratedAt(nowLabel())
    }, 400)
  }

  const runExport = (requestedFormat: Format = format) => {
    setExporting(true)
    setExportError(null)
    setTimeout(() => {
      setExporting(false)
      const { header, rows } = table()
      const base = `rmo-${REPORT_LABEL[report].toLowerCase().replace(/\s+/g, '-')}_${from}_${to}`
      if (requestedFormat === 'CSV') exportCsv(`${base}.csv`, header, rows)
      else exportPdf(`${base}.pdf`, `${REPORT_LABEL[report]} report`, `${from} to ${to} · ${typeLabel(type)} · ${item === 'all' ? 'All items' : item} · generated ${generatedAt}`, header, rows)
      toast({ tone: 'success', title: `Report exported as ${requestedFormat}`, message: `${base}.${requestedFormat.toLowerCase()} · ${rows.length} rows` })
    }, 650)
  }

  const noun = report === 'movements' ? 'stock movements' : report === 'levels' ? 'stock levels' : 'audit differences'

  return (
    <>
      <PageHeader breadcrumb={[{ label: 'Stock Reports' }, { label: REPORT_LABEL[report] }]} title="Stock Reports" description="Generate read-only stock reports across Raw Materials and Final Products, then export them as PDF or CSV." />

      <Card>
        <CardHeader
          title="Report filters"
        />
        <div className="p-6 space-y-5">
          <RadioGroup
            label="Report type"
            name="report-type"
            value={report}
            onChange={(v) => {
              setReport(v)
              setExportError(null)
            }}
            options={[
              { value: 'levels', label: 'Stock Levels' },
              { value: 'movements', label: 'Stock Movements' },
              { value: 'audit', label: 'Audit Differences' },
            ]}
          />
          <RadioGroup
            label="Filter by item type"
            name="report-item-type"
            value={type}
            onChange={setType}
            options={[
              { value: 'all', label: 'All Types' },
              { value: 'raw', label: 'Raw Materials' },
              { value: 'final', label: 'Final Products' },
            ]}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-start">
            <Field label="Item" htmlFor="rep-item">
              <Select id="rep-item" value={item} onChange={(e) => setItem(e.target.value)}>
                {ITEM_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="From" htmlFor="rep-from" error={dateError}>
              <TextInput id="rep-from" type="date" value={from} max={to || undefined} invalid={!!dateError} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label="To" htmlFor="rep-to">
              <TextInput id="rep-to" type="date" value={to} min={from || undefined} invalid={!!dateError} onChange={(e) => setTo(e.target.value)} />
            </Field>
            <div className="sm:col-span-2 lg:col-span-1 lg:pt-[22px]">
              <Button icon={RefreshCw} onClick={generate} loading={generating} disabled={!!dateError} className="w-full lg:w-auto">
                Generate report
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <CardHeader
          title={REPORT_LABEL[report]}
          description={
            <>
              {from} to {to} · {typeLabel(type)} · {count} {count === 1 ? 'row' : 'rows'} · generated {generatedAt}
            </>
          }
          actions={
            <>
              <Button size="sm" variant="secondary" icon={Download} onClick={() => runExport('CSV')} loading={exporting && !exportError} disabled={count === 0}>
                Export CSV
              </Button>
              <Button size="sm" icon={FileText} onClick={() => runExport('PDF')} loading={exporting && !exportError} disabled={count === 0}>
                Export PDF
              </Button>
            </>
          }
        />
        <div className={cx('transition-opacity', generating && 'opacity-50')}>
          {count === 0 ? (
            <div className="p-6">
              <AlertBanner variant="info" title="No matching data" message={`No ${noun} match these filters. Change the item, item type or dates and try again.`} />
            </div>
          ) : report === 'movements' ? (
            <MovementsTable rows={movements} detailed />
          ) : report === 'levels' ? (
            <Table
              head={
                <>
                  <th className={cx(TH, 'pl-6')}>Item</th>
                  <th className={TH}>Item type</th>
                  <th className={TH}>Category / Source</th>
                  <th className={cx(TH, 'text-right')}>Current quantity</th>
                  <th className={TH}>Location</th>
                  <th className={cx(TH, 'text-right')}>Reorder level</th>
                  <th className={cx(TH, 'pr-6')}>Status</th>
                </>
              }
            >
              {levels.map((s) => (
                <tr key={s.code} className={isLow(s) ? 'bg-warn-bg' : 'hover:bg-subtle/60'}>
                  <td className={cx(TD, 'pl-6')}>
                    <ItemCell code={s.code} name={s.name} />
                  </td>
                  <td className={TD}>
                    <StatusChip status={s.type} />
                  </td>
                  <td className={TD}>{s.category}</td>
                  <td className={cx(TD, 'text-right font-semibold tabular-nums')}>
                    {s.qty} {s.unit}
                  </td>
                  <td className={cx(TD, 'font-semibold tabular-nums')}>{s.location}</td>
                  <td className={cx(TD, 'text-right text-muted tabular-nums')}>
                    {s.reorder} {s.unit}
                  </td>
                  <td className={cx(TD, 'pr-6')}>
                    <StatusChip status={isLow(s) ? 'At or below reorder level' : 'OK'} />
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <Table
              head={
                <>
                  <th className={cx(TH, 'pl-6')}>Date</th>
                  <th className={TH}>Count</th>
                  <th className={TH}>Item</th>
                  <th className={TH}>Item type</th>
                  <th className={cx(TH, 'text-right')}>System qty</th>
                  <th className={cx(TH, 'text-right')}>Counted qty</th>
                  <th className={cx(TH, 'text-right')}>Difference</th>
                  <th className={cx(TH, 'pr-6')}>Approved by</th>
                </>
              }
            >
              {audits.map((a) => (
                <tr key={a.code} className="hover:bg-subtle/60">
                  <td className={cx(TD, 'pl-6 text-muted tabular-nums whitespace-nowrap')}>{a.date}</td>
                  <td className={cx(TD, 'font-semibold whitespace-nowrap')}>{a.count}</td>
                  <td className={TD}>
                    <ItemCell code={a.code} name={a.name} />
                  </td>
                  <td className={TD}>
                    <StatusChip status={a.type} />
                  </td>
                  <td className={cx(TD, 'text-right tabular-nums')}>{a.system}</td>
                  <td className={cx(TD, 'text-right tabular-nums')}>{a.counted}</td>
                  <td className={cx(TD, 'text-right')}>
                    <Qty value={a.diff} />
                  </td>
                  <td className={cx(TD, 'pr-6 whitespace-nowrap')}>{a.user}</td>
                </tr>
              ))}
            </Table>
          )}
        </div>

        <div className="border-t border-thead bg-subtle/60 px-6 py-4 space-y-4">
          {exportError && (
            <AlertBanner
              variant="error"
              title="Export failed"
              message={`The report couldn’t be exported as ${exportError}. Nothing was changed. Please try again.`}
              action={
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setExportError(null)}>
                    Cancel
                  </Button>
                  <Button size="sm" icon={RefreshCw} onClick={() => runExport(exportError)} loading={exporting}>
                    Retry export
                  </Button>
                </div>
              }
            />
          )}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <RadioGroup
              label="Export format"
              name="export-format"
              value={format}
              onChange={(v) => {
                setFormat(v)
                setExportError(null)
              }}
              options={[
                { value: 'PDF', label: 'PDF' },
                { value: 'CSV', label: 'CSV' },
              ]}
            />
            <Button icon={format === 'PDF' ? FileText : Download} onClick={() => runExport(format)} loading={exporting && !exportError} disabled={count === 0}>
              Export report
            </Button>
          </div>
        </div>
      </Card>
    </>
  )
}

function typeLabel(t: TypeFilter) {
  return t === 'all' ? 'All types' : t === 'raw' ? 'Raw Materials only' : 'Final Products only'
}
