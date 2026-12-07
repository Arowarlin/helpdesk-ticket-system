import { LifeBuoy } from 'lucide-react'

import { cn } from '@/lib/cn'

export function Brand({
  dark = false,
  compact = false,
  className,
}: {
  dark?: boolean
  compact?: boolean
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-lg shadow-indigo-950/30">
        <LifeBuoy className="size-5 text-white" aria-hidden="true" />
      </span>
      {!compact ? (
        <span>
          <span className={cn('block text-[15px] font-semibold leading-tight', dark ? 'text-white' : 'text-slate-900')}>
            Helpdesk
          </span>
          <span className={cn('block text-[11px] font-medium', dark ? 'text-slate-400' : 'text-slate-500')}>
            Ticket System
          </span>
        </span>
      ) : null}
    </div>
  )
}
