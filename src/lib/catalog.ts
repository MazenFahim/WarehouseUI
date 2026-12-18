export type RawMaterial = {
  code: string
  name: string
  category: string
  unit: string
  storage: string
  reorder: number
  qty: number
  location: string
  lastSupplier: string
  lastSupplierDetail?: string
  archived?: boolean
  tracking?: boolean
  trackingMode?: 'batch' | 'roll'
  shadeLotRequired?: boolean
  shelfLifeRequired?: boolean
}

export type BomLine = { id: string; code: string; qty: string }
export type BomStatus = 'Defined' | 'Undefined'
export type BomVersion = {
  version: number
  status: BomStatus
  lines: BomLine[]
  action: 'Created' | 'Updated' | 'Draft Saved'
  user: string
  savedAt: string
  changes: string[]
}

export type FinalProduct = {
  code: string
  name: string
  category: string
  unit: string
  source: 'Manufactured' | 'Purchased'
  reorder: number
  qty: number
  location: string
  lastSupplier: string
  bom: BomLine[] | null
  bomRev: number | null
  bomStatus?: BomStatus
  bomVersions?: BomVersion[]
  storage: string
  archived?: boolean
  tracking?: boolean
}

export const RAW_UNITS = ['meter', 'roll', 'spool', 'pack', 'kg', 'liter']
export const PRODUCT_UNITS = ['piece', 'pair', 'set', 'pack']
/** Configured warehouse operating date and near-expiry threshold used by the prototype. */
export const WAREHOUSE_BUSINESS_DATE = '2026-10-28'
export const EXPIRY_WARNING_DAYS = 30

export const SEED_RAW: RawMaterial[] = [
  { code: 'ING-1001', name: 'Nylon Spandex Fabric', category: 'Swimwear Fabric', unit: 'meter', storage: 'Dry & Cool, Horizontal Rack', reorder: 30, qty: 115, location: 'A-03-2', lastSupplier: 'Apex Performance Textiles', lastSupplierDetail: 'Apex Performance Textiles · PO-2026-0418 · received 28 Oct 2026', tracking: true, trackingMode: 'roll', shadeLotRequired: true, shelfLifeRequired: true },
  { code: 'ING-1002', name: 'Chlorine-Resistant Elastic Band', category: 'Elastic', unit: 'roll', storage: 'Away from UV / Heat', reorder: 40, qty: 36, location: 'B-01-4', lastSupplier: 'Apex Performance Textiles', lastSupplierDetail: 'Apex Performance Textiles · PO-2026-0418 · received 28 Oct 2026', tracking: true, trackingMode: 'batch', shadeLotRequired: true, shelfLifeRequired: true },
  { code: 'ING-1003', name: 'Neoprene 3mm Roll', category: 'Swimwear Fabric', unit: 'roll', storage: 'Flat Storage, 15–25°C', reorder: 15, qty: 15, location: 'C-01-1', lastSupplier: 'Apex Performance Textiles', lastSupplierDetail: 'Apex Performance Textiles · PO-2026-0418 · received 28 Oct 2026', tracking: true, trackingMode: 'roll', shadeLotRequired: true, shelfLifeRequired: true },
  { code: 'ING-1004', name: 'Polyester Lockstitch Thread', category: 'Thread', unit: 'spool', storage: 'Dry Cabinet', reorder: 25, qty: 42, location: 'C-02-1', lastSupplier: 'Delta Thread Supplies', lastSupplierDetail: 'Delta Thread Supplies · PO-2026-0391 · received 14 Oct 2026', tracking: true, trackingMode: 'batch', shadeLotRequired: false, shelfLifeRequired: true },
  { code: 'ING-1005', name: 'Breathable Poly Mailer Bag', category: 'Packaging', unit: 'pack', storage: 'Standard Shelf', reorder: 20, qty: 64, location: 'B-02-1', lastSupplier: 'Cairo Pack Solutions', lastSupplierDetail: 'Cairo Pack Solutions · PO-2026-0402 · received 19 Oct 2026', tracking: false },
  { code: 'ING-1099', name: 'Archived Thermal Lining', category: 'Lining', unit: 'meter', storage: 'Dry & Cool', reorder: 0, qty: 0, location: '—', lastSupplier: 'Apex Performance Textiles', archived: true, tracking: false },
]

let seq = 0
export const bomId = () => `b${Date.now().toString(36)}${(seq++).toString(36)}`

