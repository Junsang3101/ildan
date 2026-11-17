import { places, type Place } from '../meeting'
import { useRef, useState, type FormEvent } from 'react'

interface Member {
  name: string
  emoji: string
  role: string
  locationSet: boolean
  start?: Place
  color: string
}

export interface Group {
  ownIndex?: number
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

const GROUPS: Group[] = [
  {
    id: '1',
    name: '대학 동기들',
    emoji: '🎓',
    memberCount: 4,
    maxMembers: 6,
    lastPlace: '홍대입구역 2번 출구',
    color: '#F3AFC2',
    members: [
      { name: '김지민', emoji: '🙂', role: '그룹장', locationSet: true, color: '#F3AFC2' },
      { name: '이재현', emoji: '😊', role: '멤버', locationSet: true, color: '#F4BDD0' },
      { name: '박수진', emoji: '🤗', role: '멤버', locationSet: false, color: '#F5C7D4' },
      { name: '최민준', emoji: '😄', role: '멤버', locationSet: true, color: '#F2AFC2' },
    ]
  },
  {
    id: '2',
    name: '팀 점심 모임',
    emoji: '🍽',
    memberCount: 6,
    maxMembers: 6,
    lastPlace: '강남역 카페거리',
    color: '#F4BDD0',
    members: [
      { name: '나', emoji: '🙂', role: '멤버', locationSet: true, color: '#F3AFC2' },
      { name: '박팀장', emoji: '😎', role: '그룹장', locationSet: true, color: '#D97A98' },
      { name: '김개발', emoji: '🤓', role: '멤버', locationSet: true, color: '#F4BDD0' },
      { name: '이디자인', emoji: '🎨', role: '멤버', locationSet: false, color: '#F5C7D4' },
      { name: '최기획', emoji: '📊', role: '멤버', locationSet: true, color: '#F2AFC2' },
      { name: '정마케팅', emoji: '📢', role: '멤버', locationSet: true, color: '#E3A0B5' },
    ]
  },
  {
    id: '3',
    name: '가족 모임',
    emoji: '🏠',
    memberCount: 3,
    maxMembers: 6,
    lastPlace: '잠실역 롯데월드',
    color: '#F5C7D4',
    members: [
      { name: '아버지', emoji: '👴', role: '그룹장', locationSet: true, color: '#D97A98' },
      { name: '어머니', emoji: '👩', role: '멤버', locationSet: true, color: '#F2AFC2' },
      { name: '나', emoji: '🙂', role: '멤버', locationSet: false, color: '#F3AFC2' },
    ]
  },
]

export function loadGroups(): Group[] {
  try {
    const saved = localStorage.getItem('halfway.styled.groups.v1')
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed)) return parsed
    }
  } catch { /* Use the original demo groups if storage is unavailable. */ }
  return GROUPS.map((group, groupIndex) => ({
    ...group, ownIndex: groupIndex === 0 ? 0 : groupIndex === 1 ? 0 : 2,
    members: group.members.map((member, index) => {
      const start = member.locationSet || groupIndex === 0 ? places[(groupIndex * 3 + index) % places.length] : undefined
      return { ...member, locationSet: Boolean(start), start }
    }),
  }))
}

