import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/useAuth'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'

const schema = z
  .object({
    name: z.string().min(2, 'Enter your full name.').max(120),
    email: z.string().min(1, 'Enter your email address.').email('Enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .regex(/[a-z]/, 'Include a lowercase letter.')
      .regex(/[A-Z]/, 'Include an uppercase letter.')
      .regex(/[0-9]/, 'Include a number.'),
    password_confirmation: z.string().min(1, 'Confirm your password.'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Passwords do not match.',
  })

type FormValues = z.infer<typeof schema>

export function RegisterPage() {
  const { user, register: registerAccount } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '', password_confirmation: '' },
  })

  if (user) {
    return <Navigate to="/" replace />
  }

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    setIsSubmitting(true)

    try {
      await registerAccount(values)
      navigate('/', { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        const firstError = Object.values(error.errors)[0]?.[0]
        setServerError(firstError ?? error.message)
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
        <p className="text-sm font-semibold text-indigo-600">Create your account</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Raise requests with ease</h2>
        <p className="mt-2 text-sm text-slate-500">
          Requester accounts can open tickets, follow replies and close resolved requests.
        </p>

        {serverError ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{serverError}</p>
          </div>
        ) : null}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label="Full name" htmlFor="name" error={errors.name?.message} required>
            <Input id="name" autoComplete="name" placeholder="Alex Morgan" invalid={Boolean(errors.name)} {...register('name')} />
          </Field>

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

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Password"
              htmlFor="password"
              error={errors.password?.message}
              hint="8+ characters, upper, lower and a number."
              required
            >
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                invalid={Boolean(errors.password)}
                {...register('password')}
              />
            </Field>

            <Field
              label="Confirm password"
              htmlFor="password_confirmation"
              error={errors.password_confirmation?.message}
              required
            >
              <Input
                id="password_confirmation"
                type="password"
                autoComplete="new-password"
                invalid={Boolean(errors.password_confirmation)}
                {...register('password_confirmation')}
              />
            </Field>
          </div>

          <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
            Create account
            {!isSubmitting ? <ArrowRight className="size-4" /> : null}
          </Button>
        </form>

        <p className="mt-5 text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-500">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
