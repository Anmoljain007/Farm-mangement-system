export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
export const hasBackend = Boolean(API_BASE)
let csrfToken = ''

export async function apiRequest(path, options = {}) {
  if (!API_BASE) throw new Error('Backend URL is not configured.')
  const method = (options.method || 'GET').toUpperCase()
  const headers = { ...(options.headers || {}) }
  let body = options.body
  if (body !== undefined) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json'
    if (typeof body !== 'string') body = JSON.stringify(body)
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) headers['X-CSRF-Token'] = csrfToken
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    method,
    body,
    credentials: 'include',
    headers,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error?.message || payload.message || `Request failed (${response.status}).`)
  if (typeof payload.data?.csrfToken === 'string') csrfToken = payload.data.csrfToken
  return payload.data ?? payload
}
