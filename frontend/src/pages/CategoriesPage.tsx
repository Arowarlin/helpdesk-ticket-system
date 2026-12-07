import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FolderPlus, Pencil, Tags, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { categoriesApi } from '@/api'
import { ApiError } from '@/api/client'
import type { Category } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'

const schema = z.object({
  name: z.string().min(2, 'Enter a category name.').max(80, 'Keep the name under 80 characters.'),
  description: z.string().max(255, 'Keep the description under 255 characters.').optional(),
})

type FormValues = z.infer<typeof schema>

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return Object.values(error.errors)[0]?.[0] ?? error.message
  }

  return 'The request failed. Check the API connection and try again.'
}

export function CategoriesPage() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesApi.list,
  })

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', description: '' },
  })

  useEffect(() => {
    if (!modalOpen) {
      return
    }

    reset(editing ? { name: editing.name, description: editing.description ?? '' } : { name: '', description: '' })
  }, [modalOpen, editing, reset])

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['categories'] })
    void queryClient.invalidateQueries({ queryKey: ['tickets'] })
  }

  const saveMutation = useMutation({
    mutationFn: (values: FormValues) => {
      const payload = { name: values.name, description: values.description || null }

      return editing
        ? categoriesApi.update(editing.id, payload)
        : categoriesApi.create(payload)
    },
    onSuccess: () => {
      invalidate()
      setModalOpen(false)
      toast.success(editing ? 'Category updated.' : 'Category created.')
    },
    onError: (error) => {
      if (error instanceof ApiError && error.errors.name) {
        setError('name', { message: error.errors.name[0] })
      }
      toast.error(errorMessage(error))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => categoriesApi.remove(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
      toast.success('Category deleted.')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (category: Category) => {
    setEditing(category)
    setModalOpen(true)
  }

  const categories = categoriesQuery.data?.data ?? []

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Group incoming requests so reporting and routing stay meaningful."
        actions={
          <Button onClick={openCreate}>
            <FolderPlus className="size-4" />
            Add category
          </Button>
        }
      />

      {categoriesQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-44 animate-pulse rounded-2xl bg-slate-200/60" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories yet"
          description="Create categories such as Hardware, Software or Billing to organise tickets."
          action={
            <Button onClick={openCreate}>
              <FolderPlus className="size-4" />
              Add category
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <Card key={category.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Tags className="size-5" />
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(category)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label={`Edit ${category.name}`}
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(category)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Delete ${category.name}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">{category.name}</h2>
              <p className="mt-1 flex-1 text-sm leading-relaxed text-slate-500">
                {category.description || 'No description yet.'}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-400">Slug: {category.slug}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {category.tickets_count ?? 0} {category.tickets_count === 1 ? 'ticket' : 'tickets'}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit category' : 'New category'}
        description={
          editing ? 'Rename the category or refine its description.' : 'Add a category for incoming requests.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="category-form"
              isLoading={saveMutation.isPending}
            >
              {editing ? 'Save changes' : 'Create category'}
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} className="space-y-4" noValidate>
          <Field label="Name" htmlFor="category-name" error={errors.name?.message} required>
            <Input
              id="category-name"
              placeholder="e.g. Hardware"
              invalid={Boolean(errors.name)}
              {...register('name')}
            />
          </Field>
          <Field
            label="Description"
            htmlFor="category-description"
            error={errors.description?.message}
            hint="Optional. Help agents pick the right category."
          >
            <Textarea
              id="category-description"
              rows={3}
              placeholder="What belongs in this category?"
              invalid={Boolean(errors.description)}
              {...register('description')}
            />
          </Field>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete category?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
            >
              Delete category
            </Button>
          </>
        }
      >
        <div className="flex gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <TriangleAlert className="size-5" />
          </span>
          <p className="text-sm leading-relaxed text-slate-600">
            <span className="font-semibold text-slate-900">{deleting?.name}</span> will be removed. Its{' '}
            {deleting?.tickets_count ?? 0} existing ticket(s) will remain, but become uncategorised.
          </p>
        </div>
      </Modal>
    </div>
  )
}
