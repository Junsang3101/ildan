import { useEffect, useRef, useState, type FormEvent } from 'react'
import { searchKakaoAddresses, searchKakaoPlaces } from '../kakaoMaps'
import { today, type Place } from '../meeting'

export interface Member {
  name: string
  emoji: string
  role: string
  locationSet: boolean
  start?: Place
  color: string
  userId?: number
}

export interface Group {
  ownIndex?: number
  apiUserId?: number
  apiGuestToken?: string
  isAuthenticated?: boolean
  inviteCode?: string
  meetingDate?: string
  meeting?: { place: Place; date: string }
  id: string
  name: string
  emoji: string
  memberCount: number
  maxMembers: number
  lastPlace: string
  members: Member[]
  color: string
}

export default function GroupScreen({
  groups, selectedId, onSelect, onChange, onCreateGroup, onJoinGroup, onOpenMap, onDeleteGroup, accountNickname,
}: {
  groups: Group[]
  selectedId?: string
  onSelect: (id?: string) => void
  onChange: (group: Group) => Promise<void>
  onCreateGroup: (name: string, nickname: string, date: string) => Promise<Group>
  onJoinGroup: (inviteCode: string, nickname: string, start: Place) => Promise<Group>
  onOpenMap: () => void
  onDeleteGroup: (id: string) => Promise<void>
  accountNickname?: string
}) {
  const selectedGroup = groups.find((group) => group.id === selectedId)
  const [nickname, setNickname] = useState(accountNickname ?? '')

  const dialog = useRef<HTMLDialogElement>(null)
  const [roomName, setRoomName] = useState('')
  const [meetingDate, setMeetingDate] = useState(today)
  const [message, setMessage] = useState('')
  const [joinOpen, setJoinOpen] = useState(false)
  const [inviteCode, setInviteCode] = useState('')
  const [joinNickname, setJoinNickname] = useState(accountNickname ?? '')
  const [joinStart, setJoinStart] = useState<Place>()
  const [joinMessage, setJoinMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (accountNickname) {
      setNickname(accountNickname)
      setJoinNickname(accountNickname)
    }
  }, [accountNickname])

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = joinNickname.trim()
    if (!name || !joinStart) { setJoinMessage('닉네임과 검색 결과에서 출발지를 선택해 주세요.'); return }
    setSubmitting(true)
    setJoinMessage('')
    try {
      const group = await onJoinGroup(inviteCode.trim(), name, joinStart)
      setJoinOpen(false)
      setInviteCode('')
      setJoinNickname('')
      setJoinStart(undefined)
      onSelect(group.id)
    } catch (error) {
      setJoinMessage(error instanceof Error ? error.message : '그룹 가입에 실패했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCreateRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = roomName.trim()
    if (!name || !nickname.trim()) {
      setMessage('그룹 이름과 방장 닉네임을 입력해 주세요.')
      return
    }
    setSubmitting(true)
    setMessage('')
    try {
      const group = await onCreateGroup(name, nickname.trim(), meetingDate)
      dialog.current?.close()
      onSelect(group.id)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '그룹 생성에 실패했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  if (selectedGroup) {
    return <GroupDetail
      key={selectedGroup.id}
      group={selectedGroup}
      onBack={() => onSelect()}
      onOpenMap={onOpenMap}
      onChange={onChange}
      onDeleteGroup={onDeleteGroup}
    />
  }

  return (
    <div className="group-screen scroll-hide" style={{ height: '100%', overflowY: 'auto', background: '#FFF9FB' }}>
      <div className="screen-header" style={{ padding: '20px 20px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#4B3440' }}>내 그룹</h2>
          <button type="button" onClick={() => {
            setRoomName('')
            setNickname('')
            setMessage('')
            dialog.current?.showModal()
          }} style={{
            background: 'linear-gradient(135deg, #F3AFC2, #D97A98)',
            color: '#fff', border: 'none', borderRadius: 12,
            padding: '10px 14px', fontSize: 14, fontWeight: 700,
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
            fontFamily: 'Noto Sans KR, sans-serif',
            boxShadow: '0 4px 12px rgba(243,175,194,0.35)'
          }}>
            <span style={{ fontSize: 16 }}>+</span> 그룹 만들기
          </button>
        </div>
      </div>

      <dialog ref={dialog} aria-labelledby="room-title" className="fixed inset-0 m-auto w-[90%] max-w-sm rounded-2xl bg-white p-5 text-[#4B3440] shadow-xl backdrop:bg-black/30">
        <form onSubmit={handleCreateRoom} className="flex flex-col gap-4">
          <h3 id="room-title" className="text-lg font-bold">그룹 만들기</h3>
          <label className="flex flex-col gap-2">
            그룹 이름
            <input autoFocus required maxLength={100} value={roomName} onChange={(event) => {
              setRoomName(event.target.value)
              setMessage('')
            }} className="rounded-xl border border-[#F1D9E3] px-3 py-2" />
          </label>
          <label className="flex flex-col gap-2">방장 닉네임
            <input required maxLength={4} value={nickname} onChange={(event) => setNickname(event.target.value)} className="rounded-xl border border-[#F1D9E3] px-3 py-2" />
          </label>
          <label className="flex flex-col gap-2">약속 날짜<input required type="date" value={meetingDate} onChange={event => setMeetingDate(event.target.value)} className="rounded-xl border border-[#F1D9E3] px-3 py-2" /></label>
          {message && <p role="status">{message}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-xl border px-4 py-2" onClick={() => dialog.current?.close()}>취소</button>
            <button type="submit" disabled={submitting} className="rounded-xl bg-[#F3AFC2] px-4 py-2 font-bold disabled:opacity-50">{submitting ? '만드는 중…' : '만들기'}</button>
          </div>
        </form>
      </dialog>

      <div className="group-grid" style={{ padding: '0 20px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {groups.map(group => (
          <GroupCard key={group.id} group={group} onClick={() => onSelect(group.id)} />
        ))}

        {/* Invite card */}
        <button type="button" aria-expanded={joinOpen} onClick={() => setJoinOpen((open) => !open)} style={{
          background: '#fff', border: '1.5px dashed #F1D9E3', borderRadius: 20,
          padding: '20px', textAlign: 'center'
        }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🤝</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#6D5260', marginBottom: 4 }}>
            그룹 가입하기
          </div>
          <div style={{ fontSize: 12, color: '#A48695', fontWeight: 500 }}>
            초대 코드와 닉네임을 입력해 주세요
          </div>
        </button>
        {joinOpen && <form onSubmit={handleJoin} className="flex flex-col gap-2 rounded-2xl border border-[#F1D9E3] bg-white p-4">
          <label className="flex flex-col gap-1">초대 코드 <input required value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} className="rounded-xl border border-[#F1D9E3] px-3 py-2" /></label>
          <label className="flex flex-col gap-1">가입 닉네임 <input required maxLength={4} value={joinNickname} onChange={(event) => setJoinNickname(event.target.value)} className="rounded-xl border border-[#F1D9E3] px-3 py-2" /></label>
          <LocationPicker label="출발지 검색" value={joinStart} onSelect={setJoinStart} />
          {joinMessage && <p role="alert" className="text-sm text-[#A95774]">{joinMessage}</p>}
          <button type="submit" disabled={submitting} className="rounded-xl bg-[#F3AFC2] px-4 py-2 font-bold disabled:opacity-50">{submitting ? '가입 중…' : '가입하기'}</button>
        </form>}
      </div>
    </div>
  )
}

function GroupCard({ group, onClick }: { group: Group; onClick: () => void }) {
  const isFull = group.memberCount >= group.maxMembers
  const slotsFilled = group.memberCount

  return (
    <button
      onClick={onClick}
      className="card-press"
      style={{
        background: '#fff', borderRadius: 20, overflow: 'hidden',
        border: '1px solid #FFF0F5', textAlign: 'left',
        boxShadow: '0 4px 16px rgba(243,175,194,0.10)', cursor: 'pointer',
        fontFamily: 'Noto Sans KR, sans-serif', width: '100%'
      }}>
      {/* Map mini preview */}
      <div className="map-bg" style={{ height: 70, position: 'relative', overflow: 'hidden' }}>
        <div style={{
          position: 'absolute', inset: 0,
          background: `linear-gradient(135deg, ${group.color}22, ${group.color}11)`
        }}/>
        <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} viewBox="0 0 350 70" preserveAspectRatio="none">
          <path d="M0 35 Q87 20 175 35 T350 30" stroke="rgba(255,255,255,0.8)" strokeWidth="8" fill="none"/>
          <path d="M120 0 L110 70" stroke="rgba(255,255,255,0.6)" strokeWidth="6" fill="none"/>
        </svg>
        <div style={{
          position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
          width: 28, height: 28, borderRadius: '50%',
          background: group.color, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 14, boxShadow: `0 4px 10px ${group.color}66`
        }}>
          ⭐
        </div>
        {/* Member dots */}
        {group.members.slice(0, 4).map((m, i) => (
          <div key={i} style={{
            position: 'absolute',
            left: `${[20, 75, 30, 65][i]}%`,
            top: `${[25, 35, 70, 65][i]}%`,
            width: 20, height: 20, borderRadius: '50%',
            background: '#fff', border: `2px solid ${m.color}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10
          }}>
            {m.emoji}
          </div>
        ))}
      </div>

      <div style={{ padding: '14px 16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 12, background: group.color + '22',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20
            }}>
              {group.emoji}
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#4B3440', marginBottom: 2 }}>{group.name}</div>
              <div style={{ fontSize: 12, color: '#A48695', fontWeight: 500 }}>📍 {group.lastPlace}</div>
            </div>
          </div>
          {isFull && (
            <span style={{
              background: '#F5C7D4', color: '#fff', fontSize: 11, fontWeight: 700,
              padding: '3px 8px', borderRadius: 8
            }}>
              마감
            </span>
          )}
        </div>

        {/* Member slots */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: -4 }}>
            {group.members.map((m, i) => (
              <div key={i} style={{
                width: 28, height: 28, borderRadius: '50%', background: '#fff',
                border: `2.5px solid ${m.color}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 14, marginLeft: i > 0 ? -6 : 0,
                boxShadow: '0 1px 4px rgba(0,0,0,0.1)'
              }}>
                {m.emoji}
              </div>
            ))}
            {Array.from({ length: group.maxMembers - slotsFilled }).map((_, i) => (
              <div key={`empty-${i}`} style={{
                width: 28, height: 28, borderRadius: '50%',
                background: '#FFF9FB', border: '2px dashed #F1D9E3',
                marginLeft: i > 0 || slotsFilled > 0 ? -6 : 0
              }}/>
            ))}
          </div>
          <span style={{
            fontSize: 12, fontWeight: 600, color: isFull ? '#F5C7D4' : '#A48695'
          }}>
            멤버 {slotsFilled}명 / 최대 {group.maxMembers}명
          </span>
        </div>
      </div>
    </button>
  )
}

