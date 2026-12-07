import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search, ShieldCheck, UserPlus, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm, type Path } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { usersApi } from '@/api'
import { ApiError } from '@/api/client'
import type { Role, User } from '@/api/types'
import { useAuth } from '@/auth/useAuth'
import { Avatar } from '@/components/ui/Avatar'
import { RoleBadge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, Input, Select } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Pagination } from '@/components/ui/Pagination'
import { TableSkeleton } from '@/components/ui/Spinner'
import { formatDate } from '@/lib/format'
import { useDebouncedValue } from '@/lib/useDebouncedValue'

const schema = z
  .object({
    name: z.string().min(2, 'Enter the full name.').max(120),
    email: z.string().min(1, 'Enter an email address.').email('Enter a valid email address.'),
    role: z.enum(['admin', 'agent', 'requester']),
    is_active: z.boolean(),
    password: z.string().optional(),
    password_confirmation: z.string().optional(),
  })
  .refine((values) => !values.password || values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Passwords do not match.',
  })
  .refine(
    (values) =>
      !values.password ||
      (values.password.length >= 8 &&
        /[a-z]/.test(values.password) &&
        /[A-Z]/.test(values.password) &&
        /[0-9]/.test(values.password)),
    {
      path: ['password'],
      message: 'Use 8+ characters with upper, lower case and a number.',
    },
  )

type FormValues = z.infer<typeof schema>

const defaults: FormValues = {
  name: '',
  email: '',
  role: 'agent',
  is_active: true,
  password: '',
  password_confirmation: '',
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return Object.values(error.errors)[0]?.[0] ?? error.message
  }

  return 'The request failed. Check the API connection and try again.'
}

