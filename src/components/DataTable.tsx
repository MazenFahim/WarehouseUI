import type { ReactNode } from 'react'
import { StatusChip, cx } from './ui'
import type { Movement } from '../lib/inventory'

export const TH = 'h-10 px-4 text-left text-[13px] font-semibold text-ink whitespace-nowrap border-b border-[#C6C7C2]'
export const TD = 'h-11 px-4 py-2 align-middle text-sm border-b border-[#E1E3DE]'

export function Table({ head, children, className }: { head: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx('overflow-x-auto', className)}>
      <table className="w-full text-sm">
        <thead className="bg-thead">
          <tr>{head}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function Qty({ value }: { value: string }) {
  const neg = value.startsWith('-')
  const pos = value.startsWith('+')
  return <span className={cx('font-semibold tabular-nums whitespace-nowrap', neg ? 'text-err' : pos ? 'text-ok' : 'text-ink')}>{value}</span>
}

export function ItemCell({ code, name }: { code: string; name: string }) {
  return (
    <span className="block min-w-[180px]">
      <span className="block text-xs font-semibold text-muted tabular-nums">{code}</span>
      <span className="block font-semibold text-ink">{name}</span>
    </span>
  )
}

export function MovementsTable({ rows, detailed }: { rows: Movement[]; detailed?: boolean }) {
  const shortDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
  return (
    <Table
      head={
        <>
          {detailed && <th className={cx(TH, 'pl-6')}>Date</th>}
          <th className={cx(TH, !detailed && 'pl-6')}>Time</th>
          <th className={TH}>Item</th>
          <th className={TH}>Item type</th>
          <th className={TH}>Quantity</th>
          <th className={TH}>{detailed ? 'Movement type & Receipt/Order source' : 'Movement type & source'}</th>
          <th className={cx(TH, 'pr-6')}>User</th>
        </>
      }
    >
      {rows.map((m) => (
        <tr key={m.date + m.time + m.code} className="hover:bg-subtle/60">
          {detailed && <td className={cx(TD, 'pl-6 whitespace-nowrap tabular-nums text-muted')}>{m.date}</td>}
          <td className={cx(TD, !detailed && 'pl-6', 'tabular-nums text-muted whitespace-nowrap')}>{detailed ? m.time : `${shortDate(m.date)}, ${m.time}`}</td>
          <td className={TD}>
            <ItemCell code={m.code} name={m.name} />
          </td>
          <td className={TD}>
            <StatusChip status={m.type} />
          </td>
          <td className={TD}>
            <Qty value={m.qty} />
          </td>
          <td className={cx(TD, 'text-ink/90 min-w-[220px]')}>{detailed ? m.source : m.short}</td>
          <td className={cx(TD, 'pr-6 whitespace-nowrap')}>{m.user}</td>
        </tr>
      ))}
    </Table>
  )
}

export function Meta({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  )
}
