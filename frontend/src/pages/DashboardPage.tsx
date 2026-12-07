import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Inbox,
  Plus,
  ShieldCheck,
  Ticket as TicketIcon,
  TriangleAlert,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { dashboardApi } from '@/api'
import type { DashboardData, DashboardSummary, Ticket } from '@/api/types'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SlaBadge, StatusBadge } from '@/components/ui/Badges'
import { Spinner } from '@/components/ui/Spinner'
import { StatCard } from '@/components/ui/StatCard'
import { cn } from '@/lib/cn'
import { firstName, formatHours, formatMinutes, fromNow } from '@/lib/format'
import { PRIORITY_BAR_TONES, PRIORITY_LABELS, STATUS_DOT_TONES } from '@/lib/tickets'

function greeting(): string {
  const hour = new Date().getHours()

  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'

  return 'Good evening'
}

function VolumeChart({ volume }: { volume: DashboardData['volume'] }) {
  return (
    <Card>
      <CardHeader
        title="Ticket volume"
        description="Requests created and resolved over the last 14 days"
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            Last 14 days
          </span>
        }
      />
      <div className="h-72 px-2 pb-4 pt-6 sm:px-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={volume} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="createdGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="resolvedGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(value: string) => format(parseISO(value), 'MMM d')}
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              minTickGap={16}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <Tooltip
              labelFormatter={(value) => format(parseISO(String(value)), 'EEEE, MMM d')}
              contentStyle={{
                borderRadius: 12,
                border: '1px solid #e2e8f0',
                boxShadow: '0 10px 25px -12px rgba(15, 23, 42, 0.25)',
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="created"
              name="Created"
              stroke="#6366f1"
              strokeWidth={2}
              fill="url(#createdGradient)"
            />
            <Area
              type="monotone"
              dataKey="resolved"
              name="Resolved"
              stroke="#10b981"
              strokeWidth={2}
              fill="url(#resolvedGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center gap-5 border-t border-slate-100 px-5 py-3 text-xs font-medium text-slate-500 sm:px-6">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-indigo-500" /> Created
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-emerald-500" /> Resolved
        </span>
      </div>
    </Card>
  )
}

function StatusBreakdown({ byStatus }: { byStatus: DashboardData['by_status'] }) {
  const max = Math.max(...byStatus.map((item) => item.count), 1)

  return (
    <Card>
      <CardHeader title="Queue by status" description="All tickets in scope" />
      <div className="space-y-4 p-5 sm:p-6">
        {byStatus.map((item) => (
          <div key={item.status}>
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <span className={cn('size-2 rounded-full', STATUS_DOT_TONES[item.status])} />
                {item.label}
              </span>
              <span className="font-semibold text-slate-900">{item.count}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn('h-full rounded-full', STATUS_DOT_TONES[item.status])}
                style={{ width: `${Math.max((item.count / max) * 100, item.count > 0 ? 8 : 0)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

function PriorityBreakdown({ byPriority }: { byPriority: DashboardData['active_by_priority'] }) {
  const max = Math.max(...byPriority.map((item) => item.count), 1)

  return (
    <Card>
      <CardHeader title="Active by priority" description="Open, in progress and pending" />
      <div className="grid grid-cols-2 gap-3 p-5 sm:p-6">
        {byPriority.map((item) => (
          <div key={item.priority} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-xs font-medium text-slate-500">{PRIORITY_LABELS[item.priority]}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{item.count}</p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-200">
              <div
                className={cn('h-full rounded-full', PRIORITY_BAR_TONES[item.priority])}
                style={{ width: `${Math.max((item.count / max) * 100, item.count > 0 ? 8 : 0)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

function RecentTickets({ tickets }: { tickets: Ticket[] }) {
  return (
    <Card>
      <CardHeader
        title="Recent tickets"
        description="The latest activity across your queue"
        action={
          <Link to="/tickets" className="text-sm font-semibold text-indigo-600 hover:text-indigo-500">
            View all
          </Link>
        }
      />
      {tickets.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={TicketIcon}
            title="No tickets yet"
            description="New requests will appear here with their SLA status."
            action={
              <Link to="/tickets/new">
                <Button size="sm">
                  <Plus className="size-4" />
                  Create the first ticket
                </Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-5 py-3 sm:px-6">Ticket</th>
                <th className="px-3 py-3">Status</th>
                <th className="hidden px-3 py-3 sm:table-cell">SLA</th>
                <th className="px-5 py-3 text-right sm:px-6">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((ticket) => (
                <tr key={ticket.id} className="transition hover:bg-slate-50/80">
                  <td className="max-w-md px-5 py-3.5 sm:px-6">
                    <Link to={`/tickets/${ticket.id}`} className="group block">
                      <span className="font-mono text-xs text-slate-400">{ticket.reference}</span>
                      <span className="mt-0.5 block truncate font-medium text-slate-800 group-hover:text-indigo-600">
                        {ticket.subject}
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge status={ticket.status} />
                  </td>
                  <td className="hidden px-3 py-3.5 sm:table-cell">
                    <SlaBadge status={ticket.sla.status} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs text-slate-500 sm:px-6">
                    {fromNow(ticket.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function ServiceLevels({ summary }: { summary: DashboardSummary }) {
  return (
    <Card>
      <CardHeader title="Service levels" description="Rolling 30-day performance" />
      <div className="space-y-5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Clock3 className="size-4" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500">Average first response</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-900">
              {summary.avg_first_response_minutes === null ? '—' : formatMinutes(summary.avg_first_response_minutes)}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="size-4" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500">Average resolution</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-900">
              {formatHours(summary.avg_resolution_hours)}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
            <Inbox className="size-4" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-500">Assigned to me</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-900">{summary.my_assigned_open}</p>
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
          SLA status is recalculated on every read. The scheduler refreshes stored statuses every five
          minutes for filters and reporting.
        </div>
      </div>
    </Card>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.summary,
  })

  const dashboard = data?.data

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-72 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-32 animate-pulse rounded-2xl bg-slate-200/60" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200/60 lg:col-span-2" />
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200/60" />
        </div>
      </div>
    )
  }

  if (isError || !dashboard) {
    return (
      <Card className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <TriangleAlert className="size-8 text-rose-500" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">Dashboard unavailable</h2>
        <p className="mt-1 text-sm text-slate-500">The metrics could not be loaded. Check the API and try again.</p>
        <Button className="mt-5" variant="secondary" onClick={() => void refetch()}>
          {isFetching ? <Spinner className="size-4" /> : null}
          Retry
        </Button>
      </Card>
    )
  }

  const { summary, by_status, active_by_priority, volume, recent_tickets } = dashboard

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${firstName(user?.name ?? 'there')}`}
        description="Here is the pulse of your support queue today."
        actions={
          <>
            <Link to="/tickets">
              <Button variant="secondary">
                View tickets
                <ArrowRight className="size-4" />
              </Button>
            </Link>
            <Link to="/tickets/new">
              <Button>
                <Plus className="size-4" />
                New ticket
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open tickets"
          value={summary.open_tickets}
          hint={`${summary.unassigned_tickets} unassigned · ${summary.total_tickets} total`}
          icon={Inbox}
          tone="indigo"
        />
        <StatCard
          label="SLA at risk"
          value={summary.sla_at_risk}
          hint="Approaching the resolution target"
          icon={Clock3}
          tone="amber"
        />
        <StatCard
          label="SLA breached"
          value={summary.sla_breached}
          hint="Active tickets past their target"
          icon={TriangleAlert}
          tone="rose"
        />
        <StatCard
          label="SLA compliance"
          value={summary.sla_compliance_rate === null ? '—' : `${summary.sla_compliance_rate}%`}
          hint={`${summary.resolved_last_30_days} tickets resolved in 30 days`}
          icon={ShieldCheck}
          tone="emerald"
        />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <VolumeChart volume={volume} />
          <RecentTickets tickets={recent_tickets} />
        </div>
        <div className="space-y-5">
          <StatusBreakdown byStatus={by_status} />
          <PriorityBreakdown byPriority={active_by_priority} />
          <ServiceLevels summary={summary} />
        </div>
      </div>
    </div>
  )
}
