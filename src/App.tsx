import { useEffect } from 'react'
import { AppShell } from './components/Shell'
import { Toaster } from './components/ui'
import { canAccess, defaultRouteFor, moduleFor } from './lib/roles'
import { navigate, useRoute } from './lib/router'
import { StoreProvider, useStore } from './lib/store'
import { DesignSystem } from './screens/DesignSystem'
import { ForgotPassword, ResetPassword } from './screens/ForgotPassword'
import { Login } from './screens/Login'
import { ManageUsers } from './screens/ManageUsers'
import { NotFound, Unauthorized, Workspace } from './screens/Workspace'
import { ManagerHome, WorkerHome } from './screens/Home'
import { Alerts } from './screens/Alerts'
import { PutAway } from './screens/PutAway'
import { CheckStock } from './screens/CheckStock'
import { Replenishment } from './screens/Replenishment'
import { Reports } from './screens/Reports'
import { ReceiveRaw } from './screens/ReceiveRaw'
import { ReceiveFinal } from './screens/ReceiveFinal'
import { InspectItems } from './screens/InspectItems'
import { FinalCatalog, RawCatalog } from './screens/Catalog'
import { ManageItems } from './screens/ManageItems'
import { Issue } from './screens/Issue'
import { Returns } from './screens/Returns'
import { NewOrder } from './screens/NewOrder'
import { Fulfillment } from './screens/Fulfillment'
import { Stocktaking } from './screens/Stocktaking'
import { CustomerServiceHome, FinanceHome } from './screens/RoleWorkspaces'

const PUBLIC = ['/login', '/forgot', '/reset']

function Router() {
  const route = useRoute()
  const { currentUser, activeRole } = useStore()
  const { path } = route
  const isPublic = PUBLIC.includes(path)

  useEffect(() => {
    // Explicit logout/timeout handlers set the hash before state settles; respect it.
    const live = window.location.hash.replace(/^#/, '').split('?')[0]
    const home = activeRole ? defaultRouteFor(activeRole) : '/workspace'
    if (!currentUser && !isPublic && !PUBLIC.includes(live)) navigate(`/login?next=${encodeURIComponent(path)}`, { replace: true })
    else if (currentUser && path === '/login') navigate(home, { replace: true })
    else if (path === '/' || path === '') navigate(currentUser ? home : '/login', { replace: true })
    else if (currentUser && activeRole && path === '/workspace' && !canAccess(activeRole, '/workspace')) navigate(home, { replace: true })
  }, [currentUser, activeRole, isPublic, path])

  if (isPublic) {
    if (path === '/forgot') return <ForgotPassword key={route.query.toString()} />
    if (path === '/reset') return <ResetPassword key={route.query.toString()} route={route} />
    return currentUser ? null : <Login key={route.query.toString()} route={route} />
  }
  if (!currentUser || !activeRole) return null

  const mod = moduleFor(path)
  let page
  if (!mod) page = <NotFound />
  else if (!canAccess(activeRole, path)) page = <Unauthorized path={path} />
  else if (path === '/workspace') page = activeRole === 'Warehouse Worker' ? <WorkerHome /> : activeRole === 'Warehouse Manager' ? <ManagerHome /> : activeRole === 'Finance Officer' ? <FinanceHome section={route.query.get('section')} /> : activeRole === 'Customer Service Agent' ? <CustomerServiceHome /> : <Workspace />
  else if (path === '/alerts') page = <Alerts route={route} />
  else if (path === '/putaway') page = <PutAway />
  else if (path === '/inventory') page = <CheckStock key={route.query.toString()} route={route} />
  else if (path === '/replenishment') page = <Replenishment key={route.query.toString()} route={route} />
  else if (path === '/reports') page = <Reports />
  else if (path === '/receiving') page = <ReceiveRaw key={route.query.toString()} route={route} />
  else if (path === '/receiving-final') page = <ReceiveFinal />
  else if (path === '/inspection') page = <InspectItems />
  else if (path === '/catalog/raw') page = <RawCatalog key={route.query.toString()} route={route} />
  else if (path === '/catalog/items') page = <ManageItems key={route.query.toString()} route={route} />
  else if (path === '/issue') page = <Issue />
  else if (path === '/returns') page = <Returns key={route.query.toString()} route={route} />
  else if (path === '/orders') page = <NewOrder />
  else if (path === '/picking') page = <Fulfillment key={route.query.toString()} route={route} />
  else if (path === '/stocktaking') page = <Stocktaking key={route.query.toString()} route={route} />
  else if (path === '/catalog/final') page = <FinalCatalog key={route.query.toString()} route={route} />
  else if (path === '/admin/users') page = <ManageUsers />
  else if (path === '/admin/design-system') page = <DesignSystem />
  else page = <NotFound />

  return <AppShell path={path}>{page}</AppShell>
}

export default function App() {
  return (
    <StoreProvider>
      <Router />
      <Toaster />
    </StoreProvider>
  )
}
