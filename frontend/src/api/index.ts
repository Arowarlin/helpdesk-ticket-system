import { apiRequest } from '@/api/client'
import type {
  Activity,
  AuthPayload,
  Category,
  Comment,
  CreateTicketInput,
  DashboardData,
  Meta,
  Paginated,
  Role,
  SlaPolicy,
  Ticket,
  TicketDetail,
  TicketFilters,
  TicketStatus,
  UpdateTicketInput,
  User,
  UserFilters,
} from '@/api/types'

export interface LoginInput {
  email: string
  password: string
  device_name?: string
}

export interface RegisterInput {
  name: string
  email: string
  password: string
  password_confirmation: string
  device_name?: string
}

export interface CreateUserInput {
  name: string
  email: string
  password: string
  password_confirmation: string
  role: Role
  is_active?: boolean
}

export interface UpdateUserInput {
  name?: string
  email?: string
  password?: string
  password_confirmation?: string
  role?: Role
  is_active?: boolean
}

export const authApi = {
  login: (input: LoginInput) =>
    apiRequest<{ data: AuthPayload }>('/auth/login', {
      method: 'POST',
      body: { ...input, device_name: input.device_name ?? 'web' },
    }),
  register: (input: RegisterInput) =>
    apiRequest<{ data: AuthPayload }>('/auth/register', {
      method: 'POST',
      body: { ...input, device_name: input.device_name ?? 'web' },
    }),
  me: () => apiRequest<{ data: User }>('/auth/me'),
  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
}

export const metaApi = {
  get: () => apiRequest<{ data: Meta }>('/meta'),
}

export const dashboardApi = {
  summary: () => apiRequest<{ data: DashboardData }>('/dashboard/summary'),
}

export const ticketsApi = {
  list: (filters: TicketFilters = {}) => {
    const search = new URLSearchParams()

    if (filters.status) search.set('status[]', filters.status)
    if (filters.priority) search.set('priority[]', filters.priority)
    if (filters.sla_status) search.set('sla_status', filters.sla_status)
    if (filters.assignee_id) search.set('assignee_id', String(filters.assignee_id))
    if (filters.category_id) search.set('category_id', String(filters.category_id))
    if (filters.unassigned) search.set('unassigned', '1')
    if (filters.search) search.set('search', filters.search)
    if (filters.sort) search.set('sort', filters.sort)
    if (filters.direction) search.set('direction', filters.direction)
    if (filters.per_page) search.set('per_page', String(filters.per_page))
    if (filters.page) search.set('page', String(filters.page))

    const query = search.toString()

    return apiRequest<Paginated<Ticket>>(`/tickets${query ? `?${query}` : ''}`)
  },
  get: (id: number) => apiRequest<{ data: TicketDetail }>(`/tickets/${id}`),
  create: (input: CreateTicketInput) =>
    apiRequest<{ data: TicketDetail }>('/tickets', { method: 'POST', body: input }),
  update: (id: number, input: UpdateTicketInput) =>
    apiRequest<{ data: TicketDetail }>(`/tickets/${id}`, { method: 'PATCH', body: input }),
  assign: (id: number, assigneeId: number | null) =>
    apiRequest<{ data: TicketDetail }>(`/tickets/${id}/assign`, {
      method: 'POST',
      body: { assignee_id: assigneeId },
    }),
  transition: (id: number, status: TicketStatus) =>
    apiRequest<{ data: TicketDetail }>(`/tickets/${id}/transition`, {
      method: 'POST',
      body: { status },
    }),
  comments: (id: number) => apiRequest<{ data: Comment[] }>(`/tickets/${id}/comments`),
  addComment: (id: number, body: string, isInternal = false) =>
    apiRequest<{ data: Comment }>(`/tickets/${id}/comments`, {
      method: 'POST',
      body: { body, is_internal: isInternal },
    }),
  activities: (id: number) => apiRequest<{ data: Activity[] }>(`/tickets/${id}/activities`),
  remove: (id: number) => apiRequest<void>(`/tickets/${id}`, { method: 'DELETE' }),
}

export const categoriesApi = {
  list: () => apiRequest<{ data: Category[] }>('/categories'),
  create: (input: { name: string; description?: string | null }) =>
    apiRequest<{ data: Category }>('/categories', { method: 'POST', body: input }),
  update: (id: number, input: { name?: string; description?: string | null }) =>
    apiRequest<{ data: Category }>(`/categories/${id}`, { method: 'PATCH', body: input }),
  remove: (id: number) => apiRequest<void>(`/categories/${id}`, { method: 'DELETE' }),
}

export const usersApi = {
  list: (filters: UserFilters = {}) => {
    const search = new URLSearchParams()

    if (filters.role) search.set('role', filters.role)
    if (filters.is_active !== undefined) search.set('is_active', filters.is_active ? '1' : '0')
    if (filters.search) search.set('search', filters.search)
    if (filters.per_page) search.set('per_page', String(filters.per_page))
    if (filters.page) search.set('page', String(filters.page))

    const query = search.toString()

    return apiRequest<Paginated<User>>(`/users${query ? `?${query}` : ''}`)
  },
  create: (input: CreateUserInput) =>
    apiRequest<{ data: User }>('/users', { method: 'POST', body: input }),
  update: (id: number, input: UpdateUserInput) =>
    apiRequest<{ data: User }>(`/users/${id}`, { method: 'PATCH', body: input }),
}

export const slaApi = {
  list: () => apiRequest<{ data: SlaPolicy[] }>('/sla-policies'),
  update: (id: number, input: { response_minutes: number; resolution_minutes: number; is_active?: boolean }) =>
    apiRequest<{ data: SlaPolicy }>(`/sla-policies/${id}`, { method: 'PATCH', body: input }),
}
