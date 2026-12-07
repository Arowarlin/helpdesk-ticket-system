import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Compass className="size-7" />
      </span>
      <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-indigo-600">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The page you are looking for does not exist or may have moved. Head back to the workspace to keep
        working.
      </p>
      <Link to="/" className="mt-6">
        <Button variant="secondary">
          <ArrowLeft className="size-4" />
          Back to overview
        </Button>
      </Link>
    </div>
  )
}
