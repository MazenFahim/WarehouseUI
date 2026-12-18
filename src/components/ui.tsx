import {
  forwardRef,
  useEffect,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Circle, Eye, EyeOff, Info, X, XCircle, Check } from 'lucide-react'
import { PASSWORD_RULES } from '../lib/password'
import { useStore } from '../lib/store'

export const ICON = { size: 16, strokeWidth: 1.75 } as const

export function cx(...c: (string | number | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

/* ---------------- Brand ---------------- */

export function RmoMark({ className = 'h-9 w-auto' }: { className?: string }) {
  return (
    <img
      src="/rmo-logo-color.png"
      alt="RMO Ridgeline Mountain Outfitters"
      className={cx('object-contain shrink-0', className)}
    />
  )
}

/* ---------------- Buttons ---------------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-outline'
  size?: 'sm' | 'md' | 'lg'
  icon?: LucideIcon
  iconRight?: LucideIcon
  loading?: boolean
}

export function Button({ variant = 'primary', size = 'md', icon: I, iconRight: IR, loading, className, children, disabled, ...rest }: ButtonProps) {
  const v = {
    primary: 'bg-brand text-white hover:bg-brand-hover shadow-sm',
    secondary: 'bg-tint border border-brand-hover text-brand hover:bg-brand-selected',
    ghost: 'text-brand hover:bg-brand-selected',
    danger: 'bg-err text-white hover:bg-[#8c0a0a] shadow-sm',
    'danger-outline': 'bg-white border border-err text-err hover:bg-err-bg',
  }[variant]
  const s = { sm: 'h-8 px-3 text-[13px]', md: 'h-9 px-4 text-sm', lg: 'h-10 px-5 text-[15px]' }[size]
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand focus-visible:ring-offset-2 focus-visible:ring-offset-white',
        'disabled:opacity-60 disabled:cursor-not-allowed',
        v,
        s,
        className,
      )}
    >
      {loading ? <span className="size-4 rounded-full border-2 border-current border-r-transparent animate-spin" /> : I && <I {...ICON} />}
      {children}
      {IR && !loading && <IR {...ICON} />}
    </button>
  )
}

export function TextLink({ children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={cx('text-sm font-semibold text-brand hover:text-brand-deep underline-offset-4 hover:underline cursor-pointer focus-visible:outline-none focus-visible:underline', className)}
    >
      {children}
    </button>
  )
}

/* ---------------- Form controls ---------------- */

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  aside,
}: {
  label: string
  htmlFor?: string
  error?: string | null
  hint?: ReactNode
  required?: boolean
  children: ReactNode
  aside?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-xs font-semibold text-ink">
          {label}
          {required && <span className="text-err ml-0.5">*</span>}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p className="flex items-start gap-1.5 text-xs font-semibold text-err" role="alert">
          <XCircle size={14} strokeWidth={1.75} className="mt-px shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

const inputBase =
  'h-9 w-full rounded-lg border bg-subtle px-3 text-sm text-ink placeholder:text-muted/80 transition-[box-shadow,border-color,background-color] focus:outline-none focus:bg-white focus:border-brand focus:ring-2 focus:ring-brand/25 disabled:opacity-60'

type InputProps = InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon; invalid?: boolean; trailing?: ReactNode }

export const TextInput = forwardRef<HTMLInputElement, InputProps>(function TextInput({ icon: I, invalid, trailing, className, ...rest }, ref) {
  return (
    <div className="relative">
      {I && <I {...ICON} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        {...rest}
        className={cx(inputBase, invalid ? 'border-err bg-err-bg/40 focus:border-err focus:ring-err/20' : 'border-field', I && 'pl-9', !!trailing && 'pr-10', className)}
      />
      {trailing && <div className="absolute right-1 top-1/2 -translate-y-1/2">{trailing}</div>}
    </div>
  )
})

export function PasswordInput(props: Omit<InputProps, 'type' | 'trailing'>) {
  const [show, setShow] = useState(false)
  return (
    <TextInput
      {...props}
      type={show ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="grid place-items-center size-7 rounded-md text-muted hover:text-brand hover:bg-brand-selected cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff {...ICON} /> : <Eye {...ICON} />}
        </button>
      }
    />
  )
}

export function Select({ invalid, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <div className="relative">
      <select
        {...rest}
        className={cx(inputBase, 'appearance-none pr-9 cursor-pointer', invalid ? 'border-err' : 'border-field', className)}
      >
        {children}
      </select>
      <ChevronDown {...ICON} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
    </div>
  )
}

export function Checkbox({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <label htmlFor={id} className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer select-none">
      <span className="relative grid place-items-center">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer appearance-none size-4 rounded border border-field bg-white checked:bg-brand checked:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand cursor-pointer" />
        <Check size={12} strokeWidth={3} className="absolute text-white opacity-0 peer-checked:opacity-100 pointer-events-none" />
      </span>
      {label}
    </label>
  )
}

export function PasswordChecklist({ value, className }: { value: string; className?: string }) {
  return (
    <ul className={cx('grid grid-cols-2 gap-x-4 gap-y-1.5', className)} aria-label="Password requirements">
      {PASSWORD_RULES.map((r) => {
        const ok = r.test(value)
        return (
          <li key={r.id} className={cx('flex items-center gap-1.5 text-xs transition-colors', ok ? 'text-ok font-semibold' : 'text-muted')}>
            {ok ? <CheckCircle2 size={14} strokeWidth={2} /> : <Circle size={14} strokeWidth={1.75} />}
            {r.label}
          </li>
        )
      })}
    </ul>
  )
}

/* ---------------- Status chips ---------------- */

export type ChipStatus =
  | 'Raw Material'
  | 'Final Product'
  | 'OK'
  | 'Active'
  | 'OK / Active'
  | 'Low Stock'
  | 'Near Expiry'
  | 'Expired'
  | 'Delivery Difference'
  | 'Suspended'
  | 'At or below reorder level'
  | 'Low stock'
  | 'Near expiry'
  | 'Delivery difference'
  | 'Stocktaking'
  | 'Both types'
  | 'Stored'
  | 'Pending'

const CHIP: Record<ChipStatus, string> = {
  'Raw Material': 'bg-[#F3F4F1] border border-[#183E2C] text-[#252925]',
  'Final Product': 'bg-[#183E2C] text-white',
  OK: 'bg-[#577760] text-white',
  Active: 'bg-[#577760] text-white',
  'OK / Active': 'bg-[#577760] text-white',
  'Low Stock': 'bg-[#E3CDBD] text-[#252925]',
  'Near Expiry': 'bg-[#E3CDBD] text-[#252925]',
  Expired: 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  'Delivery Difference': 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  Suspended: 'bg-[#ECEDEA] text-muted',
  'At or below reorder level': 'bg-[#E3CDBD] text-[#252925]',
  'Low stock': 'bg-[#E3CDBD] text-[#252925]',
  'Near expiry': 'bg-[#E3CDBD] text-[#252925]',
  'Delivery difference': 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  Stocktaking: 'bg-[#E0ECFA] text-[#2F5FA8]',
  'Both types': 'bg-[#F3F4F1] border border-[#183E2C] text-[#252925]',
  Stored: 'bg-[#577760] text-white',
  Pending: 'bg-[#E3CDBD] text-[#252925]',
}

export function StatusChip({ status, className, label }: { status: ChipStatus; className?: string; label?: string }) {
  return (
    <span className={cx('inline-flex items-center h-5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap', CHIP[status], className)}>
      {label ?? status}
    </span>
  )
}

export type ChipTone = 'ok' | 'warn' | 'err' | 'info' | 'brand' | 'neutral' | 'sand'

const TONE: Record<ChipTone, string> = {
  ok: 'bg-[#577760] text-white',
  warn: 'bg-[#E3CDBD] text-[#252925]',
  err: 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  info: 'bg-[#E0ECFA] text-[#2F5FA8]',
  brand: 'bg-[#183E2C] text-white',
  neutral: 'bg-[#ECEDEA] text-muted',
  sand: 'bg-[#E3CDBD] text-[#252925]',
}

const EXACT_CHIP: Record<string, string> = {
  'Raw Material': 'bg-[#F3F4F1] border border-[#183E2C] text-[#252925]',
  'Raw Materials (Ingredients)': 'bg-[#F3F4F1] border border-[#183E2C] text-[#252925]',
  'Final Product': 'bg-[#183E2C] text-white',
  'Final Products only': 'bg-[#183E2C] text-white',
  'Final Products (Purchased)': 'bg-[#183E2C] text-white',
  'Active BOM': 'bg-[#183E2C] text-white',
  OK: 'bg-[#577760] text-white',
  Active: 'bg-[#577760] text-white',
  'Pass (QC Verified)': 'bg-[#577760] text-white',
  'Fully Received': 'bg-[#577760] text-white',
  Matches: 'bg-[#577760] text-white',
  'Enough stock': 'bg-[#577760] text-white',
  Undamaged: 'bg-[#577760] text-white',
  'At or below reorder level': 'bg-[#E3CDBD] text-[#252925]',
  'Low stock': 'bg-[#E3CDBD] text-[#252925]',
  'Near expiry': 'bg-[#E3CDBD] text-[#252925]',
  'Partially Received': 'bg-[#E3CDBD] text-[#252925]',
  'Awaiting Warehouse Receipt': 'bg-[#E3CDBD] text-[#252925]',
  'Delivery difference': 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  'Undefined BOM': 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  Damaged: 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  "Doesn't match": 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  'Doesn’t match': 'bg-[#EFE7E9] border border-[#A70C0C] text-[#A70C0C]',
  'Three-Way Match Sent': 'bg-[#E0ECFA] text-[#2F5FA8]',
  Stocktaking: 'bg-[#E0ECFA] text-[#2F5FA8]',
  'Warranty Claim': 'bg-[#E0ECFA] text-[#2F5FA8]',
  'Size Exchange': 'bg-[#E0ECFA] text-[#2F5FA8]',
}

/** Free-label chip for domain states not covered by StatusChip. */
export function Chip({ tone, children, className }: { tone: ChipTone; children: ReactNode; className?: string }) {
  const c = typeof children === 'string' && EXACT_CHIP[children] ? EXACT_CHIP[children] : TONE[tone]
  return (
    <span className={cx('inline-flex items-center h-5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap', c, className)}>
      {children}
    </span>
  )
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-0 mb-6" aria-label="Progress">
      {steps.map((s, i) => {
        const n = i + 1
        const done = n < current
        const active = n === current
        return (
          <li key={s} className="flex items-center sm:flex-1 last:sm:flex-none" aria-current={active ? 'step' : undefined}>
            <span className="flex items-center gap-2.5 shrink-0">
              <span
                className={cx(
                  'grid place-items-center size-7 rounded-full text-xs font-bold font-heading transition-colors',
                  done ? 'bg-brand text-white' : active ? 'bg-brand text-white ring-4 ring-sand/60' : 'bg-white border border-line text-muted',
                )}
              >
                {done ? <Check size={14} strokeWidth={2.5} /> : n}
              </span>
              <span className={cx('text-sm whitespace-nowrap', active ? 'font-semibold text-ink' : done ? 'font-semibold text-brand' : 'text-muted')}>
                {n}. {s}
              </span>
            </span>
            {i < steps.length - 1 && <span className={cx('hidden sm:block flex-1 h-px mx-4', done ? 'bg-brand' : 'bg-line')} aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}

/** Compact numeric/text cell input for dense inspection tables. */
export function CellInput({ invalid, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      {...rest}
      className={cx(
        'h-7 rounded-md border px-2 text-sm text-ink tabular-nums transition-[box-shadow,border-color] focus:outline-none focus:ring-2 disabled:opacity-60 disabled:cursor-not-allowed',
        invalid ? 'border-err bg-white focus:ring-err/20' : 'border-field bg-subtle focus:bg-white focus:border-brand focus:ring-brand/25',
        className,
      )}
    />
  )
}

/* ---------------- Alert banner ---------------- */

export type AlertVariant = 'error' | 'warning' | 'success' | 'info'

const ALERT: Record<AlertVariant, { wrap: string; pill: string; label: string; icon: LucideIcon }> = {
  error: { wrap: 'bg-err-bg border-err text-err', pill: 'bg-err text-white', label: 'Error', icon: XCircle },
  warning: { wrap: 'bg-warn-bg border-warn-line text-warn', pill: 'bg-warn-line text-white', label: 'Warning', icon: AlertTriangle },
  success: { wrap: 'bg-ok-bg border-ok text-ok', pill: 'bg-ok text-white', label: 'Success', icon: CheckCircle2 },
  info: { wrap: 'bg-info-bg border-info-line text-info', pill: 'bg-info text-white', label: 'Info', icon: Info },
}

export function AlertBanner({
  variant,
  title,
  message,
  onClose,
  action,
  className,
}: {
  variant: AlertVariant
  title: string
  message?: ReactNode
  onClose?: () => void
  action?: ReactNode
  className?: string
}) {
  const a = ALERT[variant]
  const I = a.icon
  return (
    <div role={variant === 'error' ? 'alert' : 'status'} className={cx('relative flex gap-3 rounded-xl border border-l-4 px-4 py-3 animate-pop', a.wrap, className)}>
      <I size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cx('inline-flex h-5 items-center rounded px-1.5 text-[11px] font-semibold uppercase tracking-wider', a.pill)}>{a.label}</span>
          <p className="text-sm font-semibold text-ink">{title}</p>
        </div>
        {message && <div className="mt-1 text-sm text-ink/80 leading-snug">{message}</div>}
        {action && <div className="mt-2.5">{action}</div>}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="self-start -mr-1 grid place-items-center size-7 rounded-md text-current/70 hover:bg-black/5 cursor-pointer">
          <X {...ICON} />
        </button>
      )}
    </div>
  )
}

/* ---------------- Layout primitives ---------------- */

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('bg-surface rounded-xl border border-[#E1E3DE] shadow-[0_1px_2px_rgba(24,62,44,0.04)]', className)}>{children}</section>
}

export function CardHeader({ title, description, actions, code }: { title: string; description?: ReactNode; actions?: ReactNode; code?: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-thead">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="font-heading font-semibold text-[20px] leading-[28px] text-ink">{title}</h2>
          {code && <span className="text-[10px] font-semibold tracking-wider text-muted bg-subtle border border-thead rounded px-1.5 py-0.5">{code}</span>}
        </div>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs leading-4 text-muted">
        {items.map((it, i) => (
          <li key={it.label} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={13} strokeWidth={1.75} className="text-muted/70" aria-hidden />}
            {it.to ? (
              <a href={'#' + it.to} className="font-semibold text-brand hover:underline underline-offset-4">
                {it.label}
              </a>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined} className="text-muted">
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function RadioGroup<T extends string>({
  label,
  name,
  value,
  options,
  onChange,
  className,
}: {
  label: string
  name: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <fieldset className={className}>
      <legend className="text-xs font-semibold text-ink mb-1.5">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.value === value
          return (
            <label
              key={o.value}
              className={cx(
                'inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-sm cursor-pointer transition-colors select-none',
                on ? 'border-brand bg-brand-selected text-brand-deep font-semibold' : 'border-line bg-white text-ink hover:border-field hover:bg-subtle',
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={on}
                onChange={() => onChange(o.value)}
                className="appearance-none size-4 rounded-full border border-field bg-white checked:border-[5px] checked:border-brand shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand cursor-pointer"
              />
              {o.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function PageHeader({
  eyebrow,
  breadcrumb,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  breadcrumb?: { label: string; to?: string }[]
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        {breadcrumb && <Breadcrumb items={breadcrumb} />}
        {eyebrow && <p className="text-[11px] font-semibold tracking-wider uppercase text-muted mb-1.5">{eyebrow}</p>}
        <h1 className="font-heading font-semibold text-[28px] leading-[36px] text-ink tracking-tight">{title}</h1>
        {description && <p className="mt-1.5 text-[15px] text-muted max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/* ---------------- Dialog ---------------- */

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  tone = 'default',
  size = 'md',
  icon: I,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  tone?: 'default' | 'danger'
  size?: 'md' | 'lg' | 'xl'
  icon?: LucideIcon
}) {
  useEffect(() => {
    if (!open) return
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [open, onClose])
  if (!open) return null
  const maxW = { md: 'max-w-md', lg: 'max-w-xl', xl: 'max-w-2xl' }[size]
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-brand-deep/40 backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('relative w-full max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden bg-white rounded-xl shadow-2xl border border-line/60 animate-pop', maxW)}>
        <div className="flex shrink-0 gap-3 p-6 pb-4">
          {I && (
            <span className={cx('grid place-items-center size-10 rounded-full shrink-0', tone === 'danger' ? 'bg-err-bg text-err' : 'bg-brand-selected text-brand')}>
              <I size={18} strokeWidth={1.75} />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-heading text-base text-ink">{title}</h3>
            {description && <div className="mt-1 text-sm text-muted leading-relaxed">{description}</div>}
          </div>
          <button onClick={onClose} aria-label="Close" className="self-start grid place-items-center size-7 rounded-md text-muted hover:bg-subtle cursor-pointer">
            <X {...ICON} />
          </button>
        </div>
        {children && <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 pb-4 menu-scroll">{children}</div>}
        {footer && <div className="flex shrink-0 justify-end gap-2 px-6 py-4 bg-subtle/70 border-t border-thead rounded-b-xl">{footer}</div>}
      </div>
    </div>
  )
}

/* ---------------- Toasts ---------------- */

export function Toaster() {
  const { toasts, dismissToast } = useStore()
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 w-[360px] max-w-[calc(100vw-2.5rem)]" aria-live="polite">
      {toasts.map((t) => {
        const I = t.tone === 'success' ? CheckCircle2 : t.tone === 'error' ? XCircle : Info
        const c = t.tone === 'success' ? 'text-ok' : t.tone === 'error' ? 'text-err' : 'text-info'
        return (
          <div key={t.id} className="flex gap-3 bg-white rounded-lg border border-line/70 shadow-lg px-4 py-3 animate-pop">
            <I size={18} strokeWidth={1.75} className={cx('mt-0.5 shrink-0', c)} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink">{t.title}</p>
              {t.message && <p className="text-[13px] text-muted mt-0.5 break-words">{t.message}</p>}
            </div>
            <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="self-start text-muted hover:text-ink cursor-pointer">
              <X {...ICON} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- Misc ---------------- */

export function Avatar({ name, className }: { name: string; className?: string }) {
  const ini = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  return (
    <span className={cx('inline-grid place-items-center rounded-full bg-brand-deep text-sand font-heading font-semibold shrink-0', className ?? 'size-8 text-xs')}>{ini}</span>
  )
}
