import { Gauge, LockKeyhole, MessagesSquare, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'

import { Brand } from '@/components/Brand'

const features = [
  {
    icon: Gauge,
    title: 'SLA monitoring',
    description: 'Response and resolution targets that surface risk before a deadline is missed.',
  },
  {
    icon: MessagesSquare,
    title: 'One shared timeline',
    description: 'Public replies and internal notes kept together with a complete audit trail.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-based access',
    description: 'Administrators, agents and requesters each see exactly what they need.',
  },
  {
    icon: LockKeyhole,
    title: 'Token authentication',
    description: 'Sanctum personal access tokens for a decoupled API and browser client.',
  },
]

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-white">
      <div className="relative hidden w-[46%] overflow-hidden bg-slate-950 lg:flex lg:flex-col">
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(99,102,241,0.35),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.18),transparent_45%)]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
          aria-hidden="true"
        />
        <div className="relative flex flex-1 flex-col px-10 py-10 xl:px-14">
          <Brand dark />
          <div className="my-auto max-w-lg py-14">
            <p className="mb-4 inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-indigo-200">
              Customer support, without the chaos
            </p>
            <h1 className="text-4xl font-semibold leading-[1.15] tracking-tight text-white xl:text-[42px]">
              Every ticket on track.
              <br />
              Every promise on time.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-400">
              A focused workspace for support teams: triage requests, collaborate with context and
              keep SLA commitments visible from the first reply to resolution.
            </p>
            <dl className="mt-10 grid gap-x-6 gap-y-7 sm:grid-cols-2">
              {features.map(({ icon: Icon, title, description }) => (
                <div key={title}>
                  <dt className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Icon className="size-4 text-indigo-300" aria-hidden="true" />
                    {title}
                  </dt>
                  <dd className="mt-1.5 text-xs leading-relaxed text-slate-400">{description}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="text-xs text-slate-500">Open source · MIT licensed</p>
        </div>
      </div>

      <div className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-5 py-5 lg:hidden">
          <Brand />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-4 sm:px-8 lg:px-12 lg:pt-12">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </div>
  )
}
