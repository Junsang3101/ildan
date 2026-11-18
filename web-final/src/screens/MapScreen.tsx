import { useRef, useState, type PointerEvent } from 'react'
import { distance, matches, recommend, type Place } from '../meeting'
import type { Group } from './GroupScreen'

const action = { borderRadius: 14, padding: '12px 14px', fontSize: 14, fontWeight: 700, cursor: 'pointer' } as const

const coordinateSpan = 0.12
const pinLimit = 0.4
const clampOffset = (value: number) => Math.max(-pinLimit, Math.min(pinLimit, value))

export default function MapScreen({ group, onConfirm }: { group: Group; onConfirm: (place: Place) => void }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [candidate, setCandidate] = useState<Place>()
  const [index, setIndex] = useState(-1)
  const [pinCenter, setPinCenter] = useState<Place>()
  const pinArea = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointerId: number; grabX: number; grabY: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const recommendations = recommend(group.members)
  const results = search ? matches(search) : []
  const selected = candidate ?? group.meeting?.place
  const center = pinCenter ?? selected
  const saved = group.meeting?.place
  const confirmed = Boolean(selected && saved && selected.lat === saved.lat && selected.lng === saved.lng && selected.name === saved.name)
  const pinX = selected && center ? (selected.lng - center.lng) / coordinateSpan : 0
  const pinY = selected && center ? (center.lat - selected.lat) / coordinateSpan : 0
  const rows = selected && recommendations.length ? group.members.flatMap((member) =>
    member.start ? [{ name: member.name, start: member.start.name, km: distance(member.start, selected) }] : []) : []
  const average = rows.length ? rows.reduce((sum, row) => sum + row.km, 0) / rows.length : undefined

  function preview(place: Place) {
    drag.current = null
    setDragging(false)
    setPinCenter(place)
    setCandidate(place)
  }

  function pointerPosition(event: PointerEvent<HTMLButtonElement>) {
    const bounds = pinArea.current?.getBoundingClientRect()
    if (!bounds?.width || !bounds.height) return
    return { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height }
  }

  function movePin(x: number, y: number) {
    if (!center) return
    const lng = center.lng + clampOffset(x) * coordinateSpan
    const lat = center.lat - clampOffset(y) * coordinateSpan
    if (selected?.lat === lat && selected.lng === lng) return
    setPinCenter(center)
    setCandidate({ lat, lng, name: lat === center.lat && lng === center.lng ? center.name : '핀으로 지정한 위치' })
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointerId !== event.pointerId) return
    drag.current = null
    setDragging(false)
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
          {results.length ? results.map((place) => <button type="button" className="block py-1" key={place.name}
            onClick={() => { preview(place); setSearch('') }}>{place.name}</button>) : <p role="status">예시 장소 목록에 검색 결과가 없어요.</p>}
        </div>}
      </div>
      <div className="map-bg" style={{ flex: 1, minHeight: selected ? 155 : 90, position: 'relative', overflow: 'hidden' }}>
        {/* Decorative streets */}
        <svg aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} viewBox="0 0 390 600" preserveAspectRatio="none">
          <path d="M0 200 Q195 170 390 210" stroke="rgba(255,255,255,0.8)" strokeWidth="14" fill="none"/>
          <path d="M0 350 Q195 320 390 360" stroke="rgba(255,255,255,0.8)" strokeWidth="10" fill="none"/>
          <path d="M130 0 L110 600" stroke="rgba(255,255,255,0.7)" strokeWidth="10" fill="none"/>
          <path d="M280 0 L260 600" stroke="rgba(255,255,255,0.7)" strokeWidth="10" fill="none"/>
          {/* Blocks */}
          <rect x="145" y="50" width="100" height="130" rx="8" fill="rgba(243,175,194,0.12)"/>
          <rect x="10" y="70" width="100" height="110" rx="8" fill="rgba(243,175,194,0.10)"/>
          <rect x="275" y="60" width="105" height="120" rx="8" fill="rgba(243,175,194,0.10)"/>
          <rect x="145" y="230" width="100" height="100" rx="8" fill="rgba(243,175,194,0.12)"/>
          <rect x="10" y="220" width="100" height="110" rx="8" fill="rgba(243,175,194,0.09)"/>
          <rect x="275" y="220" width="100" height="110" rx="8" fill="rgba(243,175,194,0.09)"/>
          <rect x="145" y="380" width="100" height="120" rx="8" fill="rgba(243,175,194,0.11)"/>
        </svg>

        {selected && <>
          <style>{`@media (min-width: 768px) { .map-screen .halfway-pin-area { right: 410px !important; } }`}</style>
          <div ref={pinArea} className="halfway-pin-area" style={{ position: 'absolute', inset: '64px 20px 22px' }}>
            <button type="button" aria-label="장소 핀. 방향키로도 이동할 수 있어요." title="드래그 또는 방향키로 이동"
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return
                const position = pointerPosition(event)
                if (!position) return
                event.currentTarget.setPointerCapture(event.pointerId)
                drag.current = { pointerId: event.pointerId, grabX: position.x - pinX, grabY: position.y - pinY }
                setDragging(true)
                setSearch('')
              }}
              onPointerMove={(event) => {
                const active = drag.current
                if (active?.pointerId !== event.pointerId) return
                const position = pointerPosition(event)
                if (position) movePin(position.x - active.grabX, position.y - active.grabY)
              }}
              onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}
              onKeyDown={(event) => {
                const step = 0.02
                const delta = event.key === 'ArrowLeft' ? [-step, 0] : event.key === 'ArrowRight' ? [step, 0]
                  : event.key === 'ArrowUp' ? [0, -step] : event.key === 'ArrowDown' ? [0, step] : null
                if (!delta) return
                event.preventDefault()
                movePin(pinX + delta[0], pinY + delta[1])
              }}
              style={{
                position: 'absolute', left: `${(pinX + 0.5) * 100}%`, top: `${(pinY + 0.5) * 100}%`,
                transform: 'translate(-50%, -70%)', border: 0, padding: 0, background: 'transparent',
                touchAction: 'none', userSelect: 'none', cursor: dragging ? 'grabbing' : 'grab',
              }}>
              <svg width="40" height="46" viewBox="0 0 40 46" aria-hidden="true" style={{ pointerEvents: 'none', filter: 'drop-shadow(0 3px 4px #A9577466)' }}>
                <path d="M20 43C16 37 5 26 5 18a15 15 0 1 1 30 0c0 8-11 19-15 25Z" fill="#D97A98" stroke="white" strokeWidth="2"/>
                <circle cx="20" cy="18" r="5" fill="white"/>
              </svg>
            </button>
          </div>
        </>}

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
            '평균 ' + (average === undefined ? '시간 —' : Math.round(average * 2) + '분'),
            '평균 ' + (average === undefined ? '거리 —' : average.toFixed(1) + 'km'),
          ].map((label) => <span key={label} className="rounded-xl bg-[#FFF0F5] px-3 py-2 text-xs font-bold text-[#A95774]">{label}</span>)}
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" className="disabled:opacity-50" disabled={!recommendations.length} onClick={() => {
            const next = (index + 1) % recommendations.length
            setIndex(next)
            preview(recommendations[next])
          }} style={{ ...action, background: '#FFF9FB', border: '1px solid #F1D9E3', color: '#A95774' }}>
            {index < 0 ? '장소 추천받기' : '다른 장소 추천'}
          </button>
          <button type="button" className="disabled:opacity-50" disabled={!candidate || !recommendations.length} onClick={() => {
            if (candidate) onConfirm(candidate)
          }} style={{ ...action, background: 'linear-gradient(135deg, #F3AFC2, #D97A98)', color: '#4B3440' }}>장소 선택 ✓</button>
        </div>
        {!recommendations.length && <p role="status" className="mb-2 text-sm text-[#6D5260]">두 명 이상 참여하고 모든 멤버의 출발지가 준비되면 추천할 수 있어요.</p>}
        {selected && <div role="status" className="mb-3 rounded-xl bg-[#FFF2F6] p-3 text-sm">
          <strong>{selected.name}</strong> · {confirmed ? '선택 완료' : '후보 장소'}
          {average !== undefined && <p className="mt-1 text-xs text-[#6D5260]">직선거리와 시속 30km를 기준으로 계산한 예시예요.</p>}
        </div>}
        {rows.length > 0 && <div className="mb-3 rounded-xl bg-[#FFF2F6] p-3 text-sm">
          <strong>{selected?.name}까지 개인별 예상 이동 정보</strong>
          <ul className="my-2 space-y-1">{rows.map((row, i) => <li key={i}>{row.name} · {row.start}
            <span className="ml-2 font-bold">{row.km.toFixed(1)}km · {Math.round(row.km * 2)}분 · {Math.round(row.km * 150).toLocaleString('ko-KR')}원</span></li>)}</ul>
          <p className="text-xs text-[#6D5260]">각 출발지의 직선거리 × 150원/km로 계산한 예시 비용이에요. 실제 교통 요금은 경로·요금 API 연결이 필요해요.</p>
        </div>}
        {selected && <p className="mt-2 text-sm font-semibold text-[#A95774]">📍지도위 핀을 움직여 원하는 장소를 정해보세요</p>}
      </div>
    </div>
  )
}