function LocationPicker({
  label,
  value,
  onSelect,
}: {
  label: string
  value?: Place
  onSelect: (place?: Place) => void
}) {
  const apiKey = import.meta.env.VITE_KAKAO_MAP_APP_KEY?.trim() ?? ''
  const [query, setQuery] = useState(value?.name ?? '')
  const [results, setResults] = useState<Place[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingLocation, setLoadingLocation] = useState(false)
  const [error, setError] = useState('')

  async function search(mode: 'place' | 'address' | 'both') {
    const keyword = query.trim()
    if (keyword.length < 2) {
      setError('장소나 주소를 두 글자 이상 입력해 주세요.')
      return
    }
    if (!apiKey) {
      setError('저장소 루트 .env에 VITE_KAKAO_MAP_APP_KEY를 설정해 주세요.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const places = mode === 'both' ? (await Promise.allSettled([searchKakaoPlaces(apiKey, keyword).then(items => items.map(place => ({name: place.place_name, lat: Number(place.y), lng: Number(place.x), address: place.road_address_name || place.address_name}))), searchKakaoAddresses(apiKey, keyword).then(items => items.map(address => ({name: address.road_address?.address_name || address.address_name, lat: Number(address.y), lng: Number(address.x), address: address.address?.address_name})))] )).flatMap(result => result.status === 'fulfilled' ? result.value : []) : mode === 'place'
        ? (await searchKakaoPlaces(apiKey, keyword)).map((place) => ({
          name: place.place_name,
          lat: Number(place.y),
          lng: Number(place.x),
          address: place.road_address_name || place.address_name,
        }))
        : (await searchKakaoAddresses(apiKey, keyword)).map((address) => ({
          name: address.road_address?.address_name || address.address_name,
          lat: Number(address.y),
          lng: Number(address.x),
          address: address.address?.address_name,
        }))
      const validPlaces = places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
      setResults(validPlaces)
      if (!validPlaces.length) setError('검색 결과가 없습니다. 다른 검색어를 입력해 주세요.')
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : '장소 검색에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setError('이 브라우저에서는 현재 위치를 사용할 수 없습니다.')
      return
    }
    setLoadingLocation(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const place = {
          name: '현재 위치',
          lat: coords.latitude,
          lng: coords.longitude,
        }
        onSelect(place)
        setQuery(place.name)
        setResults([])
        setLoadingLocation(false)
      },
      (locationError) => {
        setError(locationError.code === locationError.PERMISSION_DENIED
          ? '현재 위치 권한이 거부됐습니다. 브라우저 사이트 설정에서 위치 권한을 허용해 주세요.'
          : locationError.code === locationError.TIMEOUT
            ? '현재 위치를 가져오는 데 시간이 너무 오래 걸렸습니다. 다시 시도해 주세요.'
            : '현재 위치를 확인할 수 없습니다. 위치 서비스와 브라우저 권한을 확인해 주세요.')
        setLoadingLocation(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <label className="flex flex-col gap-1">
        {label}
        <div className="flex gap-2">
          <input
            required
            value={query}
            placeholder="학교·집 주소, 역, 터미널 검색"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void search(label === '출발지 검색' ? 'both' : 'place')
              }
            }}
            onChange={(event) => {
              setQuery(event.target.value)
              setResults([])
              onSelect(undefined)
            }}
            className="min-w-0 flex-1 rounded-xl border border-[#F1D9E3] px-3 py-2"
          />
          <button type="button" disabled={loading || query.trim().length < 2} onClick={() => { void search(label === '출발지 검색' ? 'both' : 'place') }}
            className="rounded-xl border border-[#F1D9E3] px-3 py-2 disabled:opacity-50">
            {label === '출발지 검색' ? '검색' : '장소'}
          </button>
          {label !== '출발지 검색' && <button type="button" disabled={loading || query.trim().length < 2} onClick={() => { void search('address') }}
            className="rounded-xl border border-[#F1D9E3] px-3 py-2 disabled:opacity-50">
            주소
          </button>}
        </div>
      </label>
      <button type="button" disabled={loadingLocation} onClick={useCurrentLocation}
        className="self-start rounded-xl bg-[#FFF0F5] px-3 py-2 text-sm text-[#A95774] disabled:opacity-50">
        {loadingLocation ? '위치 확인 중…' : '📍 현재 위치 사용'}
      </button>
      {value && <p className="text-xs text-[#A95774]">선택됨: {value.name}</p>}
      {error && <p role="status" className="text-xs text-[#A95774]">{error}</p>}
      {results.length > 0 && <ul className="max-h-40 overflow-auto rounded-xl border border-[#F1D9E3]">
        {results.map((place) => <li key={`${place.name}-${place.lat}-${place.lng}`}>
          <button type="button" onClick={() => {
            onSelect(place)
            setQuery(place.name)
            setResults([])
            setError('')
          }} className="w-full border-b border-[#FFF0F5] px-3 py-2 text-left last:border-0">
            <span className="block text-sm font-semibold">{place.name}</span>
            {place.address && <span className="block text-xs text-[#A48695]">{place.address}</span>}
          </button>
        </li>)}
      </ul>}
    </div>
  )
}

