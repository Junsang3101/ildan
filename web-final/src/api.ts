import type { Place } from './meeting'

export interface ApiPlace {
  id: string
  name: string
  latitude: number
  longitude: number
}

export interface ApiMember {
  id: number
  userId: number
  name: string
  role: string
  start: ApiPlace | null
}

export interface ApiMeeting {
  groupId: number
  groupName: string
  place: ApiPlace
  date: string
}

export interface ApiGroup {
  id: number
  name: string
  inviteCode: string
  guestAccessToken?: string | null
  currentUserId: number | null
  memberCount: number
  maxMembers: number
  lastPlace: string
  members: ApiMember[]
  meetingDate?: string | null
  meeting: ApiMeeting | null
}

export interface ApiUser {
  id: number
  nickname: string
  email: string | null
}

export interface GoogleLoginConfig {
  enabled: boolean
}

export interface ApiRecommendation {
  place: ApiPlace
  score: number
  memberDistancesKm: number[]
}

export interface ApiSharedLocation {
  userId: number
  memberName: string
  latitude: number
  longitude: number
}

export interface TransitLeg {
  mode: string
  routeName: string
  startName: string
  endName: string
  sectionMinutes: number
  distanceMeters: number
}

export interface TransitCoordinate {
  latitude: number
  longitude: number
}

export interface TransitMapLine {
  mode: string
  walking: boolean
  approximate: boolean
  points: TransitCoordinate[]
}

export interface TransitStop {
  name: string
  latitude: number
  longitude: number
  transfer: boolean
}

export interface TransitOption {
  totalMinutes: number
  fare: number
  transferCount: number
  totalWalkMeters: number
  legs: TransitLeg[]
  mapLines: TransitMapLine[]
  mapStops: TransitStop[]
}

export interface MemberTransitRoutes {
  userId: number
  memberName: string
  startPlaceName: string | null
  error?: string | null
  options: TransitOption[]
}

function guestTokenHeaders(guestAccessToken?: string) {
  return guestAccessToken ? { 'X-Guest-Token': guestAccessToken } : undefined
}

export async function getMeetings(date: string, guestTokens: string[], isAuthenticated: boolean) {
  const path = `/meetings?date=${encodeURIComponent(date)}`
  if (isAuthenticated || guestTokens.length === 0) return request<ApiMeeting[]>(path)

  const results = await Promise.all([...new Set(guestTokens)].map((guestAccessToken) =>
    request<ApiMeeting[]>(path, { headers: guestTokenHeaders(guestAccessToken) }),
  ))
  return [...new Map(results.flat().map((meeting) => [meeting.groupId, meeting])).values()]
}

const API_ORIGIN = (
  import.meta.env.API_PUBLIC_URL
  || import.meta.env.VITE_API_BASE_URL
  || 'http://localhost:8080'
).replace(/\/$/, '')
const API_BASE_URL = `${API_ORIGIN}/api/v1`
let csrfToken: string | undefined
let csrfTokenRequest: Promise<string> | undefined

