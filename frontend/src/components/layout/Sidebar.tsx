import {
  BookOpen,
  Inbox,
  LayoutDashboard,
  LogOut,
  Plus,
  Tags,
  Timer,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'

import { API_DOCS_URL } from '@/api/client'
import { useAuth } from '@/auth/useAuth'
import { Brand } from '@/components/Brand'
import { Avatar } from '@/components/ui/Avatar'
import { cn } from '@/lib/cn'

const mainNavigation = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/tickets', label: 'Tickets', icon: Inbox, end: false },
]

const adminNavigation = [
  { to: '/admin/users', label: 'Team', icon: Users },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/sla', label: 'SLA policies', icon: Timer },
]

function navClasses({ isActive }: { isActive: boolean }): string {
  return cn(
    'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
    isActive
      ? 'bg-white/10 text-white shadow-inner shadow-white/5'
      : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
  )
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)

    try {
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <>
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          aria-label="Close navigation"
          onClick={onClose}
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-20 items-center justify-between px-5">
          <Brand dark />
          <button
            type="button"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="px-4">
          <Link
            to="/tickets/new"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:bg-indigo-500"
            onClick={onClose}
          >
            <Plus className="size-4" />
            New ticket
          </Link>
        </div>

        <nav className="mt-6 flex-1 space-y-6 overflow-y-auto px-4 pb-4">
          <div>
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Workspace
            </p>
            <div className="mt-2 space-y-1">
              {mainNavigation.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={navClasses} onClick={onClose}>
                  <Icon className="size-[18px] text-slate-500 transition group-hover:text-slate-300" aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </div>
          </div>

          {isAdmin ? (
            <div>
              <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Administration
              </p>
              <div className="mt-2 space-y-1">
                {adminNavigation.map(({ to, label, icon: Icon }) => (
                  <NavLink key={to} to={to} className={navClasses} onClick={onClose}>
                    <Icon className="size-[18px] text-slate-500 transition group-hover:text-slate-300" aria-hidden="true" />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Resources
            </p>
            <div className="mt-2 space-y-1">
              <a
                href={API_DOCS_URL}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-white/5 hover:text-slate-100"
              >
                <BookOpen className="size-[18px] text-slate-500 transition group-hover:text-slate-300" aria-hidden="true" />
                API reference
              </a>
            </div>
          </div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-3">
            <Avatar name={user?.name ?? 'User'} size="sm" className="bg-indigo-500/20 text-indigo-200" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
              <p className="truncate text-xs text-slate-400">{user?.role_label}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
