import { useEffect, useState, type JSX } from 'react'
import HomeScreen from './screens/HomeScreen'
import MapScreen from './screens/MapScreen'
import GroupScreen, { loadGroups, type Group } from './screens/GroupScreen'
import { today, type Place } from './meeting'

type Tab = 'home' | 'group'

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
  const [groups, setGroups] = useState(loadGroups)
  const [selectedId, setSelectedId] = useState<string>()
  const [mapOpen, setMapOpen] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const selected = groups.find((group) => group.id === selectedId)

  useEffect(() => {
    try { localStorage.setItem('halfway.styled.groups.v1', JSON.stringify(groups)) }
    catch { setStorageError(true) }
  }, [groups])

  function changeGroup(group: Group) {
    setGroups((current) => current.some((item) => item.id === group.id)
      ? current.map((item) => item.id === group.id ? group : item)
      : [...current, group])
  }

  function openGroup(id: string) {
    navigate('group')
    setSelectedId(id)
  }

  function confirmPlace(place: Place) {
    if (selected) changeGroup({ ...selected, meeting: { place, date: today() }, lastPlace: place.name })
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
          {storageError && <p role="alert">브라우저 저장을 사용할 수 없어요.</p>}
          {tab === 'home' && <HomeScreen onNavigate={navigate} groups={groups} onOpenGroup={openGroup} />}
          {tab === 'group' && <>
            <div hidden={mapOpen} style={{ height: '100%' }}>
              <GroupScreen groups={groups} selectedId={selectedId} onSelect={setSelectedId} onChange={changeGroup} onOpenMap={() => setMapOpen(true)} />
            </div>
            {mapOpen && selected && <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <button type="button" onClick={() => setMapOpen(false)} style={{
                textAlign: 'left', padding: '12px 20px', background: '#FFF9FB', color: '#6D5260', fontWeight: 700,
              }}>← {selected.name} 그룹으로 돌아가기</button>
              <div style={{ flex: 1, minHeight: 0 }}><MapScreen group={selected} onConfirm={confirmPlace} /></div>
            </div>}
          </>}
        </main>
      </div>
    </div>
  )
}
