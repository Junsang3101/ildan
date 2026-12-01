import { useEffect, useState, type JSX } from 'react'
import HomeScreen from './screens/HomeScreen'
import MapScreen from './screens/MapScreen'
import GroupScreen, { type Group } from './screens/GroupScreen'
import { today, type Place } from './meeting'
import {
  confirmMeeting,
  createGroup as createGroupRequest,
  leaveGroup as deleteGroupRequest,
  getCurrentUser,
  getGroup,
  getGroups,
  getGoogleLoginConfig,
  joinGroup as joinGroupRequest,
  logoutGoogle,
  recordGroupActivity,
  setStartLocation,
  startGoogleLogin,
  type ApiGroup,
  type ApiPlace,
  type ApiUser,
} from './api'

type Tab = 'home' | 'group'

const GUEST_TOKENS_KEY = 'halfway.api.guestTokens.v1'
const GROUP_COLORS = ['#F3AFC2', '#F4BDD0', '#F5C7D4', '#E3A0B5']
const MEMBER_EMOJIS = ['🙂', '😊', '🤗', '😄', '😎', '🤓']

function readGuestTokens() {
  try {
    const stored = localStorage.getItem(GUEST_TOKENS_KEY)
    if (!stored) return { tokens: {} as Record<string, string>, failed: false }
    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Stored guest tokens are invalid')
    }
    const tokens = Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] =>
        typeof entry[1] === 'string' && entry[1].length > 0),
    )
    return { tokens, failed: false }
  } catch {
    return { tokens: {} as Record<string, string>, failed: true }
  }
}

function fromApiPlace(place: ApiPlace): Place {
  return { name: place.name, lat: place.latitude, lng: place.longitude }
}

function fromApiGroup(
  group: ApiGroup,
  guestAccessToken: string | undefined,
  isAuthenticated: boolean,
): Group {
  const id = String(group.id)
  const userId = group.currentUserId ?? undefined
  const members = group.members.map((member, index) => ({
    userId: member.userId,
    name: member.name,
    emoji: MEMBER_EMOJIS[index % MEMBER_EMOJIS.length],
    role: member.role,
    locationSet: member.start !== null,
    start: member.start ? fromApiPlace(member.start) : undefined,
    color: GROUP_COLORS[index % GROUP_COLORS.length],
  }))
  const ownIndex = userId ? members.findIndex((member) => member.userId === userId) : -1

  return {
    id,
    inviteCode: group.inviteCode,
    apiUserId: userId,
    apiGuestToken: guestAccessToken,
    isAuthenticated,
    ownIndex: ownIndex >= 0 ? ownIndex : undefined,
    name: group.name,
    meetingDate: group.meetingDate ?? undefined,
    emoji: '👥',
    memberCount: group.memberCount,
    maxMembers: group.maxMembers,
    lastPlace: group.lastPlace,
    color: GROUP_COLORS[Number(group.id) % GROUP_COLORS.length],
    members,
    meeting: group.meeting
      ? { place: fromApiPlace(group.meeting.place), date: group.meeting.date }
      : undefined,
  }
}

const NAV_ITEMS: { id: Tab; label: string; icon: (active: boolean) => JSX.Element }[] = [
  {
    id: 'home',
    label: '홈',
    icon: (a) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z"
          fill={a ? '#F3AFC2' : 'none'} stroke={a ? '#F3AFC2' : '#A48695'} strokeWidth="1.8" strokeLinejoin="round"/>
        <path d="M9 21v-7h6v7" stroke={a ? '#fff' : '#A48695'} strokeWidth="1.8" strokeLinecap="round"/>
      </svg>
    )
  },
  {
    id: 'group',
    label: '그룹',
    icon: (a) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="9" cy="7" r="3" fill={a ? '#F3AFC2' : 'none'} stroke={a ? '#F3AFC2' : '#A48695'} strokeWidth="1.8"/>
        <circle cx="16" cy="8" r="2.5" fill={a ? '#F3AFC2' : 'none'} stroke={a ? '#F3AFC2' : '#A48695'} strokeWidth="1.8"/>
        <path d="M3 20c0-3.31 2.69-5 6-5s6 1.69 6 5" stroke={a ? '#F3AFC2' : '#A48695'} strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M20 20c0-2.5-1.8-4-4-4" stroke={a ? '#F3AFC2' : '#A48695'} strokeWidth="1.8" strokeLinecap="round"/>
      </svg>
    )
  }
]

