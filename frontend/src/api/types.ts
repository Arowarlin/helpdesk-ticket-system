export type Role = 'admin' | 'agent' | 'requester'
export type TicketStatus = 'open' | 'in_progress' | 'pending' | 'resolved' | 'closed'
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'
export type SlaStatus = 'on_track' | 'at_risk' | 'breached' | 'met'

export interface User {
  id: number
  name: string
  email: string
  role: Role
  role_label: string
  is_active: boolean
  created_at: string
}

export interface Category {
  id: number
  name: string
  slug: string
  description: string | null
  tickets_count?: number
  created_at: string
}

export interface SlaSummary {
  status: SlaStatus
  response_status: SlaStatus
  response_due_at: string | null
  resolution_due_at: string | null
  response_remaining_minutes: number | null
  resolution_remaining_minutes: number | null
  resolution_target_minutes: number | null
  response_target_minutes: number | null
}

export interface Ticket {
  id: number
  reference: string
  subject: string
  status: TicketStatus
  priority: TicketPriority
  requester: User
  assignee: User | null
  category: Category | null
  sla: SlaSummary
  first_responded_at: string | null
  resolved_at: string | null
  closed_at: string | null
  created_at: string
  updated_at: string
}

export interface TicketDetail extends Ticket {
  description: string
  comments_count?: number
  activities_count?: number
}

export interface Comment {
  id: number
  body: string
  is_internal: boolean
  user: User
  created_at: string
  updated_at: string
}

export interface Activity {
  id: number
  action: string
  description: string
  meta: Record<string, unknown> | null
  user: User | null
  created_at: string
}

export interface SlaPolicy {
  id: number
  priority: TicketPriority
  response_minutes: number
  resolution_minutes: number
  is_active: boolean
  updated_at: string
}

export interface EnumOption<T extends string = string> {
  value: T
  label: string
}

export interface StatusOption extends EnumOption<TicketStatus> {
  staff_transitions: TicketStatus[]
  requester_transitions: TicketStatus[]
}

export interface Meta {
  roles: EnumOption<Role>[]
  statuses: StatusOption[]
  priorities: EnumOption<TicketPriority>[]
  sla_statuses: EnumOption<SlaStatus>[]
}

export interface AuthPayload {
  token: string
  token_type: string
  user: User
}

export interface PaginationMeta {
  current_page: number
  from: number | null
  last_page: number
  per_page: number
  to: number | null
  total: number
}

export interface PaginationLinks {
  first: string | null
  last: string | null
  prev: string | null
  next: string | null
}

export interface Paginated<T> {
  data: T[]
  meta: PaginationMeta
  links: PaginationLinks
}

export interface DashboardSummary {
  total_tickets: number
  open_tickets: number
  unassigned_tickets: number
  sla_at_risk: number
  sla_breached: number
  resolved_last_30_days: number
  sla_compliance_rate: number | null
  avg_first_response_minutes: number | null
  avg_resolution_hours: number | null
  my_assigned_open: number
}

export interface DashboardData {
  summary: DashboardSummary
  by_status: Array<{ status: TicketStatus; label: string; count: number }>
  active_by_priority: Array<{ priority: TicketPriority; label: string; count: number }>
  volume: Array<{ date: string; created: number; resolved: number }>
  recent_tickets: Ticket[]
}

export interface TicketFilters {
  status?: TicketStatus
  priority?: TicketPriority
  sla_status?: SlaStatus
  assignee_id?: number
  category_id?: number
  unassigned?: boolean
  search?: string
  sort?: 'created_at' | 'updated_at' | 'priority' | 'resolution_due_at' | 'reference'
  direction?: 'asc' | 'desc'
  per_page?: number
  page?: number
}

export interface UserFilters {
  role?: Role
  is_active?: boolean
  search?: string
  per_page?: number
  page?: number
}

export interface CreateTicketInput {
  subject: string
  description: string
  priority?: TicketPriority
  category_id?: number | null
  assignee_id?: number | null
}

export interface UpdateTicketInput {
  subject?: string
  description?: string
  priority?: TicketPriority
  category_id?: number | null
  assignee_id?: number | null
}
