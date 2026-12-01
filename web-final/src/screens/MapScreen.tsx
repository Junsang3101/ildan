import { useEffect, useRef, useState } from 'react'
import {
  clearSharedLocation,
  getRecommendations,
  getSharedLocations,
  getTransitRoutes,
  updateSharedLocation,
  type ApiSharedLocation,
  type MemberTransitRoutes,
  type TransitMapLine,
  type TransitStop,
} from '../api'
import { loadKakaoMaps, searchKakaoAddresses, searchKakaoPlaces } from '../kakaoMaps'
import type { Place } from '../meeting'
import type { Group } from './GroupScreen'

const action = { borderRadius: 14, padding: '12px 14px', fontSize: 14, fontWeight: 700, cursor: 'pointer' } as const

function darkenHexColor(color: string, amount: number) {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color)
  if (!match) return color

  return `#${match.slice(1).map((channel) =>
    Math.round(Number.parseInt(channel, 16) * (1 - amount)).toString(16).padStart(2, '0'),
  ).join('')}`
}

function createRouteStopDot(name: string, transfer: boolean, color: string) {
  const dot = document.createElement('div')
  dot.title = transfer ? `환승 정류장 · ${name}` : name
  dot.setAttribute('aria-label', dot.title)
  dot.style.cssText = [
    `width:${transfer ? 20 : 16}px`,
    `height:${transfer ? 20 : 16}px`,
    'background:#fff',
    'border-radius:50%',
    'box-shadow:0 1px 6px rgba(37,24,31,.65)',
    'pointer-events:none',
    'display:grid',
    'place-items:center',
  ].join(';')
  const center = document.createElement('span')
  center.style.cssText = [
    `width:${transfer ? 12 : 8}px`,
    `height:${transfer ? 12 : 8}px`,
    `background:${transfer ? '#F97316' : color}`,
    'border-radius:50%',
    'opacity:.4',
  ].join(';')
  dot.append(center)
  return dot
}

function fallbackRouteStops(mapLines: TransitMapLine[]): TransitStop[] {
  const stops: TransitStop[] = []
  for (const line of mapLines) {
    if (line.points.length < 2) continue
    const endpoints = [line.points[0], line.points[line.points.length - 1]]
    for (const point of endpoints) {
      const existing = stops.find((stop) =>
        stop.latitude === point.latitude && stop.longitude === point.longitude,
      )
      if (existing) {
        existing.transfer ||= line.walking
      } else {
        stops.push({
          name: '',
          latitude: point.latitude,
          longitude: point.longitude,
          transfer: line.walking,
        })
      }
    }
  }
  return stops
}

function mergeRouteStops(mapStops: TransitStop[], mapLines: TransitMapLine[]) {
  const stops = mapStops.map((stop) => ({ ...stop }))
  fallbackRouteStops(mapLines).forEach((fallback) => {
    const existing = stops.find((stop) =>
      stop.latitude === fallback.latitude && stop.longitude === fallback.longitude,
    )
    if (existing) {
      existing.transfer ||= fallback.transfer
    } else {
      stops.push(fallback)
    }
  })
  return stops
}

function createMapLabel(text: string, color: string) {
  const label = document.createElement('div')
  label.style.cssText = [
    'display:flex',
    'align-items:center',
    'gap:5px',
    'max-width:180px',
    'padding:5px 9px',
    'border:1px solid #F1D9E3',
    'border-radius:9999px',
    'background:#fff',
    'box-shadow:0 2px 8px rgba(75,52,64,.2)',
    'color:#4B3440',
    'font:700 12px/1.2 sans-serif',
    'white-space:nowrap',
    'pointer-events:none',
  ].join(';')
  const dot = document.createElement('span')
  dot.style.cssText = `width:8px;height:8px;border-radius:50%;background:${color};flex-shrink:0`
  const name = document.createElement('span')
  name.textContent = text
  label.append(dot, name)
  return { element: label, text: name }
}

function createGhostPin() {
  const namespace = 'http://www.w3.org/2000/svg'
  const wrapper = document.createElement('div')
  wrapper.style.cssText = 'width:40px;height:46px;pointer-events:none'
  const pin = document.createElementNS(namespace, 'svg')
  pin.setAttribute('width', '40')
  pin.setAttribute('height', '46')
  pin.setAttribute('viewBox', '0 0 40 46')
  pin.setAttribute('aria-hidden', 'true')
  pin.style.cssText = 'opacity:.45;filter:drop-shadow(0 2px 3px #4B344066)'
  const path = document.createElementNS(namespace, 'path')
  path.setAttribute('d', 'M20 43C16 37 5 26 5 18a15 15 0 1 1 30 0c0 8-11 19-15 25Z')
  path.setAttribute('fill', '#8A7180')
  path.setAttribute('stroke', 'white')
  path.setAttribute('stroke-width', '2')
  const center = document.createElementNS(namespace, 'circle')
  center.setAttribute('cx', '20')
  center.setAttribute('cy', '18')
  center.setAttribute('r', '5')
  center.setAttribute('fill', 'white')
  pin.append(path, center)
  wrapper.append(pin)
  return wrapper
}

