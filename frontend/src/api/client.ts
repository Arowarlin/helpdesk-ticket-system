import { clearStoredAuth, getStoredToken } from '@/auth/storage'

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1'
).replace(/\/$/, '')

export const API_ROOT_URL = API_BASE_URL.replace(/\/api\/v1$/, '')
export const API_DOCS_URL = `${API_ROOT_URL}/api/docs`

export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string[]>

  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
}

function handleUnauthorized(): void {
  clearStoredAuth()
  window.dispatchEvent(new Event('helpdesk:unauthorized'))
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getStoredToken()
  const headers = new Headers(options.headers)

  headers.set('Accept', 'application/json')

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  if (response.status === 204) {
    return undefined as T
  }

  const contentType = response.headers.get('content-type') ?? ''
  const payload = contentType.includes('application/json')
    ? ((await response.json()) as unknown)
    : await response.text()

  if (!response.ok) {
    if (response.status === 401 && token) {
      handleUnauthorized()
    }

    const errorPayload = payload as { message?: string; errors?: Record<string, string[]> }

    throw new ApiError(
      errorPayload?.message ?? `Request failed with status ${response.status}.`,
      response.status,
      errorPayload?.errors ?? {},
    )
  }

  return payload as T
}
