import { useEffect, useRef, useState } from 'react'
import { getRecommendations, getTransitRoutes, searchPlaces, type MemberTransitRoutes } from '../api'
import type { Place } from '../meeting'
import type { Group } from './GroupScreen'

const action = { borderRadius: 14, padding: '12px 14px', fontSize: 14, fontWeight: 700, cursor: 'pointer' } as const

let kakaoSdkPromise: Promise<KakaoMaps> | undefined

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

function loadKakaoMaps(apiKey: string): Promise<KakaoMaps> {
  const loadedKakao = window.kakao
  if (loadedKakao) {
    return new Promise((resolve) => loadedKakao.maps.load(() => resolve(loadedKakao.maps)))
  }
  if (kakaoSdkPromise) return kakaoSdkPromise

  kakaoSdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(apiKey)}&autoload=false`
    script.async = true
    script.onload = () => {
      const kakao = window.kakao
      if (!kakao) {
        reject(new Error('카카오 지도 SDK를 불러오지 못했습니다.'))
        kakaoSdkPromise = undefined
        return
      }
      kakao.maps.load(() => resolve(kakao.maps))
    }
    script.onerror = () => {
      kakaoSdkPromise = undefined
      reject(new Error('카카오 지도 SDK 요청에 실패했습니다. 네트워크와 앱 키를 확인해 주세요.'))
    }
    document.head.appendChild(script)
  })

  return kakaoSdkPromise
}

export default function MapScreen({ group, onConfirm }: { group: Group; onConfirm: (place: Place) => Promise<void> }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [candidate, setCandidate] = useState<Place>()
  const [index, setIndex] = useState(-1)
  const [recommendations, setRecommendations] = useState<Place[]>([])
  const [transitRoutes, setTransitRoutes] = useState<MemberTransitRoutes[]>([])
  const [loadingTransitRoutes, setLoadingTransitRoutes] = useState(false)
  const [transitError, setTransitError] = useState('')
  const [apiError, setApiError] = useState('')
  const [mapError, setMapError] = useState('')
  const [mapReady, setMapReady] = useState(false)
  const [savingMeeting, setSavingMeeting] = useState(false)
  const isHost = group.ownIndex !== undefined && group.members[group.ownIndex]?.role === '그룹장'
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<KakaoMap | null>(null)
  const mapsRef = useRef<KakaoMaps | null>(null)
  const selectedMarkerRef = useRef<KakaoMarker | null>(null)
  const meetingLabelRef = useRef<KakaoCustomOverlay | null>(null)
  const meetingLabelTextRef = useRef<HTMLElement | null>(null)
  const ghostPinRef = useRef<KakaoCustomOverlay | null>(null)
  const hasMeetingPinRef = useRef(Boolean(candidate ?? group.meeting?.place))
  const memberLabelsRef = useRef<KakaoCustomOverlay[]>([])
  const recommendationMarkersRef = useRef<KakaoMarker[]>([])
  const recommendationLabelsRef = useRef<KakaoCustomOverlay[]>([])
  const transitPolylinesRef = useRef<KakaoPolyline[]>([])
  const lastSelectionRef = useRef('')
  const selected = candidate ?? group.meeting?.place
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

        const bounds = new maps.LatLngBounds()
        let boundsCount = 0
        memberLabelsRef.current = []
        group.members.forEach((member) => {
          if (!member.start) return
          const position = new maps.LatLng(member.start.lat, member.start.lng)
          new maps.Marker({
            map,
            position,
            title: `${member.name} 출발지`,
          })
          const label = createMapLabel(member.name, member.color)
          memberLabelsRef.current.push(new maps.CustomOverlay({
            map,
            position,
            content: label.element,
            xAnchor: 0.5,
            yAnchor: 2.4,
          }))
          bounds.extend(position)
          boundsCount += 1
        })
        if (selected) {
          bounds.extend(new maps.LatLng(selected.lat, selected.lng))
          boundsCount += 1
        }
        if (boundsCount > 0) map.setBounds(bounds)

        const marker = new maps.Marker({
          position: center,
          title: selected?.name ?? '장소 핀',
          draggable: isHost,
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
        if (isHost) {
          maps.event.addListener(map, 'click', (event) => {
            if (hasMeetingPinRef.current) return
            hasMeetingPinRef.current = true
            setCandidate({
              name: '핀으로 지정한 위치',
              lat: event.latLng.getLat(),
              lng: event.latLng.getLng(),
            })
          })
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
      memberLabelsRef.current.forEach((label) => label.setMap(null))
      memberLabelsRef.current = []
      recommendationMarkersRef.current.forEach((marker) => marker.setMap(null))
      recommendationMarkersRef.current = []
      recommendationLabelsRef.current.forEach((label) => label.setMap(null))
      recommendationLabelsRef.current = []
      transitPolylinesRef.current.forEach((line) => line.setMap(null))
      transitPolylinesRef.current = []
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
      map.setCenter(position)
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
    if (!mapReady || !map || !maps) return

    transitRoutes.forEach((memberRoute, memberIndex) => {
      const member = group.members.find((item) => item.userId === memberRoute.userId)
      const color = member?.color ?? group.members[memberIndex]?.color ?? '#A95774'
      const option = memberRoute.options[0]
      option?.mapLines.forEach((line) => {
        const path = line.points.map((point) => new maps.LatLng(point.latitude, point.longitude))
        if (path.length < 2) return
        transitPolylinesRef.current.push(new maps.Polyline({
          map,
          path,
          strokeWeight: line.walking ? 4 : 6,
          strokeColor: color,
          strokeOpacity: line.walking ? 0.8 : 0.95,
          strokeStyle: line.walking ? 'shortdash' : 'solid',
          zIndex: 2,
        }))
      })
    })
  }, [group.members, mapReady, transitRoutes])

  useEffect(() => {
    let active = true
    setRecommendations([])
    getRecommendations(group.id)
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
  }, [group.id, group.members])

  useEffect(() => {
    if (!selected) {
      setTransitRoutes([])
      setTransitError('')
      setLoadingTransitRoutes(false)
      return
    }

    const controller = new AbortController()
    setTransitRoutes([])
    setTransitError('')
    setLoadingTransitRoutes(true)
    const timeoutId = window.setTimeout(() => {
      getTransitRoutes(group.id, selected.lat, selected.lng, controller.signal)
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
  }, [group.id, selected?.lat, selected?.lng])

  useEffect(() => {
    let active = true
    if (!search) {
      setResults([])
      return () => { active = false }
    }
    searchPlaces(search)
      .then((response) => {
        if (active) setResults(response.map((place) => ({
          name: place.name,
          lat: place.latitude,
          lng: place.longitude,
        })))
      })
      .catch((error: unknown) => {
        if (active) setApiError(error instanceof Error ? error.message : '장소 검색에 실패했습니다.')
      })
    return () => { active = false }
  }, [search])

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

  function preview(place: Place) {
    if (!isHost) return
    hasMeetingPinRef.current = true
    setCandidate(place)
  }

  return (
    <div className="map-screen" style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <div className="map-toolbar" style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, padding: '14px 16px' }}>
        <form onSubmit={(event) => { event.preventDefault(); setSearch(query.trim()) }} style={{
          display: 'flex', alignItems: 'center', gap: 8, background: '#fff', borderRadius: 14, padding: '10px 14px',
          boxShadow: '0 4px 16px rgba(75,52,64,0.12)', border: '1px solid #FFF0F5',
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A48695" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input className="min-w-0 flex-1 text-sm" aria-label="장소 검색" placeholder="장소 검색" value={query}
            onChange={(event) => { setQuery(event.target.value); if (!event.target.value.trim()) setSearch('') }} />
          <button type="submit" disabled={!query.trim()} className="text-sm font-semibold text-[#A95774]">검색</button>
        </form>
        {search && <div className="mt-2 max-h-32 overflow-auto rounded-xl bg-white px-3 py-2 text-sm">
          {results.length ? results.map((place) => <button type="button" className="block py-1 disabled:opacity-50" key={place.name}
            disabled={!isHost} onClick={() => { preview(place); setSearch('') }}>{place.name}</button>) : <p role="status">검색 결과가 없어요.</p>}
          {!isHost && <p className="py-1 text-xs text-[#A95774]">약속 장소 선택과 이동은 방장만 할 수 있어요.</p>}
        </div>}
        {apiError && <p role="alert" className="mt-2 rounded-xl bg-white p-2 text-sm text-[#A95774]">{apiError}</p>}
      </div>
      <div className="map-bg" style={{ flex: 1, minHeight: selected ? 155 : 90, position: 'relative', overflow: 'hidden' }}>
        <div ref={mapContainer} aria-label="카카오 그룹 지도" style={{ position: 'absolute', inset: 0 }} />
        {mapError && <p role="alert" className="absolute inset-x-4 top-1/2 z-[1] -translate-y-1/2 rounded-xl bg-white/95 p-3 text-center text-sm text-[#A95774] shadow">
          {mapError}
        </p>}
        {!mapError && <p className="absolute bottom-3 left-3 z-[1] rounded-lg bg-white/90 px-2 py-1 text-xs text-[#6D5260]">
          {!isHost
            ? '약속 핀과 멤버 출발지를 확인할 수 있어요'
            : selected
              ? '약속 핀을 드래그해 옮기세요. 지도 클릭은 핀 생성 때만 사용돼요'
              : '지도를 한 번 클릭해 약속 핀을 만드세요'}
        </p>}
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
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" className="disabled:opacity-50" disabled={!isHost || !recommendations.length} onClick={() => {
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
        </div>
        {!recommendations.length && <p role="status" className="mb-2 text-sm text-[#6D5260]">두 명 이상 참여하고 모든 멤버의 출발지가 준비되면 추천할 수 있어요.</p>}
        {selected && <div role="status" className="mb-3 rounded-xl bg-[#FFF2F6] p-3 text-sm">
          <strong>{selected.name}</strong> · {confirmed ? '선택 완료' : '후보 장소'}
        </div>}
        <section className="mb-3 rounded-xl bg-[#FFF9FB] p-3 text-sm" aria-live="polite">
          <h3 className="mb-2 font-bold text-[#4B3440]">멤버별 대중교통 경로</h3>
          {transitRoutes.length > 0 && <p className="mb-2 text-xs text-[#6D5260]">
            지도 실선은 대중교통 노선, 점선은 출발지·약속 핀과 정류장 사이의 도보 연결입니다.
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
              {member.startPlaceName && member.options.length === 0 && (
                <p className="text-xs text-[#6D5260]">조회 가능한 대중교통 경로가 없습니다.</p>
              )}
              {member.options[0] && member.options[0].mapLines.length === 0 && (
                <p className="text-xs text-[#A95774]">지도에 표시할 노선 좌표가 없습니다.</p>
              )}
              {member.options.map((option, optionIndex) => (
                <div key={`${member.userId}-${optionIndex}`} className="mt-2 border-t border-[#FFF0F5] pt-2 first:mt-0 first:border-0 first:pt-0">
                  <p className="font-semibold text-[#A95774]">
                    {option.totalMinutes}분 · 환승 {option.transferCount}회 · {option.fare.toLocaleString('ko-KR')}원
                    {optionIndex === 0 && <span className="ml-1 text-xs">추천</span>}
                  </p>
                  <ol className="mt-1 space-y-1 text-xs text-[#6D5260]">
                    {option.legs.map((leg, legIndex) => (
                      <li key={`${member.userId}-${optionIndex}-${legIndex}`}>
                        <strong>{leg.mode}{leg.routeName ? ` · ${leg.routeName}` : ''}</strong>
                        {(leg.startName || leg.endName) && <> · {leg.startName || '출발'} → {leg.endName || '도착'}</>}
                        {leg.sectionMinutes > 0 && ` · ${leg.sectionMinutes}분`}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </article>
          ))}
        </section>
        {selected && <p className="mt-2 text-sm font-semibold text-[#A95774]">
          📍{isHost ? '약속 핀을 움직인 뒤 저장하세요' : '약속 위치는 방장만 변경할 수 있어요'}
        </p>}
      </div>
    </div>
  )
}
