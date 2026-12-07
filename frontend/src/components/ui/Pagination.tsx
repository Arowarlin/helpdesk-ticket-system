import { ChevronLeft, ChevronRight } from 'lucide-react'

import type { PaginationMeta } from '@/api/types'
import { Button } from '@/components/ui/Button'

export function Pagination({
  meta,
  onPageChange,
  itemLabel = 'items',
}: {
  meta: PaginationMeta
  onPageChange: (page: number) => void
  itemLabel?: string
}) {
  if (meta.last_page <= 1) {
    return null
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 sm:px-6">
      <p className="text-sm text-slate-500">
        Showing <span className="font-medium text-slate-700">{meta.from ?? 0}</span>–
        <span className="font-medium text-slate-700">{meta.to ?? 0}</span> of{' '}
        <span className="font-medium text-slate-700">{meta.total}</span> {itemLabel}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={meta.current_page <= 1}
          onClick={() => onPageChange(meta.current_page - 1)}
        >
          <ChevronLeft className="size-4" />
          Previous
        </Button>
        <span className="px-1 text-xs font-medium text-slate-500">
          {meta.current_page} / {meta.last_page}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={meta.current_page >= meta.last_page}
          onClick={() => onPageChange(meta.current_page + 1)}
        >
          Next
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  )
}