export default function GroupScreen({ groups, selectedId, onSelect, onChange, onOpenMap }: {
  groups: Group[]
  selectedId?: string
  onSelect: (id?: string) => void
  onChange: (group: Group) => void
  onOpenMap: () => void
}) {
  const selectedGroup = groups.find((group) => group.id === selectedId)
  const [nickname, setNickname] = useState('')

  const dialog = useRef<HTMLDialogElement>(null)
  const [roomName, setRoomName] = useState('')
  const [message, setMessage] = useState('')
  const [joinOpen, setJoinOpen] = useState(false)
  const [inviteCode, setInviteCode] = useState('')
  const [joinNickname, setJoinNickname] = useState('')
  const [joinStart, setJoinStart] = useState('')
  const [joinMessage, setJoinMessage] = useState('')

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const group = groups.find((item) => item.id === inviteCode.trim())
    if (!group) { setJoinMessage('이 브라우저에 해당 초대 코드의 그룹이 없어요.'); return }
    if (group.memberCount >= group.maxMembers) { setJoinMessage('빈자리가 없는 그룹이에요.'); return }
    const name = joinNickname.trim()
    const start = places.find((place) => place.name === joinStart)
    if (!name || !start) { setJoinMessage('닉네임과 출발지를 입력해 주세요.'); return }
    onChange({ ...group, memberCount: group.memberCount + 1, members: [...group.members,
      { name, emoji: '🙂', role: '멤버', start, locationSet: true, color: '#F4BDD0' }] })
    setJoinOpen(false)
    setInviteCode('')
    setJoinNickname('')
    setJoinStart('')
    setJoinMessage('')
    onSelect(group.id)
  }

  function handleCreateRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = roomName.trim()
    if (!name || !nickname.trim()) {
      setMessage('그룹 이름과 방장 닉네임을 입력해 주세요.')
      return
    }
    const id = crypto.randomUUID()
    onChange({ id, name, emoji: '👥', memberCount: 1, maxMembers: 6, lastPlace: '', color: '#F3AFC2', ownIndex: 0,
      members: [{ name: nickname.trim(), emoji: '🙂', role: '그룹장', locationSet: false, color: '#F3AFC2' }] })
    dialog.current?.close()
    onSelect(id)
  }

  if (selectedGroup) {
    return <GroupDetail key={selectedGroup.id} group={selectedGroup} onBack={() => onSelect()} onOpenMap={onOpenMap} onChange={onChange} />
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
          {message && <p role="status">{message}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-xl border px-4 py-2" onClick={() => dialog.current?.close()}>취소</button>
            <button type="submit" className="rounded-xl bg-[#F3AFC2] px-4 py-2 font-bold">만들기</button>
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
          <label className="flex flex-col gap-1">출발지 <select required value={joinStart} onChange={(event) => setJoinStart(event.target.value)} className="rounded-xl border border-[#F1D9E3] px-3 py-2">
            <option value="">출발지 선택</option>
            {places.map((place) => <option key={place.name}>{place.name}</option>)}
          </select></label>
          {joinMessage && <p role="alert" className="text-sm text-[#A95774]">{joinMessage}</p>}
          <p className="text-sm text-[#6D5260]">가입 체험은 같은 브라우저에서 할 수 있어요.</p>
          <button type="submit" className="rounded-xl bg-[#F3AFC2] px-4 py-2 font-bold">가입하기</button>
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

function GroupDetail({ group, onBack, onOpenMap, onChange }: { group: Group; onBack: () => void; onOpenMap: () => void; onChange: (group: Group) => void }) {
  const ownIndex = group.ownIndex ?? 0
  const location = group.members[ownIndex]?.start?.name ?? ''
  const saveStart = (start: Place) => onChange({ ...group, members: group.members.map((member, index) =>
    index === ownIndex ? { ...member, start, locationSet: true } : member) })
  const [draft, setDraft] = useState('')
  const [editingLocation, setEditingLocation] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const isFull = group.memberCount >= group.maxMembers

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
            {showInvite && <p role="status" className="break-all text-sm text-[#6D5260]">초대 코드: <strong>{group.id}</strong><br />그룹 목록의 그룹 가입하기에 입력해 주세요.</p>}
          </div>
        </div>

        {location && <p role="status" className="mb-3 text-sm">내 출발지 (미리보기): {location}</p>}
        {editingLocation && (
          <form className="mb-4 flex flex-wrap gap-2" onSubmit={(event) => {
            event.preventDefault()
            const start = places.find((place) => place.name === draft)
            if (!start) return
            saveStart(start)
            setEditingLocation(false)
          }}>
            <label className="flex w-full flex-col gap-2">
              내 출발지
              <select autoFocus required value={draft} onChange={(event) => setDraft(event.target.value)} className="rounded-xl border border-[#F1D9E3] px-3 py-2">
                <option value="">출발지 선택</option>
                {places.map((place) => <option key={place.name}>{place.name}</option>)}
              </select>
            </label>
            <button type="submit" disabled={!draft.trim()} className="rounded-xl bg-[#F3AFC2] px-4 py-2 disabled:opacity-50">적용</button>
            <button type="button" onClick={() => setEditingLocation(false)} className="rounded-xl border border-[#F1D9E3] px-4 py-2">취소</button>
          </form>
        )}
        {/* Action buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={() => {
            setDraft(location)
            setEditingLocation(true)
          }} style={{
            width: '100%', padding: '14px', borderRadius: 14,
            background: 'linear-gradient(135deg, #F3AFC2, #D97A98)',
            border: 'none', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(243,175,194,0.4)',
            fontFamily: 'Noto Sans KR, sans-serif'
          }}>
            📍 내 위치 설정하기
          </button>
          <button type="button" onClick={onOpenMap} style={{
            width: '100%', padding: '14px', borderRadius: 14,
            background: '#FFF0F5', border: '1.5px solid #F3AFC2',
            color: '#D97A98', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            fontFamily: 'Noto Sans KR, sans-serif'
          }}>
            🗺 그룹 위치 확인
          </button>

        </div>
      </div>
    </div>
  )
}
