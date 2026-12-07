import { createContext } from 'react'

import type { RegisterInput } from '@/api'
import type { User } from '@/api/types'

export interface AuthContextValue {
  user: User | null
  isBootstrapping: boolean
  isAdmin: boolean
  isStaff: boolean
  login: (email: string, password: string) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
