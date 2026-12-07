import { format, formatDistanceToNowStrict, parseISO } from 'date-fns'

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—'
  }

  return format(parseISO(value), 'MMM d, yyyy · HH:mm')
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '—'
  }

  return format(parseISO(value), 'MMM d, yyyy')
}

export function fromNow(value: string | null | undefined): string {
  if (!value) {
    return '—'
  }

  return formatDistanceToNowStrict(parseISO(value), { addSuffix: true })
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) {
    return '—'
  }

  const total = Math.abs(Math.round(minutes))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const mins = total % 60

  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`
  }

  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  }

  return `${mins}m`
}

export function formatRemaining(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) {
    return 'No SLA target'
  }

  if (minutes < 0) {
    return `Overdue by ${formatMinutes(minutes)}`
  }

  return `${formatMinutes(minutes)} left`
}

export function formatHours(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) {
    return '—'
  }

  return hours >= 24 ? `${(hours / 24).toFixed(1)}d` : `${hours.toFixed(1)}h`
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function firstName(name: string): string {
  return name.split(' ')[0] ?? name
}
