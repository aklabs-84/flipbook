import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAsk } from './useAsk'

const COLORS = ['#4A3228', '#E8553E', '#F7C844', '#66A844', '#2E7DBF', '#8A6BBE', '#FFFFFF']
// 크게 펼쳐도 흐려지지 않게 도화지를 넉넉히 잡는다 (저장할 때는 shrinkImage 가 줄인다)
const W = 900, H = 1200
const UNDO_MAX = 10

type Point = { x: number; y: number }

// 화면을 꽉 채우는 그림판
export default function DrawBoard({ onCancel, onDone }: { onCancel: () => void; onDone: (c: HTMLCanvasElement) => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [color, setColor] = useState(COLORS[0])
  const [size, setSize] = useState(6)
  const [erase, setErase] = useState(false)
  const last = useRef<Point | null>(null)
  const pen = useRef<number | null>(null)
  const hist = useRef<ImageData[]>([])
  const { ask, box } = useAsk()

  useEffect(() => {
    const c = cv.current
    const g = c?.getContext('2d')
    if (c && g) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height) }
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = before }
  }, [])

  function remember() {
    const c = cv.current!
    hist.current.push(c.getContext('2d')!.getImageData(0, 0, c.width, c.height))
    if (hist.current.length > UNDO_MAX) hist.current.shift()
  }
  function pos(e: React.PointerEvent): Point {
    const c = cv.current!
    const r = c.getBoundingClientRect()
    return {
      x: (e.clientX - r.left - c.clientLeft) * (c.width / c.clientWidth),
      y: (e.clientY - r.top - c.clientTop) * (c.height / c.clientHeight),
    }
  }
  function stroke(a: Point, b: Point) {
    const g = cv.current!.getContext('2d')!
    g.strokeStyle = erase ? '#fff' : color
    g.lineWidth = size * (erase ? 6 : 2)
    g.lineCap = 'round'; g.lineJoin = 'round'
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
  }
  function down(e: React.PointerEvent) {
    if (pen.current !== null) return // 손바닥 같은 두 번째 터치는 무시
    pen.current = e.pointerId
    remember()
    cv.current!.setPointerCapture(e.pointerId)
    last.current = pos(e)
    stroke(last.current, last.current)
  }
  function move(e: React.PointerEvent) {
    if (e.pointerId !== pen.current || !last.current) return
    const p = pos(e)
    stroke(last.current, p)
    last.current = p
  }
  function up(e: React.PointerEvent) {
    if (e.pointerId !== pen.current) return
    pen.current = null; last.current = null
  }
  function undo() {
    const h = hist.current.pop()
    if (h) cv.current!.getContext('2d')!.putImageData(h, 0, 0)
  }
  function clear() {
    remember()
    const c = cv.current!, g = c.getContext('2d')!
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  }
  function cancel() {
    if (hist.current.length === 0) { onCancel(); return }
    ask('그린 그림이 사라져요. 정말 그만둘까요?', onCancel)
  }

  return createPortal(
    <div className="tg pd-draw" role="dialog" aria-modal="true" aria-label="그리기">
      <button className="btn ghost cancel" type="button" onClick={cancel}>취소</button>
      <button className="btn done" type="button" onClick={() => onDone(cv.current!)}>✔ 그림 넣기</button>
      <div className="stage">
        <canvas ref={cv} width={W} height={H}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>
      <div className="tools">
        <div className="pd-colors">
          {COLORS.map(c => (
            <button key={c} type="button" aria-label={`색 ${c}`} className={!erase && color === c ? 'on' : ''}
              style={{ background: c }} onClick={() => { setColor(c); setErase(false) }} />
          ))}
        </div>
        <label className="thick">굵기 <input type="range" min={2} max={20} value={size} onChange={e => setSize(Number(e.target.value))} /></label>
        <div className="pd-colors">
          <button type="button" className={`er${erase ? ' on' : ''}`} aria-pressed={erase} onClick={() => setErase(!erase)}>🧽 지우개</button>
          <button type="button" className="er" onClick={undo}>↩ 되돌리기</button>
          <button type="button" className="er" onClick={clear}>전체 지우기</button>
        </div>
      </div>
      {box && <div className="ask">{box}</div>}
    </div>,
    document.body,
  )
}
