import { getMeetings, searchPlaces, type ApiMeeting, type ApiUser } from '../api'
import { today, type Place } from '../meeting'
import type { Group } from './GroupScreen'
import { useEffect, useState } from 'react'

type Tab = 'home' | 'group'

interface Props {
  onNavigate: (tab: Tab) => void
  groups: Group[]
  onOpenGroup: (id: string) => void
  currentUser: ApiUser | null
  authLoading: boolean
  googleLoginEnabled: boolean
  authBusy: boolean
  onGoogleLogin: () => void
  onGoogleLogout: () => void
  guestTokens: Record<string, string>
}

const FEATURE_CARDS = [
  { icon: '👥', label: '그룹 만들기', color: '#FFF0F5', iconBg: '#F3AFC2', tab: 'group' as Tab },
  { icon: '⭐', label: '장소 추천', color: '#FFF2F6', iconBg: '#F5C7D4', tab: 'group' as Tab },
  { icon: '📍', label: '내 위치', color: '#FFF0F4', iconBg: '#F2AFC2', tab: 'group' as Tab },
  { icon: '🗺', label: '지도 탐색', color: '#FFF2F6', iconBg: '#F4BDD0', tab: 'group' as Tab },
]

export default function HomeScreen({
  onNavigate, groups, onOpenGroup, currentUser, authLoading, googleLoginEnabled, authBusy,
  onGoogleLogin, onGoogleLogout, guestTokens,
}: Props) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [meetings, setMeetings] = useState<ApiMeeting[]>([])
  const [placeResults, setPlaceResults] = useState<Place[]>([])
  const [searchError, setSearchError] = useState('')
  const [meetingError, setMeetingError] = useState('')
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const dateLabel = now.toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
  })
  const currentDate = today(now)
  useEffect(() => {
    let active = true
    if (authLoading) return () => { active = false }
    setMeetingError('')
    getMeetings(currentDate, Object.values(guestTokens), Boolean(currentUser))
      .then((response) => {
        if (active) setMeetings(response)
      })
      .catch((error: unknown) => {
        if (active) setMeetingError(error instanceof Error ? error.message : '오늘의 약속을 불러오지 못했습니다.')
      })
    return () => { active = false }
  }, [authLoading, currentDate, currentUser?.id, guestTokens])
  useEffect(() => {
    let active = true
    if (!search) {
      setPlaceResults([])
      return () => { active = false }
    }
    searchPlaces(search)
      .then((response) => {
        if (active) setPlaceResults(response.map((place) => ({
          name: place.name,
          lat: place.latitude,
          lng: place.longitude,
        })))
      })
      .catch((error: unknown) => {
        if (active) setSearchError(error instanceof Error ? error.message : '장소 검색에 실패했습니다.')
      })
    return () => { active = false }
  }, [search])
  const latest = meetings[meetings.length - 1]
  const hasMeeting = Boolean(latest)
  const groupResults = search ? groups.filter((group) => group.name.toLowerCase().includes(search.toLowerCase())) : []

  return (
    <div className="home-screen scroll-hide" style={{ height: '100%', overflowY: 'auto', background: '#FFF9FB' }}>
      {/* Header */}
      <div className="screen-header" style={{ padding: '20px 20px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, position: 'relative' }}>
          <div>
            <div style={{ fontSize: 13, color: '#A48695', fontWeight: 500, marginBottom: 4 }}>
              {dateLabel}
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: '#4B3440', lineHeight: 1.3, margin: 0 }}>
              안녕하세요! 👋<br/>
              <span style={{ color: '#F3AFC2' }}>오늘 어디서 만날까요?</span>
            </h1>
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#F1D9E3] bg-white p-3">
          <div className="min-w-0">
            <p className="m-0 text-sm font-bold text-[#4B3440]">
              {authLoading ? '로그인 상태 확인 중...' : currentUser ? `${currentUser.nickname}님 로그인 중` : '로그인하면 그룹을 보존할 수 있어요'}
            </p>
            {currentUser?.email && <p className="m-0 truncate text-xs text-[#8A7180]">{currentUser.email}</p>}
            {!authLoading && !currentUser && !googleLoginEnabled && (
              <p className="m-0 mt-1 text-xs text-[#8A7180]">서버 .env에 Google OAuth 설정이 필요합니다.</p>
            )}
          </div>
          {currentUser ? (
            <button type="button" disabled={authBusy} onClick={onGoogleLogout}
              className="shrink-0 rounded-xl border border-[#F1D9E3] px-3 py-2 text-xs font-bold text-[#A95774] disabled:opacity-50">
              {authBusy ? '로그아웃 중...' : '로그아웃'}
            </button>
          ) : (
            <button type="button" disabled={authLoading || !googleLoginEnabled} onClick={onGoogleLogin}
              className="shrink-0 rounded-xl bg-[#F3AFC2] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
              Google 로그인
            </button>
          )}
        </div>

        {/* Search bar */}
        <form onSubmit={(event) => { event.preventDefault(); setSearch(query.trim()) }} style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: '#fff', border: '1.5px solid #F1D9E3', borderRadius: 14,
          padding: '12px 16px', marginBottom: 20,
          boxShadow: '0 2px 8px rgba(243,175,194,0.08)'
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A48695" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input className="min-w-0 flex-1 text-sm" aria-label="장소, 그룹 검색하기" placeholder="장소, 그룹 검색하기" value={query} onChange={(event) => { setQuery(event.target.value); if (!event.target.value.trim()) setSearch('') }} />
          <button type="submit" className="text-sm font-semibold text-[#A95774]">검색</button>
        </form>
        {search && <div className="mb-4 rounded-2xl border border-[#F1D9E3] bg-white p-4 text-sm">
          {groupResults.map((group) => <button type="button" className="block py-1 underline" key={group.id} onClick={() => onOpenGroup(group.id)}>그룹 · {group.name}</button>)}
          {placeResults.map((place) => <p key={place.name}>장소 · {place.name}</p>)}
          {searchError && <p role="alert" className="text-[#A95774]">{searchError}</p>}
          {!groupResults.length && !placeResults.length && <p role="status">검색 결과가 없어요.</p>}
        </div>}
      </div>

      <div className="screen-content" style={{ padding: '0 20px' }}>
        {/* Today's meeting card */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 17, fontWeight: 700, color: '#4B3440' }}>오늘의 약속</span>
            <button type="button" aria-expanded={showAll} onClick={() => setShowAll((open) => !open)} style={{ fontSize: 13, color: '#A95774', fontWeight: 600 }}>{showAll ? '접기' : '전체 보기'}</button>
          </div>
          {meetingError && <p role="alert" className="mb-2 text-sm text-[#A95774]">{meetingError}</p>}

          {showAll ? <div className="rounded-2xl border border-[#FFF0F5] bg-white p-4">
            {meetings.length ? meetings.map((meeting) => <button type="button" key={meeting.groupId} className="block w-full py-2 text-left" onClick={() => onOpenGroup(String(meeting.groupId))}>{meeting.groupName} · {meeting.place.name}</button>)
              : <p role="status">오늘 확정한 약속이 없어요.</p>}
          </div> : hasMeeting ? (
            <div style={{
              background: '#fff', borderRadius: 20, overflow: 'hidden',
              boxShadow: '0 4px 20px rgba(243,175,194,0.12)', border: '1px solid #FFF0F5'
            }} className="card-press">
              {/* Map preview */}
              <div className="map-bg" style={{ height: 100, position: 'relative', overflow: 'hidden' }}>
                <div style={{
                  position: 'absolute', inset: 0,
                  background: 'linear-gradient(180deg, rgba(243,175,194,0.08) 0%, rgba(217,122,152,0.15) 100%)'
                }}/>
                {/* Road lines */}
                <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} viewBox="0 0 390 100" preserveAspectRatio="none">
                  <path d="M0 50 Q100 30 200 50 T390 45" stroke="rgba(255,255,255,0.7)" strokeWidth="3" fill="none"/>
                  <path d="M80 0 L100 100" stroke="rgba(255,255,255,0.5)" strokeWidth="2" fill="none"/>
                  <path d="M250 0 L220 100" stroke="rgba(255,255,255,0.5)" strokeWidth="2" fill="none"/>
                  <rect x="120" y="20" width="60" height="40" rx="6" fill="rgba(243,175,194,0.2)"/>
                  <rect x="230" y="30" width="50" height="35" rx="5" fill="rgba(243,175,194,0.15)"/>
                </svg>
                {/* Star pin */}
                <div style={{
                  position: 'absolute', left: '50%', top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 36, height: 36, borderRadius: '50%',
                  background: '#F3AFC2', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(243,175,194,0.5)', fontSize: 18
                }} className="star-pulse">
                  ⭐
                </div>
                {/* Member pins */}
                {[
                  { left: '20%', top: '30%', emoji: '🙂' },
                  { left: '75%', top: '25%', emoji: '😊' },
                  { left: '60%', top: '70%', emoji: '🤗' },
                ].map((p, i) => (
                  <div key={i} style={{
                    position: 'absolute', left: p.left, top: p.top,
                    width: 26, height: 26, borderRadius: '50%',
                    background: '#fff', border: '2px solid #F3AFC2',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
                  }}>
                    {p.emoji}
                  </div>
                ))}
              </div>
              {/* Info */}
              <div style={{ padding: '14px 16px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <div>
                    <div style={{ fontSize: 17, fontWeight: 700, color: '#4B3440', marginBottom: 4 }}>
                      {latest?.place.name}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Tag icon="👥" text={latest?.groupName ?? ""} />
                    </div>
                  </div>
                  <div style={{
                    background: '#FFF0F5', color: '#D97A98', fontSize: 12,
                    fontWeight: 700, padding: '4px 10px', borderRadius: 8
                  }}>
                    오늘
                  </div>
                </div>
                <button
                  onClick={() => latest && onOpenGroup(String(latest.groupId))}
                  style={{
                    width: '100%', padding: '12px', borderRadius: 12,
                    background: 'linear-gradient(135deg, #F3AFC2, #D97A98)',
                    color: '#fff', border: 'none', cursor: 'pointer',
                    fontSize: 15, fontWeight: 700,
                    boxShadow: '0 4px 12px rgba(243,175,194,0.35)',
                    fontFamily: 'Noto Sans KR, sans-serif'
                  }}>
                  🗺 지도에서 보기
                </button>
              </div>
            </div>
          ) : (
            <div style={{
              background: '#fff', borderRadius: 20, padding: '28px 20px',
              textAlign: 'center', border: '1.5px dashed #F1D9E3',
              boxShadow: '0 2px 8px rgba(243,175,194,0.06)'
            }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>📅</div>
              <div style={{ color: '#A48695', fontSize: 15, fontWeight: 500, marginBottom: 14 }}>
                아직 오늘의 약속이 없어요
              </div>
              <button type="button" onClick={() => onNavigate('group')} style={{
                background: '#F3AFC2', color: '#fff', border: 'none',
                borderRadius: 12, padding: '12px 24px', fontSize: 15,
                fontWeight: 700, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif'
              }}>
                + 약속 만들기
              </button>
            </div>
          )}
        </div>

        {/* Feature cards */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#4B3440', marginBottom: 12 }}>
            빠른 메뉴
          </div>
          <div className="quick-menu-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {FEATURE_CARDS.map((card) => (
              <button
                key={card.label}
                onClick={() => onNavigate(card.tab)}
                className="card-press"
                style={{
                  background: '#fff', border: '1px solid #FFF0F5', borderRadius: 16,
                  padding: '16px 14px', textAlign: 'left', cursor: 'pointer',
                  boxShadow: '0 2px 10px rgba(243,175,194,0.08)',
                  display: 'flex', alignItems: 'center', gap: 12,
                  fontFamily: 'Noto Sans KR, sans-serif'
                }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 12,
                  background: card.color, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20
                }}>
                  {card.icon}
                </div>
                <span style={{ fontSize: 14, fontWeight: 700, color: '#4B3440' }}>{card.label}</span>
              </button>
            ))}
          </div>
        </div>

        <details style={{ marginBottom: 24, background: '#fff', borderRadius: 14, padding: '14px 16px', border: '1px solid #FFF0F5' }}>
          <summary style={{ cursor: 'pointer', fontSize: 14, fontWeight: 700, color: '#4B3440' }}>개인정보 처리방침</summary>
          <p style={{ marginTop: 8, fontSize: 13, color: '#6D5260' }}>
            Half Way는 중간 지점 추천에 필요한 위치와 계정 정보만 사용합니다. 위치 정보와 공개 범위는 언제든 변경할 수 있습니다.
          </p>
        </details>
      </div>
    </div>
  )
}

function Tag({ icon, text }: { icon: string; text: string }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      background: '#FFF9FB', border: '1px solid #F1D9E3',
      borderRadius: 8, padding: '3px 8px', fontSize: 12, fontWeight: 500, color: '#6D5260'
    }}>
      <span>{icon}</span>{text}
    </span>
  )
}