export default function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [initialGuestTokens] = useState(readGuestTokens)
  const [guestTokens, setGuestTokens] = useState(initialGuestTokens.tokens)
  const [currentUser, setCurrentUser] = useState<ApiUser | null>(null)
  const [googleLoginEnabled, setGoogleLoginEnabled] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [authBusy, setAuthBusy] = useState(false)
  const [groups, setGroups] = useState<Group[]>([])
  const [selectedId, setSelectedId] = useState<string>()
  const [mapOpen, setMapOpen] = useState(false)
  const [storageError, setStorageError] = useState(initialGuestTokens.failed)
  const [apiError, setApiError] = useState('')
  const [loadingGroups, setLoadingGroups] = useState(true)
  const selected = groups.find((group) => group.id === selectedId)
  const selectedGroupId = selected?.id
  const selectedUserId = selected?.apiUserId
  const selectedGuestToken = selected?.apiGuestToken

  useEffect(() => {
    let active = true
    Promise.all([getCurrentUser(), getGoogleLoginConfig()])
      .then(([user, config]) => {
        if (!active) return
        setCurrentUser(user)
        setGoogleLoginEnabled(config.enabled)
      })
      .catch((error: unknown) => {
        if (active) setApiError(error instanceof Error ? error.message : '로그인 상태를 확인하지 못했습니다.')
      })
      .finally(() => {
        if (active) setAuthLoading(false)
      })

    const url = new URL(window.location.href)
    if (url.searchParams.get('login') === 'failed') {
      setApiError('Google 로그인에 실패했습니다. OAuth 설정과 승인된 리디렉션 URI를 확인해 주세요.')
      url.searchParams.delete('login')
      window.history.replaceState(null, '', url)
    }

    return () => { active = false }
  }, [])

  useEffect(() => {
    if (authLoading || tab !== 'group' || !selectedGroupId || !selectedUserId) return

    let active = true
    const sendHeartbeat = () => {
      recordGroupActivity(selectedGroupId, selectedGuestToken)
        .catch((error: unknown) => {
          if (active) setApiError(error instanceof Error ? error.message : '그룹 접속 상태를 저장하지 못했습니다.')
        })
    }

    sendHeartbeat()
    const intervalId = window.setInterval(sendHeartbeat, 30_000)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') sendHeartbeat()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      active = false
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [selectedGroupId, selectedGuestToken, selectedUserId, tab])

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_TOKENS_KEY, JSON.stringify(guestTokens))
    } catch {
      setStorageError(true)
    }
  }, [guestTokens])

  useEffect(() => {
    let active = true
    if (authLoading) return () => { active = false }
    setLoadingGroups(true)
    const refreshGroups = () => {
      getGroups(guestTokens, Boolean(currentUser))
        .then((response) => {
          if (active) {
            setGroups(response.map(({ group, guestAccessToken }) =>
              fromApiGroup(group, guestAccessToken, Boolean(currentUser))))
            setApiError('')
          }
        })
        .catch((error: unknown) => {
          if (active) setApiError(error instanceof Error ? error.message : '서버에서 그룹을 불러오지 못했습니다.')
        })
        .finally(() => {
          if (active) setLoadingGroups(false)
        })
    }

    refreshGroups()
    const intervalId = window.setInterval(refreshGroups, 60_000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [authLoading, guestTokens, currentUser?.id])

  async function createGroup(name: string, nickname: string, date: string) {
    const response = await createGroupRequest(name, nickname, date)
    if (!response.currentUserId) throw new Error('서버에서 사용자 정보를 받지 못했습니다.')
    const id = String(response.id)
    const guestAccessToken = response.guestAccessToken ?? undefined
    if (!currentUser && !guestAccessToken) throw new Error('게스트 인증 정보를 받지 못했습니다.')
    if (guestAccessToken) setGuestTokens((current) => ({ ...current, [id]: guestAccessToken }))
    const group = fromApiGroup(response, guestAccessToken, Boolean(currentUser))
    setGroups((current) => [group, ...current.filter((item) => item.id !== id)])
    setApiError('')
    return group
  }

  async function joinGroup(inviteCode: string, nickname: string, start: Place) {
    const response = await joinGroupRequest(inviteCode, nickname, start)
    if (!response.currentUserId) throw new Error('서버에서 사용자 정보를 받지 못했습니다.')
    const id = String(response.id)
    const guestAccessToken = response.guestAccessToken ?? undefined
    if (!currentUser && !guestAccessToken) throw new Error('게스트 인증 정보를 받지 못했습니다.')
    if (guestAccessToken) setGuestTokens((current) => ({ ...current, [id]: guestAccessToken }))
    const group = fromApiGroup(response, guestAccessToken, Boolean(currentUser))
    setGroups((current) => [group, ...current.filter((item) => item.id !== id)])
    setApiError('')
    return group
  }

  async function changeGroup(group: Group) {
    const ownMember = group.ownIndex === undefined ? undefined : group.members[group.ownIndex]
    if (!group.apiUserId || !ownMember?.start) {
      throw new Error('현재 멤버 정보를 찾을 수 없습니다. 그룹 초대 코드로 다시 가입해 주세요.')
    }
    await setStartLocation(group.id, group.apiGuestToken, ownMember.start)
    const response = await getGroup(group.id, group.apiGuestToken)
    setGroups((current) => current.map((item) =>
      item.id === group.id ? fromApiGroup(response, group.apiGuestToken, Boolean(currentUser)) : item))
    setApiError('')
  }

  function openGroup(id: string) {
    navigate('group')
    setSelectedId(id)
  }

  async function confirmPlace(place: Place) {
    if (!selected) return
    if (!selected.apiUserId) throw new Error('현재 사용자 정보를 찾을 수 없습니다. 그룹 초대 코드로 다시 가입해 주세요.')
    await confirmMeeting(selected.id, selected.apiGuestToken, place, selected.meetingDate ?? selected.meeting?.date ?? today())
    const response = await getGroup(selected.id, selected.apiGuestToken)
    setGroups((current) => current.map((item) =>
      item.id === selected.id
        ? fromApiGroup(response, selected.apiGuestToken, Boolean(currentUser))
        : item))
    setApiError('')
  }

  async function removeGroup(id: string) {
    const group = groups.find((item) => item.id === id)
    await deleteGroupRequest(id, group?.apiGuestToken)
    setGroups((current) => current.filter((group) => group.id !== id))
    setGuestTokens((current) => {
      const { [id]: _removed, ...remaining } = current
      return remaining
    })
    setSelectedId(undefined)
    setMapOpen(false)
    setApiError('')
  }

  async function signOut() {
    setAuthBusy(true)
    try {
      await logoutGoogle()
      setCurrentUser(null)
      setSelectedId(undefined)
      setMapOpen(false)
      setTab('home')
      setApiError('')
    } catch (error) {
      setApiError(error instanceof Error ? error.message : '로그아웃하지 못했습니다.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function changeMapStartLocation(place: Place) {
    if (!selected || selected.ownIndex === undefined) {
      throw new Error('현재 그룹 멤버 정보를 찾을 수 없습니다.')
    }
    const updatedGroup = {
      ...selected,
      members: selected.members.map((member, index) => index === selected.ownIndex
        ? { ...member, start: place, locationSet: true }
        : member),
    }
    await changeGroup(updatedGroup)
  }

  function navigate(next: Tab) {
    setMapOpen(false)
    setSelectedId(undefined)
    setTab(next)
  }

  return (
    <div className="mobile-shell">
      {/* Status bar */}
      <div className="status-bar" style={{ background: '#FFF9FB', padding: '14px 24px 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: '#4B3440' }}>9:41</span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <svg width="17" height="12" viewBox="0 0 17 12" fill="#4B3440">
            <rect x="0" y="4" width="3" height="8" rx="1"/>
            <rect x="4.5" y="2.5" width="3" height="9.5" rx="1"/>
            <rect x="9" y="1" width="3" height="11" rx="1"/>
            <rect x="13.5" y="0" width="3" height="12" rx="1"/>
          </svg>
          <svg width="16" height="12" viewBox="0 0 16 12" fill="#4B3440">
            <path d="M8 3C5.5 3 3.3 4 1.7 5.7L0 4C2 2 4.8.8 8 .8s6 1.2 8 3.2L14.3 5.7C12.7 4 10.5 3 8 3z"/>
            <path d="M8 6.5c-1.5 0-2.8.6-3.8 1.6L3 6.8C4.3 5.5 6 4.7 8 4.7s3.7.8 5 2.1L11.8 8.1C10.8 7.1 9.5 6.5 8 6.5z"/>
            <circle cx="8" cy="11" r="1.5"/>
          </svg>
          <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            <div style={{ width: 22, height: 11, border: '1.5px solid #4B3440', borderRadius: 3, padding: '1.5px', display: 'flex', alignItems: 'center' }}>
              <div style={{ width: '85%', height: '100%', background: '#F4BDD0', borderRadius: 1.5 }}/>
            </div>
          </div>
        </div>
      </div>

      <div className="app-layout">
        {/* Bottom nav on mobile, sidebar on larger screens */}
        <nav className="app-nav" style={{
        background: '#fff',
        borderTop: '1px solid #FFF0F5',
        display: 'flex',
        flexShrink: 0,
        paddingBottom: 8,
        boxShadow: '0 -4px 20px rgba(243,175,194,0.08)'
      }}>
        <button className="desktop-brand" type="button" onClick={() => navigate('home')}>
          <span className="desktop-brand-mark">H</span>
          <span>
            <strong>Half Way</strong>
            <small>우리의 중간에서 만나요</small>
          </span>
        </button>
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            onClick={() => navigate(item.id)}
            className={`nav-item ${tab === item.id ? 'is-active' : ''}`}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              padding: '10px 0 4px',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              transition: 'opacity 0.15s'
            }}
          >
            {item.icon(tab === item.id)}
            <span style={{
              fontSize: 11,
              fontWeight: tab === item.id ? 700 : 500,
              color: tab === item.id ? '#F3AFC2' : '#A48695',
              fontFamily: 'Noto Sans KR, sans-serif'
            }}>
              {item.label}
            </span>
          </button>
        ))}
        </nav>

        {/* Screen content */}
        <main className="screen-stage">
          {storageError && <p role="alert">이 브라우저에 사용자 정보를 저장할 수 없어요. 새로고침하면 내 그룹을 다시 찾지 못할 수 있습니다.</p>}
          {apiError && <p role="alert" className="m-4 rounded-xl bg-[#FFF0F5] p-3 text-sm text-[#A95774]">{apiError}</p>}
          {loadingGroups && groups.length === 0 && <p role="status" className="p-5 text-sm text-[#6D5260]">서버에서 그룹을 불러오는 중...</p>}
          {tab === 'home' && <HomeScreen
            onNavigate={navigate}
            groups={groups}
            onOpenGroup={openGroup}
            currentUser={currentUser}
            authLoading={authLoading}
            googleLoginEnabled={googleLoginEnabled}
            authBusy={authBusy}
            onGoogleLogin={startGoogleLogin}
            onGoogleLogout={() => { void signOut() }}
            guestTokens={guestTokens}
          />}
          {tab === 'group' && <>
            <div hidden={mapOpen} style={{ height: '100%' }}>
              <GroupScreen
                groups={groups}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onChange={changeGroup}
                onCreateGroup={createGroup}
                onJoinGroup={joinGroup}
                onOpenMap={() => setMapOpen(true)}
                onDeleteGroup={removeGroup}
                accountNickname={currentUser?.nickname}
              />
            </div>
            {mapOpen && selected && <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <button type="button" onClick={() => setMapOpen(false)} style={{
                textAlign: 'left', padding: '12px 20px', background: '#FFF9FB', color: '#6D5260', fontWeight: 700,
              }}>← {selected.name} 그룹으로 돌아가기</button>
              <div style={{ flex: 1, minHeight: 0 }}>
                <MapScreen
                  key={selected.id}
                  group={selected}
                  onConfirm={confirmPlace}
                  onChangeStartLocation={changeMapStartLocation}
                />
              </div>
            </div>}
          </>}
        </main>
      </div>
    </div>
  )
}
