import { useState } from 'react'
import { MOTIONS, type Motion } from '../lib/motion'

// 움직임 고르기 줄: 없음 · 흔들흔들 · 둥실둥실 · 콩콩 · 반짝
export default function MotionPicker({ value, onChange, className = '' }: {
  value: Motion | null
  onChange: (m: Motion | null) => void
  className?: string
}) {
  const items: { id: Motion | null; label: string }[] = [{ id: null, label: '없음' }, ...MOTIONS]
  return (
    <div className={`mo-pick ${className}`} role="group" aria-label="그림 움직임">
      {items.map(it => (
        <button key={it.id ?? 'none'} type="button" aria-pressed={value === it.id}
          className={value === it.id ? 'on' : ''} onClick={() => onChange(it.id)}>
          {it.label}
        </button>
      ))}
    </div>
  )
}

// 플립북 편집 화면용: [✨ 움직임] 버튼을 누르면 고르기 줄이 펼쳐진다 (책장이 넘어가지 않게 누름을 여기서 멈춤)
export function MotionButton({ value, onChange }: { value: Motion | null; onChange: (m: Motion | null) => void }) {
  const [open, setOpen] = useState(false)
  const now = MOTIONS.find(m => m.id === value)
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <div className="mo-drop" onClick={stop} onMouseDown={stop} onTouchStart={stop} onPointerDown={stop}>
      <button type="button" className="mo-open" aria-expanded={open} onClick={() => setOpen(!open)}>
        ✨ {now ? now.label : '움직임'}
      </button>
      {open && <MotionPicker value={value} onChange={m => { onChange(m); setOpen(false) }} className="mo-panel" />}
    </div>
  )
}
