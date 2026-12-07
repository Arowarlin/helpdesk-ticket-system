import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

const tones = {
  indigo: {
    icon: 'bg-indigo-50 text-indigo-600',
    value: 'text-slate-900',
  },
  amber: {
    icon: 'bg-amber-50 text-amber-600',
    value: 'text-slate-900',
  },
  rose: {
    icon: 'bg-rose-50 text-rose-600',
    value: 'text-slate-900',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-600',
    value: 'text-slate-900',
  },
  sky: {
    icon: 'bg-sky-50 text-sky-600',
    value: 'text-slate-900',
  },
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'indigo',
  footer,
}: {
  label: string
  value: ReactNode
  hint?: string
  icon: LucideIcon
  tone?: keyof typeof tones
  footer?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className={cn('mt-2 text-3xl font-semibold tracking-tight', tones[tone].value)}>{value}</p>
        </div>
        <span className={cn('flex size-10 items-center justify-center rounded-xl', tones[tone].icon)}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>
      {hint ? <p className="mt-3 text-xs text-slate-500">{hint}</p> : null}
      {footer}
    </div>
  )
}
