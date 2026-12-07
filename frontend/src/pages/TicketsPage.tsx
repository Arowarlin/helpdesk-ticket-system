import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowUpRight, FilterX, Inbox, Plus, Search, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { metaApi, ticketsApi, usersApi } from '@/api'
import type { TicketFilters, TicketPriority, TicketStatus } from '@/api/types'
import { useAuth } from '@/auth/useAuth'
import { PriorityBadge, SlaBadge, StatusBadge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input, Select } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { Pagination } from '@/components/ui/Pagination'
import { TableSkeleton } from '@/components/ui/Spinner'
import { fromNow } from '@/lib/format'
import { PRIORITY_LABELS, STATUS_LABELS } from '@/lib/tickets'
import { useDebouncedValue } from '@/lib/useDebouncedValue'

export function TicketsPage() {
  const { isStaff } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '')

  const status = (searchParams.get('status') as TicketStatus | null) ?? undefined
  const priority = (searchParams.get('priority') as TicketPriority | null) ?? undefined
  const assigneeParam = searchParams.get('assignee')
  const sortParam = searchParams.get('sort') ?? 'created_at:desc'
  const page = Number(searchParams.get('page') ?? '1')
  const search = searchParams.get('search') ?? ''

  const [sort, direction] = sortParam.split(':') as [
    NonNullable<TicketFilters['sort']>,
    NonNullable<TicketFilters['direction']>,
  ]

  const filters: TicketFilters = {
    status,
    priority,
    assignee_id: assigneeParam && assigneeParam !== 'unassigned' ? Number(assigneeParam) : undefined,
    unassigned: assigneeParam === 'unassigned',
    search: search || undefined,
    sort,
    direction,
    page,
    per_page: 15,
  }

  const debouncedSearch = useDebouncedValue(searchInput)

  useEffect(() => {
    if (debouncedSearch === search) {
      return
    }

    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)

        if (debouncedSearch) {
          next.set('search', debouncedSearch)
        } else {
          next.delete('search')
        }

        next.delete('page')

        return next
      },
      { replace: true },
    )
  }, [debouncedSearch, search, setSearchParams])

  const ticketsQuery = useQuery({
    queryKey: ['tickets', filters],
    queryFn: () => ticketsApi.list(filters),
    placeholderData: keepPreviousData,
  })

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: metaApi.get,
    staleTime: 5 * 60 * 1000,
  })

  const staffQuery = useQuery({
    queryKey: ['users', 'assignable'],
    queryFn: () => usersApi.list({ per_page: 100 }),
    enabled: isStaff,
  })

  const agents = (staffQuery.data?.data ?? []).filter((user) => user.role !== 'requester')
  const hasFilters = Boolean(status || priority || assigneeParam || search)
  const tickets = ticketsQuery.data?.data ?? []

  const updateFilter = (key: string, value: string | undefined) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous)

      if (value) {
        next.set(key, value)
      } else {
        next.delete(key)
      }

      next.delete('page')

      return next
    })
  }

  const changePage = (nextPage: number) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous)
      next.set('page', String(nextPage))

      return next
    })
  }

  const clearFilters = () => {
    setSearchInput('')
    setSearchParams({})
  }

  return (
    <div>
      <PageHeader
        title="Tickets"
        description="Triage requests, track SLA risk and keep requesters informed."
        actions={
          <Link to="/tickets/new">
            <Button>
              <Plus className="size-4" />
              New ticket
            </Button>
          </Link>
        }
      />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1 xl:min-w-[260px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by reference or subject…"
              className="pl-9"
              aria-label="Search tickets"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:flex xl:items-center">
            <Select
              value={status ?? ''}
              onChange={(event) => updateFilter('status', event.target.value || undefined)}
              aria-label="Filter by status"
              className="xl:w-40"
            >
              <option value="">All statuses</option>
              {metaQuery.data?.data.statuses.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              )) ?? Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>

            <Select
              value={priority ?? ''}
              onChange={(event) => updateFilter('priority', event.target.value || undefined)}
              aria-label="Filter by priority"
              className="xl:w-40"
            >
              <option value="">All priorities</option>
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>

            {isStaff ? (
              <Select
                value={assigneeParam ?? ''}
                onChange={(event) => updateFilter('assignee', event.target.value || undefined)}
                aria-label="Filter by assignee"
                className="xl:w-44"
              >
                <option value="">All assignees</option>
                <option value="unassigned">Unassigned</option>
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}
              </Select>
            ) : null}

            <Select
              value={sortParam}
              onChange={(event) => updateFilter('sort', event.target.value)}
              aria-label="Sort tickets"
              className="xl:w-48"
            >
              <option value="created_at:desc">Newest first</option>
              <option value="created_at:asc">Oldest first</option>
              <option value="priority:desc">Highest priority</option>
              <option value="resolution_due_at:asc">SLA due soonest</option>
              <option value="updated_at:desc">Recently updated</option>
            </Select>
          </div>

          {hasFilters ? (
            <Button variant="ghost" className="shrink-0" onClick={clearFilters}>
              <FilterX className="size-4" />
              Clear
            </Button>
          ) : null}
        </div>
      </Card>

      <div className="mt-4 flex items-center justify-between px-1">
        <p className="text-sm text-slate-500">
          {ticketsQuery.data ? (
            <>
              <span className="font-semibold text-slate-900">{ticketsQuery.data.meta.total}</span>{' '}
              {ticketsQuery.data.meta.total === 1 ? 'ticket' : 'tickets'}
              {hasFilters ? ' matching your filters' : ''}
            </>
          ) : (
            'Loading tickets…'
          )}
        </p>
        {ticketsQuery.isFetching ? <span className="text-xs text-slate-400">Updating…</span> : null}
      </div>

      <div className="mt-2">
        {ticketsQuery.isError ? (
          <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <TriangleAlert className="size-8 text-rose-500" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">Could not load tickets</h3>
            <p className="mt-1 text-sm text-slate-500">Check the API connection and try again.</p>
            <Button variant="secondary" className="mt-5" onClick={() => void ticketsQuery.refetch()}>
              Retry
            </Button>
          </Card>
        ) : ticketsQuery.isLoading ? (
          <Card>
            <TableSkeleton rows={7} />
          </Card>
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={hasFilters ? 'No tickets match these filters' : 'No tickets yet'}
            description={
              hasFilters
                ? 'Try a different status, priority or search term.'
                : 'Create the first request and it will show up in your queue with an SLA target.'
            }
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Link to="/tickets/new">
                  <Button>
                    <Plus className="size-4" />
                    New ticket
                  </Button>
                </Link>
              )
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50/80">
                  <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3.5 sm:px-6">Ticket</th>
                    {isStaff ? <th className="px-3 py-3.5">Requester</th> : null}
                    <th className="px-3 py-3.5">Priority</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-3 py-3.5">SLA</th>
                    <th className="px-3 py-3.5">Assignee</th>
                    <th className="px-5 py-3.5 text-right sm:px-6">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.map((ticket) => (
                    <tr key={ticket.id} className="group transition hover:bg-slate-50/80">
                      <td className="max-w-sm px-5 py-4 sm:px-6">
                        <Link to={`/tickets/${ticket.id}`} className="block">
                          <span className="font-mono text-xs text-slate-400">{ticket.reference}</span>
                          <span className="mt-0.5 flex items-center gap-1.5">
                            <span className="truncate font-medium text-slate-800 group-hover:text-indigo-600">
                              {ticket.subject}
                            </span>
                            <ArrowUpRight className="size-3.5 shrink-0 text-slate-300 opacity-0 transition group-hover:opacity-100" />
                          </span>
                          {ticket.category ? (
                            <span className="mt-0.5 block text-xs text-slate-400">{ticket.category.name}</span>
                          ) : null}
                        </Link>
                      </td>
                      {isStaff ? (
                        <td className="whitespace-nowrap px-3 py-4 text-slate-600">{ticket.requester.name}</td>
                      ) : null}
                      <td className="px-3 py-4">
                        <PriorityBadge priority={ticket.priority} />
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge status={ticket.status} />
                      </td>
                      <td className="px-3 py-4">
                        <SlaBadge status={ticket.sla.status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-slate-600">
                        {ticket.assignee?.name ?? <span className="text-slate-400">Unassigned</span>}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right text-xs text-slate-500 sm:px-6">
                        {fromNow(ticket.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {tickets.map((ticket) => (
                <Link key={ticket.id} to={`/tickets/${ticket.id}`} className="block p-4 transition hover:bg-slate-50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-slate-400">{ticket.reference}</p>
                      <p className="mt-0.5 truncate font-medium text-slate-800">{ticket.subject}</p>
                    </div>
                    <ArrowUpRight className="mt-1 size-4 shrink-0 text-slate-300" />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <StatusBadge status={ticket.status} />
                    <PriorityBadge priority={ticket.priority} />
                    <SlaBadge status={ticket.sla.status} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                    <span>{ticket.assignee?.name ?? 'Unassigned'}</span>
                    <span>{fromNow(ticket.updated_at)}</span>
                  </div>
                </Link>
              ))}
            </div>

            {ticketsQuery.data ? (
              <Pagination
                meta={ticketsQuery.data.meta}
                itemLabel="tickets"
                onPageChange={changePage}
              />
            ) : null}
          </Card>
        )}
      </div>
    </div>
  )
}
