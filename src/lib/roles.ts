import type { LucideIcon } from 'lucide-react'
import {
  House,
  PackageOpen,
  ArrowDownToLine,
  Boxes,
  Tags,
  ClipboardList,
  PackageCheck,
  Truck,
  Undo2,
  ReceiptText,
  Users,
  Palette,
  BellRing,
  PackagePlus,
  ClipboardCheck,
  ChartColumn,
  Shirt,
  Layers,
  Factory,
  FileCheck2,
  ScanSearch,
  PackageSearch,
} from 'lucide-react'

export const ROLES = [
  'Warehouse Worker',
  'Warehouse Manager',
  'Sales Representative',
  'Procurement Officer',
  'Manufacturing Representative',
  'Finance Officer',
  'Customer Service Agent',
  'Logistics Coordinator',
  'System Administrator',
] as const

export type Role = (typeof ROLES)[number]

export const ROLE_SHORT: Record<Role, string> = {
  'Warehouse Worker': 'Worker',
  'Warehouse Manager': 'Manager',
  'Sales Representative': 'Sales Rep',
  'Procurement Officer': 'Procurement',
  'Manufacturing Representative': 'Manufacturing',
  'Finance Officer': 'Finance',
  'Customer Service Agent': 'Customer Service',
  'Logistics Coordinator': 'Logistics',
  'System Administrator': 'Admin',
}

export const ROLE_SUMMARY: Record<Role, string> = {
  'Warehouse Worker': 'Receives inbound shipments, stores items to bin locations, and picks orders on the floor.',
  'Warehouse Manager': 'Oversees receiving, storage, stock health, and outbound fulfillment for the facility.',
  'Sales Representative': 'Creates and tracks sales orders and checks available stock for customers.',
  'Procurement Officer': 'Monitors warehouse alerts and checks stock availability in read-only mode.',
  'Manufacturing Representative': 'Monitors warehouse alerts and checks stock availability in read-only mode.',
  'Finance Officer': 'Reviews inventory valuation, invoice matching, and delivery discrepancies.',
  'Customer Service Agent': 'Handles order inquiries and processes customer returns.',
  'Logistics Coordinator': 'Plans dispatch, coordinates carriers, and monitors pick & pack progress.',
  'System Administrator': 'Provisions user accounts, assigns roles, and maintains system configuration.',
}

export type ModuleDef = {
  path: string
  label: string
  section: string
  icon: LucideIcon
  code: string
  description: string
}

