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
  currentUserId: number | null
  memberCount: number
  maxMembers: number
  lastPlace: string
  members: ApiMember[]
  meeting: ApiMeeting | null
}

export interface ApiRecommendation {
  place: ApiPlace
  score: number
  memberDistancesKm: number[]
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
  points: TransitCoordinate[]
}

export interface TransitOption {
  totalMinutes: number
  fare: number
  transferCount: number
  totalWalkMeters: number
  legs: TransitLeg[]
  mapLines: TransitMapLine[]
}

export interface MemberTransitRoutes {
  userId: number
  memberName: string
  startPlaceName: string | null
  options: TransitOption[]
}

export function getMeetings(date: string) {
  return request<ApiMeeting[]>(`/meetings?date=${encodeURIComponent(date)}`)
}

const API_BASE_URL = `${(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')}/api/v1`

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  })

  if (!response.ok) {
    const body = await response.json().catch(() => undefined) as { error?: unknown } | undefined
    const message = typeof body?.error === 'string' ? body.error : `API 요청 실패 (${response.status})`
    throw new Error(message)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function getGroups() {
  return request<ApiGroup[]>('/groups')
}

export function getGroup(groupId: string) {
  return request<ApiGroup>(`/groups/${encodeURIComponent(groupId)}`)
}

export function createGroup(name: string, nickname: string) {
  return request<ApiGroup>('/groups', {
    method: 'POST',
    body: JSON.stringify({ name, nickname }),
  })
}

export function joinGroup(inviteCode: string, nickname: string, startPlaceId: string) {
  return request<ApiGroup>('/groups/join', {
    method: 'POST',
    body: JSON.stringify({ inviteCode, nickname, startPlaceId }),
  })
}

export function recordGroupActivity(groupId: string, userId: number) {
  return request<void>(`/groups/${encodeURIComponent(groupId)}/presence`, {
    method: 'POST',
    headers: { 'X-User-Id': String(userId) },
  })
}

export function setStartLocation(groupId: string, userId: number, place: Place) {
  const body = place.name === '핀으로 지정한 위치'
    ? { name: place.name, latitude: place.lat, longitude: place.lng }
    : { placeId: place.name }

  return request(`/groups/${encodeURIComponent(groupId)}/members/me/start-location`, {
    method: 'PATCH',
    headers: { 'X-User-Id': String(userId) },
    body: JSON.stringify(body),
  })
}

export function getRecommendations(groupId: string) {
  return request<ApiRecommendation[]>(`/groups/${encodeURIComponent(groupId)}/recommendations`)
}

export function getTransitRoutes(
  groupId: string,
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude) })
  return request<MemberTransitRoutes[]>(
    `/groups/${encodeURIComponent(groupId)}/transit-routes?${query.toString()}`,
    { signal },
  )
}

export function confirmMeeting(groupId: string, userId: number, place: Place, date: string) {
  const body = place.name === '핀으로 지정한 위치'
    ? { name: place.name, latitude: place.lat, longitude: place.lng, date }
    : { placeId: place.name, date }

  return request<ApiMeeting>(`/groups/${encodeURIComponent(groupId)}/meeting`, {
    method: 'PUT',
    headers: { 'X-User-Id': String(userId) },
    body: JSON.stringify(body),
  })
}

export function searchPlaces(query: string) {
  return request<ApiPlace[]>(`/places?query=${encodeURIComponent(query)}`)
}
