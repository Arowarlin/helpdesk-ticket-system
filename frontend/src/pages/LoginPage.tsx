import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/useAuth'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'

const schema = z.object({
  email: z.string().min(1, 'Enter your email address.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

type FormValues = z.infer<typeof schema>

const demoAccounts = [
  { label: 'Administrator', email: 'admin@helpdesk.test' },
  { label: 'Support agent', email: 'agent@helpdesk.test' },
  { label: 'Requester', email: 'requester@helpdesk.test' },
]

const showDemoAccounts = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== 'false'
const allowDemoAdmin = import.meta.env.VITE_DEMO_ALLOW_ADMIN !== 'false'
const visibleDemoAccounts = demoAccounts.filter(
  (account) => allowDemoAdmin || account.label !== 'Administrator',
)

interface LocationState {
  from?: string
}

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  if (user) {
    const destination = (location.state as LocationState | null)?.from ?? '/'
    return <Navigate to={destination} replace />
  }

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    setIsSubmitting(true)

    try {
      await login(values.email, values.password)
      const destination = (location.state as LocationState | null)?.from ?? '/'
      navigate(destination, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.errors.email?.[0] ?? error.message)
      } else {
        setServerError('Unable to reach the API. Check that the backend is running.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <div>
        <p className="text-sm font-semibold text-indigo-600">Welcome back</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Sign in to your workspace</h2>
        <p className="mt-2 text-sm text-slate-500">
          Pick up where your team left off and keep every request moving.
        </p>

        {serverError ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{serverError}</p>
          </div>
        ) : null}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label="Email address" htmlFor="email" error={errors.email?.message} required>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              invalid={Boolean(errors.email)}
              {...register('email')}
            />
          </Field>

          <Field label="Password" htmlFor="password" error={errors.password?.message} required>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              invalid={Boolean(errors.password)}
              {...register('password')}
            />
          </Field>

          <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
            Sign in
            {!isSubmitting ? <ArrowRight className="size-4" /> : null}
          </Button>
        </form>

        <p className="mt-5 text-sm text-slate-500">
          Need to raise a request?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-500">
            Create a requester account
          </Link>
        </p>

        {showDemoAccounts ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Seeded demo accounts
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Available after running the demo seeder. Password:{' '}
              <code className="font-mono">Password123!</code>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {visibleDemoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setValue('email', account.email, { shouldValidate: true })
                    setValue('password', 'Password123!', { shouldValidate: true })
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700"
                >
                  {account.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </AuthShell>
  )
}
