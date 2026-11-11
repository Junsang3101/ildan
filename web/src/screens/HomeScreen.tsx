import { useState } from 'react'

type Tab = 'home' | 'map' | 'group' | 'profile' | 'cost'

interface Props {
  onNavigate: (tab: Tab) => void
}

const FEATURE_CARDS = [
  { icon: '👥', label: '그룹 만들기', color: '#FFF0F5', iconBg: '#F3AFC2', tab: 'group' as Tab },
  { icon: '🗺', label: '지도 탐색', color: '#FFF2F6', iconBg: '#F4BDD0', tab: 'map' as Tab },
  { icon: '⭐', label: '장소 추천', color: '#FFF2F6', iconBg: '#F5C7D4', tab: 'map' as Tab },
  { icon: '📍', label: '내 위치', color: '#FFF0F4', iconBg: '#F2AFC2', tab: 'profile' as Tab },
  { icon: '₩', label: '비용 계산하기', color: '#F8E3EB', iconBg: '#D97A98', tab: 'cost' as Tab },
]

const RECENT = [
  { emoji: '🍜', place: '광화문 맛집골목', group: '대학 동기들', time: '어제 오후 7:00', type: 'meeting' },
  { emoji: '☕', place: '강남역 카페거리', group: '팀 회식', time: '이틀 전 오후 3:00', type: 'meeting' },
  { emoji: '👤', place: '', group: '재민이 위치 공유', time: '3일 전', type: 'location' },
]

export default function HomeScreen({ onNavigate }: Props) {
  const [hasMeeting] = useState(true)
  const [friendPanelOpen, setFriendPanelOpen] = useState(false)
  const [friendQuery, setFriendQuery] = useState('')
  const [friendAdded, setFriendAdded] = useState(false)

  return (
    <div className="home-screen scroll-hide" style={{ height: '100%', overflowY: 'auto', background: '#FFF9FB' }}>
      {/* Header */}
      <div className="screen-header" style={{ padding: '20px 20px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, position: 'relative' }}>
          <div>
            <div style={{ fontSize: 13, color: '#A48695', fontWeight: 500, marginBottom: 4 }}>
              2026년 9월 21일 월요일
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: '#4B3440', lineHeight: 1.3, margin: 0 }}>
              안녕하세요! 👋<br/>
              <span style={{ color: '#F3AFC2' }}>오늘 어디서 만날까요?</span>
            </h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              onClick={() => {
                setFriendPanelOpen(!friendPanelOpen)
                setFriendAdded(false)
              }}
              aria-label="친구 추가"
              style={{
                width: 36, height: 36, borderRadius: 12,
                background: '#fff', border: '1px solid #F1D9E3',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', boxShadow: '0 3px 10px rgba(243,175,194,0.12)'
              }}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                <path d="M14 20c0-3-2.24-5-5-5s-5 2-5 5" stroke="#D97A98" strokeWidth="1.9" strokeLinecap="round"/>
                <circle cx="9" cy="8" r="3.5" stroke="#D97A98" strokeWidth="1.9"/>
                <path d="M18 7v6M15 10h6" stroke="#D97A98" strokeWidth="1.9" strokeLinecap="round"/>
              </svg>
            </button>
            <div style={{
              width: 44, height: 44, borderRadius: 14,
              background: 'linear-gradient(135deg, #F3AFC2, #D97A98)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(243,175,194,0.35)',
              fontSize: 20, flexShrink: 0
            }}>
              🙂
            </div>
          </div>

          {friendPanelOpen && (
            <div style={{
              position: 'absolute', zIndex: 5, right: 0, top: 52, width: 254,
              background: '#fff', border: '1px solid #F1D9E3', borderRadius: 16,
              padding: 14, boxShadow: '0 14px 32px rgba(75,52,64,0.16)'
            }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#4B3440', marginBottom: 4 }}>친구 추가</div>
              <div style={{ fontSize: 11, fontWeight: 500, color: '#A48695', marginBottom: 10 }}>
                이메일이나 친구 코드를 입력해 주세요
              </div>
              <div style={{ display: 'flex', gap: 7 }}>
                <input
                  value={friendQuery}
                  onChange={(event) => {
                    setFriendQuery(event.target.value)
                    setFriendAdded(false)
                  }}
                  placeholder="이메일 또는 친구 코드"
                  aria-label="친구 이메일 또는 코드"
                  style={{
                    width: '100%', minWidth: 0, padding: '10px 11px',
                    borderRadius: 10, border: '1px solid #F1D9E3',
                    outline: 0, color: '#4B3440', fontSize: 12,
                    fontFamily: 'Noto Sans KR, sans-serif', background: '#FFF9FB'
                  }}
                />
                <button
                  onClick={() => friendQuery.trim() && setFriendAdded(true)}
                  style={{
                    flexShrink: 0, padding: '0 12px', border: 0, borderRadius: 10,
                    background: friendQuery.trim() ? '#D97A98' : '#F1D9E3',
                    color: '#fff', fontSize: 12, fontWeight: 700,
                    cursor: friendQuery.trim() ? 'pointer' : 'default',
                    fontFamily: 'Noto Sans KR, sans-serif'
                  }}
                >
                  추가
                </button>
              </div>
              {friendAdded && (
                <div style={{ marginTop: 9, color: '#A95774', fontSize: 11, fontWeight: 600 }}>
                  친구 요청을 보냈어요.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Search bar */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: '#fff', border: '1.5px solid #F1D9E3', borderRadius: 14,
          padding: '12px 16px', marginBottom: 20,
          boxShadow: '0 2px 8px rgba(243,175,194,0.08)'
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A48695" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <span style={{ color: '#A48695', fontSize: 15, fontWeight: 500 }}>장소, 그룹 검색하기</span>
        </div>
      </div>

      <div className="screen-content" style={{ padding: '0 20px' }}>
        {/* Today's meeting card */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 17, fontWeight: 700, color: '#4B3440' }}>오늘의 약속</span>
            <span style={{ fontSize: 13, color: '#F3AFC2', fontWeight: 600 }}>전체 보기</span>
          </div>

          {hasMeeting ? (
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
                      홍대입구역 2번 출구 앞
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Tag icon="👥" text="대학 동기들" />
                      <Tag icon="🕖" text="오후 6:30" />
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
                  onClick={() => onNavigate('map')}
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
              <button style={{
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

        {/* Recent activity */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#4B3440', marginBottom: 12 }}>최근 활동</div>
          <div className="recent-activity-grid" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {RECENT.map((item, i) => (
              <div key={i} style={{
                background: '#fff', borderRadius: 14, padding: '14px 16px',
                display: 'flex', alignItems: 'center', gap: 12,
                border: '1px solid #FFF0F5', boxShadow: '0 2px 8px rgba(243,175,194,0.06)'
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 12, background: '#FFF0F5',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0
                }}>
                  {item.emoji}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#4B3440', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.type === 'location' ? item.group : item.place}
                  </div>
                  <div style={{ fontSize: 12, color: '#A48695', fontWeight: 500 }}>
                    {item.type === 'meeting' ? `${item.group} • ${item.time}` : item.time}
                  </div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F1D9E3" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M9 18l6-6-6-6"/>
                </svg>
              </div>
            ))}
          </div>
        </div>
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
