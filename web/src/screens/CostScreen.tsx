import { useMemo, useState } from 'react'

interface Props {
  onBack: () => void
}

const formatWon = (value: number) => `${value.toLocaleString('ko-KR')}원`

export default function CostScreen({ onBack }: Props) {
  const [amount, setAmount] = useState(68000)
  const [people, setPeople] = useState(4)

  const split = useMemo(() => {
    const base = Math.floor(amount / people)
    const remainder = amount - base * people
    return { base, remainder }
  }, [amount, people])

  const updateAmount = (value: string) => {
    const next = Number(value.replace(/\D/g, ''))
    setAmount(Number.isFinite(next) ? Math.min(next, 99999999) : 0)
  }

  return (
    <div
      className="cost-screen scroll-hide"
      style={{ height: '100%', overflowY: 'auto', background: '#FFF9FB' }}
    >
      <header
        className="cost-header"
        style={{
          padding: '16px 20px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <button
          onClick={onBack}
          aria-label="홈으로 돌아가기"
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            border: '1px solid #F1D9E3',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M15 18l-6-6 6-6"
              stroke="#6D5260"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <div>
          <h2 style={{ margin: 0, color: '#4B3440', fontSize: 21, fontWeight: 800 }}>
            비용 나누기
          </h2>
          <p style={{ margin: '2px 0 0', color: '#A48695', fontSize: 12, fontWeight: 500 }}>
            모두에게 공평하게 계산해요
          </p>
        </div>
      </header>

      <main className="cost-content" style={{ padding: '0 20px 28px' }}>
        <section
          style={{
            padding: '22px 20px',
            borderRadius: 22,
            background: 'linear-gradient(145deg, #F3AFC2, #D97A98)',
            boxShadow: '0 12px 28px rgba(217,122,152,0.24)',
            marginBottom: 16,
          }}
        >
          <div
            style={{
              fontSize: 12,
              color: 'rgba(255,255,255,0.82)',
              fontWeight: 700,
              marginBottom: 6,
            }}
          >
            1인당 결제 금액
          </div>
          <div style={{ fontSize: 32, color: '#fff', fontWeight: 800, letterSpacing: -1 }}>
            {formatWon(split.base)}
          </div>
          <div
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px solid rgba(255,255,255,0.25)',
              display: 'flex',
              justifyContent: 'space-between',
              color: '#fff',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <span>총 {formatWon(amount)}</span>
            <span>{people}명이 함께</span>
          </div>
        </section>

        <section style={cardStyle}>
          <label style={labelStyle}>총 결제 금액</label>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              border: '1.5px solid #F1D9E3',
              borderRadius: 14,
              padding: '0 14px',
              background: '#FFF9FB',
            }}
          >
            <input
              value={amount.toLocaleString('ko-KR')}
              onChange={(event) => updateAmount(event.target.value)}
              inputMode="numeric"
              aria-label="총 결제 금액"
              style={{
                minWidth: 0,
                flex: 1,
                border: 0,
                outline: 0,
                background: 'transparent',
                padding: '14px 0',
                color: '#4B3440',
                fontSize: 20,
                fontWeight: 800,
                fontFamily: 'Noto Sans KR, sans-serif',
              }}
            />
            <span style={{ color: '#6D5260', fontSize: 14, fontWeight: 700 }}>원</span>
          </div>
          <div style={{ display: 'flex', gap: 7, marginTop: 10 }}>
            {[1000, 5000, 10000].map((value) => (
              <button
                key={value}
                onClick={() => setAmount((current) => Math.min(current + value, 99999999))}
                style={quickButtonStyle}
              >
                +{value / 1000}천원
              </button>
            ))}
            <button onClick={() => setAmount(0)} style={quickButtonStyle}>
              초기화
            </button>
          </div>
        </section>

        <section style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={labelStyle}>함께한 인원</div>
              <div style={{ color: '#A48695', fontSize: 12, fontWeight: 500 }}>
                본인을 포함해 선택해 주세요
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: 5,
                borderRadius: 14,
                background: '#FFF0F5',
              }}
            >
              <CounterButton
                label="인원 줄이기"
                onClick={() => setPeople((current) => Math.max(2, current - 1))}
                disabled={people === 2}
              >
                −
              </CounterButton>
              <span style={{ minWidth: 22, textAlign: 'center', color: '#4B3440', fontSize: 18, fontWeight: 800 }}>
                {people}
              </span>
              <CounterButton
                label="인원 늘리기"
                onClick={() => setPeople((current) => Math.min(20, current + 1))}
                disabled={people === 20}
              >
                +
              </CounterButton>
            </div>
          </div>
        </section>

        <section style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
          <div
            style={{
              padding: '16px 18px 12px',
              color: '#4B3440',
              fontSize: 15,
              fontWeight: 800,
            }}
          >
            정산 미리보기
          </div>
          {Array.from({ length: people }).map((_, index) => {
            const share = split.base + (index < split.remainder ? 1 : 0)
            return (
              <div
                key={index}
                style={{
                  padding: '11px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 11,
                  borderTop: '1px solid #FFF0F5',
                }}
              >
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    background: index === 0 ? '#F3AFC2' : '#FFF0F5',
                    color: index === 0 ? '#fff' : '#A95774',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  {index + 1}
                </div>
                <span style={{ flex: 1, color: '#6D5260', fontSize: 13, fontWeight: 600 }}>
                  {index === 0 ? '나' : `참여자 ${index + 1}`}
                </span>
                <span style={{ color: '#4B3440', fontSize: 14, fontWeight: 800 }}>
                  {formatWon(share)}
                </span>
              </div>
            )
          })}
        </section>

        {split.remainder > 0 && (
          <p
            style={{
              margin: '10px 4px 0',
              color: '#A48695',
              fontSize: 11,
              lineHeight: 1.5,
              fontWeight: 500,
            }}
          >
            나누어떨어지지 않는 {split.remainder}원은 앞 참여자부터 1원씩 더했어요.
          </p>
        )}
      </main>
    </div>
  )
}

function CounterButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: string
  label: string
  onClick: () => void
  disabled: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      style={{
        width: 34,
        height: 34,
        borderRadius: 10,
        border: 0,
        background: disabled ? '#F7F0F4' : '#fff',
        color: disabled ? '#D8BCC8' : '#D97A98',
        fontSize: 22,
        lineHeight: 1,
        fontWeight: 500,
        cursor: disabled ? 'default' : 'pointer',
      }}
    >
      {children}
    </button>
  )
}

const cardStyle = {
  padding: 18,
  borderRadius: 18,
  background: '#fff',
  border: '1px solid #FFF0F5',
  boxShadow: '0 3px 14px rgba(243,175,194,0.08)',
  marginBottom: 12,
}

const labelStyle = {
  display: 'block',
  marginBottom: 9,
  color: '#4B3440',
  fontSize: 14,
  fontWeight: 800,
}

const quickButtonStyle = {
  flex: 1,
  padding: '8px 4px',
  borderRadius: 9,
  border: '1px solid #F1D9E3',
  background: '#fff',
  color: '#A95774',
  fontSize: 11,
  fontWeight: 700,
  cursor: 'pointer',
  fontFamily: 'Noto Sans KR, sans-serif',
}