async function getCsrfToken() {
  if (csrfToken) return csrfToken
  if (!csrfTokenRequest) {
    csrfTokenRequest = fetch(`${API_BASE_URL}/auth/csrf`, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`CSRF 토큰을 가져오지 못했습니다. (${response.status})`)
        const body = await response.json() as { token?: unknown }
        if (typeof body.token !== 'string') throw new Error('서버에서 CSRF 토큰을 받지 못했습니다.')
        csrfToken = body.token
        return body.token
      })
      .finally(() => { csrfTokenRequest = undefined })
  }
  return csrfTokenRequest
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const method = (init?.method ?? 'GET').toUpperCase()
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers.set('X-XSRF-TOKEN', await getCsrfToken())
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  })

  if (!response.ok) {
    const body = await response.json().catch(() => undefined) as { error?: unknown } | undefined
    const message = typeof body?.error === 'string' ? body.error : `API 요청 실패 (${response.status})`
    throw new Error(message)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function getGoogleLoginConfig() {
  return request<GoogleLoginConfig>('/auth/config')
}

export async function getCurrentUser() {
  return (await request<ApiUser | undefined>('/auth/me')) ?? null
}

export function startGoogleLogin() {
  window.location.assign(`${API_ORIGIN}/oauth2/authorization/google`)
}

export async function logoutGoogle() {
  try {
    await request<void>('/auth/logout', { method: 'POST' })
  } finally {
    csrfToken = undefined
  }
}

export async function getGroups(
  guestTokens: Record<string, string>,
  isAuthenticated: boolean,
) {
  if (isAuthenticated || Object.keys(guestTokens).length === 0) {
    const groups = await request<ApiGroup[]>('/groups')
    return groups.map((group) => ({ group, guestAccessToken: undefined }))
  }

  const results = await Promise.all(Object.entries(guestTokens).map(async ([, guestAccessToken]) => {
    const groups = await request<ApiGroup[]>('/groups', {
      headers: guestTokenHeaders(guestAccessToken),
    })
    return groups.map((group) => ({ group, guestAccessToken }))
  }))
  return [...new Map(results.flat().map((entry) => [entry.group.id, entry])).values()]
}

export function getGroup(groupId: string, guestAccessToken?: string) {
  return request<ApiGroup>(`/groups/${encodeURIComponent(groupId)}`, {
    headers: guestTokenHeaders(guestAccessToken),
  })
}

export function createGroup(name: string, nickname: string, date: string) {
  return request<ApiGroup>('/groups', {
    method: 'POST',
    body: JSON.stringify({ name, nickname, date }),
  })
}

export function joinGroup(inviteCode: string, nickname: string, start: Place) {
  return request<ApiGroup>('/groups/join', {
    method: 'POST',
    body: JSON.stringify({
      inviteCode,
      nickname,
      startName: start.name,
      startLatitude: start.lat,
      startLongitude: start.lng,
    }),
  })
}

export function recordGroupActivity(groupId: string, guestAccessToken?: string) {
  return request<void>(`/groups/${encodeURIComponent(groupId)}/presence`, {
    method: 'POST',
    headers: guestTokenHeaders(guestAccessToken),
  })
}

export function setStartLocation(groupId: string, guestAccessToken: string | undefined, place: Place) {
  return request(`/groups/${encodeURIComponent(groupId)}/members/me/start-location`, {
    method: 'PATCH',
    headers: guestTokenHeaders(guestAccessToken),
    body: JSON.stringify({ name: place.name, latitude: place.lat, longitude: place.lng }),
  })
}

export function updateSharedLocation(groupId: string, place: Place) {
  return request<void>(`/groups/${encodeURIComponent(groupId)}/members/me/shared-location`, {
    method: 'PUT',
    body: JSON.stringify({ latitude: place.lat, longitude: place.lng }),
  })
}

export function clearSharedLocation(groupId: string, keepalive = false) {
  return request<void>(`/groups/${encodeURIComponent(groupId)}/members/me/shared-location`, {
    method: 'DELETE',
    keepalive,
  })
}

export function getSharedLocations(groupId: string, signal?: AbortSignal) {
  return request<ApiSharedLocation[]>(`/groups/${encodeURIComponent(groupId)}/shared-locations`, {
    signal,
  })
}

export function getRecommendations(groupId: string, guestAccessToken?: string) {
  return request<ApiRecommendation[]>(`/groups/${encodeURIComponent(groupId)}/recommendations`, {
    headers: guestTokenHeaders(guestAccessToken),
  })
}

export function getTransitRoutes(
  groupId: string,
  latitude: number,
  longitude: number,
  options?: {
    signal?: AbortSignal
    guestAccessToken?: string
    startLocation?: Place
  },
) {
  const query = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude) })
  const headers = new Headers(guestTokenHeaders(options?.guestAccessToken))
  if (options?.startLocation) {
    query.set('startLatitude', String(options.startLocation.lat))
    query.set('startLongitude', String(options.startLocation.lng))
  }
  return request<MemberTransitRoutes[]>(
    `/groups/${encodeURIComponent(groupId)}/transit-routes?${query.toString()}`,
    { signal: options?.signal, headers },
  )
}

export function confirmMeeting(
  groupId: string,
  guestAccessToken: string | undefined,
  place: Place,
  date: string,
) {
  return request<ApiMeeting>(`/groups/${encodeURIComponent(groupId)}/meeting`, {
    method: 'PUT',
    headers: guestTokenHeaders(guestAccessToken),
    body: JSON.stringify({
      name: place.name,
      latitude: place.lat,
      longitude: place.lng,
      date,
    }),
  })
}

export function leaveGroup(groupId: string, guestAccessToken?: string) {
  return request<void>(`/groups/${encodeURIComponent(groupId)}/members/me`, { method: 'DELETE', headers: guestTokenHeaders(guestAccessToken) })
}

export function deleteGroup(groupId: string, guestAccessToken?: string) {
  return request<void>(`/groups/${encodeURIComponent(groupId)}`, {
    method: 'DELETE',
    headers: guestTokenHeaders(guestAccessToken),
  })
}

export function searchPlaces(query: string) {
  return request<ApiPlace[]>(`/places?query=${encodeURIComponent(query)}`)
}
