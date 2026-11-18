import { useState } from 'react'

const MEMBERS = [
  { name: '지민', emoji: '🙂', x: '18%', y: '28%', color: '#F3AFC2', dist: '2.1km', time: '14분' },
  { name: '재현', emoji: '😊', x: '74%', y: '22%', color: '#F4BDD0', dist: '1.8km', time: '12분' },
  { name: '수진', emoji: '🤗', x: '62%', y: '72%', color: '#F5C7D4', dist: '2.4km', time: '16분' },
  { name: '민준', emoji: '😄', x: '28%', y: '68%', color: '#F2AFC2', dist: '1.5km', time: '10분' },
]

const LARGE_GROUP_MEMBERS = [...MEMBERS,
  { name: '하준', emoji: '🤓', x: '50%', y: '15%', color: '#E3A0B5', dist: '2.8km', time: '18분' },
  { name: '예진', emoji: '😇', x: '85%', y: '55%', color: '#E68FA8', dist: '3.1km', time: '20분' },
  { name: '태양', emoji: '😎', x: '12%', y: '50%', color: '#E3A0B5', dist: '2.0km', time: '13분' },
]

const PLACES = [
  '홍대입구역 2번 출구',
  '합정역 1번 출구 카페거리',
  '상수역 앞 광장',
]

