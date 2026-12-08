import { useEffect, useState, type ReactNode } from 'react'

export interface Choice { label: string; fn: () => void; ghost?: boolean }

// window.confirm 이 막힌 화면(앱 안 브라우저 등)에서도 되도록 지금 보는 화면 한가운데에 팝업으로 묻는다
// ask: 네/아니요, choose: 고르기 버튼 여러 개 (+ 취소)
export function useAsk(): {
  ask: (msg: string, onYes: () => void) => void
  choose: (msg: string, choices: Choice[]) => void
  box: ReactNode
} {
  const [q, setQ] = useState<{ msg: string; choices: Choice[] } | null>(null)
  useEffect(() => {
    if (!q) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setQ(null) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [q])
  const box = q ? (
    <div className="ask-pop">
      <div className="card" role="alertdialog" aria-modal="true" aria-label={q.msg}>
        <p>{q.msg}</p>
        <div className="row">
          {q.choices.map((c, i) => (
            // 처음 초점은 마지막(취소·아니요)에: 엔터를 잘못 눌러도 지워지지 않게
            <button key={c.label} autoFocus={i === q.choices.length - 1} className={c.ghost ? 'btn ghost' : 'btn'} type="button"
              onClick={() => { setQ(null); c.fn() }}>{c.label}</button>
          ))}
        </div>
      </div>
    </div>
  ) : null
  return {
    ask: (msg, yes) => setQ({ msg, choices: [{ label: '네, 할게요', fn: yes }, { label: '아니요', fn: () => {}, ghost: true }] }),
    choose: (msg, choices) => setQ({ msg, choices: [...choices, { label: '취소', fn: () => {}, ghost: true }] }),
    box,
  }
}
