import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { authApi, type RegisterInput } from '@/api'
import type { User } from '@/api/types'
import { AuthContext } from '@/auth/AuthContext'
import {
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  storeToken,
  storeUser,
} from '@/auth/storage'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser())
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(() => Boolean(getStoredToken()))

  useEffect(() => {
    if (!getStoredToken()) {
      return
    }

    let cancelled = false

    authApi
      .me()
      .then(({ data }) => {
        if (!cancelled) {
          setUser(data)
          storeUser(data)
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearStoredAuth()
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsBootstrapping(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      clearStoredAuth()
      setUser(null)
    }

    window.addEventListener('helpdesk:unauthorized', handleUnauthorized)

    return () => window.removeEventListener('helpdesk:unauthorized', handleUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await authApi.login({ email, password })
    storeToken(data.token)
    storeUser(data.user)
    setUser(data.user)

    return data.user
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const { data } = await authApi.register(input)
    storeToken(data.token)
    storeUser(data.user)
    setUser(data.user)

    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      clearStoredAuth()
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      isBootstrapping,
      isAdmin: user?.role === 'admin',
      isStaff: user?.role === 'admin' || user?.role === 'agent',
      login,
      register,
      logout,
    }),
    [user, isBootstrapping, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
