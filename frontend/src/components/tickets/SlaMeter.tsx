import { CalendarClock } from 'lucide-react'

import type { Ticket } from '@/api/types'
import { SlaBadge } from '@/components/ui/Badges'
import { cn } from '@/lib/cn'
import { formatDateTime, formatMinutes, formatRemaining } from '@/lib/format'
import { SLA_LABELS, SLA_TONES } from '@/lib/tickets'

function responseLabel(status: Ticket['sla']['response_status']): string {
  if (status === 'met') return 'Responded within target'
  if (status === 'breached') return 'Response target missed'
  return `${SLA_LABELS[status]}`
}

export function SlaMeter({ ticket }: { ticket: Ticket }) {
  const { sla } = ticket
  const total = sla.resolution_target_minutes
  const remaining = sla.resolution_remaining_minutes
  const elapsed = total !== null && remaining !== null ? total - remaining : null
  const progress = total && elapsed !== null ? Math.min(100, Math.max(0, (elapsed / total) * 100)) : 0
  const barTone =
    sla.status === 'breached'
      ? 'bg-rose-500'
      : sla.status === 'at_risk'
        ? 'bg-amber-500'
        : 'bg-emerald-500'

  return (
    <div className="space-y-5 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Resolution SLA</p>
        <SlaBadge status={sla.status} />
      </div>

      <div>
        <div className="flex items-end justify-between gap-3">
          <p className="text-2xl font-semibold tracking-tight text-slate-900">
            {sla.status === 'met'
              ? 'Within target'
              : sla.status === 'breached'
                ? 'Target missed'
                : formatRemaining(sla.resolution_remaining_minutes)}
          </p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn('h-full rounded-full transition-all', barTone)}
            style={{ width: `${sla.status === 'met' ? 100 : progress}%` }}
          />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarClock className="size-3.5" />
          Due {formatDateTime(sla.resolution_due_at)}
        </p>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-4 text-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-medium text-slate-600">First response</p>
            <p className="mt-0.5 text-slate-400">Due {formatDateTime(sla.response_due_at)}</p>
          </div>
          <span
            className={cn(
              'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 font-semibold ring-1 ring-inset',
              SLA_TONES[sla.response_status],
            )}
          >
            {responseLabel(sla.response_status)}
          </span>
        </div>
        <div className="flex justify-between gap-3 text-slate-500">
          <span>Resolution target</span>
          <span className="font-medium text-slate-700">
            {sla.resolution_target_minutes !== null ? formatMinutes(sla.resolution_target_minutes) : '—'}
          </span>
        </div>
        <div className="flex justify-between gap-3 text-slate-500">
          <span>Response target</span>
          <span className="font-medium text-slate-700">
            {sla.response_target_minutes !== null ? formatMinutes(sla.response_target_minutes) : '—'}
          </span>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-400">
        Targets use calendar minutes from creation. Status is recalculated live on every read.
      </p>
    </div>
  )
}
