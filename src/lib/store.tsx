import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Role } from './roles'
import { SEED_PRODUCTS, SEED_RAW, bomStatusOf, bomVersionsOf, type FinalProduct, type RawMaterial } from './catalog'
import { SEED_CS, SEED_ORDERS, SEED_STOCKTAKE, nowTime, orderContact, type CsRequest, type IncomingOrder, type Order, type ShortageDecision, type Stocktake } from './ops'
import { MOVEMENTS, type ItemType, type Movement } from './inventory'

export type User = {
  id: string
  name: string
  email: string
  role: Role
  status: 'Active' | 'Suspended'
  lastLogin: string | null
  password: string
  createdAt: string
}

export type Notification = { id: string; title: string; body: string; time: string; unread: boolean; tone: 'warning' | 'info' | 'error' | 'success' }

export type Toast = { id: number; tone: 'success' | 'error' | 'info'; title: string; message?: string }
export type OrderFeedback = { variant: 'success' | 'warning' | 'error' | 'info'; title: string; message: string }

export const DEMO_PASSWORD = 'Rmo@2024'

const SEED_USERS: User[] = [
  { id: 'u1', name: 'Mazen Ashraf', email: 'mazen.ashraf@rmo.eg', role: 'Warehouse Manager', status: 'Active', lastLogin: '2025-05-14T08:12:00', password: DEMO_PASSWORD, createdAt: '2024-02-01' },
  { id: 'u2', name: 'Omar Mohamed', email: 'omar.mohamed@rmo.eg', role: 'Warehouse Worker', status: 'Active', lastLogin: '2025-05-14T07:41:00', password: DEMO_PASSWORD, createdAt: '2024-02-03' },
  { id: 'u3', name: 'Nada Nabil', email: 'nada.nabil@rmo.eg', role: 'Sales Representative', status: 'Active', lastLogin: '2025-05-13T16:05:00', password: DEMO_PASSWORD, createdAt: '2024-03-11' },
  { id: 'u9', name: 'Sara Mahmoud', email: 'sara.mahmoud@rmo.eg', role: 'Procurement Officer', status: 'Active', lastLogin: '2025-05-13T14:10:00', password: DEMO_PASSWORD, createdAt: '2024-05-22' },
  { id: 'u10', name: 'Seif Ahmed', email: 'seif.ahmed@rmo.eg', role: 'Manufacturing Representative', status: 'Active', lastLogin: '2025-05-13T13:35:00', password: DEMO_PASSWORD, createdAt: '2024-05-24' },
  { id: 'u4', name: 'Basant Saed', email: 'basant.saed@rmo.eg', role: 'Finance Officer', status: 'Active', lastLogin: '2025-05-13T11:20:00', password: DEMO_PASSWORD, createdAt: '2024-03-18' },
  { id: 'u5', name: 'Yasmeen Nasreddin', email: 'yasmeen.nasreddin@rmo.eg', role: 'Customer Service Agent', status: 'Active', lastLogin: '2025-05-12T14:47:00', password: DEMO_PASSWORD, createdAt: '2024-04-02' },
  { id: 'u6', name: 'Sama Sameh', email: 'sama.sameh@rmo.eg', role: 'Logistics Coordinator', status: 'Active', lastLogin: '2025-05-14T06:58:00', password: DEMO_PASSWORD, createdAt: '2024-04-09' },
  { id: 'u7', name: 'Shaimaa Mahmoud', email: 'shaimaa.mahmoud@rmo.eg', role: 'System Administrator', status: 'Active', lastLogin: '2025-05-14T09:02:00', password: DEMO_PASSWORD, createdAt: '2024-01-15' },
  { id: 'u8', name: 'Fatma Abdullah', email: 'fatma.abdullah@rmo.eg', role: 'Warehouse Worker', status: 'Suspended', lastLogin: '2025-03-28T15:30:00', password: DEMO_PASSWORD, createdAt: '2024-05-20' },
]