function GroupDetail({
  group, onBack, onOpenMap, onChange, onDeleteGroup,
}: {
  group: Group
  onBack: () => void
  onOpenMap: () => void
  onChange: (group: Group) => Promise<void>
  onDeleteGroup: (id: string) => Promise<void>
}) {
  const ownIndex = group.ownIndex
  const ownMember = ownIndex === undefined ? undefined : group.members[ownIndex]
  const location = ownMember?.start?.name ?? ''
  const canEditLocation = group.apiUserId !== undefined && ownIndex !== undefined
  const [draftStart, setDraftStart] = useState<Place>()
  const [editingLocation, setEditingLocation] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [savingLocation, setSavingLocation] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const isFull = group.memberCount >= group.maxMembers

  async function saveStart(start: Place) {
    if (ownIndex === undefined) return
    setSavingLocation(true)
    setLocationError('')
    try {
      await onChange({ ...group, members: group.members.map((member, index) =>
        index === ownIndex ? { ...member, start, locationSet: true } : member) })
      setEditingLocation(false)
    } catch (error) {
      setLocationError(error instanceof Error ? error.message : '출발지 저장에 실패했습니다.')
    } finally {
      setSavingLocation(false)
    }
  }

  return (
    <div className="group-detail scroll-hide" style={{ height: '100%', overflowY: 'auto', background: '#FFF9FB' }}>
      {/* Header */}
      <div style={{
        background: '#fff', padding: '16px 20px',
        borderBottom: '1px solid #FFF0F5',
        display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0
      }}>
        <button onClick={onBack} style={{
          background: '#FFF9FB', border: '1px solid #FFF0F5', borderRadius: 10,
          width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer'
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4B3440" strokeWidth="2.5" strokeLinecap="round">
            <path d="M15 18l-6-6 6-6"/>
          </svg>
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#4B3440' }}>{group.name}</div>
          <div style={{ fontSize: 12, color: '#A48695', fontWeight: 500 }}>그룹 정보</div>
        </div>
        <div style={{ fontSize: 28 }}>{group.emoji}</div>
      </div>

      <div className="group-detail-content" style={{ padding: '20px' }}>
        {/* Full badge */}
        {isFull && (
          <div style={{
            background: 'linear-gradient(135deg, #F5C7D4, #E99CB3)',
            borderRadius: 16, padding: '14px 16px', marginBottom: 16,
            display: 'flex', gap: 12, alignItems: 'center',
            boxShadow: '0 4px 14px rgba(245,199,212,0.3)'
          }}>
            <span style={{ fontSize: 24 }}>🎉</span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 2 }}>
                그룹이 꽉 찼어요!
              </div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: 500 }}>
                최대 6명 모두 참여했습니다.
              </div>
            </div>
          </div>
        )}

        {/* Member count bar */}
        <div style={{
          background: '#fff', borderRadius: 16, padding: '14px 16px', marginBottom: 16,
          border: '1px solid #FFF0F5', boxShadow: '0 2px 8px rgba(243,175,194,0.06)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: '#4B3440' }}>멤버 현황</span>
            <span style={{
              fontSize: 13, fontWeight: 700,
              color: isFull ? '#F5C7D4' : '#F3AFC2'
            }}>
              멤버 {group.memberCount}명 / 최대 {group.maxMembers}명
            </span>
          </div>
          <div style={{ height: 6, background: '#FFF0F5', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 3,
              width: `${(group.memberCount / group.maxMembers) * 100}%`,
              background: isFull
                ? 'linear-gradient(90deg, #F5C7D4, #E99CB3)'
                : 'linear-gradient(90deg, #F3AFC2, #D97A98)',
              transition: 'width 0.4s ease'
            }}/>
          </div>
        </div>

        {/* Members list */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#4B3440', marginBottom: 10 }}>멤버 목록</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {group.members.map((m, index) => (
              <div key={index} style={{
                background: '#fff', borderRadius: 14, padding: '12px 14px',
                display: 'flex', alignItems: 'center', gap: 12,
                border: '1px solid #FFF0F5', boxShadow: '0 2px 6px rgba(243,175,194,0.06)'
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: '50%',
                  background: '#fff', border: `3px solid ${m.color}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, flexShrink: 0
                }}>
                  {m.emoji}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#4B3440' }}>{m.name}</div>
                  <div style={{ fontSize: 12, color: '#A48695', fontWeight: 500 }}>{m.role}</div>
                </div>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  background: m.locationSet ? '#FFF2F6' : '#FFF2F6',
                  borderRadius: 8, padding: '4px 10px'
                }}>
                  <span style={{ fontSize: 12 }}>{m.locationSet ? '✅' : '⏳'}</span>
                  <span style={{
                    fontSize: 11, fontWeight: 700,
                    color: m.locationSet ? '#A95774' : '#A95774'
                  }}>
                    {m.start ? '출발위치: ' + m.start.name : '대기 중'}
                  </span>
                </div>
              </div>
            ))}

            {/* Empty slots */}
            {(
              <button type="button" disabled={group.memberCount >= group.maxMembers} aria-expanded={showInvite} onClick={() => setShowInvite((open) => !open)} style={{
                background: '#FFF9FB', borderRadius: 14, padding: '12px 14px',
                display: 'flex', alignItems: 'center', gap: 12,
                border: '1.5px dashed #F1D9E3'
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: '50%',
                  background: '#FFF0F5', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: 20
                }}>
                  ➕
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#F1D9E3' }}>{group.memberCount < group.maxMembers ? `빈 자리 ${group.maxMembers - group.memberCount}개` : '빈 자리 없음'}</div>
                  <div style={{ fontSize: 12, color: '#F1D9E3', fontWeight: 500 }}>멤버 초대하기</div>
                </div>
              </button>
            )}
            {showInvite && <p role="status" className="break-all text-sm text-[#6D5260]">초대 코드: <strong>{group.inviteCode ?? group.id}</strong><br />그룹 목록의 그룹 가입하기에 입력해 주세요.</p>}
          </div>
        </div>

        {location && <p role="status" className="mb-3 text-sm">내 출발지 (미리보기): {location}</p>}
        {editingLocation && (
          <form className="mb-4 flex flex-wrap gap-2" onSubmit={(event) => {
            event.preventDefault()
            if (!draftStart) return
            void saveStart(draftStart)
          }}>
            <LocationPicker label="내 출발지 검색" value={draftStart} onSelect={setDraftStart} />
            {locationError && <p role="alert" className="w-full text-sm text-[#A95774]">{locationError}</p>}
            <button type="submit" disabled={!draftStart || savingLocation} className="rounded-xl bg-[#F3AFC2] px-4 py-2 disabled:opacity-50">{savingLocation ? '저장 중…' : '적용'}</button>
            <button type="button" onClick={() => setEditingLocation(false)} className="rounded-xl border border-[#F1D9E3] px-4 py-2">취소</button>
          </form>
        )}
        {!canEditLocation && <p role="status" className="mb-3 text-sm text-[#6D5260]">출발지를 설정하려면 초대 코드로 그룹에 가입해 주세요.</p>}
        {/* Action buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" disabled={!canEditLocation} onClick={() => {
            setDraftStart(ownMember?.start)
            setEditingLocation(true)
          }} style={{
            width: '100%', padding: '14px', borderRadius: 14,
            background: 'linear-gradient(135deg, #F3AFC2, #D97A98)',
            border: 'none', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(243,175,194,0.4)',
            fontFamily: 'Noto Sans KR, sans-serif',
            opacity: canEditLocation ? 1 : 0.5,
          }}>
            📍 내 위치 설정하기
          </button>
          <button type="button" onClick={onOpenMap} style={{
            width: '100%', padding: '14px', borderRadius: 14,
            background: '#FFF0F5', border: '1.5px solid #F3AFC2',
            color: '#D97A98', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            fontFamily: 'Noto Sans KR, sans-serif'
          }}>
            🗺 약속 장소 정하기
          </button>
          {ownMember && <button
            type="button"
            disabled={deleting}
            onClick={async () => {
              if (!window.confirm(ownMember.role === '그룹장' ? '방장이 나가면 그룹과 약속 정보가 모두 삭제됩니다. 나갈까요?' : '그룹에서 나갈까요?')) return
              setDeleting(true)
              setDeleteError('')
              try {
                await onDeleteGroup(group.id)
                onBack()
              } catch (error) {
                setDeleteError(error instanceof Error ? error.message : '그룹에서 나가지 못했습니다.')
              } finally {
                setDeleting(false)
              }
            }}
            className="w-full rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-bold text-red-600 disabled:opacity-50"
          >
            {deleting ? '나가는 중...' : '그룹에서 나가기'}
          </button>}
          {deleteError && <p role="alert" className="text-sm text-red-600">{deleteError}</p>}
        </div>
      </div>
    </div>
  )
}