export function UsersPage() {
  const { user: currentUser } = useAuth()
  const queryClient = useQueryClient()
  const [role, setRole] = useState<Role | ''>('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)

  const debouncedSearch = useDebouncedValue(search)

  const usersQuery = useQuery({
    queryKey: ['users', { role, search: debouncedSearch, page }],
    queryFn: () =>
      usersApi.list({
        role: role || undefined,
        search: debouncedSearch || undefined,
        page,
        per_page: 15,
      }),
  })

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  })

  useEffect(() => {
    if (!modalOpen) {
      return
    }

    reset(
      editing
        ? {
            name: editing.name,
            email: editing.email,
            role: editing.role,
            is_active: editing.is_active,
            password: '',
            password_confirmation: '',
          }
        : defaults,
    )
  }, [modalOpen, editing, reset])

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['users'] })
  }

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      usersApi.create({
        name: values.name,
        email: values.email,
        role: values.role,
        is_active: values.is_active,
        password: values.password ?? '',
        password_confirmation: values.password_confirmation ?? '',
      }),
    onSuccess: () => {
      invalidate()
      setModalOpen(false)
      toast.success('User created.')
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        Object.entries(error.errors).forEach(([field, messages]) => {
          setError(field as Path<FormValues>, { message: messages[0] })
        })
      }
      toast.error(errorMessage(error))
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: FormValues }) =>
      usersApi.update(id, {
        name: values.name,
        email: values.email,
        role: values.role,
        is_active: values.is_active,
        ...(values.password
          ? {
              password: values.password,
              password_confirmation: values.password_confirmation ?? '',
            }
          : {}),
      }),
    onSuccess: () => {
      invalidate()
      setModalOpen(false)
      toast.success('User updated.')
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        Object.entries(error.errors).forEach(([field, messages]) => {
          setError(field as Path<FormValues>, { message: messages[0] })
        })
      }
      toast.error(errorMessage(error))
    },
  })

  const onSubmit = (values: FormValues) => {
    if (!editing && !values.password) {
      setError('password', { message: 'A password is required for a new user.' })
      return
    }

    if (editing) {
      updateMutation.mutate({ id: editing.id, values })
    } else {
      createMutation.mutate(values)
    }
  }

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (user: User) => {
    setEditing(user)
    setModalOpen(true)
  }

  const users = usersQuery.data?.data ?? []

  return (
    <div>
      <PageHeader
        title="Team"
        description="Manage administrators, support agents and requester accounts."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Add user
          </Button>
        }
      />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Search by name or email…"
              className="pl-9"
              aria-label="Search users"
            />
          </div>
          <Select
            value={role}
            onChange={(event) => {
              setRole(event.target.value as Role | '')
              setPage(1)
            }}
            className="sm:w-52"
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            <option value="admin">Administrators</option>
            <option value="agent">Support agents</option>
            <option value="requester">Requesters</option>
          </Select>
        </div>
      </Card>

      <div className="mt-2 flex items-center justify-between px-1 py-3">
        <p className="text-sm text-slate-500">
          {usersQuery.data ? (
            <>
              <span className="font-semibold text-slate-900">{usersQuery.data.meta.total}</span>{' '}
              {usersQuery.data.meta.total === 1 ? 'user' : 'users'}
            </>
          ) : (
            'Loading users…'
          )}
        </p>
      </div>

      {usersQuery.isLoading ? (
        <Card>
          <TableSkeleton rows={7} />
        </Card>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users match your filters"
          description="Try a different role or search term, or add a new team member."
          action={
            <Button variant="secondary" onClick={() => { setSearch(''); setRole('') }}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3.5 sm:px-6">User</th>
                  <th className="px-3 py-3.5">Role</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="hidden px-3 py-3.5 sm:table-cell">Joined</th>
                  <th className="px-5 py-3.5 text-right sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => (
                  <tr key={user.id} className="transition hover:bg-slate-50/80">
                    <td className="px-5 py-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <Avatar name={user.name} size="sm" />
                        <div>
                          <p className="flex items-center gap-2 font-medium text-slate-800">
                            {user.name}
                            {currentUser?.id === user.id ? (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                                You
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs text-slate-400">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <RoleBadge role={user.role} />
                    </td>
                    <td className="px-3 py-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                        <span
                          className={cnStatus(user.is_active)}
                          aria-hidden="true"
                        />
                        {user.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="hidden px-3 py-4 text-xs text-slate-500 sm:table-cell">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="px-5 py-4 text-right sm:px-6">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(user)}>
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {usersQuery.data ? (
            <Pagination meta={usersQuery.data.meta} itemLabel="users" onPageChange={setPage} />
          ) : null}
        </Card>
      )}

      <div className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-indigo-500" />
        <p>
          Administrators manage users and SLA policies. Agents can view all tickets and only the active
          staff directory needed for assignment. Requesters can only access their own tickets.
        </p>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit user' : 'Add user'}
        description={
          editing
            ? 'Update the account details and access level.'
            : 'Create an administrator, agent or requester account.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="user-form"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              <UserPlus className="size-4" />
              {editing ? 'Save changes' : 'Create user'}
            </Button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="Full name" htmlFor="user-name" error={errors.name?.message} required>
            <Input id="user-name" invalid={Boolean(errors.name)} {...register('name')} />
          </Field>

          <Field label="Email address" htmlFor="user-email" error={errors.email?.message} required>
            <Input
              id="user-email"
              type="email"
              invalid={Boolean(errors.email)}
              {...register('email')}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role" htmlFor="user-role" error={errors.role?.message} required>
              <Select id="user-role" {...register('role')}>
                <option value="admin">Administrator</option>
                <option value="agent">Support agent</option>
                <option value="requester">Requester</option>
              </Select>
            </Field>

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  {...register('is_active')}
                />
                Active account
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Password"
              htmlFor="user-password"
              error={errors.password?.message}
              hint={editing ? 'Leave blank to keep the current password.' : 'Minimum 8 characters.'}
              required={!editing}
            >
              <Input
                id="user-password"
                type="password"
                autoComplete="new-password"
                invalid={Boolean(errors.password)}
                {...register('password')}
              />
            </Field>

            <Field
              label="Confirm password"
              htmlFor="user-password-confirmation"
              error={errors.password_confirmation?.message}
            >
              <Input
                id="user-password-confirmation"
                type="password"
                autoComplete="new-password"
                {...register('password_confirmation')}
              />
            </Field>
          </div>

          {editing && currentUser?.id === editing.id ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
              You cannot deactivate your own account or remove your own administrator role.
            </p>
          ) : null}
        </form>
      </Modal>
    </div>
  )
}

function cnStatus(active: boolean): string {
  return `size-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-400'}`
}
