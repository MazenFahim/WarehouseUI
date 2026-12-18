import { useState, type FormEvent } from 'react'
import { ArrowLeft, KeyRound, Lock, Mail, MailCheck, RotateCcw } from 'lucide-react'
import { AlertBanner, Button, Field, PasswordChecklist, PasswordInput, TextInput, TextLink } from '../components/ui'
import { CORPORATE_RE, isStrong } from '../lib/password'
import { defaultRouteFor } from '../lib/roles'
import { useStore } from '../lib/store'
import { navigate, type Route } from '../lib/router'
import { AuthHeading, AuthLayout } from './AuthLayout'

export function ForgotPassword() {
  const { users, issueResetToken } = useStore()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<{ email: string; token: string | null } | null>(null)
  const [loading, setLoading] = useState(false)

  const send = (value = email) => {
    const v = value.trim()
    if (!v) return setError('Corporate email address is required.')
    if (!CORPORATE_RE.test(v)) return setError('Enter a valid corporate email address in the format name@rmo.eg.')
    setError(null)
    setLoading(true)
    setTimeout(() => {
      setLoading(false)
      const u = users.find((x) => x.email.toLowerCase() === v.toLowerCase())
      setSent({ email: v, token: u ? issueResetToken(u.email) : null })
    }, 500)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    send()
  }

  return (
    <AuthLayout>
      <div className="flex items-center justify-between gap-2 mb-6">
        <button onClick={() => navigate('/login')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand cursor-pointer">
          <ArrowLeft size={14} strokeWidth={1.75} /> Back to sign in
        </button>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            className="text-xs font-semibold text-brand hover:underline underline-offset-4 cursor-pointer"
            onClick={() => {
              setSent(null)
              setEmail('mazen.ashraf@gmail.com')
              send('mazen.ashraf@gmail.com')
            }}
          >
            Fill sample invalid data
          </button>
          <button type="button" className="text-xs font-semibold text-muted hover:text-brand hover:underline underline-offset-4 cursor-pointer" onClick={() => navigate('/reset?token=expired')}>
            Expired token
          </button>
          <button type="button" className="text-xs font-semibold text-muted hover:text-brand hover:underline underline-offset-4 cursor-pointer" onClick={() => navigate('/reset?token=demo&preview=mismatch')}>
            Password mismatch
          </button>
        </div>
      </div>
      <AuthHeading eyebrow="Account recovery · S-00f · Step 1 of 2" title="Reset your password" subtitle="Enter your corporate email address and we’ll send a single-use reset link valid for 30 minutes." />

      {sent ? (
        <div className="space-y-5">
          <AlertBanner variant="success" title="Check your inbox" message="If your email address is registered, a password reset link has been dispatched." />
          <div className="flex items-center gap-3 rounded-lg border border-thead bg-subtle px-4 py-3">
            <span className="grid place-items-center size-9 rounded-full bg-brand-selected text-brand shrink-0">
              <MailCheck size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 text-sm">
              <p className="text-muted">Requested for</p>
              <p className="font-semibold text-ink truncate">{sent.email}</p>
            </div>
          </div>
          <ul className="text-[13px] text-muted space-y-1.5 list-disc pl-5">
            <li>The link expires in 30 minutes and can be used only once.</li>
            <li>Check your spam folder if the message doesn’t arrive within 5 minutes.</li>
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={RotateCcw} onClick={() => send(sent.email)} loading={loading}>
              Resend link
            </Button>
            <Button variant="ghost" onClick={() => navigate('/login')}>
              Return to sign in
            </Button>
          </div>
          <div className="rounded-lg border border-dashed border-line px-4 py-3 text-xs text-muted">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand mb-1">Dispatched reset message</p>
            {sent.token ? (
              <>
                A reset email was simulated.{' '}
                <TextLink className="text-xs" onClick={() => navigate(`/reset?token=${sent.token}`)}>
                  Open the reset link →
                </TextLink>
              </>
            ) : (
              'This address is not registered, so no email was sent. The on-screen message stays identical to prevent account enumeration.'
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {error && <AlertBanner variant="error" title="Check the email address" message={error} />}
          <Field label="Corporate email address" htmlFor="fp-email" error={null} hint="Use the address provisioned by your System Administrator.">
            <TextInput
              id="fp-email"
              type="email"
              placeholder="name@rmo.eg"
              icon={Mail}
              value={email}
              invalid={!!error}
              onChange={(e) => {
                setEmail(e.target.value)
                setError(null)
              }}
            />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={loading} icon={KeyRound}>
            Send Password Reset Link
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}

export function ResetPassword({ route }: { route: Route }) {
  const { resetToken, consumeResetToken, users, updateUser, signIn, toast } = useStore()
  const token = route.query.get('token') ?? ''
  const isPreview = token === 'demo'
  const valid = isPreview || (!!resetToken && resetToken.token === token && !resetToken.used)
  const [pw, setPw] = useState(route.query.get('preview') === 'mismatch' ? 'Warehouse#8' : '')
  const [confirm, setConfirm] = useState(route.query.get('preview') === 'mismatch' ? 'Warehouse#9' : '')
  const [submitted, setSubmitted] = useState(route.query.get('preview') === 'mismatch')
  const [loading, setLoading] = useState(false)

  const mismatch = confirm.length > 0 && pw !== confirm
  const weak = submitted && !isStrong(pw)
  const confirmMissing = submitted && !confirm

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (!isStrong(pw) || !confirm || pw !== confirm) return
    if (isPreview) {
      toast({ tone: 'info', title: 'Preview only', message: 'Request a real reset link to change a password.' })
      return
    }
    setLoading(true)
    setTimeout(() => {
      const u = users.find((x) => x.email === resetToken!.email)
      consumeResetToken()
      if (!u) return navigate('/login?reset=1')
      updateUser(u.id, { password: pw })
      if (u.status === 'Suspended') return navigate('/login?reset=1')
      signIn(u.id, false)
      toast({ tone: 'success', title: 'Password updated', message: 'You are now signed in with your new password.' })
      navigate(defaultRouteFor(u.role), { replace: true })
    }, 500)
  }

  return (
    <AuthLayout>
      <button onClick={() => navigate('/login')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand mb-6 cursor-pointer">
        <ArrowLeft size={14} strokeWidth={1.75} /> Back to sign in
      </button>
      <AuthHeading
        eyebrow="Account recovery · S-00f · Step 2 of 2"
        title="Set a new password"
        subtitle={valid && resetToken && !isPreview ? <>Choose a new password for <span className="font-semibold text-ink">{resetToken.email}</span>.</> : 'Choose a strong password you haven’t used before.'}
      />

      {!valid ? (
        <div className="space-y-5">
          <AlertBanner
            variant="error"
            title="Reset link expired or invalid"
            message="This password reset link has expired, has already been used, or is not valid. Reset links are single-use and expire after 30 minutes."
          />
          <Button size="lg" className="w-full" icon={RotateCcw} onClick={() => navigate('/forgot')}>
            Request a New Reset Link
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {isPreview && <AlertBanner variant="info" title="Preview token" message="This is a demonstration view of error handling; no password will be changed." />}
          {submitted && mismatch && <AlertBanner variant="error" title="Passwords do not match" message="The confirmation must match the new password exactly." />}
          {weak && !mismatch && <AlertBanner variant="warning" title="Password too weak" message="Your new password must satisfy every requirement listed below." />}
          <Field label="New Password" htmlFor="np" error={weak ? 'Password does not meet the security requirements.' : null}>
            <PasswordInput id="np" autoComplete="new-password" icon={Lock} placeholder="Create a new password" value={pw} invalid={weak} onChange={(e) => setPw(e.target.value)} />
          </Field>
          <div className="rounded-lg bg-subtle border border-thead px-3.5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-2">Password requirements</p>
            <PasswordChecklist value={pw} />
          </div>
          <Field label="Confirm New Password" htmlFor="cp" error={mismatch ? 'Passwords do not match.' : confirmMissing ? 'Please confirm your new password.' : null}>
            <PasswordInput id="cp" autoComplete="new-password" icon={Lock} placeholder="Re-enter the new password" value={confirm} invalid={mismatch || confirmMissing} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Save Password &amp; Sign In
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
