import { isSupabaseEnabled, isCloudSupabaseConfigured, handleSupabaseRequest } from './supabaseApi'

const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '')

function withBase(url) {
  if (!API_BASE) return url
  if (/^https?:\/\//i.test(url)) return url
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`
}

async function request(method, url, body) {
  // Modo Nube Supabase Directo (sincronizado entre 2+ teléfonos sin servidor intermedio)
  if (isSupabaseEnabled) {
    return handleSupabaseRequest(method, url, body)
  }

  // Modo Desarrollo Local Express + SQLite (respaldo si aún no configuras VITE_SUPABASE_URL)
  const opts = {
    method,
    credentials: 'include',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }
  const res = await fetch(withBase(url), opts)
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw Object.assign(new Error(data?.error || 'API_ERROR'), { status: res.status, data })
  }
  return data
}

export const apiGet = (url) => request('GET', url)
export const apiPost = (url, body = {}) => request('POST', url, body)
export const apiPatch = (url, body = {}) => request('PATCH', url, body)
export const apiDelete = (url, body) => request('DELETE', url, body)
export { isSupabaseEnabled, isCloudSupabaseConfigured }
