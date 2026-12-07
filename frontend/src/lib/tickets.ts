import type { Meta, Role, SlaStatus, TicketPriority, TicketStatus } from '@/api/types'

export const STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  pending: 'Pending',
  resolved: 'Resolved',
  closed: 'Closed',
}

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

export const SLA_LABELS: Record<SlaStatus, string> = {
  on_track: 'On track',
  at_risk: 'At risk',
  breached: 'Breached',
  met: 'Met',
}

export const STATUS_TONES: Record<TicketStatus, string> = {
  open: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  in_progress: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  closed: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}

export const PRIORITY_TONES: Record<TicketPriority, string> = {
  low: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  medium: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  high: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  urgent: 'bg-rose-50 text-rose-700 ring-rose-600/20',
}

export const SLA_TONES: Record<SlaStatus, string> = {
  on_track: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  at_risk: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  breached: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  met: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
}

export const PRIORITY_BAR_TONES: Record<TicketPriority, string> = {
  low: 'bg-slate-400',
  medium: 'bg-sky-500',
  high: 'bg-orange-500',
  urgent: 'bg-rose-500',
}

export const STATUS_DOT_TONES: Record<TicketStatus, string> = {
  open: 'bg-sky-500',
  in_progress: 'bg-indigo-500',
  pending: 'bg-amber-500',
  resolved: 'bg-emerald-500',
  closed: 'bg-slate-400',
}

export function statusLabel(status: TicketStatus): string {
  return STATUS_LABELS[status]
}

export function priorityLabel(priority: TicketPriority): string {
  return PRIORITY_LABELS[priority]
}

export function slaLabel(status: SlaStatus): string {
  return SLA_LABELS[status]
}

export function allowedTransitions(
  status: TicketStatus,
  role: Role,
  meta: Meta | undefined,
): TicketStatus[] {
  const option = meta?.statuses.find((item) => item.value === status)

  if (!option) {
    return []
  }

  return role === 'requester' ? option.requester_transitions : option.staff_transitions
}

export function transitionLabel(status: TicketStatus): string {
  switch (status) {
    case 'open':
      return 'Reopen ticket'
    case 'in_progress':
      return 'Start working'
    case 'pending':
      return 'Mark as pending'
    case 'resolved':
      return 'Resolve ticket'
    case 'closed':
      return 'Close ticket'
  }
}

export function roleLabel(role: Role): string {
  switch (role) {
    case 'admin':
      return 'Administrator'
    case 'agent':
      return 'Support agent'
    case 'requester':
      return 'Requester'
  }
}