export default function MapScreen({
  group,
  onConfirm,
  onChangeStartLocation,
}: {
  group: Group
  onConfirm: (place: Place) => Promise<void>
  onChangeStartLocation: (place: Place) => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [searchSequence, setSearchSequence] = useState(0)
  const [results, setResults] = useState<Place[]>([])
  const [searchingPlaces, setSearchingPlaces] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [candidate, setCandidate] = useState<Place>()
  const [startCandidate, setStartCandidate] = useState<Place>()
  const [editingStartLocation, setEditingStartLocation] = useState(false)
  const [showMemberStarts, setShowMemberStarts] = useState(true)
  const [shareGpsLocation, setShareGpsLocation] = useState(false)
  const [index, setIndex] = useState(-1)
  const [recommendations, setRecommendations] = useState<Place[]>([])
  const [transitRoutes, setTransitRoutes] = useState<MemberTransitRoutes[]>([])
  const [loadingTransitRoutes, setLoadingTransitRoutes] = useState(false)
  const [transitError, setTransitError] = useState('')
  const [apiError, setApiError] = useState('')
  const [mapError, setMapError] = useState('')
  const [mapReady, setMapReady] = useState(false)
  const [routeGpsLocation, setRouteGpsLocation] = useState<Place>()
  const [liveGpsLocation, setLiveGpsLocation] = useState<Place>()
  const [sharedLocations, setSharedLocations] = useState<ApiSharedLocation[]>([])
  const [checkingCurrentLocation, setCheckingCurrentLocation] = useState(false)
  const [locationNotice, setLocationNotice] = useState('')
  const [gpsSharingError, setGpsSharingError] = useState('')
  const [sharedLocationError, setSharedLocationError] = useState('')
  const [savingMeeting, setSavingMeeting] = useState(false)
  const [savingStartLocation, setSavingStartLocation] = useState(false)
  const [startLocationError, setStartLocationError] = useState('')
  const canPreview = group.ownIndex !== undefined && Boolean(group.members[group.ownIndex])
  const isHost = group.ownIndex !== undefined && group.members[group.ownIndex]?.role === '그룹장'
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<KakaoMap | null>(null)
  const mapsRef = useRef<KakaoMaps | null>(null)
  const selectedMarkerRef = useRef<KakaoMarker | null>(null)
  const liveGpsMarkerRef = useRef<KakaoMarker | null>(null)
  const liveGpsLabelRef = useRef<KakaoCustomOverlay | null>(null)
  const sharedLocationMarkersRef = useRef<KakaoMarker[]>([])
  const sharedLocationLabelsRef = useRef<KakaoCustomOverlay[]>([])
  const meetingLabelRef = useRef<KakaoCustomOverlay | null>(null)
  const meetingLabelTextRef = useRef<HTMLElement | null>(null)
  const ghostPinRef = useRef<KakaoCustomOverlay | null>(null)
  const hasMeetingPinRef = useRef(Boolean(candidate ?? group.meeting?.place))
  const startModeRef = useRef(false)
  const memberMarkersRef = useRef<KakaoMarker[]>([])
  const memberLabelsRef = useRef<KakaoCustomOverlay[]>([])
  const recommendationMarkersRef = useRef<KakaoMarker[]>([])
  const recommendationLabelsRef = useRef<KakaoCustomOverlay[]>([])
  const fittedMapRef = useRef<unknown>(null)
  const transitPolylinesRef = useRef<KakaoPolyline[]>([])
  const transitStopOverlaysRef = useRef<KakaoCustomOverlay[]>([])
  const lastSelectionRef = useRef('')
  const selected = candidate ?? group.meeting?.place
  const ownMember = group.ownIndex === undefined ? undefined : group.members[group.ownIndex]
  const canEditStartLocation = group.apiUserId !== undefined && ownMember !== undefined
  const canShareGpsLocation = Boolean(group.isAuthenticated && group.apiUserId !== undefined && ownMember)
  const activeGpsLocation = shareGpsLocation ? routeGpsLocation : undefined
  const activeLiveGpsLocation = shareGpsLocation ? liveGpsLocation : undefined
  const routeStartLocation = startCandidate ?? activeGpsLocation ?? ownMember?.start
  const saved = group.meeting?.place
  const confirmed = Boolean(selected && saved && selected.lat === saved.lat && selected.lng === saved.lng && selected.name === saved.name)
  const bestRoutes = transitRoutes.flatMap((member) => member.options[0] ? [member.options[0]] : [])
  const averageMinutes = bestRoutes.length
    ? Math.round(bestRoutes.reduce((sum, route) => sum + route.totalMinutes, 0) / bestRoutes.length)
    : undefined
  const averageFare = bestRoutes.length
    ? Math.round(bestRoutes.reduce((sum, route) => sum + route.fare, 0) / bestRoutes.length)
    : undefined

  useEffect(() => {
    hasMeetingPinRef.current = Boolean(selected)
  }, [selected])

  useEffect(() => {
    startModeRef.current = editingStartLocation
  }, [editingStartLocation])

  useEffect(() => {
    setStartCandidate(undefined)
    setEditingStartLocation(false)
    setShareGpsLocation(false)
    setStartLocationError('')
  }, [group.id])

  useEffect(() => {
    let active = true
    const userId = group.apiUserId
    setRouteGpsLocation(undefined)
    setLiveGpsLocation(undefined)
    setGpsSharingError('')
    if (!group.isAuthenticated || group.ownIndex === undefined || userId === undefined) {
      setCheckingCurrentLocation(false)
      setLocationNotice(group.isAuthenticated
        ? '현재 사용자 정보를 확인할 수 없어 저장된 출발지를 사용합니다.'
        : 'GPS 공유는 Google 로그인 후 이용할 수 있습니다.')
      if (!group.isAuthenticated) setShareGpsLocation(false)
      return () => { active = false }
    }

    if (!shareGpsLocation) {
      setCheckingCurrentLocation(false)
      setLocationNotice('GPS 공유가 꺼져 있어 저장된 출발지를 사용합니다.')
      return () => { active = false }
    }

    setCheckingCurrentLocation(true)
    setLocationNotice('GPS 공유를 위해 현재 위치를 확인 중...')
    if (!navigator.geolocation) {
      setCheckingCurrentLocation(false)
      setLocationNotice('이 브라우저에서 GPS를 사용할 수 없어 저장된 출발지를 사용합니다.')
      setGpsSharingError('이 브라우저에서 GPS 공유를 사용할 수 없습니다.')
      setShareGpsLocation(false)
      return () => { active = false }
    }

    let watchId: number | undefined
    let hasRouteFix = false
    let latestLocation: Place | undefined
    let lastPublishedAt = 0
    let updateQueue = Promise.resolve()
    const publish = (place: Place) => {
      const now = Date.now()
      if (!active || now - lastPublishedAt < 10_000) return
      lastPublishedAt = now
      updateQueue = updateQueue.then(async () => {
        if (active) {
          await updateSharedLocation(group.id, place)
          setGpsSharingError('')
        }
      }).catch((error: unknown) => {
        if (!active) return
        const message = error instanceof Error ? error.message : 'GPS 위치 공유에 실패했습니다.'
        setGpsSharingError(message)
        setLocationNotice('GPS 위치 공유에 실패해 공유를 중단했습니다.')
        setSharedLocations((locations) => locations.filter((location) => location.userId !== userId))
        setShareGpsLocation(false)
      })
    }

    watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (!active) return
        const place = {
          name: '현재 위치',
          lat: coords.latitude,
          lng: coords.longitude,
        }
        latestLocation = place
        setLiveGpsLocation(place)
        if (!hasRouteFix) {
          hasRouteFix = true
          setRouteGpsLocation(place)
          setLocationNotice('현재 위치가 그룹원에게 실시간 공유 중입니다.')
          setCheckingCurrentLocation(false)
        }
        publish(place)
      },
      (error) => {
        if (!active) return
        const message = error.code === error.PERMISSION_DENIED
          ? '위치 권한이 없어 저장된 출발지를 사용합니다.'
          : error.code === error.TIMEOUT
            ? 'GPS 응답이 늦어 저장된 출발지를 사용합니다.'
            : '현재 위치를 확인할 수 없어 저장된 출발지를 사용합니다.'
        setLocationNotice(message)
        setGpsSharingError(message)
        setSharedLocations((locations) => locations.filter((location) => location.userId !== userId))
        setCheckingCurrentLocation(false)
        setShareGpsLocation(false)
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    )

    const refreshInterval = window.setInterval(() => {
      if (latestLocation) publish(latestLocation)
    }, 30_000)

    return () => {
      active = false
      window.clearInterval(refreshInterval)
      if (watchId !== undefined) navigator.geolocation.clearWatch(watchId)
      void updateQueue
        .then(() => clearSharedLocation(group.id, true))
        .catch((error: unknown) => {
          console.error('Failed to clear live location sharing', error)
        })
    }
  }, [group.id, group.apiUserId, group.ownIndex, shareGpsLocation])

  useEffect(() => {
    const userId = group.apiUserId
    if (!group.isAuthenticated || group.ownIndex === undefined || userId === undefined) {
      setSharedLocations([])
      return
    }

    let active = true
    let loading = false
    const controller = new AbortController()
    const refresh = async () => {
      if (loading) return
      loading = true
      try {
        const response = await getSharedLocations(group.id, controller.signal)
        if (active) {
          setSharedLocations(response)
          setSharedLocationError('')
        }
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setSharedLocationError(error instanceof Error ? error.message : '그룹 GPS 위치를 불러오지 못했습니다.')
        }
      } finally {
        loading = false
      }
    }
    void refresh()
    const refreshInterval = window.setInterval(() => { void refresh() }, 15_000)

    return () => {
      active = false
      window.clearInterval(refreshInterval)
      controller.abort()
    }
  }, [group.id, group.apiUserId, group.ownIndex, group.isAuthenticated])

  useEffect(() => {
    const apiKey = import.meta.env.VITE_KAKAO_MAP_APP_KEY?.trim()
    if (!apiKey) {
      setMapError('카카오 JavaScript 키가 설정되지 않았습니다. 저장소 루트 .env의 VITE_KAKAO_MAP_APP_KEY를 설정해 주세요.')
      return
    }

    let active = true
    setMapError('')
    setMapReady(false)
    const initialCenter = selected
      ?? group.members.find((member) => member.start)?.start
      ?? { name: '서울', lat: 37.5665, lng: 126.978 }

    loadKakaoMaps(apiKey)
      .then((maps) => {
        if (!active || !mapContainer.current) return

        const center = new maps.LatLng(initialCenter.lat, initialCenter.lng)
        const map = new maps.Map(mapContainer.current, { center, level: 6 })
        mapRef.current = map
        mapsRef.current = maps

        const marker = new maps.Marker({
          position: center,
          title: selected?.name ?? '장소 핀',
          draggable: canPreview && !editingStartLocation,
        })
        const meetingLabel = createMapLabel(selected ? `약속 · ${selected.name}` : '약속 위치', '#D97A98')
        meetingLabelTextRef.current = meetingLabel.text
        meetingLabelRef.current = new maps.CustomOverlay({
          position: center,
          content: meetingLabel.element,
          xAnchor: 0.5,
          yAnchor: 2.4,
        })
        lastSelectionRef.current = selected ? `${selected.name}:${selected.lat}:${selected.lng}` : ''
        selectedMarkerRef.current = marker
        maps.event.addListener(map, 'click', (event) => {
          if (startModeRef.current) {
            if (!canEditStartLocation) return
            setStartCandidate({
              name: '지도에서 지정한 출발지',
              lat: event.latLng.getLat(),
              lng: event.latLng.getLng(),
            })
            setLocationNotice('출발지 후보를 선택했습니다. 저장하면 다음에도 사용할 수 있습니다.')
            setStartLocationError('')
            return
          }
          if (!canPreview || hasMeetingPinRef.current) return
          hasMeetingPinRef.current = true
          setCandidate({
            name: '핀으로 지정한 위치',
            lat: event.latLng.getLat(),
            lng: event.latLng.getLng(),
          })
        })
        if (canPreview) {
          maps.event.addListener(marker, 'dragstart', () => {
            ghostPinRef.current?.setMap(null)
            ghostPinRef.current = new maps.CustomOverlay({
              map,
              position: marker.getPosition(),
              content: createGhostPin(),
              xAnchor: 0.5,
              yAnchor: 1,
            })
          })
          maps.event.addListener(marker, 'drag', () => {
            meetingLabelRef.current?.setPosition(marker.getPosition())
          })
          maps.event.addListener(marker, 'dragend', () => {
            const position = marker.getPosition()
            meetingLabelRef.current?.setPosition(position)
            hasMeetingPinRef.current = true
            setCandidate({
              name: '핀으로 지정한 위치',
              lat: position.getLat(),
              lng: position.getLng(),
            })
          })
        }
        setMapReady(true)
      })
      .catch((error: unknown) => {
        if (active) setMapError(error instanceof Error ? error.message : '카카오 지도를 불러오지 못했습니다.')
      })

    return () => {
      active = false
      memberMarkersRef.current.forEach((marker) => marker.setMap(null))
      memberMarkersRef.current = []
      memberLabelsRef.current.forEach((label) => label.setMap(null))
      memberLabelsRef.current = []
      liveGpsMarkerRef.current?.setMap(null)
      liveGpsMarkerRef.current = null
      liveGpsLabelRef.current?.setMap(null)
      liveGpsLabelRef.current = null
      sharedLocationMarkersRef.current.forEach((marker) => marker.setMap(null))
      sharedLocationMarkersRef.current = []
      sharedLocationLabelsRef.current.forEach((label) => label.setMap(null))
      sharedLocationLabelsRef.current = []
      recommendationMarkersRef.current.forEach((marker) => marker.setMap(null))
      recommendationMarkersRef.current = []
      recommendationLabelsRef.current.forEach((label) => label.setMap(null))
      recommendationLabelsRef.current = []
      transitPolylinesRef.current.forEach((line) => line.setMap(null))
      transitPolylinesRef.current = []
      transitStopOverlaysRef.current.forEach((stop) => stop.setMap(null))
      transitStopOverlaysRef.current = []
      ghostPinRef.current?.setMap(null)
      ghostPinRef.current = null
      meetingLabelRef.current?.setMap(null)
      meetingLabelRef.current = null
      meetingLabelTextRef.current = null
      selectedMarkerRef.current?.setMap(null)
      selectedMarkerRef.current = null
      mapRef.current = null
      mapsRef.current = null
    }
  }, [group.id])

  useEffect(() => {
    selectedMarkerRef.current?.setDraggable(canPreview && !editingStartLocation)
  }, [editingStartLocation, canPreview, mapReady])

  useEffect(() => {
    const map = mapRef.current
    const maps = mapsRef.current
    if (!mapReady || !map || !maps) return

    memberMarkersRef.current.forEach((marker) => marker.setMap(null))
    memberMarkersRef.current = []
    memberLabelsRef.current.forEach((label) => label.setMap(null))
    memberLabelsRef.current = []

    const bounds = new maps.LatLngBounds()
    let boundsCount = 0
    group.members.forEach((member, memberIndex) => {
      const isCurrentMember = memberIndex === group.ownIndex
      const location = isCurrentMember ? routeStartLocation : member.start
      const showStart = showMemberStarts || (isCurrentMember && (editingStartLocation || activeGpsLocation !== undefined))
      if (location && showStart) {
        const position = new maps.LatLng(location.lat, location.lng)
        const isGpsStart = isCurrentMember && activeGpsLocation !== undefined && startCandidate === undefined
        const marker = new maps.Marker({
          map,
          position,
          title: isGpsStart ? `현재 위치 · ${member.name}` : `${member.name} 출발지`,
          draggable: isCurrentMember && editingStartLocation && canEditStartLocation,
        })
        memberMarkersRef.current.push(marker)
        const label = createMapLabel(
          isGpsStart ? `경로 출발지 · ${member.name}` : isCurrentMember ? `내 출발지 · ${member.name}` : member.name,
          isGpsStart ? '#2878C8' : member.color,
        )
        const overlay = new maps.CustomOverlay({
          map,
          position,
          content: label.element,
          xAnchor: 0.5,
          yAnchor: 2.4,
        })
        memberLabelsRef.current.push(overlay)
        if (isCurrentMember && editingStartLocation && canEditStartLocation) {
          maps.event.addListener(marker, 'drag', () => {
            overlay.setPosition(marker.getPosition())
          })
          maps.event.addListener(marker, 'dragend', () => {
            const draggedPosition = marker.getPosition()
            const nextStart = {
              name: '지도에서 지정한 출발지',
              lat: draggedPosition.getLat(),
              lng: draggedPosition.getLng(),
            }
            setStartCandidate(nextStart)
            setLocationNotice('출발지 후보를 선택했습니다. 저장하면 다음에도 사용할 수 있습니다.')
            setStartLocationError('')
          })
        }
        bounds.extend(position)
        boundsCount += 1
      }
    })
    if (selected) {
      bounds.extend(new maps.LatLng(selected.lat, selected.lng))
      boundsCount += 1
    }
    if (boundsCount > 0 && fittedMapRef.current !== map) { map.setBounds(bounds); fittedMapRef.current = map }

    return () => {
      memberMarkersRef.current.forEach((marker) => marker.setMap(null))
      memberMarkersRef.current = []
      memberLabelsRef.current.forEach((label) => label.setMap(null))
      memberLabelsRef.current = []
    }
  }, [
    group.members,
    group.ownIndex,
    activeGpsLocation?.lat,
    activeGpsLocation?.lng,
    startCandidate?.lat,
    startCandidate?.lng,
    editingStartLocation,
    showMemberStarts,
    canEditStartLocation,
    mapReady,
    selected?.lat,
    selected?.lng,
  ])

  useEffect(() => {
    const map = mapRef.current
    const maps = mapsRef.current
    liveGpsMarkerRef.current?.setMap(null)
    liveGpsMarkerRef.current = null
    liveGpsLabelRef.current?.setMap(null)
    liveGpsLabelRef.current = null
    if (!mapReady || !map || !maps || !activeLiveGpsLocation) return
    if (routeStartLocation
      && routeStartLocation.lat === activeLiveGpsLocation.lat
      && routeStartLocation.lng === activeLiveGpsLocation.lng) return

    const position = new maps.LatLng(activeLiveGpsLocation.lat, activeLiveGpsLocation.lng)
    liveGpsMarkerRef.current = new maps.Marker({
      map,
      position,
      title: '현재 GPS 위치',
    })
    const label = createMapLabel('현재 GPS 위치', '#2878C8')
    liveGpsLabelRef.current = new maps.CustomOverlay({
      map,
      position,
      content: label.element,
      xAnchor: 0.5,
      yAnchor: 2.4,
    })
    return () => {
      liveGpsMarkerRef.current?.setMap(null)
      liveGpsMarkerRef.current = null
      liveGpsLabelRef.current?.setMap(null)
      liveGpsLabelRef.current = null
    }
  }, [
    activeLiveGpsLocation?.lat,
    activeLiveGpsLocation?.lng,
    mapReady,
    routeStartLocation?.lat,
    routeStartLocation?.lng,
  ])

  useEffect(() => {
    const map = mapRef.current
    const maps = mapsRef.current
    sharedLocationMarkersRef.current.forEach((marker) => marker.setMap(null))
    sharedLocationMarkersRef.current = []
    sharedLocationLabelsRef.current.forEach((label) => label.setMap(null))
    sharedLocationLabelsRef.current = []
    if (!mapReady || !map || !maps) return

    sharedLocations
      .filter((location) => location.userId !== group.apiUserId)
      .forEach((location) => {
        const position = new maps.LatLng(location.latitude, location.longitude)
        sharedLocationMarkersRef.current.push(new maps.Marker({
          map,
          position,
          title: `${location.memberName} · GPS 위치`,
        }))
        const label = createMapLabel(`GPS · ${location.memberName}`, '#2878C8')
        sharedLocationLabelsRef.current.push(new maps.CustomOverlay({
          map,
          position,
          content: label.element,
          xAnchor: 0.5,
          yAnchor: 2.4,
        }))
      })
    return () => {
      sharedLocationMarkersRef.current.forEach((marker) => marker.setMap(null))
      sharedLocationMarkersRef.current = []
      sharedLocationLabelsRef.current.forEach((label) => label.setMap(null))
      sharedLocationLabelsRef.current = []
    }
  }, [group.apiUserId, mapReady, sharedLocations])

  useEffect(() => {
    const map = mapRef.current
    const maps = mapsRef.current
    const marker = selectedMarkerRef.current
    const label = meetingLabelRef.current
    const labelText = meetingLabelTextRef.current
    if (!map || !maps || !marker || !label || !labelText || !selected) {
      marker?.setMap(null)
      label?.setMap(null)
      return
    }
    const position = new maps.LatLng(selected.lat, selected.lng)
    marker.setPosition(position)
    marker.setTitle(selected.name)
    marker.setMap(map)
    labelText.textContent = `약속 · ${selected.name}`
    label.setPosition(position)
    label.setMap(map)
    const selection = `${selected.name}:${selected.lat}:${selected.lng}`
    if (selection !== lastSelectionRef.current) {
      if (selected.name !== '핀으로 지정한 위치') map.setCenter(position)
      lastSelectionRef.current = selection
    }
  }, [mapReady, selected?.lat, selected?.lng, selected?.name])

  useEffect(() => {
    const map = mapRef.current
    const maps = mapsRef.current
    if (!mapReady || !map || !maps) return

    recommendationMarkersRef.current.forEach((marker) => marker.setMap(null))
    recommendationMarkersRef.current = []
    recommendationLabelsRef.current.forEach((label) => label.setMap(null))
    recommendationLabelsRef.current = []

    recommendations
      .filter((place) => !selected
        || place.name !== selected.name
        || place.lat !== selected.lat
        || place.lng !== selected.lng)
      .forEach((place) => {
        const position = new maps.LatLng(place.lat, place.lng)
        recommendationMarkersRef.current.push(new maps.Marker({
          map,
          position,
          title: `추천 장소 · ${place.name}`,
        }))
        const label = createMapLabel(`추천 · ${place.name}`, '#A95774')
        recommendationLabelsRef.current.push(new maps.CustomOverlay({
          map,
          position,
          content: label.element,
          xAnchor: 0.5,
          yAnchor: 2.4,
        }))
      })
  }, [mapReady, recommendations, selected?.lat, selected?.lng, selected?.name])

  useEffect(() => {
    const map = mapRef.current
    const maps = mapsRef.current
    transitPolylinesRef.current.forEach((line) => line.setMap(null))
    transitPolylinesRef.current = []
    transitStopOverlaysRef.current.forEach((stop) => stop.setMap(null))
    transitStopOverlaysRef.current = []
    if (!mapReady || !map || !maps) return

    transitRoutes.forEach((memberRoute, memberIndex) => {
      const member = group.members.find((item) => item.userId === memberRoute.userId)
      const isOwnRoute = memberRoute.userId === ownMember?.userId
      const color = darkenHexColor(
        member?.color ?? group.members[memberIndex]?.color ?? '#A95774',
        isOwnRoute ? 0.58 : 0.36,
      )
      const option = memberRoute.options[0]
      const stops = mergeRouteStops(option?.mapStops ?? [], option?.mapLines ?? [])
      option?.mapLines.forEach((line) => {
        const path = line.points.map((point) => new maps.LatLng(point.latitude, point.longitude))
        if (path.length < 2) return
        transitPolylinesRef.current.push(new maps.Polyline({
          map,
          path,
          strokeWeight: isOwnRoute
            ? line.walking ? 4 : line.approximate ? 5 : 6
            : line.walking ? 3 : line.approximate ? 4 : 5,
          strokeColor: color,
          strokeOpacity: isOwnRoute ? 0.4 : 0.3,
          strokeStyle: line.walking || line.approximate ? 'shortdash' : 'solid',
          zIndex: isOwnRoute ? 4 : 2,
        }))
      })
      stops.forEach((stop) => {
        const content = createRouteStopDot(stop.name, stop.transfer, color)
        transitStopOverlaysRef.current.push(new maps.CustomOverlay({
          map,
          position: new maps.LatLng(stop.latitude, stop.longitude),
          content,
          xAnchor: 0.5,
          yAnchor: 0.5,
          zIndex: stop.transfer ? 6 : 5,
        }))
      })
    })
  }, [group.members, mapReady, transitRoutes])

  useEffect(() => {
    let active = true
    setRecommendations([])
    getRecommendations(group.id, group.apiGuestToken)
      .then((response) => {
        if (active) setRecommendations(response.map(({ place }) => ({
          name: place.name,
          lat: place.latitude,
          lng: place.longitude,
        })))
      })
      .catch((error: unknown) => {
        if (active) setApiError(error instanceof Error ? error.message : '장소 추천을 불러오지 못했습니다.')
      })
    return () => { active = false }
  }, [group.apiGuestToken, group.id, group.members])

  useEffect(() => {
    if (!selected) {
      setTransitRoutes([])
      setTransitError('')
      setLoadingTransitRoutes(false)
      return
    }
    if (checkingCurrentLocation) {
      setTransitRoutes([])
      setTransitError('')
      setLoadingTransitRoutes(true)
      return
    }

    const controller = new AbortController()
    setTransitRoutes([])
    setTransitError('')
    setLoadingTransitRoutes(true)
    const timeoutId = window.setTimeout(() => {
      getTransitRoutes(group.id, selected.lat, selected.lng, {
        signal: controller.signal,
        guestAccessToken: group.apiGuestToken,
        startLocation: startCandidate ?? activeGpsLocation,
      })
        .then((response) => {
          if (!controller.signal.aborted) setTransitRoutes(response)
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setTransitError(error instanceof Error ? error.message : '대중교통 경로를 불러오지 못했습니다.')
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoadingTransitRoutes(false)
        })
    }, 500)

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [
    checkingCurrentLocation,
    activeGpsLocation?.lat,
    activeGpsLocation?.lng,
    group.apiUserId,
    group.apiGuestToken,
    group.id,
    shareGpsLocation,
    startCandidate?.lat,
    startCandidate?.lng,
    selected?.lat,
    selected?.lng,
  ])

  useEffect(() => {
    let active = true
    if (!search) {
      setResults([])
      setSearchError('')
      setSearchingPlaces(false)
      return () => { active = false }
    }
    if (search.trim().length < 2) {
      setResults([])
      setSearchingPlaces(false)
      return () => { active = false }
    }
    const apiKey = import.meta.env.VITE_KAKAO_MAP_APP_KEY?.trim()
    if (!apiKey) {
      setSearchingPlaces(false)
      setSearchError('카카오 JavaScript 키가 설정되지 않아 장소를 검색할 수 없습니다.')
      return () => { active = false }
    }

    setSearchingPlaces(true)
    setSearchError('')
    Promise.all([
      searchKakaoPlaces(apiKey, search),
      searchKakaoAddresses(apiKey, search),
    ])
      .then(([places, addresses]) => {
        if (!active) return
        const foundPlaces = [
          ...places.map((place) => ({
            name: place.place_name,
            lat: Number(place.y),
            lng: Number(place.x),
            address: place.road_address_name || place.address_name,
          })),
          ...addresses.map((address) => ({
            name: address.road_address?.address_name || address.address_name,
            lat: Number(address.y),
            lng: Number(address.x),
            address: address.address?.address_name,
          })),
        ].filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
        const uniquePlaces = [...new Map(
          foundPlaces.map((place) => [`${place.lat.toFixed(6)},${place.lng.toFixed(6)}`, place]),
        ).values()]
        setResults(uniquePlaces)
        if (!uniquePlaces.length) setSearchError('검색 결과가 없어요. 다른 장소명이나 주소로 검색해 보세요.')
      })
      .catch((error: unknown) => {
        if (active) setSearchError(error instanceof Error ? error.message : '장소 검색에 실패했습니다.')
      })
      .finally(() => {
        if (active) setSearchingPlaces(false)
      })
    return () => { active = false }
  }, [search, searchSequence])

  async function saveMeeting() {
    if (!candidate) return
    setSavingMeeting(true)
    setApiError('')
    try {
      await onConfirm(candidate)
    } catch (error) {
      setApiError(error instanceof Error ? error.message : '약속 저장에 실패했습니다.')
    } finally {
      setSavingMeeting(false)
    }
  }

  async function saveStartLocation() {
    if (!startCandidate || !canEditStartLocation) return
    setSavingStartLocation(true)
    setStartLocationError('')
    try {
      await onChangeStartLocation(startCandidate)
      setLocationNotice(`출발지를 ${startCandidate.name}으로 저장했습니다.`)
    } catch (error) {
      setStartLocationError(error instanceof Error ? error.message : '출발지 저장에 실패했습니다.')
    } finally {
      setSavingStartLocation(false)
    }
  }

  function toggleGpsSharing() {
    if (!shareGpsLocation) {
      setGpsSharingError('')
      setShareGpsLocation(true)
      return
    }

    setShareGpsLocation(false)
    setRouteGpsLocation(undefined)
    setLiveGpsLocation(undefined)
    if (group.apiUserId !== undefined) {
      setSharedLocations((locations) => locations.filter((location) => location.userId !== group.apiUserId))
      clearSharedLocation(group.id, true)
        .catch((error: unknown) => {
          setGpsSharingError(error instanceof Error ? error.message : 'GPS 공유를 중단하지 못했습니다.')
        })
    }
  }

  function chooseSearchResult(place: Place) {
    if (editingStartLocation) {
      setStartCandidate(place)
      setLocationNotice('출발지 후보를 선택했습니다. 저장하면 다음에도 사용할 수 있습니다.')
      setStartLocationError('')
    } else {
      preview(place)
    }
    setSearch('')
    setQuery('')
  }

  function preview(place: Place) {
    if (!canPreview) return
    hasMeetingPinRef.current = true
    setCandidate(place)
  }

  return (
    <div className="map-screen" style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <div className="map-toolbar" style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, padding: '14px 16px' }}>
        <form onSubmit={(event) => {
          event.preventDefault()
          const keyword = query.trim()
          if (keyword.length < 2) {
            setSearchError('장소명이나 주소를 두 글자 이상 입력해 주세요.')
            setSearch(keyword)
            return
          }
          setResults([])
          setSearchError('')
          setSearch(keyword)
          setSearchSequence((sequence) => sequence + 1)
        }} style={{
          display: 'flex', alignItems: 'center', gap: 8, background: '#fff', borderRadius: 14, padding: '10px 14px',
          boxShadow: '0 4px 16px rgba(75,52,64,0.12)', border: '1px solid #FFF0F5',
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A48695" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input className="min-w-0 flex-1 text-sm" aria-label={editingStartLocation ? '출발지 검색' : '약속 장소 검색'}
            placeholder={editingStartLocation ? '출발지나 주소 검색' : '약속 장소나 주소 검색'} value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSearch('')
              setResults([])
              setSearchError('')
            }} />
          <button type="submit" disabled={!query.trim() || searchingPlaces} className="text-sm font-semibold text-[#A95774]">
            {searchingPlaces ? '검색 중' : '검색'}
          </button>
        </form>
        <div className="mt-2 flex rounded-xl bg-white p-1 shadow">
          <button type="button" onClick={() => {
            setEditingStartLocation(false)
            setSearch('')
            setQuery('')
          }} className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold ${editingStartLocation ? 'text-[#6D5260]' : 'bg-[#FFF0F5] text-[#A95774]'}`}>
            약속 장소
          </button>
          <button type="button" disabled={!canEditStartLocation} onClick={() => {
            setEditingStartLocation(true)
            setSearch('')
            setQuery('')
          }} className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-40 ${editingStartLocation ? 'bg-[#EAF4FF] text-[#2878C8]' : 'text-[#6D5260]'}`}>
            내 출발지
          </button>
        </div>
        <div className="mt-2 flex gap-2">
          <button type="button" role="switch" aria-checked={showMemberStarts}
            aria-label="그룹원 출발지 핀 표시" onClick={() => setShowMemberStarts((shown) => !shown)}
            className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold shadow ${showMemberStarts ? 'border-[#F1D9E3] bg-white text-[#A95774]' : 'border-[#E6DDE1] bg-[#F7F4F5] text-[#8A7180]'}`}>
            그룹 출발지 핀 · {showMemberStarts ? '표시' : '숨김'}
          </button>
          <button type="button" role="switch" aria-checked={shareGpsLocation}
            aria-label="내 GPS 위치를 그룹원과 공유" disabled={!canShareGpsLocation}
            onClick={toggleGpsSharing}
            className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold shadow disabled:opacity-40 ${shareGpsLocation ? 'border-[#C6E2FF] bg-[#F6FAFF] text-[#2878C8]' : 'border-[#E6DDE1] bg-white text-[#6D5260]'}`}>
            GPS 위치 공유 · {shareGpsLocation ? '켜짐' : '꺼짐'}
          </button>
        </div>
        <p className="mt-1 px-1 text-[11px] text-[#8A7180]">
          {canShareGpsLocation
            ? '켜면 GPS 핀이 그룹원에게 실시간 공유되고, 끄면 서버에서 삭제됩니다. 위치는 서버 메모리에만 임시 보관됩니다.'
            : 'GPS 위치 공유는 Google 로그인 후 이용할 수 있습니다.'}
          {shareGpsLocation && ' 경로는 공유 시작 시 위치를 기준으로 계산하고, GPS 핀은 계속 갱신됩니다.'}
        </p>
        {group.ownIndex !== undefined && locationNotice && <p role="status" className="mt-2 rounded-xl bg-white/95 px-3 py-2 text-xs text-[#6D5260] shadow">
          {locationNotice}
        </p>}
        {gpsSharingError && <p role="alert" className="mt-2 rounded-xl bg-white p-2 text-xs text-[#A95774] shadow">
          {gpsSharingError}
        </p>}
        {sharedLocationError && <p role="alert" className="mt-2 rounded-xl bg-white p-2 text-xs text-[#A95774] shadow">
          {sharedLocationError}
        </p>}
        {search && <div className="mt-2 max-h-32 overflow-auto rounded-xl bg-white px-3 py-2 text-sm">
          {searchingPlaces && <p role="status">장소와 주소를 검색하고 있어요...</p>}
          {!searchingPlaces && results.map((place) => <button type="button"
            className="block w-full py-1 text-left disabled:opacity-50"
            key={`${place.name}:${place.lat}:${place.lng}`}
            disabled={editingStartLocation ? !canEditStartLocation : !canPreview}
            onClick={() => chooseSearchResult(place)}>
            <span className="block">{place.name}</span>
            {place.address && place.address !== place.name && <span className="block text-xs text-[#8A7180]">{place.address}</span>}
          </button>)}
          {!searchingPlaces && searchError && <p role="alert" className="text-[#A95774]">{searchError}</p>}
          {!editingStartLocation && !isHost && <p className="py-1 text-xs text-[#A95774]">장소 추천과 핀 이동은 가능하며 최종 저장은 방장만 할 수 있어요.</p>}
        </div>}
        {apiError && <p role="alert" className="mt-2 rounded-xl bg-white p-2 text-sm text-[#A95774]">{apiError}</p>}
      </div>
      <div className="map-bg" style={{ flex: 1, minHeight: selected ? 155 : 90, position: 'relative', overflow: 'hidden' }}>
        <div ref={mapContainer} aria-label="카카오 그룹 지도" style={{ position: 'absolute', inset: 0 }} />
        {mapError && <p role="alert" className="absolute inset-x-4 top-1/2 z-[1] -translate-y-1/2 rounded-xl bg-white/95 p-3 text-center text-sm text-[#A95774] shadow">
          {mapError}
        </p>}
        {!mapError && <p className="absolute bottom-3 left-3 z-[1] rounded-lg bg-white/90 px-2 py-1 text-xs text-[#6D5260]">
          {editingStartLocation
            ? '출발지 모드: 지도를 누르거나 내 출발지 핀을 드래그하세요'
            : !canPreview
            ? '약속 핀과 멤버 출발지를 확인할 수 있어요'
            : selected
              ? '약속 핀을 드래그해 옮기세요. 지도 클릭은 핀 생성 때만 사용돼요'
              : '지도를 한 번 클릭해 약속 핀을 만드세요'}
        </p>}
        {!mapError && transitRoutes.some((member) =>
          member.options.some((option) => option.mapLines.some((line) =>
            line.approximate && ['기차', '고속버스', '시외버스'].includes(line.mode),
          )),
        ) && <a className="absolute bottom-3 right-3 z-[1] rounded-lg bg-white/90 px-2 py-1 text-xs text-[#6D5260]"
          href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OSM 선형 © OpenStreetMap contributors
        </a>}
      </div>
      <div className="map-result-panel slide-up" style={{
        background: '#fff', borderRadius: '24px 24px 0 0', boxShadow: '0 -8px 30px rgba(75,52,64,0.1)',
        padding: '8px 20px 16px', overflowY: 'auto', minHeight: 0,
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <div style={{ width: 36, height: 4, background: '#F1D9E3', borderRadius: 2 }}/>
        </div>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: '#4B3440', marginBottom: 12 }}>모두의 중간지점 ⭐</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {group.members.map((member, i) => <span key={i} title={member.name} style={{
            width: 44, height: 44, background: member.color, borderRadius: '50%',
            display: 'grid', placeItems: 'center', color: '#4B3440', fontSize: 10, fontWeight: 800,
          }}>{member.name}</span>)}
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          {[`${group.members.length}명 참여`,
            selected
              ? loadingTransitRoutes ? '대중교통 경로 조회 중' : `평균 ${averageMinutes === undefined ? '시간 —' : `${averageMinutes}분`}`
              : '대중교통 경로 —',
            selected && !loadingTransitRoutes && averageFare !== undefined
              ? `평균 요금 ${averageFare.toLocaleString('ko-KR')}원`
              : '대중교통 요금 —',
          ].map((label) => <span key={label} className="rounded-xl bg-[#FFF0F5] px-3 py-2 text-xs font-bold text-[#A95774]">{label}</span>)}
        </div>
        {!editingStartLocation && <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" className="disabled:opacity-50" disabled={!canPreview || !recommendations.length} onClick={() => {
            const next = (index + 1) % recommendations.length
            setIndex(next)
            preview(recommendations[next])
          }} style={{ ...action, background: '#FFF9FB', border: '1px solid #F1D9E3', color: '#A95774' }}>
            {index < 0 ? '장소 추천받기' : '다른 장소 추천'}
          </button>
          <button type="button" className="disabled:opacity-50" disabled={!isHost || !candidate || savingMeeting} onClick={() => { void saveMeeting() }}
            style={{ ...action, background: 'linear-gradient(135deg, #F3AFC2, #D97A98)', color: '#4B3440' }}>
            {savingMeeting ? '저장 중...' : isHost ? '약속 위치 저장 ✓' : '방장만 위치 변경 가능'}
          </button>
        </div>}
        {editingStartLocation && <section className="mb-3 rounded-xl border border-[#D5E9FF] bg-[#F6FAFF] p-3" aria-live="polite">
          <h3 className="mb-1 font-bold text-[#2878C8]">내 출발지 변경</h3>
          <p className="mb-2 text-xs text-[#6D5260]">
            지도에서 위치를 누르거나 내 출발지 핀을 드래그하세요. 저장 전에는 이번 경로에만 적용됩니다.
          </p>
          {startCandidate && <p className="mb-2 text-xs text-[#6D5260]">선택 위치: {startCandidate.name}</p>}
          {startLocationError && <p role="alert" className="mb-2 text-xs text-[#A95774]">{startLocationError}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!startCandidate || savingStartLocation} onClick={() => { void saveStartLocation() }}
              className="rounded-xl bg-[#2878C8] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
              {savingStartLocation ? '저장 중…' : '출발지 저장'}
            </button>
            <button type="button" disabled={!startCandidate || savingStartLocation} onClick={() => {
              setStartCandidate(undefined)
              setStartLocationError('')
              setLocationNotice(routeGpsLocation && shareGpsLocation
                ? '현재 GPS 위치를 이번 경로의 출발지로 사용합니다.'
                : '저장된 출발지를 사용합니다.')
            }} className="rounded-xl border border-[#D5E9FF] px-3 py-2 text-xs font-bold text-[#2878C8] disabled:opacity-50">
              GPS/저장 출발지로 되돌리기
            </button>
          </div>
        </section>}
        {!recommendations.length && <p role="status" className="mb-2 text-sm text-[#6D5260]">두 명 이상 참여하고 모든 멤버의 출발지가 준비되면 추천할 수 있어요.</p>}
        {selected && <div role="status" className="mb-3 rounded-xl bg-[#FFF2F6] p-3 text-sm">
          <strong>{selected.name}</strong> · {confirmed ? '선택 완료' : '후보 장소'}
        </div>}
        <section className="mb-3 rounded-xl bg-[#FFF9FB] p-3 text-sm" aria-live="polite">
          <h3 className="mb-2 font-bold text-[#4B3440]">멤버별 대중교통 경로</h3>
          {transitRoutes.length > 0 && <p className="mb-2 text-xs text-[#6D5260]">
            지도 실선은 ODsay 노선, 점선은 도보 연결 또는 OSM 근사 경로입니다.
          </p>}
          {!selected && <p className="text-xs text-[#6D5260]">약속 위치를 선택하면 각 멤버의 출발지에서 경로를 조회합니다.</p>}
          {selected && loadingTransitRoutes && <p role="status" className="text-xs text-[#6D5260]">출발지별 대중교통 경로를 찾고 있어요...</p>}
          {selected && transitError && <p role="alert" className="text-xs text-[#A95774]">{transitError}</p>}
          {selected && !loadingTransitRoutes && !transitError && transitRoutes.map((member) => (
            <article key={member.userId} className="mb-2 rounded-lg bg-white p-3 last:mb-0">
              <h4 className="mb-1 font-bold text-[#4B3440]">
                <span aria-hidden="true" className="mr-1 inline-block h-2.5 w-2.5 rounded-full"
                  style={{ background: group.members.find((item) => item.userId === member.userId)?.color ?? '#A95774' }} />
                {member.memberName}
                <span className="ml-1 font-normal text-[#6D5260]">· {member.startPlaceName ?? '출발지 미설정'}</span>
              </h4>
              {!member.startPlaceName && <p className="text-xs text-[#6D5260]">그룹 화면에서 출발지를 설정해 주세요.</p>}
              {member.error && <p role="alert" className="text-xs text-[#A95774]">{member.error}</p>}
              {!member.error && member.startPlaceName && member.options.length === 0 && (
                <p className="text-xs text-[#6D5260]">조회 가능한 대중교통 경로가 없습니다.</p>
              )}
              {member.options[0] && member.options[0].mapLines.length === 0 && (
                <p className="text-xs text-[#A95774]">지도에 표시할 노선 좌표가 없습니다.</p>
              )}
              {member.options.map((option, optionIndex) => (
                <div key={`${member.userId}-${optionIndex}`} className="mt-2 border-t border-[#FFF0F5] pt-2 first:mt-0 first:border-0 first:pt-0">
                  <p className="font-semibold text-[#A95774]">
                    {option.totalMinutes}분 · 환승 {option.transferCount}회 · {option.fare.toLocaleString('ko-KR')}원
                    <span className="ml-1 text-xs">추천 경로</span>
                  </p>
                  {option.mapLines.some((line) => line.approximate) && <p className="mt-1 text-[11px] text-[#8A7180]">
                    OSM 선형은 도로·철도망의 근사 연결이며 실제 운행 경로와 다를 수 있어요.
                  </p>}
                  <ol className="mt-1 space-y-1 text-xs text-[#6D5260]">
                    {option.legs.map((leg, legIndex) => {
                      const transitLegNumber = option.legs
                        .slice(0, legIndex)
                        .filter((previousLeg) => previousLeg.mode !== '도보').length
                      const isTransit = leg.mode !== '도보'
                      return (
                        <li key={`${member.userId}-${optionIndex}-${legIndex}`}>
                          {isTransit && <span className="mr-1 rounded bg-[#FFF0F5] px-1.5 py-0.5 font-bold text-[#A95774]">
                            {transitLegNumber === 0 ? '처음 탑승' : `환승 ${transitLegNumber}`}
                          </span>}
                          <strong>{leg.mode}{leg.routeName ? ` · ${leg.routeName}` : ''}</strong>
                          {(leg.startName || leg.endName) && <> · {leg.startName || '출발'} → {leg.endName || '도착'}</>}
                          {leg.sectionMinutes > 0 && ` · ${leg.sectionMinutes}분`}
                        </li>
                      )
                    })}
                  </ol>
                </div>
              ))}
            </article>
          ))}
        </section>
        {selected && !editingStartLocation && <p className="mt-2 text-sm font-semibold text-[#A95774]">
          📍{isHost ? '약속 핀을 움직인 뒤 저장하세요' : '핀을 이동해 비교할 수 있어요. 최종 저장은 방장만 가능해요.'}
        </p>}
      </div>
    </div>
  )
}
