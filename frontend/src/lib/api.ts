import type {
  AuthResponse,
  HistoryItem,
  PlaylistDetail,
  PlaylistSummary,
  StatsSummary,
  Track,
  User,
} from '@/types/music'

const ACCESS_KEY = 'spotyspy_access_token'
const REFRESH_KEY = 'spotyspy_refresh_token'

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setTokens: (access: string, refresh: string) => {
    localStorage.setItem(ACCESS_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

export function getAuthorizedStreamUrl(streamUrl: string): string {
  const token = tokenStorage.getAccess()
  if (!token) return streamUrl
  const sep = streamUrl.includes('?') ? '&' : '?'
  return `${streamUrl}${sep}token=${encodeURIComponent(token)}`
}

let refreshPromise: Promise<string | null> | null = null
let onSessionExpired: (() => void) | null = null

export function registerSessionExpiredHandler(cb: () => void) {
  onSessionExpired = cb
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    const refreshToken = tokenStorage.getRefresh()
    if (!refreshToken) return null

    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      })
      if (!res.ok) {
        tokenStorage.clear()
        onSessionExpired?.()
        return null
      }
      const data = (await res.json()) as AuthResponse
      tokenStorage.setTokens(data.access_token, data.refresh_token)
      return data.access_token
    } catch {
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function apiFetch<T>(
  url: string,
  init: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const headers = new Headers(init.headers)
  const accessToken = tokenStorage.getAccess()

  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(url, { ...init, headers })

  if (response.status === 401 && retryOn401) {
    const nextToken = await refreshAccessToken()
    if (nextToken) {
      headers.set('Authorization', `Bearer ${nextToken}`)
      return apiFetch<T>(url, { ...init, headers }, false)
    }
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const detail = typeof body.detail === 'string' ? body.detail : 'Error en la petición.'
    throw new ApiError(detail, response.status)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const authApi = {
  login: (identifier: string, password: string) =>
    apiFetch<AuthResponse>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ identifier, password }) },
      false,
    ),
  register: (username: string, email: string, password: string) =>
    apiFetch<AuthResponse>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify({ username, email, password }) },
      false,
    ),
  me: () => apiFetch<User>('/api/auth/me'),
}

export const tracksApi = {
  list: (q = '') => apiFetch<Track[]>(`/api/tracks${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  scan: (defaultArtist = 'Arata69') =>
    apiFetch<{ created: number; updated: number; skipped: number; total_active: number }>(
      `/api/tracks/scan?default_artist=${encodeURIComponent(defaultArtist)}`,
      { method: 'POST' },
    ),
  upload: (formData: FormData) =>
    apiFetch<Track>('/api/tracks/upload', { method: 'POST', body: formData }),
}

export const libraryApi = {
  favorites: () => apiFetch<Track[]>('/api/favorites'),
  toggleFavorite: (trackId: number) =>
    apiFetch<{ track_id: number; is_favorite: boolean }>(`/api/tracks/${trackId}/favorite`, {
      method: 'POST',
    }),
  recordHistory: (trackId: number, positionSeconds: number, countedPlay: boolean) =>
    apiFetch<HistoryItem>(`/api/tracks/${trackId}/history`, {
      method: 'POST',
      body: JSON.stringify({
        position_seconds: Math.max(0, Math.floor(positionSeconds)),
        counted_play: countedPlay,
      }),
    }),
  history: (limit = 20) => apiFetch<HistoryItem[]>(`/api/history?limit=${limit}`),
  stats: () => apiFetch<StatsSummary>('/api/stats/summary'),
}

export const playlistsApi = {
  list: () => apiFetch<PlaylistSummary[]>('/api/playlists'),
  get: (id: number) => apiFetch<PlaylistDetail>(`/api/playlists/${id}`),
  create: (name: string, description = '') =>
    apiFetch<PlaylistSummary>('/api/playlists', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),
  remove: (id: number) => apiFetch<void>(`/api/playlists/${id}`, { method: 'DELETE' }),
  addTrack: (playlistId: number, trackId: number) =>
    apiFetch<PlaylistDetail>(`/api/playlists/${playlistId}/tracks`, {
      method: 'POST',
      body: JSON.stringify({ track_id: trackId }),
    }),
  removeTrack: (playlistId: number, trackId: number) =>
    apiFetch<PlaylistDetail>(`/api/playlists/${playlistId}/tracks/${trackId}`, {
      method: 'DELETE',
    }),
  reorder: (playlistId: number, trackIds: number[]) =>
    apiFetch<PlaylistDetail>(`/api/playlists/${playlistId}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ track_ids: trackIds }),
    }),
}