export const MODULES: ModuleDef[] = [
  { path: '/workspace', label: 'Home', section: '', icon: House, code: 'S-01', description: 'Role overview and daily priorities.' },
  { path: '/alerts', label: 'Alerts', section: '', icon: BellRing, code: 'S-20', description: 'Low stock, near-expiry, delivery-difference and stocktaking alerts.' },
  { path: '/receiving', label: 'Receive Raw Materials', section: '1 Receiving & Storage', icon: PackageOpen, code: 'S-02', description: 'Receive approved Raw Material POs with batch/roll and shade lot tracking.' },
  { path: '/receiving-final', label: 'Receive Final Products', section: '1 Receiving & Storage', icon: Shirt, code: 'S-22', description: 'Receive production batches from Manufacturing or purchased goods against supplier POs.' },
  { path: '/inspection', label: 'Inspect items', section: '1 Receiving & Storage', icon: ScanSearch, code: 'S-04', description: 'Inspect pending receipts and release accepted quantities into usable stock.' },
  { path: '/putaway', label: 'Store items', section: '1 Receiving & Storage', icon: ArrowDownToLine, code: 'S-05', description: 'Assign accepted items to warehouse zone, aisle and shelf locations.' },
  { path: '/inventory', label: 'Check stock', section: '2 Stock Check & Items', icon: Boxes, code: 'S-06', description: 'Live on-hand quantities for raw materials and final products.' },
  { path: '/catalog/items', label: 'Manage Items', section: '2 Stock Check & Items', icon: PackageSearch, code: 'S-08', description: 'Unified item catalog, item details, lifecycle status, and catalog maintenance.' },
  { path: '/replenishment', label: 'Low stock & replenishment', section: '2 Stock Check & Items', icon: PackagePlus, code: 'S-07', description: 'Route replenishment and production requests for items at or below reorder level.' },
  { path: '/catalog/raw', label: 'Raw Materials (Ingredients)', section: '2 Stock Check & Items', icon: Layers, code: 'S-08', description: 'Ingredient master catalog: units, storage conditions and reorder levels.' },
  { path: '/catalog/final', label: 'Final Products', section: '2 Stock Check & Items', icon: Tags, code: 'S-24', description: 'Final product catalog and Standard Bills of Materials.' },
  { path: '/issue', label: 'Issue items', section: '3 Issue & Returns', icon: Factory, code: 'S-10', description: 'Issue raw materials to production with the BOM calculator.' },
  { path: '/returns', label: 'Handle returns', section: '3 Issue & Returns', icon: Undo2, code: 'S-11', description: 'Inspect returned Final Products and restock undamaged items.' },
  { path: '/orders', label: 'New customer order', section: '4 Order Fulfillment', icon: ClipboardList, code: 'S-12', description: 'Create customer orders with live Final Product stock checks.' },
  { path: '/picking', label: 'Orders queue', section: '4 Order Fulfillment', icon: PackageCheck, code: 'S-13', description: 'Pick, pack, label and hand over customer orders to Logistics.' },
  { path: '/stocktaking', label: 'Stocktaking', section: '5 Audit & Reports', icon: ClipboardCheck, code: 'S-17', description: 'Count stock and review differences against system quantities.' },
  { path: '/stocktaking?view=review', label: 'Review differences', section: '5 Audit & Reports', icon: FileCheck2, code: 'S-18', description: 'Reconcile physical counts against recorded system quantities.' },
  { path: '/reports', label: 'Stock Reports', section: '5 Audit & Reports', icon: ChartColumn, code: 'S-19', description: 'Stock levels, stock movements and audit differences with export.' },
  { path: '/admin/users', label: 'Manage user accounts', section: 'Administration', icon: Users, code: 'S-21', description: 'Provision accounts and assign roles.' },
  { path: '/admin/design-system', label: 'Design System', section: 'Administration', icon: Palette, code: 'DS', description: 'RMO component and token reference.' },
]

const byPath = (p: string) => MODULES.find((m) => m.path === p)!

