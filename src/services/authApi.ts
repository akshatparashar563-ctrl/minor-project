import { apiRequest } from './apiClient'
import type { UserRole } from '../components/AppShell'

export type AuthUser = { id: string; name: string; email: string; role: UserRole }

export async function login(input: { email: string; password: string }) {
  return apiRequest<{ success: true; user: AuthUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function register(input: { name: string; email: string; password: string; role: 'teacher' | 'student' }) {
  return apiRequest<{ success: true; user: AuthUser }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function currentUser() {
  return apiRequest<{ success: true; user: AuthUser }>('/auth/me')
}

export async function logout() {
  return apiRequest<{ success: true }>('/auth/logout', { method: 'POST' })
}
