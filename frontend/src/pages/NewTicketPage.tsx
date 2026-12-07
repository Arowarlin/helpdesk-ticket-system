import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowRight, Info, LifeBuoy } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'

import { categoriesApi, ticketsApi, usersApi } from '@/api'
import { ApiError } from '@/api/client'
import type { TicketPriority } from '@/api/types'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { PRIORITY_LABELS } from '@/lib/tickets'

const schema = z.object({
  subject: z
    .string()
    .min(5, 'Give the ticket a clear subject of at least 5 characters.')
    .max(160, 'Keep the subject under 160 characters.'),
  description: z
    .string()
    .min(10, 'Describe the issue with at least 10 characters.')
    .max(10000, 'Keep the description under 10,000 characters.'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  category_id: z.string().optional(),
  assignee_id: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function NewTicketPage() {
  const { isStaff } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesApi.list,
  })

  const staffQuery = useQuery({
    queryKey: ['users', 'assignable'],
    queryFn: () => usersApi.list({ per_page: 100 }),
    enabled: isStaff,
  })

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      subject: '',
      description: '',
      priority: 'medium',
      category_id: '',
      assignee_id: '',
    },
  })

  const mutation = useMutation({
    mutationFn: ticketsApi.create,
    onSuccess: ({ data }) => {
      void queryClient.invalidateQueries({ queryKey: ['tickets'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(`Ticket ${data.reference} created.`)
      navigate(`/tickets/${data.id}`)
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        const firstError = Object.values(error.errors)[0]?.[0]
        setServerError(firstError ?? error.message)
      } else {
        setServerError('Could not create the ticket. Check the API connection and try again.')
      }
    },
  })

  const onSubmit = (values: FormValues) => {
    setServerError(null)

    mutation.mutate({
      subject: values.subject,
      description: values.description,
      priority: values.priority as TicketPriority,
      category_id: values.category_id ? Number(values.category_id) : null,
      assignee_id: values.assignee_id ? Number(values.assignee_id) : null,
    })
  }

  const selectedPriority = watch('priority')

  return (
    <div>
      <PageHeader
        title="New ticket"
        description="Describe the request clearly so the right person can act quickly."
        backTo={{ to: '/tickets', label: 'Back to tickets' }}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5 lg:grid-cols-3" noValidate>
        <div className="space-y-5 lg:col-span-2">
          {serverError ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p>{serverError}</p>
            </div>
          ) : null}

          <Card>
            <CardHeader title="Request details" description="What do you need help with?" />
            <div className="space-y-5 p-5 sm:p-6">
              <Field label="Subject" htmlFor="subject" error={errors.subject?.message} required>
                <Input
                  id="subject"
                  placeholder="Short summary of the issue"
                  invalid={Boolean(errors.subject)}
                  {...register('subject')}
                />
              </Field>

              <Field
                label="Description"
                htmlFor="description"
                error={errors.description?.message}
                hint="Include what happened, what you expected, and any error messages."
                required
              >
                <Textarea
                  id="description"
                  rows={8}
                  placeholder="Describe the issue in detail…"
                  invalid={Boolean(errors.description)}
                  {...register('description')}
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Priority" htmlFor="priority" error={errors.priority?.message} required>
                  <Select id="priority" invalid={Boolean(errors.priority)} {...register('priority')}>
                    {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Category" htmlFor="category_id" error={errors.category_id?.message}>
                  <Select id="category_id" {...register('category_id')}>
                    <option value="">No category</option>
                    {(categoriesQuery.data?.data ?? []).map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              {isStaff ? (
                <Field
                  label="Assign to"
                  htmlFor="assignee_id"
                  hint="Leave unassigned to triage later."
                  error={errors.assignee_id?.message}
                >
                  <Select id="assignee_id" {...register('assignee_id')}>
                    <option value="">Unassigned</option>
                    {(staffQuery.data?.data ?? [])
                      .filter((user) => user.role !== 'requester')
                      .map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name} · {user.role_label}
                        </option>
                      ))}
                  </Select>
                </Field>
              ) : null}
            </div>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/tickets">
              <Button variant="secondary">Cancel</Button>
            </Link>
            <Button type="submit" size="lg" isLoading={mutation.isPending}>
              Create ticket
              {!mutation.isPending ? <ArrowRight className="size-4" /> : null}
            </Button>
          </div>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader title="What happens next" />
            <ol className="space-y-4 p-5 text-sm text-slate-600 sm:p-6">
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                  1
                </span>
                <span>Your ticket receives a readable reference and enters the open queue.</span>
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                  2
                </span>
                <span>An agent is assigned and replies in the conversation timeline.</span>
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                  3
                </span>
                <span>When resolved, you can reopen or close the ticket from its detail page.</span>
              </li>
            </ol>
          </Card>

          <Card className="border-indigo-100 bg-indigo-50/60">
            <div className="flex gap-3 p-5 sm:p-6">
              <LifeBuoy className="mt-0.5 size-5 shrink-0 text-indigo-600" />
              <div>
                <p className="text-sm font-semibold text-indigo-900">SLA starts immediately</p>
                <p className="mt-1 text-xs leading-relaxed text-indigo-800/80">
                  Response and resolution targets come from the SLA policy for the priority you choose
                  {selectedPriority ? ` (${PRIORITY_LABELS[selectedPriority]})` : ''}. Administrators can
                  tune these policies without changing the workflow.
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex gap-3 p-5 sm:p-6">
              <Info className="mt-0.5 size-5 shrink-0 text-slate-400" />
              <p className="text-xs leading-relaxed text-slate-500">
                Never include passwords, access tokens or full card numbers in a ticket. Use the internal
                note feature for sensitive operational context.
              </p>
            </div>
          </Card>
        </aside>
      </form>
    </div>
  )
}