export const ROLE_SIDEBAR: Record<Role, ModuleDef[]> = {
  'Warehouse Worker': [
    byPath('/alerts'),
    byPath('/receiving'),
    byPath('/receiving-final'),
    byPath('/inspection'),
    byPath('/putaway'),
    byPath('/inventory'),
    byPath('/issue'),
    byPath('/returns'),
    byPath('/picking'),
    byPath('/stocktaking'),
  ],
  'Warehouse Manager': [
    { ...byPath('/workspace'), label: 'Home: Warehouse overview', code: 'S-01M', description: 'Warehouse overview and items needing attention.' },
    byPath('/alerts'),
    byPath('/inventory'),
    byPath('/replenishment'),
    byPath('/catalog/items'),
    byPath('/returns'),
    byPath('/stocktaking?view=review'),
    byPath('/reports'),
  ],
  'Sales Representative': [
    byPath('/alerts'),
    { ...byPath('/inventory'), label: 'Check stock (Read-Only)', section: 'Stock Check', code: 'S-06x', description: 'Read-only stock levels, item types, locations and reorder levels.' },
  ],
  'Procurement Officer': [
    byPath('/alerts'),
    { ...byPath('/inventory'), label: 'Check stock (Read-Only)', section: 'Stock Check', code: 'S-06x', description: 'Read-only stock levels, item types, locations and reorder levels.' },
  ],
  'Manufacturing Representative': [
    byPath('/alerts'),
    { ...byPath('/inventory'), label: 'Check stock (Read-Only)', section: 'Stock Check', code: 'S-06x', description: 'Read-only stock levels, item types, locations and reorder levels.' },
  ],
  'Finance Officer': [
    { path: '/workspace', label: '3-Way Match & Slips', section: 'Finance & Auditing', icon: ReceiptText, code: 'S-26', description: 'Electronic receiving slips, active Standard BOM costs, and audit reconciliation.' },
    { ...byPath('/reports'), section: 'Finance & Auditing' },
    { ...byPath('/inventory'), label: 'Check stock (Read-Only)', section: 'Stock Check', code: 'S-06x', description: 'Read-only stock levels, item types, locations and reorder levels.' },
  ],
  'Customer Service Agent': [
    { path: '/workspace', label: 'Returns & Warranty', section: 'Customer Service', icon: Undo2, code: 'S-27', description: 'Submit approved return, exchange and warranty claims and verify garment BOMs.' },
    { ...byPath('/inventory'), label: 'Check stock (Read-Only)', section: 'Stock Check', code: 'S-06x', description: 'Read-only stock levels, item types, locations and reorder levels.' },
  ],
  'Logistics Coordinator': [
    { ...byPath('/inventory'), label: 'Check stock (Read-Only)', section: 'Stock & Fulfillment', code: 'S-06x', description: 'Read-only stock levels, item types, locations and reorder levels.' },
    { ...byPath('/picking'), section: 'Stock & Fulfillment', icon: Truck },
  ],
  'System Administrator': [
    byPath('/admin/users'),
    byPath('/alerts'),
  ],
}

export function defaultRouteFor(role: Role): string {
  switch (role) {
    case 'Warehouse Worker':
      return '/receiving'
    case 'Warehouse Manager':
    case 'Finance Officer':
    case 'Customer Service Agent':
      return '/workspace'
    case 'Sales Representative':
    case 'Procurement Officer':
    case 'Manufacturing Representative':
      return '/inventory'
    case 'Logistics Coordinator':
      return '/inventory'
    case 'System Administrator':
      return '/admin/users'
  }
}

const basePaths = (defs: ModuleDef[]) => Array.from(new Set(defs.map((d) => d.path.split('?')[0])))

export const ROLE_ACCESS: Record<Role, string[]> = {
  'Warehouse Worker': basePaths(ROLE_SIDEBAR['Warehouse Worker']),
  // Raw/final editor routes are intentionally hidden behind the unified Manage Items
  // navigation entry, but remain part of the Warehouse Manager's M2 permission.
  'Warehouse Manager': [...basePaths(ROLE_SIDEBAR['Warehouse Manager']), '/catalog/raw', '/catalog/final'],
  'Sales Representative': basePaths(ROLE_SIDEBAR['Sales Representative']),
  'Procurement Officer': basePaths(ROLE_SIDEBAR['Procurement Officer']),
  'Manufacturing Representative': basePaths(ROLE_SIDEBAR['Manufacturing Representative']),
  'Finance Officer': [...basePaths(ROLE_SIDEBAR['Finance Officer']), '/alerts'],
  'Customer Service Agent': [...basePaths(ROLE_SIDEBAR['Customer Service Agent']), '/alerts'],
  'Logistics Coordinator': basePaths(ROLE_SIDEBAR['Logistics Coordinator']),
  'System Administrator': basePaths(ROLE_SIDEBAR['System Administrator']),
}

export function canAccess(role: Role, path: string) {
  const clean = path.split('?')[0]
  return ROLE_ACCESS[role].includes(clean)
}

export function moduleFor(path: string) {
  return MODULES.find((m) => m.path === path) ?? MODULES.find((m) => m.path.split('?')[0] === path.split('?')[0])
}

export function modulesFor(role: Role) {
  return ROLE_SIDEBAR[role]
}

/** Roles allowed to change stock data (others see Check Stock read-only, S-06x). */
export const WAREHOUSE_ROLES: Role[] = ['Warehouse Worker', 'Warehouse Manager']
