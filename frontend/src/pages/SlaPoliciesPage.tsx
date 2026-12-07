import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock3, Info, Pencil, ShieldCheck, Timer } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { slaApi } from '@/api'
import { ApiError } from '@/api/client'
import type { SlaPolicy, TicketPriority } from '@/api/types'
import { Badge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Input, Select } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { formatDate, formatMinutes } from '@/lib/format'
import { PRIORITY_LABELS, PRIORITY_TONES } from '@/lib/tickets'

const schema = z
  .object({
    response_minutes: z
      .string()
      .min(1, 'Enter a response target.')
      .refine((value) => Number(value) >= 1 && Number(value) <= 43200, 'Use between 1 and 43,200 minutes.'),
    resolution_minutes: z
      .string()
      .min(1, 'Enter a resolution target.')
      .refine((value) => Number(value) >= 1 && Number(value) <= 43200, 'Use between 1 and 43,200 minutes.'),
    is_active: z.boolean(),
  })
  .refine((values) => Number(values.resolution_minutes) >= Number(values.response_minutes), {
    path: ['resolution_minutes'],
    message: 'Resolution must be greater than or equal to the response target.',
  })

type FormValues = z.infer<typeof schema>

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return Object.values(error.errors)[0]?.[0] ?? error.message
  }

  return 'The request failed. Check the API connection and try again.'
}

export function SlaPoliciesPage() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<SlaPolicy | null>(null)

  const policiesQuery = useQuery({
    queryKey: ['sla-policies'],
    queryFn: slaApi.list,
  })

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { response_minutes: '30', resolution_minutes: '240', is_active: true },
  })

  const updateMutation = useMutation({
    mutationFn: ({ policy, values }: { policy: SlaPolicy; values: FormValues }) =>
      slaApi.update(policy.id, {
        response_minutes: Number(values.response_minutes),
        resolution_minutes: Number(values.resolution_minutes),
        is_active: values.is_active,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sla-policies'] })
      void queryClient.invalidateQueries({ queryKey: ['tickets'] })
      void queryClient.invalidateQueries({ queryKey: ['ticket'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setEditing(null)
      toast.success('SLA policy updated. Active tickets were recalculated.')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const openEditor = (policy: SlaPolicy) => {
    reset({
      response_minutes: String(policy.response_minutes),
      resolution_minutes: String(policy.resolution_minutes),
      is_active: policy.is_active,
    })
    setEditing(policy)
  }

  const policies = [...(policiesQuery.data?.data ?? [])].sort(
    (a, b) =>
      ['urgent', 'high', 'medium', 'low'].indexOf(a.priority) -
      ['urgent', 'high', 'medium', 'low'].indexOf(b.priority),
  )

  const responsePreview = Number(watch('response_minutes'))
  const resolutionPreview = Number(watch('resolution_minutes'))

  return (
    <div>
      <PageHeader
        title="SLA policies"
        description="Set response and resolution targets for each priority. Times use calendar minutes."
      />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm text-indigo-900">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-indigo-600" />
        <div>
          <p className="font-semibold">Policies apply to unresolved tickets immediately.</p>
          <p className="mt-0.5 text-xs leading-relaxed text-indigo-800/80">
            Saving a policy recalculates response and resolution deadlines for every unresolved ticket of
            that priority, measured from its creation time. Resolved tickets keep their SLA outcome.
          </p>
        </div>
      </div>

      {policiesQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-56 animate-pulse rounded-2xl bg-slate-200/60" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {policies.map((policy) => (
            <Card key={policy.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <Timer className="size-5" />
                  </span>
                  <div>
                    <Badge className={PRIORITY_TONES[policy.priority]}>
                      {PRIORITY_LABELS[policy.priority]} priority
                    </Badge>
                    <p className="mt-1 text-xs text-slate-400">Policy #{policy.id}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    policy.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${policy.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`}
                  />
                  {policy.is_active ? 'Active' : 'Paused'}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Clock3 className="size-3.5" />
                    First response
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">
                    {formatMinutes(policy.response_minutes)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Clock3 className="size-3.5" />
                    Resolution
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">
                    {formatMinutes(policy.resolution_minutes)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <p className="text-[11px] text-slate-400">
                  Updated {formatDate(policy.updated_at)}
                </p>
                <Button variant="ghost" size="sm" onClick={() => openEditor(policy)}>
                  <Pencil className="size-3.5" />
                  Edit policy
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
        <Info className="mt-0.5 size-4 shrink-0 text-slate-400" />
        <p>
          SLA status moves from <span className="font-medium text-slate-700">on track</span> to{' '}
          <span className="font-medium text-slate-700">at risk</span> when 20% or less of the resolution
          window remains, and to <span className="font-medium text-slate-700">breached</span> after the due
          time. A scheduled command refreshes stored statuses every five minutes.
        </p>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${PRIORITY_LABELS[editing.priority as TicketPriority]} SLA policy` : 'Edit SLA policy'}
        description="Response and resolution targets are measured from ticket creation."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="sla-form"
              isLoading={updateMutation.isPending}
            >
              Save policy
            </Button>
          </>
        }
      >
        <form
          id="sla-form"
          className="space-y-4"
          noValidate
          onSubmit={handleSubmit((values) => {
            if (editing) {
              updateMutation.mutate({ policy: editing, values })
            }
          })}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="First response (minutes)"
              htmlFor="response-minutes"
              error={errors.response_minutes?.message}
              hint={`≈ ${formatMinutes(Number.isFinite(responsePreview) ? responsePreview : 0)}`}
              required
            >
              <Input
                id="response-minutes"
                type="number"
                min={1}
                max={43200}
                invalid={Boolean(errors.response_minutes)}
                {...register('response_minutes')}
              />
            </Field>

            <Field
              label="Resolution (minutes)"
              htmlFor="resolution-minutes"
              error={errors.resolution_minutes?.message}
              hint={`≈ ${formatMinutes(Number.isFinite(resolutionPreview) ? resolutionPreview : 0)}`}
              required
            >
              <Input
                id="resolution-minutes"
                type="number"
                min={1}
                max={43200}
                invalid={Boolean(errors.resolution_minutes)}
                {...register('resolution_minutes')}
              />
            </Field>
          </div>

          <Field label="Status" htmlFor="sla-active">
            <Select id="sla-active" {...register('is_active', { setValueAs: (value) => value === 'true' })}>
              <option value="true">Active — targets are applied to new and unresolved tickets</option>
              <option value="false">Paused — no SLA targets are assigned</option>
            </Select>
          </Field>

          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
            Saving recalculates deadlines for all unresolved tickets of this priority. This can move tickets
            into the at-risk or breached state immediately.
          </p>
        </form>
      </Modal>
    </div>
  )
}
