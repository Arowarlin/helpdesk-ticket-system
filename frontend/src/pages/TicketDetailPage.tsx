import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowLeftRight, CheckCircle2, Clock3, Lock, MessageSquare, Play, RotateCcw, Send, ShieldAlert, Trash2, XCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { categoriesApi, metaApi, ticketsApi, usersApi } from '@/api'
import { ApiError } from '@/api/client'
import type { Comment, TicketStatus, UpdateTicketInput } from '@/api/types'
import { useAuth } from '@/auth/useAuth'
import { ActivityTimeline } from '@/components/tickets/ActivityTimeline'
import { SlaMeter } from '@/components/tickets/SlaMeter'
import { PriorityBadge, SlaBadge, StatusBadge } from '@/components/ui/Badges'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Field, Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/lib/cn'
import { formatDateTime, fromNow } from '@/lib/format'
import {
  allowedTransitions,
  PRIORITY_LABELS,
  STATUS_LABELS,
  transitionLabel,
} from '@/lib/tickets'

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    return Object.values(error.errors)[0]?.[0] ?? error.message
  }

  return 'Something went wrong. Check the API connection and try again.'
}

function TransitionIcon({ status }: { status: TicketStatus }) {
  if (status === 'resolved') return <CheckCircle2 className="size-4" />
  if (status === 'closed') return <XCircle className="size-4" />
  if (status === 'open') return <RotateCcw className="size-4" />
  if (status === 'in_progress') return <Play className="size-4" />

  return <Clock3 className="size-4" />
}

