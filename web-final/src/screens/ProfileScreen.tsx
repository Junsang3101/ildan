import { useState, type ReactNode } from 'react'

type IconName =
  | 'bell'
  | 'chevron'
  | 'coffee'
  | 'edit'
  | 'globe'
  | 'heart'
  | 'lock'
  | 'logout'
  | 'menu'
  | 'park'
  | 'people'
  | 'settings'
  | 'user'
  | 'x'

type Panel = 'edit' | 'notifications' | 'language' | 'friends' | 'privacy' | 'logout' | null

const SAVED_PLACES = [
  { id: 1, icon: 'coffee' as const, name: '강남역 빌리엔젤', address: '서울 강남구 테헤란로 104' },
  { id: 2, icon: 'park' as const, name: '여의도 한강공원', address: '서울 영등포구 여의동로 330' },
]

const GROUPS = ['대학 동기들', '팀 점심 모임', '가족 모임']

export default function ProfileScreen({ onOpenGroups }: { onOpenGroups: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [savedPlaces, setSavedPlaces] = useState([1, 2])
  const [name, setName] = useState('김지민')
  const [email, setEmail] = useState('jimin.kim@halfway.com')
  const [draftName, setDraftName] = useState(name)
  const [draftEmail, setDraftEmail] = useState(email)
  const [notifications, setNotifications] = useState(true)
  const [language, setLanguage] = useState('한국어')

  const openPanel = (nextPanel: Exclude<Panel, null>) => {
    if (nextPanel === 'edit') {
      setDraftName(name)
      setDraftEmail(email)
    }
    setMenuOpen(false)
    setPanel(nextPanel)
  }

  const toggleSaved = (id: number) => {
    setSavedPlaces((current) =>
      current.includes(id) ? current.filter((placeId) => placeId !== id) : [...current, id],
    )
  }

  const saveProfile = () => {
    if (draftName.trim()) setName(draftName.trim())
    if (draftEmail.trim()) setEmail(draftEmail.trim())
    setPanel(null)
  }

  return (
    <div className="profile-screen relative h-full min-h-0 overflow-hidden bg-bg">
      <div className="scroll-hide h-full min-h-0 overflow-y-auto overscroll-contain pb-6">
        <section className="profile-hero relative bg-card px-5 pb-5 pt-4 shadow-[0_8px_24px_rgba(75,52,64,0.08)]">
          <button
            type="button"
            aria-label="프로필 메뉴 열기"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="absolute right-5 top-4 z-20 flex size-10 items-center justify-center rounded-full text-navy transition-colors hover:bg-primary-light active:bg-border"
          >
            <Icon name={menuOpen ? 'x' : 'menu'} size={22} />
          </button>

          <div className="flex flex-col items-center pt-1 text-center">
            <div className="flex size-20 items-center justify-center rounded-full border-2 border-primary bg-gradient-to-br from-primary-light to-border shadow-sm">
              <Icon name="user" size={44} className="text-primary-deep" />
            </div>
            <strong className="mt-3 text-xl font-extrabold tracking-tight text-navy">{name}</strong>
            <span className="mt-1 text-xs font-medium text-muted">{email}</span>
            <button
              type="button"
              onClick={() => openPanel('edit')}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary-light px-4 py-2 text-xs font-bold text-primary-deep transition-transform active:scale-95"
            >
              <Icon name="edit" size={14} />
              프로필 수정
            </button>
          </div>

          <div className="mt-5 grid grid-cols-3 border-t border-border pt-4">
            <ProfileStat value="12회" label="완료된 모임" />
            <ProfileStat value="4개" label="참여 그룹" bordered />
            <ProfileStat value={`${savedPlaces.length + 6}곳`} label="저장 장소" />
          </div>
        </section>

        <main className="profile-content space-y-5 px-5 py-5">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <Title>저장한 장소</Title>
              <button
                type="button"
                onClick={() => setSavedPlaces([1, 2])}
                className="text-xs font-bold text-primary-deep active:opacity-60"
              >
                모두 보기
              </button>
            </div>
            <div className="space-y-2.5">
              {SAVED_PLACES.map((place) => {
                const isSaved = savedPlaces.includes(place.id)
                return (
                  <article
                    key={place.id}
                    className="flex items-center gap-3 rounded-2xl border border-primary-light bg-card p-3 shadow-[0_4px_14px_rgba(75,52,64,0.06)]"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary-deep">
                      <Icon name={place.icon} size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <strong className="block truncate text-sm font-bold text-navy">{place.name}</strong>
                      <span className="mt-0.5 block truncate text-[11px] font-medium text-muted">
                        {place.address}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`${place.name} ${isSaved ? '저장 취소' : '저장'}`}
                      aria-pressed={isSaved}
                      onClick={() => toggleSaved(place.id)}
                      className={`flex size-9 items-center justify-center rounded-full transition-transform active:scale-90 ${
                        isSaved ? 'text-primary-deep' : 'text-border'
                      }`}
                    >
                      <Icon name="heart" size={21} filled={isSaved} />
                    </button>
                  </article>
                )
              })}
            </div>
          </section>

          <section>
            <Title>소속 그룹 목록</Title>
            <div className="mt-3 flex flex-wrap gap-2">
              {GROUPS.map((group) => (
                <button
                  type="button"
                  key={group}
                  onClick={onOpenGroups}
                  className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-2 text-xs font-bold text-navy shadow-[0_3px_12px_rgba(75,52,64,0.08)] transition-transform active:scale-95"
                >
                  <Icon name="people" size={14} className="text-primary-deep" />
                  {group}
                </button>
              ))}
            </div>
          </section>

          <section>
            <Title>설정</Title>
            <div className="mt-3 overflow-hidden rounded-2xl border border-primary-light bg-card shadow-[0_4px_14px_rgba(75,52,64,0.06)]">
              <SettingRow
                icon="bell"
                label="알림 설정"
                value={notifications ? '켜짐' : '꺼짐'}
                onClick={() => openPanel('notifications')}
              />
              <SettingRow
                icon="globe"
                label="언어 (Language)"
                value={language}
                onClick={() => openPanel('language')}
              />
              <SettingRow
                icon="lock"
                label="개인정보 처리방침"
                onClick={() => openPanel('privacy')}
              />
              <button
                type="button"
                onClick={() => openPanel('logout')}
                className="flex w-full items-center gap-3 border-t border-primary-light px-4 py-3.5 text-left text-sm font-bold text-primary-deep transition-colors hover:bg-primary-light"
              >
                <Icon name="logout" size={19} />
                로그아웃
              </button>
            </div>
          </section>

          <p className="pb-2 text-center text-[11px] font-medium text-border">Half Way v1.0.0</p>
        </main>
      </div>

      {menuOpen && (
        <>
          <button
            type="button"
            aria-label="메뉴 닫기"
            className="absolute inset-0 z-10 bg-navy/10"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute right-5 top-14 z-30 w-56 overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-[0_16px_40px_rgba(75,52,64,0.2)]">
            <MenuItem icon="settings" label="설정" onClick={() => openPanel('notifications')} />
            <MenuItem icon="people" label="친구 관리" onClick={() => openPanel('friends')} />
            <MenuItem icon="lock" label="개인정보 관리" onClick={() => openPanel('privacy')} />
          </div>
        </>
      )}

      {panel && (
        <ProfilePanel
          panel={panel}
          onClose={() => setPanel(null)}
          draftName={draftName}
          draftEmail={draftEmail}
          setDraftName={setDraftName}
          setDraftEmail={setDraftEmail}
          saveProfile={saveProfile}
          notifications={notifications}
          setNotifications={setNotifications}
          language={language}
          setLanguage={setLanguage}
        />
      )}
    </div>
  )
}

