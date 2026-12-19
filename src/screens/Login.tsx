import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Lock, Mail, ShieldAlert } from 'lucide-react'
import { AlertBanner, Button, Checkbox, Field, PasswordInput, TextInput, TextLink, cx, type AlertVariant } from '../components/ui'
import { ROLES, ROLE_SHORT, defaultRouteFor } from '../lib/roles'
import { DEMO_PASSWORD, useStore } from '../lib/store'
import { navigate, type Route } from '../lib/router'
import { AuthHeading, AuthLayout } from './AuthLayout'

type ErrorKind = 'fields' | 'invalid' | 'suspended' | 'expired'

const BANNERS: Record<ErrorKind, { variant: AlertVariant; title: string; message: string }> = {
  fields: { variant: 'error', title: 'Required fields missing', message: 'Please enter your corporate email address and password.' },
  invalid: { variant: 'error', title: 'Sign-in failed', message: 'Invalid email address or password. Please verify your credentials.' },
  suspended: { variant: 'error', title: 'Account deactivated', message: 'Your account has been deactivated. Please contact your System Administrator.' },
  expired: { variant: 'warning', title: 'Session expired', message: 'Your session has timed out due to inactivity. Please sign in again.' },
}

export function Login({ route }: { route: Route }) {
  const { users, signIn } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [keep, setKeep] = useState(true)
  const [error, setError] = useState<ErrorKind | null>(route.query.get('expired') ? 'expired' : null)
  const [fieldErr, setFieldErr] = useState<{ email?: string; password?: string }>({})
  const [notice, setNotice] = useState<string | null>(
    route.query.get('signedOut') ? 'You have been signed out securely.' : route.query.get('reset') ? 'Your password has been updated. Sign in with your new password.' : null,
  )
  const [attempts, setAttempts] = useState(0)
  const [loading, setLoading] = useState(false)
  const next = route.query.get('next')

  useEffect(() => {
    if (route.query.get('expired')) setError('expired')
  }, [route.query])

  const finish = (userId: string) => {
    const u = users.find((x) => x.id === userId)
    const home = u ? defaultRouteFor(u.role) : '/workspace'
    signIn(userId, keep)
    navigate(next && next !== '/login' && next !== '/workspace' ? next : home, { replace: true })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setNotice(null)
    const fe: typeof fieldErr = {}
    if (!email.trim()) fe.email = 'Corporate email address is required.'
    if (!password) fe.password = 'Password is required.'
    setFieldErr(fe)
    if (fe.email || fe.password) return setError('fields')
    setLoading(true)
    setTimeout(() => {
      setLoading(false)
      const u = users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
      if (!u || u.password !== password) {
        setAttempts((a) => a + 1)
        setFieldErr({ email: ' ', password: ' ' })
        return setError('invalid')
      }
      if (u.status === 'Suspended') return setError('suspended')
      finish(u.id)
    }, 550)
  }

  const preview = (k: ErrorKind) => {
    setNotice(null)
    setError(k)
    if (k === 'fields') {
      setEmail('')
      setPassword('')
      setFieldErr({ email: 'Corporate email address is required.', password: 'Password is required.' })
    } else if (k === 'invalid') {
      setEmail('mazen.ashraf@rmo.eg')
      setPassword('wrongpass')
      setFieldErr({ email: ' ', password: ' ' })
    } else if (k === 'suspended') {
      setEmail('fatma.abdullah@rmo.eg')
      setPassword(DEMO_PASSWORD)
      setFieldErr({})
    } else {
      setFieldErr({})
    }
  }

  const signInAs = (role: (typeof ROLES)[number]) => {
    const u = users.find((x) => x.role === role && x.status === 'Active')
    if (u) finish(u.id)
  }

  const banner = error ? BANNERS[error] : null
  const remaining = Math.max(0, 5 - attempts)
  const errorOrder: ErrorKind[] = ['invalid', 'suspended', 'expired', 'fields']
  const cycleInvalid = () => {
    const idx = error ? (errorOrder.indexOf(error) + 1) % errorOrder.length : 0
    preview(errorOrder[idx])
  }

  return (
    <AuthLayout>
      <div className="flex justify-center mb-5">
        <img src="/rmo-logo-color.png" alt="RMO Ridgeline Mountain Outfitters" className="h-14 w-auto object-contain" />
      </div>
      <div className="flex items-start justify-between gap-3">
        <AuthHeading eyebrow="Secure sign-in · S-00" title="Sign in to your workspace" />
        <button
          type="button"
          onClick={cycleInvalid}
          className="text-xs font-semibold text-brand hover:text-brand-deep hover:underline underline-offset-4 shrink-0 mt-1 cursor-pointer"
        >
          Fill sample invalid data
        </button>
      </div>
      {error && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3 text-xs">
          {(
            [
              ['invalid', 'Invalid credentials'],
              ['suspended', 'Suspended account'],
              ['expired', 'Session expired'],
              ['fields', 'Missing fields'],
            ] as [ErrorKind, string][]
          ).map(([k, l]) => (
            <button key={k} type="button" onClick={() => preview(k)} className={cx('font-semibold underline-offset-4 hover:underline cursor-pointer', error === k ? 'text-brand-deep underline' : 'text-muted hover:text-brand')}>
              {l}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3 mb-5 empty:hidden">
        {notice && <AlertBanner variant="success" title="Done" message={notice} onClose={() => setNotice(null)} />}
        {banner && (
          <AlertBanner
            variant={banner.variant}
            title={banner.title}
            message={
              error === 'invalid' && attempts > 0 ? (
                <>
                  {banner.message} <span className="font-semibold">{remaining} attempts remaining</span> before temporary lockout.
                </>
              ) : (
                banner.message
              )
            }
            onClose={() => setError(null)}
          />
        )}
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Email address" htmlFor="email" error={fieldErr.email?.trim() ? fieldErr.email : null}>
          <TextInput
            id="email"
            type="email"
            autoComplete="username"
            placeholder="name@rmo.eg"
            icon={Mail}
            value={email}
            invalid={!!fieldErr.email}
            onChange={(e) => {
              setEmail(e.target.value)
              setFieldErr((f) => ({ ...f, email: undefined }))
            }}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          error={fieldErr.password?.trim() ? fieldErr.password : null}
          aside={<TextLink onClick={() => navigate('/forgot')} className="text-xs">Forgot password?</TextLink>}
        >
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            icon={Lock}
            value={password}
            invalid={!!fieldErr.password}
            onChange={(e) => {
              setPassword(e.target.value)
              setFieldErr((f) => ({ ...f, password: undefined }))
            }}
          />
        </Field>
        <div className="flex items-center justify-between pt-0.5">
          <Checkbox label="Keep me signed in" checked={keep} onChange={setKeep} />
        </div>
        <Button type="submit" size="lg" className="w-full" loading={loading} iconRight={ArrowRight}>
          Sign In
        </Button>
      </form>

      <div className="mt-6 flex gap-3 rounded-lg bg-subtle border border-thead p-3.5">
        <ShieldAlert size={16} strokeWidth={1.75} className="text-brand shrink-0 mt-0.5" />
        <p className="text-xs text-muted leading-relaxed">
          <span className="font-semibold text-ink">Public registration is disabled.</span> User accounts and role assignments are provisioned exclusively by System Administrators.
        </p>
      </div>

      <div className="mt-4 pt-4 border-t border-thead">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold text-ink">Quick sign-in by role</span>
          <span className="text-[11px] text-muted">
            Default password: <code className="font-semibold text-ink">{DEMO_PASSWORD}</code>
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ROLES.map((r) => (
            <button key={r} type="button" onClick={() => signInAs(r)} className="h-6 px-2 rounded-md bg-tint border border-line text-[11px] font-semibold text-brand hover:border-brand-hover hover:bg-brand-selected cursor-pointer">
              {ROLE_SHORT[r]}
            </button>
          ))}
        </div>
      </div>
    </AuthLayout>
  )
}