const SEED_NOTIFICATIONS: Notification[] = [
  { id: 'n1', title: 'Low stock: Polyester Spandex 4-Way', body: 'Raw material RM-1042 is below reorder point (120 m remaining).', time: '12 min ago', unread: true, tone: 'warning' },
  { id: 'n2', title: 'Delivery difference logged', body: 'GRN-20518 from Nile Textiles: 40 units short on PO-7781.', time: '48 min ago', unread: true, tone: 'error' },
  { id: 'n3', title: 'Near expiry batch', body: 'Bonding adhesive lot B-221 expires in 9 days.', time: '2 h ago', unread: true, tone: 'warning' },
  { id: 'n4', title: 'Dispatch confirmed', body: 'Shipment SH-3390 to Cairo Festival City left dock 2.', time: 'Yesterday', unread: false, tone: 'success' },
]

const USERS_KEY = 'rmo.users.v2'
const SESSION_KEY = 'rmo.session.v1'
const OPS_KEY = 'rmo.operations.v1'

type Session = { userId: string; role: Role; persistent: boolean }

type ResetToken = { token: string; email: string; used: boolean }

type OperationsSnapshot = {
  notifications: Notification[]
  movements: Movement[]
  pendingReceipts: PendingReceipt[]
  awaitingStorage: AwaitingStorage[]
  putawayStored: Record<string, string> | null
  rawMaterials: RawMaterial[]
  products: FinalProduct[]
  orders?: Order[]
  csRequests?: CsRequest[]
  stocktake?: Stocktake
  requests?: ReplenishmentRequest[]
}

export type ReplenishmentRequest = {
  id: string
  code: string
  qty: number
  unit: string
  recipient: 'Procurement Officer' | 'Manufacturing Representative'
  shortageReason: string
  note: string
  status: 'Pending Review'
  submittedAt: string
}

const SEED_REQUESTS: ReplenishmentRequest[] = [{
  id: 'RR-2026-031',
  code: 'PRD-2003',
  qty: 30,
  unit: 'pcs',
  recipient: 'Manufacturing Representative',
  shortageReason: 'Out of stock after showroom issue; urgent production needed',
  note: "Needed before Monday's swimwear production run.",
  status: 'Pending Review',
  submittedAt: '2026-12-18T16:34:00',
}]

function restoreRequests(saved: ReplenishmentRequest[] = []) {
  const [original] = SEED_REQUESTS
  const testMinute = new Date('2026-12-18T16:56:00').getTime()
  const requests = saved.filter((request) => {
    const submitted = Date.parse(request.submittedAt)
    const testId = request.id === 'RR-2026-032' || request.id === 'RR-2026-033'
    return !(request.code === original.code && testId && submitted >= testMinute && submitted < testMinute + 60_000)
  })
  const hasOriginal = requests.some((request) => request.id === original.id)
  return hasOriginal ? requests.map((request) => request.id === original.id ? original : request) : [...requests, original]
}

export type ReceiptLine = {
  code: string
  name: string
  type: ItemType
  unit: string
  received: number
  batch: string
  shade?: string
  manufacturingDate?: string
  shelfLifeMonths?: number
  expiry?: string
  ordered?: number
  variance?: number
  deliveryNote?: string
  discrepancyNote?: string
  trackingRecords?: ReceiptTracking[]
}

export type ReceiptTracking = {
  id: string
  batch: string
  roll?: string
  shade?: string
  qty: number
  productionDate?: string
  shelfLifeMonths?: number
  expiry?: string
  expiryStatus?: 'Valid' | 'Near-Expiry' | 'Expired'
}

export type PendingReceipt = {
  id: string
  slip: string
  source: 'Supplier PO' | 'Production Batch'
  sourceRef: string
  sourceName: string
  documentRef: string
  date: string
  status: 'Pending Inspection'
  poStatus?: 'Fully Received' | 'Partially Received' | 'Discrepant'
  lines: ReceiptLine[]
}