export const SEED_PRODUCTS: FinalProduct[] = [
  {
    code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', category: 'Outerwear', unit: 'piece', source: 'Manufactured', reorder: 25, qty: 78, location: 'D-02-1', lastSupplier: '— (made in-house)', bomRev: 2, bomStatus: 'Defined', storage: 'Garment rail / Dry zone', tracking: true,
    bom: [
      { id: 'p1a', code: 'ING-1001', qty: '2' },
      { id: 'p1b', code: 'ING-1002', qty: '1' },
      { id: 'p1c', code: 'ING-1004', qty: '1' },
    ],
    bomVersions: [
      {
        version: 1,
        status: 'Defined',
        lines: [
          { id: 'p1v1a', code: 'ING-1001', qty: '1.8' },
          { id: 'p1v1b', code: 'ING-1002', qty: '1' },
        ],
        action: 'Created',
        user: 'Mazen Ashraf',
        savedAt: '2026-09-12T10:18:00',
        changes: ['Initial BOM created with 2 raw materials.'],
      },
      {
        version: 2,
        status: 'Defined',
        lines: [
          { id: 'p1a', code: 'ING-1001', qty: '2' },
          { id: 'p1b', code: 'ING-1002', qty: '1' },
          { id: 'p1c', code: 'ING-1004', qty: '1' },
        ],
        action: 'Updated',
        user: 'Mazen Ashraf',
        savedAt: '2026-10-21T14:32:00',
        changes: ['ING-1001 quantity changed from 1.8 meter to 2 meter.', 'ING-1004 added at 1 spool per unit.'],
      },
    ],
  },
  { code: 'PRD-2002', name: 'Pro Swim Goggles', category: 'Accessories', unit: 'pair', source: 'Purchased', reorder: 20, qty: 84, location: 'D-04-3', lastSupplier: 'Alpine Gear Gearworks', bom: null, bomRev: null, storage: 'Dry shelf / Boxed', tracking: true },
  {
    code: 'PRD-2003', name: 'Trail Running Shorts', category: 'Activewear', unit: 'piece', source: 'Manufactured', reorder: 15, qty: 0, location: 'D-01-2', lastSupplier: '— (made in-house)', bomRev: 1, bomStatus: 'Defined', storage: 'Garment rail / Dry zone', tracking: true,
    bom: [
      { id: 'p3a', code: 'ING-1001', qty: '1.2' },
      { id: 'p3b', code: 'ING-1002', qty: '0.5' },
    ],
    bomVersions: [
      {
        version: 1,
        status: 'Defined',
        lines: [
          { id: 'p3a', code: 'ING-1001', qty: '1.2' },
          { id: 'p3b', code: 'ING-1002', qty: '0.5' },
        ],
        action: 'Created',
        user: 'Mazen Ashraf',
        savedAt: '2026-10-02T09:05:00',
        changes: ['Initial BOM created with 2 raw materials.'],
      },
    ],
  },
  {
    code: 'PRD-2004', name: 'Training Cap', category: 'Headwear', unit: 'piece', source: 'Manufactured', reorder: 20, qty: 35, location: 'D-05-1', lastSupplier: '— (made in-house)', bom: [], bomRev: 1, bomStatus: 'Undefined', storage: 'Dry shelf / Boxed', tracking: false,
    bomVersions: [
      {
        version: 1,
        status: 'Undefined',
        lines: [],
        action: 'Draft Saved',
        user: 'Mazen Ashraf',
        savedAt: '2026-10-25T16:40:00',
        changes: ['Empty draft saved; raw materials still need to be defined.'],
      },
    ],
  },
]

export const bomStatusOf = (product: FinalProduct): BomStatus =>
  product.bomStatus ?? (product.bom?.length ? 'Defined' : 'Undefined')

export const bomVersionsOf = (product: FinalProduct): BomVersion[] => {
  if (product.bomVersions?.length) return product.bomVersions
  if (product.source !== 'Manufactured' || product.bomRev == null) return []
  return [
    {
      version: Math.max(1, Math.round(product.bomRev)),
      status: bomStatusOf(product),
      lines: (product.bom ?? []).map((line) => ({ ...line })),
      action: product.bom?.length ? 'Created' : 'Draft Saved',
      user: 'Warehouse Manager',
      savedAt: '2026-10-28T08:00:00',
      changes: ['Legacy BOM imported into version history.'],
    },
  ]
}

export const fmtRev = (r: number | null) => (r == null ? '—' : `Version ${Math.round(r)}`)
