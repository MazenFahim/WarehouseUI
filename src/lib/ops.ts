export type OrderStatus = 'Submitted' | 'Picked' | 'Partially picked' | 'Packed' | 'Handed over' | 'Cancelled'
export type ShortageDecision = 'wait' | 'partial' | 'cancel'
export type IncomingOrder = Pick<Order, 'customer' | 'address' | 'replacementRef'> & { lines: Pick<OrderLine, 'code' | 'ordered'>[] }

export type OrderLine = { code: string; name: string; location: string; ordered: number; picked?: number; problem?: string; returned?: number }

export type Order = {
  id: string
  customer: string
  address: string
  submittedAt: string
  status: OrderStatus
  lines: OrderLine[]
  replacementRef?: string
  integrated?: boolean
  shortage?: { raised: string; decision?: ShortageDecision }
  packages?: number
  logisticsNotifiedAt?: string
  handover?: { coordinator: string; at: string }
  handedOverOn?: string
}

export const orderContact = (order: Pick<Order, 'replacementRef'>) => order.replacementRef ? 'Customer Service Agent' : 'Sales Representative'
export const canPackOrder = (order: Order) => order.status === 'Picked' || (order.status === 'Partially picked' && (!order.shortage || order.shortage.decision === 'partial'))

export const SEED_ORDERS: Order[] = [
  {
    id: 'ORD-2026-0731',
    customer: 'Peak Mountain Retail',
    address: '12 Nile St, Cairo',
    submittedAt: 'Today 13:05',
    status: 'Submitted',
    lines: [
      { code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', location: 'D-02-1', ordered: 20 },
      { code: 'PRD-2002', name: 'Pro Swim Goggles', location: 'D-04-3', ordered: 10 },
      { code: 'PRD-2003', name: 'Trail Running Shorts', location: 'D-01-2', ordered: 12 },
    ],
  },
  {
    id: 'ORD-2026-0729',
    customer: 'Delta Sports Mart',
    address: '45 Corniche Rd, Alexandria',
    submittedAt: 'Today 11:40',
    status: 'Picked',
    lines: [
      { code: 'PRD-2002', name: 'Pro Swim Goggles', location: 'D-04-3', ordered: 6, picked: 6 },
      { code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', location: 'D-02-1', ordered: 4, picked: 4 },
    ],
  },
  {
    id: 'ORD-2026-0725',
    customer: 'Cairo Activewear Hub',
    address: '8 Tahrir Sq, Cairo',
    submittedAt: 'Yesterday',
    status: 'Packed',
    packages: 3,
    logisticsNotifiedAt: 'Yesterday 16:40',
    lines: [
      { code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', location: 'D-02-1', ordered: 3, picked: 3 },
      { code: 'PRD-2002', name: 'Pro Swim Goggles', location: 'D-04-3', ordered: 5, picked: 5 },
      { code: 'PRD-2003', name: 'Trail Running Shorts', location: 'D-01-2', ordered: 2, picked: 2 },
      { code: 'PRD-2004', name: 'Training Cap', location: 'D-05-1', ordered: 6, picked: 6 },
    ],
  },
  {
    id: 'ORD-2026-0720',
    customer: 'Peak Mountain Retail',
    address: '12 Nile St, Cairo',
    submittedAt: '25 Oct',
    status: 'Handed over',
    packages: 2,
    handedOverOn: '25 Oct 2026',
    handover: { coordinator: 'Youssef Kamal (LOG-008)', at: '25 Oct 2026, 15:10' },
    lines: [
      { code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', location: 'D-02-1', ordered: 20, picked: 20 },
      { code: 'PRD-2002', name: 'Pro Swim Goggles', location: 'D-04-3', ordered: 10, picked: 10 },
    ],
  },
]

export const LOGISTICS_COORDINATORS = ['Youssef Kamal (LOG-008)', 'Hana Fathy (LOG-011)']

export type ClaimType = 'Size Exchange' | 'Warranty Claim' | 'Customer Return'
export type ClaimStatus = 'Awaiting Warehouse Receipt' | 'Replaced & Dispatched' | 'Restocked to Inventory'

export type CsRequest = {
  id: string
  order: string
  customer: string
  type: ClaimType
  product: string
  qty: number
  unit: string
  submitted: string
  status: ClaimStatus
  note: string
}

export const SEED_CS: CsRequest[] = [
  { id: 'REQ-CS-2026-041', order: 'ORD-2026-0720', customer: 'Peak Mountain Retail', type: 'Size Exchange', product: 'PRD-2001', qty: 5, unit: 'pcs', submitted: 'Today 11:15', status: 'Awaiting Warehouse Receipt', note: 'Pending physical inspection at dock' },
  { id: 'REQ-CS-2026-038', order: 'ORD-2026-0715', customer: 'Cairo Activewear Hub', type: 'Warranty Claim', product: 'PRD-2002', qty: 2, unit: 'pairs', submitted: '26 Oct 2026', status: 'Replaced & Dispatched', note: 'Scratched lenses confirmed; replacements shipped' },
  { id: 'REQ-CS-2026-035', order: 'ORD-2026-0698', customer: 'Delta Sports Mart', type: 'Customer Return', product: 'PRD-2003', qty: 4, unit: 'pcs', submitted: '24 Oct 2026', status: 'Restocked to Inventory', note: 'Undamaged items returned to Shelf D-01-2' },
]

export type Stocktake = {
  id: string
  status: 'Counting' | 'Submitted' | 'Approved'
  counts: Record<string, string>
  zone?: 'A' | 'B' | 'C' | 'D' | 'all'
  scope?: 'all' | 'raw' | 'final'
  itemCodes?: string[]
  startedBy?: string
  startedAt?: string
  submittedAt?: string
  rejectedNote?: string
  approved?: { code: string; before: number; after: number }[]
}

export const COUNT_ITEMS = [
  { code: 'ING-1001', name: 'Nylon Spandex Fabric', type: 'Raw Material' as const, location: 'A-03-2', unit: 'm' },
  { code: 'ING-1002', name: 'Chlorine-Resistant Elastic Band', type: 'Raw Material' as const, location: 'B-01-4', unit: 'rolls' },
  { code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', type: 'Final Product' as const, location: 'D-02-1', unit: 'pcs' },
  { code: 'PRD-2002', name: 'Pro Swim Goggles', type: 'Final Product' as const, location: 'D-04-3', unit: 'pcs' },
]

export const SEED_STOCKTAKE: Stocktake = { id: 'ST-2026-014', status: 'Counting', counts: { 'ING-1001': '113', 'ING-1002': '36', 'PRD-2001': '79', 'PRD-2002': '' } }

export function itemsForStocktake(stocktake: Stocktake) {
  return COUNT_ITEMS.filter((item) => {
    const inZone = !stocktake.zone || stocktake.zone === 'all' || item.location.startsWith(`${stocktake.zone}-`)
    const inScope = !stocktake.scope || stocktake.scope === 'all' || (stocktake.scope === 'raw' ? item.type === 'Raw Material' : item.type === 'Final Product')
    const selected = !stocktake.itemCodes?.length || stocktake.itemCodes.includes(item.code)
    return inZone && inScope && selected
  })
}

/** Standard unit costs used for material costing and audit impact (USD). */
export const UNIT_COST: Record<string, { cost: number; per: string }> = {
  'ING-1001': { cost: 14.5, per: 'm' },
  'ING-1002': { cost: 4.2, per: 'roll' },
  'ING-1003': { cost: 11.8, per: 'roll' },
  'ING-1004': { cost: 2.1, per: 'spool' },
  'ING-1005': { cost: 6.4, per: 'pack' },
  'PRD-2001': { cost: 85, per: 'pc' },
  'PRD-2002': { cost: 18, per: 'pair' },
  'PRD-2003': { cost: 24, per: 'pc' },
}

export const nowTime = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