export default function MapScreen() {
  const [showLarge, setShowLarge] = useState(false)
  const [placeIdx, setPlaceIdx] = useState(0)
  const members = showLarge ? LARGE_GROUP_MEMBERS : MEMBERS
  const isLarge = members.length > 6

  return (
    <div className="map-screen" style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      {/* Top bar */}
      <div className="map-toolbar" style={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
        padding: '14px 16px',
        display: 'flex', gap: 8, alignItems: 'center'
      }}>
        <div style={{
          flex: 1, display: 'flex', alignItems: 'center', gap: 8,
          background: '#fff', borderRadius: 14, padding: '10px 14px',
          boxShadow: '0 4px 16px rgba(75,52,64,0.12)', border: '1px solid #FFF0F5'
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A48695" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <span style={{ color: '#A48695', fontSize: 14, fontWeight: 500 }}>장소 검색</span>
        </div>
        <button
          onClick={() => setShowLarge(!showLarge)}
          style={{
            background: showLarge ? '#F5C7D4' : '#F3AFC2', color: '#fff', border: 'none',
            borderRadius: 12, padding: '10px 12px', fontSize: 12, fontWeight: 700,
            cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            fontFamily: 'Noto Sans KR, sans-serif', whiteSpace: 'nowrap'
          }}>
          {showLarge ? '7명 그룹' : '4명 그룹'}
        </button>
      </div>

      {/* Map */}
      <div className="map-bg" style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {/* Decorative streets */}
        <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} viewBox="0 0 390 600" preserveAspectRatio="none">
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

        {/* Halfway star */}
        {!isLarge && (
          <div style={{
            position: 'absolute', left: '50%', top: '42%',
            transform: 'translate(-50%, -50%)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6
          }} className="pin-drop">
            <div style={{
              width: 52, height: 52, borderRadius: '50%',
              background: 'linear-gradient(135deg, #F3AFC2, #D97A98)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 6px 20px rgba(243,175,194,0.5)', fontSize: 24
            }} className="star-pulse">⭐</div>
            <div style={{
              background: '#D97A98', color: '#fff', borderRadius: 10,
              padding: '4px 10px', fontSize: 11, fontWeight: 700,
              boxShadow: '0 2px 8px rgba(217,122,152,0.4)'
            }}>
              중간 지점
            </div>
          </div>
        )}

        {/* Member pins */}
        {members.map((m, i) => (
          <div key={m.name} style={{
            position: 'absolute', left: m.x, top: m.y,
            transform: 'translate(-50%, -50%)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4
          }} className="pin-drop">
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: '#fff', border: `3px solid ${m.color}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 17, boxShadow: '0 3px 10px rgba(0,0,0,0.15)'
            }}>
              {m.emoji}
            </div>
            <div style={{
              background: m.color, color: '#fff', borderRadius: 8,
              padding: '2px 7px', fontSize: 10, fontWeight: 700,
              boxShadow: `0 2px 6px ${m.color}66`
            }}>
              {m.name}
            </div>
          </div>
        ))}

        {/* Large group warning overlay */}
        {isLarge && (
          <div style={{
            position: 'absolute', left: '50%', top: '45%',
            transform: 'translate(-50%, -50%)',
            background: 'rgba(255,255,255,0.95)', borderRadius: 18,
            padding: '16px 20px', maxWidth: 280, textAlign: 'center',
            boxShadow: '0 8px 30px rgba(75,52,64,0.15)', border: '1.5px solid #FFF0F5'
          }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>⚠️</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#4B3440', marginBottom: 6 }}>
              멤버 수 초과
            </div>
            <div style={{ fontSize: 13, color: '#6D5260', lineHeight: 1.5, fontWeight: 500 }}>
              6명 이하 그룹만 핀을 이용한 중간 지점 계산이 가능합니다.
            </div>
          </div>
        )}
      </div>

      {/* Bottom sheet */}
      <div className="map-result-panel" style={{
        background: '#fff', borderRadius: '24px 24px 0 0',
        boxShadow: '0 -8px 30px rgba(75,52,64,0.1)',
        padding: '8px 20px 16px'
      }} className="slide-up">
        {/* Handle */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <div style={{ width: 36, height: 4, background: '#F1D9E3', borderRadius: 2 }}/>
        </div>

        {isLarge ? (
          <div style={{
            background: '#FFF2F6', borderRadius: 14, padding: '14px 16px',
            display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12
          }}>
            <span style={{ fontSize: 22 }}>ℹ️</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#A95774', marginBottom: 3 }}>
                그룹 멤버 수 초과
              </div>
              <div style={{ fontSize: 12, color: '#96506A', lineHeight: 1.5, fontWeight: 500 }}>
                6명 이하 그룹만 핀을 이용한 중간 지점 계산이 가능합니다.
              </div>
            </div>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 12, color: '#A48695', fontWeight: 600, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  모두의 중간 지점 ⭐
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#4B3440' }}>
                  {PLACES[placeIdx]}
                </div>
              </div>
              <div style={{
                background: '#FFF0F5', color: '#D97A98',
                borderRadius: 12, padding: '6px 12px',
                fontSize: 13, fontWeight: 700
              }}>
                추천
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
              {[
                { icon: '👥', label: `${MEMBERS.length}명 참여` },
                { icon: '⏱', label: '평균 13분' },
                { icon: '📏', label: '평균 2.0km' },
              ].map(item => (
                <div key={item.label} style={{
                  flex: 1, background: '#FFF9FB', borderRadius: 12, padding: '10px 8px',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                  border: '1px solid #FFF0F5'
                }}>
                  <span style={{ fontSize: 16 }}>{item.icon}</span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: '#6D5260', textAlign: 'center' }}>{item.label}</span>
                </div>
              ))}
            </div>

            {/* Member travel times */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, overflowX: 'auto' }} className="scroll-hide">
              {MEMBERS.map(m => (
                <div key={m.name} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, flexShrink: 0
                }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%', background: '#fff',
                    border: `2.5px solid ${m.color}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15
                  }}>
                    {m.emoji}
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 600, color: m.color }}>{m.time}</span>
                </div>
              ))}
            </div>
          </>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => setPlaceIdx((placeIdx + 1) % PLACES.length)}
            style={{
              flex: 1, padding: '13px', borderRadius: 14,
              background: '#FFF9FB', border: '1.5px solid #F1D9E3',
              color: '#D97A98', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'Noto Sans KR, sans-serif'
            }}>
            다른 장소 보기
          </button>
          <button style={{
            flex: 1.4, padding: '13px', borderRadius: 14,
            background: 'linear-gradient(135deg, #F3AFC2, #D97A98)',
            border: 'none', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(243,175,194,0.4)',
            fontFamily: 'Noto Sans KR, sans-serif'
          }}>
            장소 선택 ✓
          </button>
        </div>
      </div>
    </div>
  )
}