export type InspectionResult = { code: string; accepted: number; damaged: number; incorrect: number; notes: string }

export type AwaitingStorage = ReceiptLine & {
  receipt: string
  conditions: string
  qty: number
}

type Store = {
  users: User[]
  currentUser: User | null
  activeRole: Role | null
  notifications: Notification[]
  movements: Movement[]
  pendingReceipts: PendingReceipt[]
  awaitingStorage: AwaitingStorage[]
  toasts: Toast[]
  resetToken: ResetToken | null
  signIn: (userId: string, persistent: boolean) => void
  signOut: () => void
  switchRole: (role: Role) => void
  createUser: (u: Omit<User, 'id' | 'lastLogin' | 'createdAt' | 'status'>) => User
  updateUser: (id: string, patch: Partial<User>) => void
  markAllRead: () => void
  markRead: (id: string) => void
  addPendingReceipt: (receipt: PendingReceipt) => void
  completeInspection: (receiptId: string, results: InspectionResult[]) => void
  toast: (t: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
  issueResetToken: (email: string) => string
  consumeResetToken: () => void
  requests: ReplenishmentRequest[]
  addRequest: (r: Omit<ReplenishmentRequest, 'id' | 'status' | 'submittedAt'>) => ReplenishmentRequest
  putawayStored: Record<string, string> | null
  setPutawayStored: (locations: Record<string, string>) => void
  clearAwaitingStorage: () => void
  rawMaterials: RawMaterial[]
  saveRawMaterial: (m: RawMaterial, originalCode?: string) => void
  products: FinalProduct[]
  saveProduct: (p: FinalProduct, originalCode?: string) => void
  /** Live on-hand quantity for any raw material or final product code. */
  qtyOf: (code: string) => number
  adjustStock: (deltas: Record<string, number>) => void
  orders: Order[]
  saveOrder: (o: Order) => void
  orderUnavailable: boolean
  setOrderUnavailable: (unavailable: boolean) => void
  submitIncomingOrder: (draft: IncomingOrder) => OrderFeedback
  decideOrderShortage: (orderId: string, decision: ShortageDecision) => void
  csRequests: CsRequest[]
  addCsRequest: (r: Omit<CsRequest, 'id'>) => CsRequest
  updateCsRequest: (id: string, patch: Partial<CsRequest>) => void
  stocktake: Stocktake
  setStocktake: (s: Stocktake) => void
}

const Ctx = createContext<Store | null>(null)

function loadUsers(): User[] {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as User[]
      const migrated = saved.map((user) => ({ ...user, role: user.role === ('System Admin' as Role) ? 'System Administrator' : user.role }) as User)
      return [...migrated, ...SEED_USERS.filter((seed) => !migrated.some((user) => user.role === seed.role))]
    }
  } catch {}
  return SEED_USERS
}

