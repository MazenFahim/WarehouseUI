import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Copy, KeyRound, Mail, PencilLine, Search, ShieldCheck, UserCheck, UserPlus, UserRound, UserX, Wand2, Check } from 'lucide-react'
import {
  AlertBanner,
  Avatar,
  Button,
  Card,
  CardHeader,
  Dialog,
  Field,
  PageHeader,
  PasswordChecklist,
  PasswordInput,
  Select,
  StatusChip,
  TextInput,
  cx,
  ICON,
  type AlertVariant,
} from '../components/ui'
import { ROLES, ROLE_SUMMARY, modulesFor, type Role } from '../lib/roles'
import { CORPORATE_RE, PASSWORD_RULES, generateTempPassword } from '../lib/password'
import { formatLastLogin, useStore, type User } from '../lib/store'

type Errors = Partial<Record<'name' | 'email' | 'password' | 'role', string>>
type Banner = { variant: AlertVariant; title: string; message: string } | null

function RolePermissions({ role, compact }: { role: Role | ''; compact?: boolean }) {
  if (!role)
    return (
      <div className="h-full grid place-items-center rounded-lg border border-dashed border-line bg-subtle/60 p-6 text-center">
        <div>
          <ShieldCheck size={20} strokeWidth={1.75} className="mx-auto text-muted" />
          <p className="mt-2 text-sm text-muted">Select a role to preview the modules it unlocks.</p>
        </div>
      </div>
    )
  const mods = modulesFor(role)
  const groups = mods.reduce<Record<string, typeof mods>>((acc, m) => {
    const k = m.section || 'General'
    ;(acc[k] ??= []).push(m)
    return acc
  }, {})
  return (
    <div className={cx('rounded-lg border border-brand/25 bg-brand-selected/45', compact ? 'p-3.5' : 'p-4')}>
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
        <ShieldCheck size={14} strokeWidth={1.75} /> Allowed modules · {mods.length}
      </p>
      <p className="mt-1.5 text-[13px] text-ink/80 leading-snug">{ROLE_SUMMARY[role]}</p>
      <div className="mt-3 space-y-2.5">
        {Object.entries(groups).map(([g, items]) => (
          <div key={g}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted mb-1">{g}</p>
            <ul className="flex flex-wrap gap-1.5">
              {items.map((m) => {
                const I = m.icon
                return (
                  <li key={m.path} className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-white border border-thead text-xs font-semibold text-ink">
                    <I size={13} strokeWidth={1.75} className="text-brand" />
                    {m.label}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

export function ManageUsers() {
  const { users, currentUser, createUser, updateUser, toast } = useStore()

  // ---- Create form
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role | ''>('')
  const [errors, setErrors] = useState<Errors>({})
  const [banner, setBanner] = useState<Banner>(null)
  const [creating, setCreating] = useState(false)
  const [highlight, setHighlight] = useState<string | null>(null)
  const formRef = useRef<HTMLDivElement>(null)

  const validate = (v: { name: string; email: string; password: string; role: Role | '' }) => {
    const e: Errors = {}
    let b: Banner = null
    if (!v.name.trim()) e.name = 'Full name is required.'
    else if (v.name.trim().split(/\s+/).length < 2) e.name = 'Enter first and last name.'
    const dup = users.find((u) => u.email.toLowerCase() === v.email.trim().toLowerCase())
    if (!v.email.trim()) e.email = 'Corporate email address is required.'
    else if (!CORPORATE_RE.test(v.email.trim())) e.email = 'Use a corporate address in the format name@rmo.eg.'
    else if (dup) e.email = 'This email address is already in use.'
    const missingRules = PASSWORD_RULES.filter((r) => !r.test(v.password))
    if (!v.password) e.password = 'A temporary password is required.'
    else if (missingRules.length) e.password = 'Temporary password is too weak.'
    if (!v.role) e.role = 'Select a role to assign.'

    const missing = (['name', 'email', 'password', 'role'] as const).filter((k) => (k === 'name' ? !v.name.trim() : k === 'email' ? !v.email.trim() : k === 'password' ? !v.password : !v.role))
    if (dup && CORPORATE_RE.test(v.email.trim())) {
      b = {
        variant: 'error',
        title: 'Duplicate email address',
        message: `${dup.email} is already assigned to ${dup.status === 'Active' ? 'an active' : 'a suspended'} account (${dup.name} · ${dup.role}). Each email can belong to only one user.`,
      }
    } else if (missing.length) {
      b = { variant: 'error', title: `${missing.length} required field${missing.length > 1 ? 's' : ''} missing`, message: 'Complete all fields marked with an asterisk before creating the account.' }
    } else if (Object.keys(e).length === 1 && e.password) {
      b = { variant: 'warning', title: 'Weak temporary password', message: `Add ${missingRules.map((r) => r.label.toLowerCase()).join(', ')}. Users must change this password on first sign-in.` }
    } else if (Object.keys(e).length) {
      b = { variant: 'error', title: 'Please correct the highlighted fields', message: 'Some values don’t meet the account provisioning rules.' }
    }
    return { e, b, dup }
  }

  const runValidation = (v: Parameters<typeof validate>[0]) => {
    const { e, b } = validate(v)
    setErrors(e)
    setBanner(b)
    return Object.keys(e).length === 0
  }

  const reset = () => {
    setName('')
    setEmail('')
    setPassword('')
    setRole('')
    setErrors({})
  }

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!runValidation({ name, email, password, role })) return
    setCreating(true)
    setTimeout(() => {
      const u = createUser({ name: name.trim(), email: email.trim().toLowerCase(), password, role: role as Role })
      setCreating(false)
      setHighlight(u.id)
      setBanner({ variant: 'success', title: 'User account created', message: `${u.name} (${u.role}) can now sign in with the temporary password and will be prompted to set a new one.` })
      toast({ tone: 'success', title: 'Account created', message: u.email })
      reset()
    }, 450)
  }

  const preview = (kind: 'duplicate' | 'weak' | 'missing') => {
    const v =
      kind === 'duplicate'
        ? { name: 'Omar Mohamed', email: 'omar.mohamed@rmo.eg', password: 'Welcome#2025', role: 'Warehouse Worker' as Role }
        : kind === 'weak'
          ? { name: 'Laila Mostafa', email: 'laila.mostafa@rmo.eg', password: 'laila123', role: 'Sales Representative' as Role }
          : { name: '', email: '', password: '', role: '' as const }
    setName(v.name)
    setEmail(v.email)
    setPassword(v.password)
    setRole(v.role)
    runValidation(v)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const clearErr = (k: keyof Errors) => setErrors((e) => ({ ...e, [k]: undefined }))

  // ---- Table
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Suspended'>('all')
  const rows = useMemo(
    () =>
      users.filter(
        (u) =>
          (roleFilter === 'all' || u.role === roleFilter) &&
          (statusFilter === 'all' || u.status === statusFilter) &&
          (!query || (u.name + ' ' + u.email).toLowerCase().includes(query.toLowerCase())),
      ),
    [users, roleFilter, statusFilter, query],
  )

  // ---- Dialogs
  const [editing, setEditing] = useState<User | null>(null)
  const [editRole, setEditRole] = useState<Role>('Warehouse Worker')
  const [suspending, setSuspending] = useState<User | null>(null)
  const [resetting, setResetting] = useState<User | null>(null)
  const [issued, setIssued] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const activeCount = users.filter((u) => u.status === 'Active').length

  return (
    <>
      <PageHeader
        eyebrow="Administration · S-21"
        title="Manage User Accounts"
        description="Provision corporate accounts and assign roles. Users cannot self-register; every account originates here."
        actions={
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted">
              <span className="font-heading font-semibold text-ink text-lg mr-1">{activeCount}</span>active
            </span>
            <span className="text-muted">
              <span className="font-heading font-semibold text-ink text-lg mr-1">{users.length - activeCount}</span>suspended
            </span>
          </div>
        }
      />

      {/* -------- Create form -------- */}
      <div ref={formRef} className="scroll-mt-24">
        <Card>
          <CardHeader
            title="Create New User Account"
            description="The user will be asked to replace the temporary password at first sign-in."
            actions={
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <Button type="button" size="sm" variant="secondary" onClick={() => preview('duplicate')}>
                  Fill sample invalid data
                </Button>
                {(
                  [
                    ['duplicate', 'Duplicate email'],
                    ['weak', 'Weak password'],
                    ['missing', 'Missing fields'],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => preview(k)} className="text-xs font-semibold text-brand hover:underline underline-offset-4 cursor-pointer">
                    {l}
                  </button>
                ))}
              </div>
            }
          />
          <form onSubmit={submit} noValidate className="p-6">
            {banner && <AlertBanner className="mb-5" variant={banner.variant} title={banner.title} message={banner.message} onClose={() => setBanner(null)} />}
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Full Name" htmlFor="cu-name" required error={errors.name}>
                <TextInput id="cu-name" icon={UserRound} placeholder="e.g. Laila Mostafa" value={name} invalid={!!errors.name} onChange={(e) => (setName(e.target.value), clearErr('name'))} />
              </Field>
              <Field label="Corporate Email Address" htmlFor="cu-email" required error={errors.email}>
                <TextInput id="cu-email" type="email" icon={Mail} placeholder="name@rmo.eg" value={email} invalid={!!errors.email} onChange={(e) => (setEmail(e.target.value), clearErr('email'))} />
              </Field>
              <Field
                label="Temporary Password"
                htmlFor="cu-pw"
                required
                error={errors.password}
                aside={
                  <button
                    type="button"
                    onClick={() => {
                      setPassword(generateTempPassword())
                      clearErr('password')
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline underline-offset-4 cursor-pointer"
                  >
                    <Wand2 size={12} strokeWidth={1.75} /> Generate
                  </button>
                }
              >
                <PasswordInput id="cu-pw" icon={KeyRound} placeholder="Min. 8 characters" value={password} invalid={!!errors.password} onChange={(e) => (setPassword(e.target.value), clearErr('password'))} />
              </Field>
            </div>
            <div className="mt-3 grid md:grid-cols-3 gap-4">
              <PasswordChecklist value={password} className="md:col-start-3" />
            </div>

            <div className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
              <fieldset>
                <legend className="text-xs font-semibold text-ink mb-2">
                  Role Assignment<span className="text-err ml-0.5">*</span>
                </legend>
                <div role="radiogroup" className={cx('grid sm:grid-cols-2 gap-2 rounded-lg', errors.role && 'ring-2 ring-err/40 ring-offset-2')}>
                  {ROLES.map((r) => {
                    const on = role === r
                    return (
                      <label
                        key={r}
                        className={cx(
                          'relative flex items-center gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors',
                          on ? 'border-brand bg-brand-selected shadow-[inset_3px_0_0_#2A5D34]' : 'border-line bg-white hover:border-field hover:bg-subtle',
                        )}
                      >
                        <input
                          type="radio"
                          name="role"
                          value={r}
                          checked={on}
                          onChange={() => (setRole(r), clearErr('role'))}
                          className="peer appearance-none size-4 rounded-full border border-field bg-white checked:border-[5px] checked:border-brand shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand cursor-pointer"
                        />
                        <span className="min-w-0">
                          <span className={cx('block text-sm', on ? 'font-semibold text-brand-deep' : 'text-ink')}>{r}</span>
                          <span className="block text-[11px] text-muted">{modulesFor(r).length} modules</span>
                        </span>
                      </label>
                    )
                  })}
                </div>
                {errors.role && <p className="mt-2 text-xs font-semibold text-err">{errors.role}</p>}
              </fieldset>
              <div>
                <p className="text-xs font-semibold text-ink mb-2">Role permission preview</p>
                <RolePermissions role={role} />
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-thead flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted">Account credentials are not emailed automatically. Share the temporary password through a secure channel.</p>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => (reset(), setBanner(null))}>
                  Clear
                </Button>
                <Button type="submit" icon={UserPlus} loading={creating}>
                  Create User
                </Button>
              </div>
            </div>
          </form>
        </Card>
      </div>

      {/* -------- Accounts table -------- */}
      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Registered Accounts" description={`${rows.length} of ${users.length} accounts shown`} />
        <div className="flex flex-wrap gap-3 px-6 py-4 border-b border-thead bg-subtle/50">
          <div className="flex-1 min-w-[220px]">
            <TextInput icon={Search} placeholder="Search by name or email" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search accounts" />
          </div>
          <div className="w-[210px]">
            <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as Role | 'all')} aria-label="Filter by role">
              <option value="all">All roles</option>
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </div>
          <div className="w-[160px]">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="Filter by status">
              <option value="all">All statuses</option>
              <option>Active</option>
              <option>Suspended</option>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-thead text-left text-[13px] font-semibold text-ink border-b border-[#C6C7C2]">
                <th className="h-10 px-6 font-semibold">User Name</th>
                <th className="h-10 px-4 font-semibold">Email</th>
                <th className="h-10 px-4 font-semibold">Assigned Role</th>
                <th className="h-10 px-4 font-semibold">Account Status</th>
                <th className="h-10 px-4 font-semibold">Last Login</th>
                <th className="h-10 px-6 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const self = u.id === currentUser?.id
                return (
                  <tr key={u.id} className={cx('transition-colors border-b border-[#E1E3DE]', highlight === u.id ? 'bg-brand-selected' : 'hover:bg-subtle/70', u.status === 'Suspended' && 'text-muted')}>
                    <td className="h-11 px-6 py-2">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name} className={cx('size-8 text-xs', u.status === 'Suspended' && 'opacity-50')} />
                        <span className="font-semibold text-ink whitespace-nowrap">
                          {u.name}
                          {self && <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wider text-brand">You</span>}
                          {highlight === u.id && <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wider text-ok">New</span>}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{u.email}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{u.role}</td>
                    <td className="px-4 py-3">
                      <StatusChip status={u.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-muted">{formatLastLogin(u.lastLogin)}</td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end gap-1">
                        <RowAction
                          icon={PencilLine}
                          label="Edit Role"
                          onClick={() => {
                            setEditing(u)
                            setEditRole(u.role)
                          }}
                        />
                        {u.status === 'Active' ? (
                          <RowAction icon={UserX} label="Suspend" danger disabled={self} title={self ? 'You cannot suspend your own account' : undefined} onClick={() => setSuspending(u)} />
                        ) : (
                          <RowAction icon={UserCheck} label="Reactivate" onClick={() => setSuspending(u)} />
                        )}
                        <RowAction
                          icon={KeyRound}
                          label="Reset Password"
                          onClick={() => {
                            setResetting(u)
                            setIssued(null)
                            setCopied(false)
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-muted">
                    No accounts match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* -------- Edit role -------- */}
      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        icon={PencilLine}
        title="Edit role assignment"
        description={editing && <>Change the role for <span className="font-semibold text-ink">{editing.name}</span>. Access updates at their next page load.</>}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              disabled={!editing || editRole === editing.role}
              onClick={() => {
                if (!editing) return
                updateUser(editing.id, { role: editRole })
                toast({ tone: 'success', title: 'Role updated', message: `${editing.name} is now ${editRole}.` })
                setEditing(null)
              }}
            >
              Save Role
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Assigned role" htmlFor="edit-role">
            <Select id="edit-role" value={editRole} onChange={(e) => setEditRole(e.target.value as Role)}>
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <RolePermissions role={editRole} compact />
        </div>
      </Dialog>

      {/* -------- Suspend / reactivate -------- */}
      <Dialog
        open={!!suspending}
        onClose={() => setSuspending(null)}
        icon={suspending?.status === 'Active' ? UserX : UserCheck}
        tone={suspending?.status === 'Active' ? 'danger' : 'default'}
        title={suspending?.status === 'Active' ? 'Suspend this account?' : 'Reactivate this account?'}
        description={
          suspending &&
          (suspending.status === 'Active' ? (
            <>
              <span className="font-semibold text-ink">{suspending.name}</span> ({suspending.email}) will be signed out immediately and blocked from signing in. Their history and records are retained.
            </>
          ) : (
            <>
              <span className="font-semibold text-ink">{suspending.name}</span> will regain access as <span className="font-semibold text-ink">{suspending.role}</span>.
            </>
          ))
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setSuspending(null)}>
              Cancel
            </Button>
            {suspending?.status === 'Active' ? (
              <Button
                variant="danger"
                onClick={() => {
                  updateUser(suspending.id, { status: 'Suspended' })
                  toast({ tone: 'success', title: 'Account suspended', message: suspending.email })
                  setSuspending(null)
                }}
              >
                Suspend Account
              </Button>
            ) : (
              <Button
                onClick={() => {
                  if (!suspending) return
                  updateUser(suspending.id, { status: 'Active' })
                  toast({ tone: 'success', title: 'Account reactivated', message: suspending.email })
                  setSuspending(null)
                }}
              >
                Reactivate Account
              </Button>
            )}
          </>
        }
      />

      {/* -------- Reset password -------- */}
      <Dialog
        open={!!resetting}
        onClose={() => setResetting(null)}
        icon={KeyRound}
        title={issued ? 'Temporary password issued' : 'Reset password?'}
        description={
          resetting &&
          (issued ? (
            <>Share this one-time password with {resetting.name} through a secure channel. They must change it at next sign-in.</>
          ) : (
            <>
              A new temporary password will replace the current one for <span className="font-semibold text-ink">{resetting.email}</span>. Any active sessions will be ended.
            </>
          ))
        }
        footer={
          issued ? (
            <Button onClick={() => setResetting(null)}>Done</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setResetting(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!resetting) return
                  const p = generateTempPassword()
                  updateUser(resetting.id, { password: p })
                  setIssued(p)
                }}
              >
                Reset Password
              </Button>
            </>
          )
        }
      >
        {issued && (
          <div className="flex items-center gap-2 rounded-lg border border-field bg-subtle pl-4 pr-1.5 h-11">
            <code className="flex-1 font-mono text-[15px] font-semibold text-ink tracking-wide">{issued}</code>
            <Button
              size="sm"
              variant="secondary"
              icon={copied ? Check : Copy}
              onClick={() => {
                navigator.clipboard?.writeText(issued).catch(() => {})
                setCopied(true)
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        )}
      </Dialog>
    </>
  )
}

function RowAction({
  icon: I,
  label,
  onClick,
  danger,
  disabled,
  title,
}: {
  icon: typeof PencilLine
  label: string
  onClick: () => void
  danger?: boolean
  disabled?: boolean
  title?: string
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      className={cx(
        'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
        danger ? 'text-err hover:bg-err-bg' : 'text-brand hover:bg-brand-selected',
      )}
    >
      <I {...ICON} size={15} />
      <span className="hidden xl:inline">{label}</span>
    </button>
  )
}
