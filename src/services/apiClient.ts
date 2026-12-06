export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
export const apiUrl = (path: string) => `${apiBaseUrl}/api/v1${path}`

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new ApiError('Cannot reach the Lecture IQ service. Check that the backend is running.', 0)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    if (response.status === 502 || response.status === 503) {
      throw new ApiError('The Lecture IQ API is unavailable. Start the backend and check the API URL or Vite proxy settings.', response.status)
    }
    throw new ApiError(`The service returned an invalid response (${response.status}).`, response.status)
  }

  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'message' in payload && typeof payload.message === 'string'
      ? payload.message
      : `The request failed (${response.status}).`
    throw new ApiError(message, response.status)
  }
  return payload as T
}
