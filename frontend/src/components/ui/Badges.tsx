import type { ReactNode } from 'react'

import type { SlaStatus, TicketPriority, TicketStatus } from '@/api/types'
import { cn } from '@/lib/cn'
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  SLA_LABELS,
  SLA_TONES,
  STATUS_LABELS,
  STATUS_TONES,
} from '@/lib/tickets'

interface BadgeProps {
  children: ReactNode
  className?: string
}

export function Badge({ children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  return <Badge className={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return <Badge className={PRIORITY_TONES[priority]}>{PRIORITY_LABELS[priority]}</Badge>
}

export function SlaBadge({ status }: { status: SlaStatus }) {
  return (
    <Badge className={SLA_TONES[status]}>
      <span
        className={cn(
          'mr-1.5 size-1.5 rounded-full',
          status === 'on_track' || status === 'met'
            ? 'bg-emerald-500'
            : status === 'at_risk'
              ? 'bg-amber-500'
              : 'bg-rose-500',
        )}
      />
      {SLA_LABELS[status]}
    </Badge>
  )
}

export function RoleBadge({ role }: { role: 'admin' | 'agent' | 'requester' }) {
  const tone =
    role === 'admin'
      ? 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
      : role === 'agent'
        ? 'bg-sky-50 text-sky-700 ring-sky-600/20'
        : 'bg-slate-100 text-slate-600 ring-slate-500/20'

  const label = role === 'admin' ? 'Admin' : role === 'agent' ? 'Agent' : 'Requester'

  return <Badge className={tone}>{label}</Badge>
}
