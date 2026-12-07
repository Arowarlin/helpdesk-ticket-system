import { ArrowRightLeft, Flag, MessageSquare, Pencil, Plus, UserCheck, UserMinus } from 'lucide-react'

import type { Activity } from '@/api/types'
import { fromNow } from '@/lib/format'

const iconForAction = {
  created: Plus,
  assigned: UserCheck,
  unassigned: UserMinus,
  status_changed: ArrowRightLeft,
  priority_changed: Flag,
  commented: MessageSquare,
  updated: Pencil,
} as const

export function ActivityTimeline({ activities }: { activities: Activity[] }) {
  return (
    <ol className="relative space-y-5 border-l border-slate-200 pl-6">
      {activities.map((activity) => {
        const Icon = iconForAction[activity.action as keyof typeof iconForAction] ?? Pencil

        return (
          <li key={activity.id} className="relative">
            <span className="absolute -left-[37px] flex size-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500">
              <Icon className="size-3" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-slate-800">{activity.description}</p>
            <p className="mt-0.5 text-xs text-slate-400">
              {activity.user?.name ?? 'System'} · {fromNow(activity.created_at)}
            </p>
          </li>
        )
      })}
    </ol>
  )
}