function loadOperations(): OperationsSnapshot | null {
  try {
    const raw = sessionStorage.getItem(OPS_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return null
}

function migrateBomHistory(products: FinalProduct[]) {
  return products.map((product) => {
    if (product.source !== 'Manufactured' || product.bomVersions) return product
    const seed = SEED_PRODUCTS.find((candidate) => candidate.code === product.code)
    if (seed?.bomVersions?.length) {
      const lineValues = (lines: FinalProduct['bom']) => (lines ?? []).map((line) => [line.code, line.qty])
      const matchesSeed = JSON.stringify(lineValues(product.bom)) === JSON.stringify(lineValues(seed.bom))
      if (!matchesSeed) {
        const version = Math.max(...seed.bomVersions.map((entry) => entry.version)) + 1
        return {
          ...product,
          bomRev: version,
          bomStatus: bomStatusOf(product),
          bomVersions: [
            ...seed.bomVersions,
            {
              version,
              status: bomStatusOf(product),
              lines: (product.bom ?? []).map((line) => ({ ...line })),
              action: product.bom?.length ? 'Updated' as const : 'Draft Saved' as const,
              user: 'Warehouse Manager',
              savedAt: '2026-10-28T08:00:00',
              changes: ['Existing prototype BOM preserved during version-history migration.'],
            },
          ],
        }
      }
      return {
        ...product,
        bom: seed.bom,
        bomRev: seed.bomRev,
        bomStatus: seed.bomStatus,
        bomVersions: seed.bomVersions,
      }
    }
    return { ...product, bomStatus: bomStatusOf(product), bomVersions: bomVersionsOf(product) }
  })
}

function migrateRawTracking(materials: RawMaterial[]) {
  return materials.map((material) => {
    const seed = SEED_RAW.find((candidate) => candidate.code === material.code)
    return {
      ...material,
      trackingMode: material.trackingMode ?? seed?.trackingMode,
      shadeLotRequired: material.shadeLotRequired ?? seed?.shadeLotRequired,
      shelfLifeRequired: material.shelfLifeRequired ?? seed?.shelfLifeRequired,
    }
  })
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [operations] = useState(loadOperations)
  const [users, setUsers] = useState<User[]>(loadUsers)
  const [session, setSession] = useState<Session | null>(null)
  const [notifications, setNotifications] = useState(operations?.notifications ?? SEED_NOTIFICATIONS)
  const [movements, setMovements] = useState<Movement[]>(operations?.movements ?? MOVEMENTS)
  const [pendingReceipts, setPendingReceipts] = useState<PendingReceipt[]>(operations?.pendingReceipts ?? [])
  const [awaitingStorage, setAwaitingStorage] = useState<AwaitingStorage[]>(
    operations?.awaitingStorage ?? [
      { code: 'ING-1001', name: 'Nylon Spandex Fabric', type: 'Raw Material', unit: 'm', received: 100, batch: 'ROLL-26-88A', shade: 'SHADE-NVY-04', receipt: 'REC-2026-0087', conditions: 'Dry & Cool, Horizontal Rack', qty: 95 },
      { code: 'ING-1002', name: 'Chlorine-Resistant Elastic Band', type: 'Raw Material', unit: 'rolls', received: 36, batch: 'LOT-EL-402', shade: 'SHADE-BLK-01', receipt: 'REC-2026-0087', conditions: 'Away from UV / Heat', qty: 36 },
      { code: 'PRD-2001', name: 'RMO Thermal Ski Jacket', type: 'Final Product', unit: 'pcs', received: 50, batch: 'BATCH-2026-089', receipt: 'REC-2026-0093', conditions: 'Garment Rail / Dry Zone', qty: 48 },
    ],
  )
  const [toasts, setToasts] = useState<Toast[]>([])
  const [resetToken, setResetToken] = useState<ResetToken | null>(null)
  const [requests, setRequests] = useState(() => restoreRequests(operations?.requests))
  const [putawayStored, setPutawayStored] = useState<Record<string, string> | null>(operations?.putawayStored ?? null)
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>(() => migrateRawTracking(operations?.rawMaterials ?? SEED_RAW))
  const [products, setProducts] = useState<FinalProduct[]>(() => migrateBomHistory(operations?.products ?? SEED_PRODUCTS))
  const [orders, setOrders] = useState<Order[]>(operations?.orders ?? SEED_ORDERS)
  const [orderUnavailable, setOrderUnavailable] = useState(false)
  const [csRequests, setCsRequests] = useState<CsRequest[]>(operations?.csRequests ?? SEED_CS)
  const [stocktake, setStocktake] = useState<Stocktake>(operations?.stocktake ?? SEED_STOCKTAKE)

  useEffect(() => {
    localStorage.setItem(USERS_KEY, JSON.stringify(users))
  }, [users])

  useEffect(() => {
    localStorage.removeItem(SESSION_KEY)
    sessionStorage.removeItem(SESSION_KEY)
    if (session) (session.persistent ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session))
  }, [session])

  useEffect(() => {
    sessionStorage.setItem(
      OPS_KEY,
      JSON.stringify({ notifications, movements, pendingReceipts, awaitingStorage, putawayStored, rawMaterials, products, orders, csRequests, stocktake, requests } satisfies OperationsSnapshot),
    )
  }, [notifications, movements, pendingReceipts, awaitingStorage, putawayStored, rawMaterials, products, orders, csRequests, stocktake, requests])

  const currentUser = useMemo(() => users.find((u) => u.id === session?.userId) ?? null, [users, session])
  const activeRole = currentUser ? (session?.role ?? currentUser.role) : null

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random()
    setToasts((ts) => [...ts, { ...t, id }])
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 4200)
  }, [])

  const value: Store = {
    users,
    currentUser,
    activeRole,
    notifications,
    movements,
    pendingReceipts,
    awaitingStorage,
    toasts,
    resetToken,
    signIn: (userId, persistent) => {
      const u = users.find((x) => x.id === userId)
      if (!u) return
      setUsers((us) => us.map((x) => (x.id === userId ? { ...x, lastLogin: new Date().toISOString() } : x)))
      setSession({ userId, role: u.role, persistent })
    },
    signOut: () => setSession(null),
    switchRole: (role) => setSession((s) => (s ? { ...s, role } : s)),
    createUser: (u) => {
      const user: User = { ...u, id: 'u' + Date.now(), status: 'Active', lastLogin: null, createdAt: new Date().toISOString() }
      setUsers((us) => [user, ...us])
      return user
    },
    updateUser: (id, patch) => setUsers((us) => us.map((x) => (x.id === id ? { ...x, ...patch } : x))),
    markAllRead: () => setNotifications((ns) => ns.map((n) => ({ ...n, unread: false }))),
    markRead: (id) => setNotifications((ns) => ns.map((n) => (n.id === id ? { ...n, unread: false } : n))),
    addPendingReceipt: (receipt) => {
      setPendingReceipts((list) => [receipt, ...list.filter((item) => item.id !== receipt.id)])
      const tracked = receipt.lines.flatMap((line) =>
        (line.trackingRecords ?? [])
          .filter((record) => record.expiryStatus === 'Near-Expiry' || record.expiryStatus === 'Expired')
          .map((record) => ({ line, record })),
      )
      if (tracked.length) {
        const expired = tracked.filter(({ record }) => record.expiryStatus === 'Expired').length
        const near = tracked.length - expired
        const body = `${receipt.id}: ${near} Near-Expiry and ${expired} Expired tracking record${tracked.length === 1 ? '' : 's'}. FEFO applies to Near-Expiry stock; Expired quantities require quarantine and cannot be issued to production.`
        const tone = expired ? 'error' as const : 'warning' as const
        setNotifications((list) => [
          { id: `expiry-worker-${receipt.id}`, title: 'Warehouse Worker · expiry action required', body, time: 'Just now', unread: true, tone },
          { id: `expiry-manager-${receipt.id}`, title: 'Warehouse Manager · expiry monitoring alert', body, time: 'Just now', unread: true, tone },
          ...list.filter((item) => item.id !== `expiry-worker-${receipt.id}` && item.id !== `expiry-manager-${receipt.id}`),
        ])
      }
    },
    completeInspection: (receiptId, results) => {
      const receipt = pendingReceipts.find((item) => item.id === receiptId)
      if (!receipt) return
      const accepted = Object.fromEntries(results.map((result) => [result.code, result.accepted]))
      setRawMaterials((list) => list.map((item) => (accepted[item.code] ? { ...item, qty: item.qty + accepted[item.code] } : item)))
      setProducts((list) => list.map((item) => (accepted[item.code] ? { ...item, qty: item.qty + accepted[item.code] } : item)))
      const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      const addedMovements = receipt.lines
        .filter((line) => accepted[line.code] > 0)
        .map<Movement>((line) => ({
          date: '2026-10-28',
          time,
          code: line.code,
          name: line.name,
          type: line.type,
          qty: `+${accepted[line.code]} ${line.unit}`,
          source: `Accepted receipt (${receipt.source} ${receipt.sourceRef} · ${receipt.id} · ${line.batch})`,
          short: `Received (${receipt.source})`,
          user: currentUser?.name ?? 'Warehouse Worker',
        }))
      setMovements((list) => [...list, ...addedMovements])
      const acceptedForStorage = receipt.lines
        .filter((line) => accepted[line.code] > 0)
        .map<AwaitingStorage>((line) => ({
          ...line,
          receipt: receipt.id,
          qty: accepted[line.code],
          conditions:
            line.type === 'Raw Material'
              ? rawMaterials.find((item) => item.code === line.code)?.storage ?? 'Dry & Cool'
              : 'Garment Rail / Dry Zone',
        }))
      setAwaitingStorage((list) => [
        ...(putawayStored ? [] : list).filter((item) => !acceptedForStorage.some((next) => next.code === item.code)),
        ...acceptedForStorage,
      ])
      setPutawayStored(null)
      const rejected = results.reduce((sum, result) => sum + result.damaged + result.incorrect, 0)
      setNotifications((list) => [
        {
          id: `inspection-${receipt.id}`,
          title: `Inspection completed: ${receipt.id}`,
          body: rejected
            ? `${rejected} item${rejected === 1 ? '' : 's'} quarantined; accepted quantities are awaiting storage.`
            : 'All received quantities were accepted and are awaiting storage.',
          time: 'Just now',
          unread: true,
          tone: rejected ? 'warning' : 'success',
        },
        ...list.filter((item) => item.id !== `inspection-${receipt.id}`),
      ])
      setPendingReceipts((list) => list.filter((item) => item.id !== receiptId))
    },
    toast,
    dismissToast: (id) => setToasts((ts) => ts.filter((x) => x.id !== id)),
    issueResetToken: (email) => {
      const token = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10)
      setResetToken({ token, email, used: false })
      return token
    },
    consumeResetToken: () => setResetToken((t) => (t ? { ...t, used: true } : t)),
    requests,
    addRequest: (r) => {
      // Keep retired test references from being reused after cleanup.
      const sequence = requests.reduce((max, request) => Math.max(max, Number(request.id.split('-').at(-1)) || 0), 33) + 1
      const req: ReplenishmentRequest = { ...r, id: `RR-2026-${String(sequence).padStart(3, '0')}`, status: 'Pending Review', submittedAt: new Date().toISOString() }
      setRequests((rs) => [req, ...rs])
      return req
    },
    putawayStored,
    setPutawayStored,
    clearAwaitingStorage: () => setAwaitingStorage([]),
    rawMaterials,
    saveRawMaterial: (m, originalCode) =>
      setRawMaterials((list) => (originalCode && list.some((x) => x.code === originalCode) ? list.map((x) => (x.code === originalCode ? m : x)) : [...list, m])),
    products,
    saveProduct: (p, originalCode) =>
      setProducts((list) => (originalCode && list.some((x) => x.code === originalCode) ? list.map((x) => (x.code === originalCode ? p : x)) : [...list, p])),
    qtyOf: (code) => rawMaterials.find((m) => m.code === code)?.qty ?? products.find((p) => p.code === code)?.qty ?? 0,
    adjustStock: (deltas) => {
      setRawMaterials((list) => list.map((m) => (deltas[m.code] ? { ...m, qty: m.qty + deltas[m.code] } : m)))
      setProducts((list) => list.map((p) => (deltas[p.code] ? { ...p, qty: p.qty + deltas[p.code] } : p)))
    },
    orders,
    orderUnavailable,
    setOrderUnavailable,
    saveOrder: (o) => setOrders((list) => (list.some((x) => x.id === o.id) ? list.map((x) => (x.id === o.id ? o : x)) : [o, ...list])),
    submitIncomingOrder: (draft) => {
      if (orderUnavailable) return { variant: 'error', title: 'Order system unavailable', message: 'Processing is paused. Try again when the system is available.' }
      const existing = draft.replacementRef && orders.find((order) => order.replacementRef === draft.replacementRef)
      if (existing) return { variant: 'warning', title: 'Duplicate replacement blocked', message: `${draft.replacementRef} already belongs to ${existing.id} · ${existing.status}. No new order was created.` }
      const checked = draft.lines.map((line) => ({ ...line, product: products.find((product) => product.code === line.code && !product.archived) }))
      const invalid = checked.find((line) => !line.product)
      if (invalid) return { variant: 'error', title: 'Non-Final Product rejected', message: `${invalid.code}${rawMaterials.some((material) => material.code === invalid.code) ? ' is a Raw Material' : ' is not an active Final Product'}. Orders accept Final Products only. Nothing was submitted.` }
      if (!checked.length || checked.some(({ ordered }) => !Number.isSafeInteger(ordered) || ordered <= 0)) {
        return { variant: 'error', title: 'Invalid order lines', message: 'Provide at least one Final Product with a positive whole quantity.' }
      }
      const short = checked.find((line) => line.ordered > line.product!.qty)
      const time = `Today ${nowTime()}`
      if (short) {
        const detail = `${short.code} · ${short.product!.name}: ${short.ordered} requested, ${short.product!.qty} available.`
        if (!draft.replacementRef) return { variant: 'warning', title: 'Sales order blocked: insufficient stock', message: `${detail} Reduce the quantity or remove the line before submission.` }
        const referral: Notification = { id: `order-referral-${draft.replacementRef}`, title: 'Replacement shortage referred', body: `${draft.replacementRef} · ${detail} Review the replacement with the customer. No order was queued.`, time, tone: 'warning', unread: true }
        setNotifications((list) => [referral, ...list.filter((entry) => entry.id !== referral.id)])
        return { variant: 'warning', title: referral.title, message: `${detail} ${draft.replacementRef} was logged and referred to Customer Service. No order was queued.` }
      }
      const sequence = Math.max(731, ...orders.map((order) => Number(order.id.split('-').at(-1)) || 0)) + 1
      const order: Order = {
        ...draft,
        id: `ORD-2026-${String(sequence).padStart(4, '0')}`,
        submittedAt: time,
        status: 'Submitted',
        integrated: true,
        lines: checked.map(({ code, ordered, product }) => ({ code, ordered, name: product!.name, location: product!.location })),
      }
      setOrders((list) => list.some((entry) => entry.id === order.id || (order.replacementRef && entry.replacementRef === order.replacementRef)) ? list : [order, ...list])
      return { variant: 'success', title: `${order.id} submitted`, message: 'A new order alert is available to the Warehouse Worker.' }
    },
    decideOrderShortage: (orderId, decision) => {
      if (orderUnavailable) return
      setOrders((list) => list.map((order) => {
        if (order.id !== orderId || activeRole !== orderContact(order) || order.status !== 'Partially picked' || !order.shortage || order.shortage.decision) return order
        if (decision === 'partial' && !order.lines.some((line) => (line.picked ?? 0) > 0)) return order
        return { ...order, status: decision === 'cancel' ? 'Cancelled' : order.status, shortage: { ...order.shortage, decision } }
      }))
    },
    csRequests,
    addCsRequest: (r) => {
      const max = Math.max(...csRequests.map((x) => Number(x.id.slice(-3))))
      const req = { ...r, id: `REQ-CS-2026-${String(max + 1).padStart(3, '0')}` }
      setCsRequests((list) => [req, ...list])
      return req
    },
    updateCsRequest: (id, patch) => setCsRequests((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x))),
    stocktake,
    setStocktake,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside provider')
  return s
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

export function formatLastLogin(iso: string | null) {
  if (!iso) return 'Never'
  const d = new Date(iso)
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
