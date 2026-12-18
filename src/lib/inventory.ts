export type ItemType = 'Raw Material' | 'Final Product'
export type TypeFilter = 'all' | 'raw' | 'final'

export function matchesType(t: ItemType, f: TypeFilter) {
  return f === 'all' || (f === 'raw' ? t === 'Raw Material' : t === 'Final Product')
}

export type StockItem = {
  code: string
  name: string
  type: ItemType
  category: string
  qty: number
  unit: string
  location: string
  reorder: number
}

export const STOCK: StockItem[] = [
  { code: 'ING-1001', name: 'Nylon Spandex Fabric', type: 'Raw Material', category: 'Swimwear Fabric', qty: 115, unit: 'm', location: 'A-03-2', reorder: 30 },
  { code: 'ING-1002', name: 'Chlorine-Resistant Elastic Band', type: 'Raw Material', category: 'Elastic', qty: 36, unit: 'rolls', location: 'B-01-4', reorder: 40 },
  { code: 'ING-1003', name: 'Neoprene 3mm Roll', type: 'Raw Material', category: 'Swimwear Fabric', qty: 15, unit: 'rolls', location: 'C-01-1', reorder: 15 },
  { code: 'ING-1004', name: 'Polyester Lockstitch Thread', type: 'Raw Material', category: 'Thread', qty: 42, unit: 'spools', location: 'C-02-1', reorder: 25 },
  { code: 'ING-1005', name: 'Breathable Poly Mailer Bag', type: 'Raw Material', category: 'Packaging', qty: 64, unit: 'packs', location: 'B-02-1', reorder: 20 },
  { code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', type: 'Final Product', category: 'Outerwear (Manufactured)', qty: 78, unit: 'pcs', location: 'D-02-1', reorder: 25 },
  { code: 'PRD-2002', name: 'Pro Swim Goggles', type: 'Final Product', category: 'Accessories (Purchased)', qty: 84, unit: 'pcs', location: 'D-04-3', reorder: 20 },
  { code: 'PRD-2003', name: 'Trail Running Shorts', type: 'Final Product', category: 'Activewear (Manufactured)', qty: 0, unit: 'pcs', location: 'D-01-2', reorder: 15 },
  { code: 'PRD-2004', name: 'Training Cap', type: 'Final Product', category: 'Headwear (Manufactured)', qty: 35, unit: 'pcs', location: 'D-05-1', reorder: 20 },
]

export const isLow = (s: { qty: number; reorder: number }) => s.qty <= s.reorder

export type Movement = {
  date: string
  time: string
  code: string
  name: string
  type: ItemType
  qty: string
  source: string
  short: string
  user: string
}

export const MOVEMENTS: Movement[] = [
  { date: '2026-10-28', time: '09:14', code: 'ING-1001', name: 'Nylon Spandex Fabric', type: 'Raw Material', qty: '+95 m', source: 'Raw-material receipt (Supplier PO-2026-0418 · Apex Performance Textiles · ROLL-26-88A)', short: 'Received (Raw Material PO)', user: 'W. Worker 1' },
  { date: '2026-10-28', time: '09:45', code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', type: 'Final Product', qty: '+48 pcs', source: 'Production receipt (Manufacturing BATCH-2026-089)', short: 'Received (Production Batch)', user: 'W. Worker 1' },
  { date: '2026-10-28', time: '09:55', code: 'PRD-2002', name: 'Pro Swim Goggles', type: 'Final Product', qty: '+59 pairs', source: 'External receipt (Supplier PO-2026-0510 · Alpine Gear Gearworks)', short: 'Received (Supplier PO)', user: 'W. Worker 1' },
  { date: '2026-10-28', time: '10:02', code: 'ING-1002', name: 'Chlorine-Resistant Elastic Band', type: 'Raw Material', qty: '-12 rolls', source: 'Issued for production (PRD-2001 BOM · MFG-017)', short: 'Issued (Production BOM)', user: 'W. Worker 1' },
  { date: '2026-10-28', time: '11:30', code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', type: 'Final Product', qty: '+5 pcs', source: 'Customer return (ORD-2026-0720 · SAL-004)', short: 'Returned (Customer Order)', user: 'W. Worker 2' },
  { date: '2026-10-28', time: '14:30', code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', type: 'Final Product', qty: '-20 pcs', source: 'Shipped (ORD-2026-0731 · LOG-008)', short: 'Shipped (Customer Order)', user: 'W. Worker 1' },
  { date: '2026-10-28', time: '16:05', code: 'ING-1001', name: 'Nylon Spandex Fabric', type: 'Raw Material', qty: '-2 m', source: 'Corrected after audit (ST-2026-014)', short: 'Corrected (Stocktaking)', user: 'W. Manager' },
]

/** Today's floor activity shown on the worker home (S-01). */
export const RECENT_MOVEMENTS = [MOVEMENTS[0], MOVEMENTS[1], MOVEMENTS[3], MOVEMENTS[4]]

export type AuditDiff = { date: string; code: string; name: string; type: ItemType; system: string; counted: string; diff: string; count: string; user: string }

export const AUDIT_DIFFS: AuditDiff[] = [
  { date: '2026-10-28', code: 'ING-1001', name: 'Nylon Spandex Fabric', type: 'Raw Material', system: '117 m', counted: '115 m', diff: '-2 m', count: 'ST-2026-014', user: 'W. Manager' },
  { date: '2026-10-28', code: 'PRD-2002', name: 'Pro Swim Goggles', type: 'Final Product', system: '85 pcs', counted: '84 pcs', diff: '-1 pcs', count: 'ST-2026-014', user: 'W. Manager' },
]

export function replenishmentItems(qtyOf: (code: string) => number, products: { code: string; source: 'Manufactured' | 'Purchased'; archived?: boolean }[]) {
  return STOCK.map((stock) => {
    const product = products.find((item) => item.code === stock.code)
    const manufactured = product?.source === 'Manufactured'
    return {
      ...stock,
      qty: qtyOf(stock.code),
      source: manufactured ? 'Manufactured' as const : 'Supplier PO' as const,
      recipient: manufactured ? 'Manufacturing Representative' as const : 'Procurement Officer' as const,
      lastSupplied: stock.code === 'ING-1002' ? 'Apex Performance Textiles, PO-2026-0418' : undefined,
    }
  })
}

export const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'raw', label: 'Raw Materials (Ingredients)' },
  { value: 'final', label: 'Final Products' },
]