function CommentItem({ comment }: { comment: Comment }) {
  return (
    <article
      className={cn(
        'rounded-2xl border p-4 sm:p-5',
        comment.is_internal ? 'border-amber-200 bg-amber-50/70' : 'border-slate-200 bg-white',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Avatar name={comment.user.name} size="sm" />
          <div>
            <p className="text-sm font-semibold text-slate-900">{comment.user.name}</p>
            <p className="text-xs text-slate-400">{comment.user.role_label}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {comment.is_internal ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              <Lock className="size-3" />
              Internal note
            </span>
          ) : null}
          <time className="text-xs text-slate-400">{fromNow(comment.created_at)}</time>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{comment.body}</p>
    </article>
  )
}

export function TicketDetailPage() {
  const { id: rawId } = useParams()
  const id = Number(rawId)
  const isValidId = Number.isInteger(id) && id > 0
  const { user, isStaff, isAdmin } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<'conversation' | 'activity'>('conversation')
  const [commentBody, setCommentBody] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const ticketQuery = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => ticketsApi.get(id),
    enabled: isValidId,
  })

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: metaApi.get,
    staleTime: 5 * 60 * 1000,
    enabled: isValidId,
  })

  const commentsQuery = useQuery({
    queryKey: ['ticket', id, 'comments'],
    queryFn: () => ticketsApi.comments(id),
    enabled: isValidId,
  })

  const activitiesQuery = useQuery({
    queryKey: ['ticket', id, 'activities'],
    queryFn: () => ticketsApi.activities(id),
    enabled: isValidId && isStaff,
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesApi.list,
    enabled: isStaff,
  })

  const staffQuery = useQuery({
    queryKey: ['users', 'assignable'],
    queryFn: () => usersApi.list({ per_page: 100 }),
    enabled: isStaff,
  })

  const invalidateTicket = () => {
    void queryClient.invalidateQueries({ queryKey: ['ticket', id] })
    void queryClient.invalidateQueries({ queryKey: ['tickets'] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const updateMutation = useMutation({
    mutationFn: (input: UpdateTicketInput) => ticketsApi.update(id, input),
    onSuccess: () => {
      invalidateTicket()
      toast.success('Ticket updated.')
    },
    onError: (error) => toast.error(describeError(error)),
  })

  const assignMutation = useMutation({
    mutationFn: (assigneeId: number | null) => ticketsApi.assign(id, assigneeId),
    onSuccess: () => {
      invalidateTicket()
      toast.success('Assignment updated.')
    },
    onError: (error) => toast.error(describeError(error)),
  })

  const transitionMutation = useMutation({
    mutationFn: (status: TicketStatus) => ticketsApi.transition(id, status),
    onSuccess: (_, status) => {
      invalidateTicket()
      void queryClient.invalidateQueries({ queryKey: ['ticket', id, 'activities'] })
      toast.success(`Ticket moved to ${STATUS_LABELS[status]}.`)
    },
    onError: (error) => toast.error(describeError(error)),
  })

  const commentMutation = useMutation({
    mutationFn: ({ body, internal }: { body: string; internal: boolean }) =>
      ticketsApi.addComment(id, body, internal),
    onSuccess: () => {
      setCommentBody('')
      setIsInternal(false)
      void queryClient.invalidateQueries({ queryKey: ['ticket', id, 'comments'] })
      void queryClient.invalidateQueries({ queryKey: ['ticket', id, 'activities'] })
      invalidateTicket()
      toast.success('Reply added.')
    },
    onError: (error) => toast.error(describeError(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: () => ticketsApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tickets'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Ticket deleted.')
      navigate('/tickets', { replace: true })
    },
    onError: (error) => toast.error(describeError(error)),
  })

  if (!isValidId) {
    return (
      <Card className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <AlertCircle className="size-8 text-slate-400" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">Ticket not found</h2>
        <p className="mt-1 text-sm text-slate-500">The ticket identifier is not valid.</p>
        <Link to="/tickets" className="mt-5">
          <Button variant="secondary">Back to tickets</Button>
        </Link>
      </Card>
    )
  }

  if (ticketQuery.isLoading) {
    return (
      <div className="animate-pulse space-y-5">
        <div className="h-10 w-40 rounded-lg bg-slate-200/70" />
        <div className="h-24 rounded-2xl bg-slate-200/60" />
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="h-[32rem] rounded-2xl bg-slate-200/60 lg:col-span-2" />
          <div className="h-[32rem] rounded-2xl bg-slate-200/60" />
        </div>
      </div>
    )
  }

  if (ticketQuery.isError || !ticketQuery.data) {
    const error = ticketQuery.error
    const forbidden = error instanceof ApiError && error.status === 403

    return (
      <Card className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <ShieldAlert className="size-8 text-rose-500" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          {forbidden ? 'You cannot view this ticket' : 'Ticket not found'}
        </h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          {forbidden
            ? 'Requesters can only access their own tickets. Contact an administrator if you need access.'
            : 'The ticket may have been deleted or the API is unavailable.'}
        </p>
        <Link to="/tickets" className="mt-5">
          <Button variant="secondary">Back to tickets</Button>
        </Link>
      </Card>
    )
  }

  const ticket = ticketQuery.data.data
  const comments = commentsQuery.data?.data ?? []
  const activities = activitiesQuery.data?.data ?? []
  const transitions = allowedTransitions(ticket.status, user?.role ?? 'requester', metaQuery.data?.data)
  const staff = (staffQuery.data?.data ?? []).filter((member) => member.role !== 'requester')
  const isClosedForRequester = !isStaff && ticket.status === 'closed'

  const handleComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!commentBody.trim()) {
      toast.error('Write a reply before sending.')
      return
    }

    commentMutation.mutate({ body: commentBody.trim(), internal: isInternal })
  }

  return (
    <div>
      <PageHeader
        backTo={{ to: '/tickets', label: 'Back to tickets' }}
        title={ticket.subject}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-xs text-slate-400">{ticket.reference}</span>
            <span aria-hidden="true">·</span>
            <span>Opened {fromNow(ticket.created_at)}</span>
            <span aria-hidden="true">·</span>
            <span>by {ticket.requester.name}</span>
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <SlaBadge status={ticket.sla.status} />
          </div>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader
              title="Request"
              description={`Created ${formatDateTime(ticket.created_at)}`}
              action={
                <span className="rounded-lg bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-500">
                  {ticket.reference}
                </span>
              }
            />
            <div className="px-5 pb-6 pt-4 sm:px-6">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{ticket.description}</p>
            </div>
          </Card>

          <Card>
            <div className="flex gap-1 border-b border-slate-200 px-3 pt-3 sm:px-4">
              <button
                type="button"
                onClick={() => setTab('conversation')}
                className={cn(
                  'inline-flex items-center gap-2 rounded-t-lg border-b-2 px-3 py-2.5 text-sm font-medium transition',
                  tab === 'conversation'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-700',
                )}
              >
                <MessageSquare className="size-4" />
                Conversation
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {comments.length}
                </span>
              </button>
              {isStaff ? (
                <button
                  type="button"
                  onClick={() => setTab('activity')}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-t-lg border-b-2 px-3 py-2.5 text-sm font-medium transition',
                    tab === 'activity'
                      ? 'border-indigo-600 text-indigo-700'
                      : 'border-transparent text-slate-500 hover:text-slate-700',
                  )}
                >
                  <ArrowLeftRight className="size-4" />
                  Activity
                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {activities.length}
                  </span>
                </button>
              ) : null}
            </div>

            {tab === 'conversation' ? (
              <div className="space-y-4 p-4 sm:p-6">
                {commentsQuery.isLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 2 }).map((_, index) => (
                      <div key={index} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
                    ))}
                  </div>
                ) : comments.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center">
                    <MessageSquare className="mx-auto size-6 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-600">No replies yet</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {isStaff ? 'Send the first public reply or leave an internal note.' : 'An agent will reply here.'}
                    </p>
                  </div>
                ) : (
                  comments.map((comment) => <CommentItem key={comment.id} comment={comment} />)
                )}

                {isClosedForRequester ? (
                  <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                    <Lock className="mt-0.5 size-4 shrink-0 text-slate-400" />
                    This ticket is closed. Reopen it from the actions panel to continue the conversation.
                  </div>
                ) : (
                  <form onSubmit={handleComment} className="border-t border-slate-100 pt-5">
                    <Field label={isStaff ? 'Reply or internal note' : 'Reply'} htmlFor="comment">
                      <Textarea
                        id="comment"
                        rows={4}
                        value={commentBody}
                        onChange={(event) => setCommentBody(event.target.value)}
                        placeholder={
                          isStaff
                            ? 'Write a reply to the requester or an internal note for your team…'
                            : 'Add more information for the support team…'
                        }
                      />
                    </Field>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      {isStaff ? (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                          <input
                            type="checkbox"
                            checked={isInternal}
                            onChange={(event) => setIsInternal(event.target.checked)}
                            className="size-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                          />
                          Internal note (hidden from requester)
                        </label>
                      ) : (
                        <span className="text-xs text-slate-400">Replies are visible to the support team.</span>
                      )}
                      <Button type="submit" isLoading={commentMutation.isPending}>
                        {isInternal ? <Lock className="size-4" /> : <Send className="size-4" />}
                        {isInternal ? 'Save note' : 'Send reply'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="p-5 sm:p-6">
                {activitiesQuery.isLoading ? (
                  <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
                ) : activities.length === 0 ? (
                  <p className="text-sm text-slate-500">No activity recorded yet.</p>
                ) : (
                  <ActivityTimeline activities={activities} />
                )}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Workflow actions" description="Available for the current status" />
            <div className="space-y-2 p-5 sm:p-6">
              {metaQuery.isLoading ? (
                <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
              ) : transitions.length === 0 ? (
                <p className="text-sm text-slate-500">No status transitions are available for this ticket.</p>
              ) : (
                transitions.map((status) => (
                  <Button
                    key={status}
                    variant={
                      status === 'open' || status === 'pending' ? 'secondary' : 'primary'
                    }
                    className="w-full"
                    disabled={transitionMutation.isPending}
                    isLoading={transitionMutation.isPending && transitionMutation.variables === status}
                    onClick={() => transitionMutation.mutate(status)}
                  >
                    <TransitionIcon status={status} />
                    {transitionLabel(status)}
                  </Button>
                ))
              )}
              <p className="pt-1 text-[11px] leading-relaxed text-slate-400">
                Transitions follow the workflow matrix and your role.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Details" />
            <dl className="space-y-4 p-5 text-sm sm:p-6">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Requester</dt>
                <dd className="mt-2 flex items-center gap-3">
                  <Avatar name={ticket.requester.name} size="sm" />
                  <span>
                    <span className="block font-medium text-slate-800">{ticket.requester.name}</span>
                    <span className="block text-xs text-slate-400">{ticket.requester.email}</span>
                  </span>
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Assignee</dt>
                <dd className="mt-1.5">
                  {isStaff ? (
                    <Select
                      value={ticket.assignee?.id ?? ''}
                      onChange={(event) =>
                        assignMutation.mutate(event.target.value ? Number(event.target.value) : null)
                      }
                      disabled={assignMutation.isPending}
                      aria-label="Assignee"
                    >
                      <option value="">Unassigned</option>
                      {staff.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <span className="text-slate-700">{ticket.assignee?.name ?? 'Unassigned'}</span>
                  )}
                </dd>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Priority</dt>
                  <dd className="mt-1.5">
                    {isStaff ? (
                      <Select
                        value={ticket.priority}
                        onChange={(event) =>
                          updateMutation.mutate({
                            priority: event.target.value as NonNullable<UpdateTicketInput['priority']>,
                          })
                        }
                        disabled={updateMutation.isPending}
                        aria-label="Priority"
                      >
                        {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <PriorityBadge priority={ticket.priority} />
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Category</dt>
                  <dd className="mt-1.5">
                    {isStaff ? (
                      <Select
                        value={ticket.category?.id ?? ''}
                        onChange={(event) =>
                          updateMutation.mutate({
                            category_id: event.target.value ? Number(event.target.value) : null,
                          })
                        }
                        disabled={updateMutation.isPending}
                        aria-label="Category"
                      >
                        <option value="">Uncategorised</option>
                        {(categoriesQuery.data?.data ?? []).map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <span className="text-slate-700">{ticket.category?.name ?? 'Uncategorised'}</span>
                    )}
                  </dd>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Created</dt>
                  <dd className="mt-1 text-xs text-slate-600">{formatDateTime(ticket.created_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">First reply</dt>
                  <dd className="mt-1 text-xs text-slate-600">{formatDateTime(ticket.first_responded_at)}</dd>
                </div>
                {ticket.resolved_at ? (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Resolved</dt>
                    <dd className="mt-1 text-xs text-slate-600">{formatDateTime(ticket.resolved_at)}</dd>
                  </div>
                ) : null}
                {ticket.closed_at ? (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Closed</dt>
                    <dd className="mt-1 text-xs text-slate-600">{formatDateTime(ticket.closed_at)}</dd>
                  </div>
                ) : null}
              </div>
            </dl>
          </Card>

          <Card>
            <SlaMeter ticket={ticket} />
          </Card>

          {isAdmin ? (
            <Card className="border-rose-100">
              <div className="p-5 sm:p-6">
                <p className="text-sm font-semibold text-slate-900">Danger zone</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Deleting a ticket also removes its replies and activity history. This cannot be undone.
                </p>
                <Button variant="danger" size="sm" className="mt-4" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="size-4" />
                  Delete ticket
                </Button>
              </div>
            </Card>
          ) : null}
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this ticket?"
        description={`${ticket.reference} will be permanently removed.`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              Delete ticket
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          All replies, internal notes and audit entries for this ticket will be deleted with it. Export any
          information you need before continuing.
        </p>
      </Modal>
    </div>
  )
}