function ProfileStat({ value, label, bordered = false }: { value: string; label: string; bordered?: boolean }) {
  return (
    <div className={bordered ? 'border-x border-border' : ''}>
      <strong className="block text-lg font-extrabold text-primary-deep">{value}</strong>
      <span className="mt-1 block text-[11px] font-medium text-muted">{label}</span>
    </div>
  )
}

function Title({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-extrabold tracking-tight text-navy">{children}</h2>
}

function SettingRow({
  icon,
  label,
  value,
  onClick,
}: {
  icon: IconName
  label: string
  value?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b border-primary-light px-4 py-3.5 text-left transition-colors hover:bg-primary-light"
    >
      <Icon name={icon} size={19} className="text-primary-deep" />
      <span className="flex-1 text-sm font-bold text-navy">{label}</span>
      {value && <span className="text-xs font-medium text-muted">{value}</span>}
      <Icon name="chevron" size={17} className="text-border" />
    </button>
  )
}

function MenuItem({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold text-navy transition-colors hover:bg-primary-light"
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary-light text-primary-deep">
        <Icon name={icon} size={17} />
      </span>
      {label}
      <Icon name="chevron" size={16} className="ml-auto text-border" />
    </button>
  )
}

function ProfilePanel({
  panel,
  onClose,
  draftName,
  draftEmail,
  setDraftName,
  setDraftEmail,
  saveProfile,
  notifications,
  setNotifications,
  language,
  setLanguage,
}: {
  panel: Exclude<Panel, null>
  onClose: () => void
  draftName: string
  draftEmail: string
  setDraftName: (value: string) => void
  setDraftEmail: (value: string) => void
  saveProfile: () => void
  notifications: boolean
  setNotifications: (value: boolean) => void
  language: string
  setLanguage: (value: string) => void
}) {
  const titles: Record<Exclude<Panel, null>, string> = {
    edit: '프로필 수정',
    notifications: '알림 설정',
    language: '언어 설정',
    friends: '친구 관리',
    privacy: '개인정보 관리',
    logout: '로그아웃',
  }

  return (
    <div className="absolute inset-0 z-40 flex items-end">
      <button type="button" aria-label="패널 닫기" onClick={onClose} className="absolute inset-0 bg-navy/30" />
      <section className="profile-panel slide-up relative z-10 w-full rounded-t-3xl bg-card px-5 pb-7 pt-4 shadow-2xl">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-navy">{titles[panel]}</h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full bg-primary-light text-navy"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {panel === 'edit' && (
          <div className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-muted">이름</span>
              <input
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                className="w-full rounded-xl border border-border bg-bg px-4 py-3 text-sm font-semibold text-navy outline-none transition-colors focus:border-primary-deep"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-muted">이메일</span>
              <input
                type="email"
                value={draftEmail}
                onChange={(event) => setDraftEmail(event.target.value)}
                className="w-full rounded-xl border border-border bg-bg px-4 py-3 text-sm font-semibold text-navy outline-none transition-colors focus:border-primary-deep"
              />
            </label>
            <PrimaryButton onClick={saveProfile}>변경사항 저장</PrimaryButton>
          </div>
        )}

        {panel === 'notifications' && (
          <div>
            <div className="flex items-center gap-3 rounded-2xl bg-bg p-4">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary-light text-primary-deep">
                <Icon name="bell" size={20} />
              </span>
              <div className="flex-1">
                <strong className="block text-sm font-bold text-navy">약속 알림</strong>
                <span className="text-xs font-medium text-muted">모임 일정과 변경 소식을 받아보세요.</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifications}
                onClick={() => setNotifications(!notifications)}
                className={`relative h-7 w-12 rounded-full transition-colors ${
                  notifications ? 'bg-primary-deep' : 'bg-border'
                }`}
              >
                <span
                  className={`absolute left-1 top-1 size-5 rounded-full bg-card shadow-sm transition-transform ${
                    notifications ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <PrimaryButton onClick={onClose}>완료</PrimaryButton>
          </div>
        )}

        {panel === 'language' && (
          <div className="space-y-2">
            {['한국어', 'English'].map((option) => (
              <button
                type="button"
                key={option}
                onClick={() => setLanguage(option)}
                className={`flex w-full items-center justify-between rounded-xl border p-4 text-sm font-bold ${
                  language === option
                    ? 'border-primary-deep bg-primary-light text-primary-deep'
                    : 'border-border text-navy'
                }`}
              >
                {option}
                <span className={`size-3 rounded-full ${language === option ? 'bg-primary-deep' : 'bg-border'}`} />
              </button>
            ))}
            <PrimaryButton onClick={onClose}>완료</PrimaryButton>
          </div>
        )}

        {panel === 'privacy' && (
          <div>
            <div className="rounded-2xl bg-bg p-4 text-sm font-medium leading-6 text-navy-mid">
              Half Way는 그룹과 약속 위치 관리에 필요한 위치 및 계정 정보만 사용합니다. 위치 정보와 공개 범위는
              언제든 변경할 수 있습니다.
            </div>
            <PrimaryButton onClick={onClose}>확인</PrimaryButton>
          </div>
        )}

        {panel === 'friends' && (
          <div>
            <div className="space-y-2">
              {['이서연', '박찬우'].map((friend) => (
                <div key={friend} className="flex items-center gap-3 rounded-2xl bg-bg p-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-primary-light text-primary-deep">
                    <Icon name="user" size={20} />
                  </span>
                  <strong className="flex-1 text-sm font-bold text-navy">{friend}</strong>
                  <span className="text-xs font-medium text-muted">친구</span>
                </div>
              ))}
            </div>
            <PrimaryButton onClick={onClose}>확인</PrimaryButton>
          </div>
        )}

        {panel === 'logout' && (
          <div>
            <p className="rounded-2xl bg-bg p-4 text-center text-sm font-semibold leading-6 text-navy">
              현재 계정에서 로그아웃할까요?
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border py-3 text-sm font-bold text-muted"
              >
                취소
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-primary-deep py-3 text-sm font-bold text-white"
              >
                로그아웃
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function PrimaryButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-5 w-full rounded-xl bg-primary-deep py-3.5 text-sm font-bold text-white transition-transform active:scale-[0.98]"
    >
      {children}
    </button>
  )
}

function Icon({
  name,
  size = 20,
  className = '',
  filled = false,
}: {
  name: IconName
  size?: number
  className?: string
  filled?: boolean
}) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: filled ? 'currentColor' : 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  }

  const paths: Record<IconName, ReactNode> = {
    bell: <path d="M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    coffee: <path d="M4 8h12v7a4 4 0 01-4 4H8a4 4 0 01-4-4V8Zm12 2h2a2 2 0 010 4h-2M7 4v1m3-1v1m3-1v1" />,
    edit: <path d="m14 5 5 5M4 20l4.5-1 10-10a2 2 0 00-5-5l-10 10L3 19l1 1Z" />,
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
      </>
    ),
    heart: <path d="M20.8 5.7a5.5 5.5 0 00-7.8 0L12 6.8l-1.1-1.1a5.5 5.5 0 00-7.8 7.8L12 22l8.8-8.5a5.5 5.5 0 000-7.8Z" />,
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 018 0v3" />
      </>
    ),
    logout: <path d="M10 17l5-5-5-5m5 5H3m11-9h5a2 2 0 012 2v14a2 2 0 01-2 2h-5" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    park: <path d="M12 3 6 12h3l-4 6h14l-4-6h3L12 3Zm0 15v3" />,
    people: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20c0-3 2.7-5 6-5s6 2 6 5M16 5a3 3 0 010 6M17 15c2.2.4 4 2.1 4 5" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6v.2h-4V21a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 00.3-1.9A1.7 1.7 0 003 14H2.8v-4H3a1.7 1.7 0 001.6-1 1.7 1.7 0 00-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 001.9.3A1.7 1.7 0 0010 3V2.8h4V3a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 00-.3 1.9 1.7 1.7 0 001.6 1h.2v4H21a1.7 1.7 0 00-1.6 1Z" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 21c.6-4.2 3.3-6.5 7.5-6.5s6.9 2.3 7.5 6.5" />
      </>
    ),
    x: <path d="m6 6 12 12M18 6 6 18" />,
  }

  return <svg {...common}>{paths[name]}</svg>
}
