import type { ReactNode } from 'react'
import { Boxes, PackageCheck, ShieldCheck } from 'lucide-react'
import { RmoMark } from '../components/ui'

export function AuthLayout({ children, below }: { children: ReactNode; below?: ReactNode }) {
  return (
    <div className="min-h-screen bg-page flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[980px] grid md:grid-cols-[1fr_1.05fr] bg-white rounded-2xl border border-line/60 shadow-[0_24px_60px_-28px_rgba(24,62,44,0.35)] overflow-hidden">
        <aside className="relative hidden md:flex flex-col justify-between p-10 bg-brand-deep text-subtle overflow-hidden">
          <svg className="absolute inset-0 w-full h-full opacity-[0.07]" aria-hidden>
            <defs>
              <pattern id="racks" width="44" height="44" patternUnits="userSpaceOnUse">
                <path d="M0 22h44M22 0v44" stroke="#D9C3A6" strokeWidth="1" />
                <rect x="6" y="6" width="10" height="10" fill="none" stroke="#D9C3A6" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#racks)" />
          </svg>
          <div className="absolute -right-24 -bottom-24 size-72 rounded-full bg-brand blur-3xl opacity-60" aria-hidden />
          <div className="relative">
            <img src="/rmo-logo-white.png" alt="RMO Ridgeline Mountain Outfitters" className="h-14 w-auto object-contain" />
            <h1 className="mt-12 font-heading text-[28px] leading-[1.2] text-white tracking-tight">
              Warehouse &amp; Inventory
              <br />
              Operations
            </h1>
          </div>
          <ul className="relative mt-10 space-y-4">
            {[
              { i: Boxes, t: 'Real-time stock', d: 'Raw materials and finished goods across every bin.' },
              { i: PackageCheck, t: 'Receive to dispatch', d: 'One flow from supplier delivery to customer shipment.' },
              { i: ShieldCheck, t: 'Role-based access', d: 'Every screen scoped to your assigned responsibilities.' },
            ].map(({ i: I, t, d }) => (
              <li key={t} className="flex gap-3">
                <span className="grid place-items-center size-8 rounded-lg bg-white/8 border border-white/10 text-sand shrink-0">
                  <I size={16} strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{t}</span>
                  <span className="block text-[13px] text-subtle/70 leading-snug">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </aside>
        <div className="p-7 sm:p-10">{children}</div>
      </div>
      {below && <div className="w-full max-w-[980px] mt-5">{below}</div>}
      <p className="mt-6 text-xs text-muted">© 2025 RMO Group · Internal system · Authorized personnel only</p>
    </div>
  )
}

export function AuthHeading({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: ReactNode }) {
  return (
    <div className="mb-6">
      <div className="md:hidden flex items-center gap-2.5 mb-6">
        <RmoMark />
        <span className="font-heading text-sm text-ink">Warehouse &amp; Inventory Operations</span>
      </div>
      {eyebrow && <p className="text-[11px] font-semibold tracking-wider uppercase text-brand mb-2">{eyebrow}</p>}
      <h2 className="font-heading text-[22px] text-ink tracking-tight">{title}</h2>
      {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
    </div>
  )
}
