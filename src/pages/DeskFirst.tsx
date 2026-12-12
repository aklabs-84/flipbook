import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DESK_GENRES } from '../lib/desk'
import { Link } from 'react-router-dom'
import { QUESTIONS, buildSheet, isDone, loadAnswers } from '../data/interview'
import { fetchClassTopic, loadMembership } from '../lib/writerClass'

const MAX_FIRST = 200
const MAX_OWN = 5000
const ZOOM_LABEL = ['아주 작게', '작게', '보통', '크게', '더 크게', '가장 크게']
const CELLS_PC = [40, 48, 56, 68, 80, 96]
const CELLS_MO = [24, 28, 32, 40, 48, 56]

interface Hint { index: number; len: number; wrong: string; right: string }

const getNum = (k: string, d: number) => { try { const v = Number(localStorage.getItem(k)); return Number.isFinite(v) && localStorage.getItem(k) !== null ? v : d } catch { return d } }
const setNum = (k: string, v: number) => { try { localStorage.setItem(k, String(v)) } catch { /* 무시 */ } }

interface Cell { ch: string; kind: '' | 'f' | 'o'; cur?: boolean }

// 글을 원고지 칸에 한 글자씩 나눠 담는다 (줄 맨 앞 띄어쓰기는 건너뛰고, 줄바꿈은 그 줄 끝까지 비운다)
function layout(first: string, own: string, cols: number, caret: number, minRows: number): Cell[] {
  const arr: Cell[] = []
  for (const ch of Array.from(first)) arr.push({ ch, kind: 'f' })
  const chars = Array.from(own)
  let utf = 0 // own 안에서 caret(UTF-16 위치)에 해당하는 글자 번호를 찾기
  let caretIdx = chars.length
  { let u = 0; for (let i = 0; i < chars.length; i++) { if (u >= caret) { caretIdx = i; break } u += chars[i].length } utf = u }
  void utf
  let cursorAt = -1
  for (let i = 0; i <= chars.length; i++) {
    if (i === caretIdx) cursorAt = arr.length
    if (i === chars.length) break
    const ch = chars[i]
    if (ch === '\n') { while (arr.length % cols !== 0) arr.push({ ch: '', kind: '' }); continue }
    if (ch === ' ' && arr.length % cols === 0) continue
    arr.push({ ch, kind: 'o' })
  }
  if (cursorAt < 0) cursorAt = arr.length
  const total = Math.max(minRows * cols, Math.ceil((Math.max(arr.length, cursorAt) + 1) / cols) * cols)
  while (arr.length < total) arr.push({ ch: '', kind: '' })
  if (arr[cursorAt]) arr[cursorAt] = { ...arr[cursorAt], cur: true }
  return arr
}

// "첫 문장 이어 쓰기": 왼쪽 메뉴(4단계) + 오른쪽 원고지에 바로 쓰기
export default function DeskFirst({
  first, own, title, genre, topic, busy, done, nickname, note, hints,
  onHint, onFirst, onClear, onOwn, onTitle, onGenre, onTopic, onDraft, onSave, onNew,
}: {
  first: string; own: string; title: string; genre: string; topic: string; busy: boolean; done: boolean
  nickname: string; note: ReactNode; hints: Hint[]
  onHint: (h: Hint) => void; onFirst: (f: string) => void; onClear: () => void; onOwn: (v: string) => void
  onTitle: (v: string) => void; onGenre: (g: string) => void; onTopic: (t: string) => void
  onDraft: () => void; onSave: () => void; onNew: () => void
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(() => (first ? 3 : 1))
  const [pasted, setPasted] = useState('')
  // 이야기 교실(AI 작가 반)에 들어가 있으면 선생님이 정한 오늘의 글감을 한 번만 가져온다
  const [classTopic, setClassTopic] = useState<string | null>(null)
  useEffect(() => {
    const m = loadMembership()
    if (!m) return
    let alive = true
    fetchClassTopic(m).then(t => { if (alive) setClassTopic(t) })
    return () => { alive = false }
  }, [])
  const [copied, setCopied] = useState('')
  const [folded, setFolded] = useState(() => getNum('desk.fold', 0) === 1)
  const [zoom, setZoom] = useState(() => Math.min(5, Math.max(0, getNum('desk.zoom', 2))))
  const [caret, setCaret] = useState(own.length)
  const [width, setWidth] = useState(600)
  const paneRef = useRef<HTMLDivElement>(null)
  const taRef = useRef<HTMLTextAreaElement>(null)

  // 원고지 칸 수 = 오른쪽 칸 너비 ÷ 칸 크기
  useEffect(() => {
    const el = paneRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el); setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const mobile = width < 560
  const cell = (mobile ? CELLS_MO : CELLS_PC)[zoom]
  const cols = Math.min(40, Math.max(mobile ? 5 : 6, Math.floor(width / cell)))
  const cells = useMemo(() => layout(first, own, cols, caret, mobile ? 7 : 8), [first, own, cols, caret, mobile])

  const changeZoom = (d: number) => { const z = Math.min(5, Math.max(0, zoom + d)); setZoom(z); setNum('desk.zoom', z) }
  const toggleFold = () => { setFolded(f => { setNum('desk.fold', f ? 0 : 1); return !f }) }

  const copyText = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); window.setTimeout(() => setCopied(''), 2500) } catch { setCopied('') }
  }
  const askText = `${genre}로 쓸 이야기의 첫 문장을 딱 한 문장만 써 줘.${topic.trim() ? ` 글감은 "${topic.trim()}"이야.` : ''} 초등학생이 이어서 쓸 수 있게, 뒷이야기는 쓰지 말고 첫 문장만 줘.`
  // 작가 설정서 인터뷰 답안(이 기기에 저장됨)이 있으면 "내 말투로" 부탁하는 글을 따로 만든다
  const answered = useMemo(() => {
    const a = loadAnswers(); const qs = QUESTIONS.filter(q => q.t !== 'ai')
    return { a, done: qs.filter(q => isDone(q, a)).length, total: qs.length }
  }, [])
  const hasSheet = answered.done >= 5
  const sheetAskText = `나는 중학생이고, 아래는 내가 글쓰기 설문에 답한 내용이야. 이 답안을 읽고 내 말투와 취향을 파악해서, ${askText}\n\n--- 내 답안 ---\n${buildSheet(answered.a)}`
  const hintText = `내가 쓰고 있는 이야기의 첫 문장은 "${first}"이야. 이야기를 대신 써 주지 말고, 다음에 무슨 일이 일어날지 떠올릴 수 있게 질문만 3개 해 줘.`

  const start = () => {
    const f = pasted.trim().replace(/\s+/g, ' ').slice(0, MAX_FIRST)
    if (f) { onFirst(f); setPasted(''); setStep(3) }
  }
  const sync = () => { const t = taRef.current; if (t) setCaret(t.selectionStart ?? t.value.length) }

  const labels = ['글감 고르기', '첫 문장 받기', '이어 쓰기', '제목 붙여 저장']
  const gridStyle = { ['--c' as string]: cols } as React.CSSProperties

  return (
    <div className={`e2${folded ? ' fold' : ''}`}>
      <aside className="e2side" aria-hidden={folded ? true : undefined}>
        <div className="e2in">
          <ol className="e2steps" aria-label="이어 쓰는 순서">
            {labels.map((l, i) => {
              const n = (i + 1) as 1 | 2 | 3 | 4
              const ok = n === 1 ? !!genre : n === 2 ? !!first : n === 3 ? !!own.trim() : done
              return (
                <li key={l} className={step === n ? 'now' : ok ? 'done' : ''}>
                  <button type="button" disabled={n >= 3 && !first} aria-current={step === n ? 'step' : undefined} onClick={() => setStep(n)}>
                    <i aria-hidden="true">{ok && step !== n ? '✓' : n}</i><span>{l}</span>
                  </button>
                </li>
              )
            })}
          </ol>

          {step === 1 && (
            <section>
              <h2>어떤 글을 쓸까요?</h2>
              <p className="e2p">종류를 고르고, 쓰고 싶은 글감이 있으면 적어요. 없어도 괜찮아요.</p>
              <div className="e2chips" role="group" aria-label="글 종류">
                {DESK_GENRES.map(g => (
                  <button key={g} type="button" aria-pressed={genre === g} onClick={() => onGenre(g)}>{g}</button>
                ))}
              </div>
              {classTopic && (
                <div className="e2teach">
                  <b>선생님이 정한 오늘의 글감</b>
                  <p>{classTopic}</p>
                  <button type="button" onClick={() => onTopic(classTopic.slice(0, 60))} disabled={topic === classTopic.slice(0, 60)}>{topic === classTopic.slice(0, 60) ? '이 글감으로 쓰는 중' : '이 글감으로 쓰기'}</button>
                </div>
              )}
              <label className="e2lab" htmlFor="e2topic">글감 (안 써도 돼요)</label>
              <input id="e2topic" className="e2in1" value={topic} maxLength={60} placeholder="예: 점심시간 피구" onChange={e => onTopic(e.target.value)} />
              <div className="e2nav"><span /><button className="btn big" type="button" onClick={() => setStep(2)}>다음 →</button></div>
            </section>
          )}

          {step === 2 && (
            <section>
              <h2>AI에게 첫 문장을 받아 와요</h2>
              {first ? (
                <>
                  <p className="e2p">받아 온 첫 문장이에요. 오른쪽 원고지에 빨간 글씨로 들어갔어요.</p>
                  <p className="e2first">{first}</p>
                  {!own.trim() && <button className="btn sub" type="button" onClick={onClear}>첫 문장 바꾸기</button>}
                </>
              ) : (
                <>
                  {hasSheet ? (
                    <div className="e2sheet2">
                      <b>내 작가 설정서로 부탁하기</b>
                      <p>인터뷰에서 쓴 내 답안이 들어 있어서, AI가 내 말투로 첫 문장을 써 줘요. 인터뷰로 만든 "내 AI 작가"가 있으면 그 AI에게 아래 짧은 말만 해도 돼요.</p>
                      <button className="btn big" type="button" onClick={() => void copyText('sheet', sheetAskText)}>{copied === 'sheet' ? '복사했어요 ✓' : '내 답안 + 부탁 글 복사하기'}</button>
                    </div>
                  ) : (
                    <div className="e2sheet2">
                      <b>내 말투로 받고 싶나요?</b>
                      <p>작가 설정서 인터뷰를 하면 AI가 내 말투와 취향에 맞는 첫 문장을 써 줘요. 안 해도 괜찮아요.</p>
                      <Link className="btn sub" to="/writer">인터뷰 하러 가기</Link>
                    </div>
                  )}
                  <p className="e2p">{hasSheet ? '아니면 짧게, 쓰고 있는 AI에 아래 말만 붙여 넣어요.' : '쓰고 있는 AI(Gemini 등)에 아래 말을 붙여 넣어요.'}</p>
                  <p className="e2ask">{askText}</p>
                  <button className="btn sub" type="button" onClick={() => void copyText('ask', askText)}>{copied === 'ask' ? '복사했어요 ✓' : '부탁할 말 복사하기'}</button>
                  <label className="e2lab" htmlFor="e2paste">AI가 준 첫 문장을 붙여넣어요</label>
                  <textarea id="e2paste" className="e2in1" rows={3} value={pasted} maxLength={MAX_FIRST} onChange={e => setPasted(e.target.value)} />
                  <button className="btn big" type="button" disabled={!pasted.trim()} onClick={start}>이 문장으로 이어 쓰기 →</button>
                </>
              )}
              <div className="e2nav">
                <button className="btn sub" type="button" onClick={() => setStep(1)}>← 이전</button>
                {first && <button className="btn big" type="button" onClick={() => setStep(3)}>다음 →</button>}
              </div>
            </section>
          )}

          {step === 3 && (
            <section>
              <h2>오른쪽 원고지에 이어 써요</h2>
              <p className="e2p">원고지 칸을 눌러 바로 쓰면 돼요. 3~5문장이면 충분해요.</p>
              <p className="e2count" role="status">쓴 글자 <b>{own.replace(/\s/g, '').length}자</b></p>
              <p className="e2p">막히면 AI에게 "다음이 궁금해지는 질문"만 받아 보세요. 이야기는 내가 써요.</p>
              <button className="btn sub" type="button" disabled={!first} onClick={() => void copyText('hint', hintText)}>{copied === 'hint' ? '복사했어요 ✓' : '힌트 질문 받기 (말 복사)'}</button>
              {hints.length > 0 && (
                <ul className="e2hints">
                  {hints.map(h => (
                    <li key={h.index + h.wrong}>
                      <span><s>{h.wrong}</s> → <b>{h.right}</b></span>
                      <button type="button" className="btn sub" onClick={() => onHint(h)}>고치기</button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="e2nav">
                <button className="btn sub" type="button" onClick={() => setStep(2)}>← 이전</button>
                <button className="btn big" type="button" disabled={!own.trim()} onClick={() => setStep(4)}>다 썼어요 →</button>
              </div>
            </section>
          )}

          {step === 4 && (
            <section>
              <h2>제목을 붙여 저장해요</h2>
              <label className="e2lab" htmlFor="e2title">제목 (안 써도 돼요)</label>
              <input id="e2title" className="e2in1" value={title} maxLength={60} onChange={e => onTitle(e.target.value)} />
              <div className="e2save">
                <button className="btn big" type="button" disabled={busy || !own.trim()} onClick={onSave}>{busy ? '저장 중…' : '서재에 저장하기 →'}</button>
                <button className="btn sub" type="button" disabled={busy} onClick={onDraft}>임시 저장</button>
                <button className="btn sub" type="button" onClick={onNew}>새 글 쓰기</button>
              </div>
              <div className="e2nav"><button className="btn sub" type="button" onClick={() => setStep(3)}>← 이전</button><span /></div>
            </section>
          )}
          {note}
          <p className="e2priv">실명·학교·연락처는 쓰지 않아요</p>
        </div>
      </aside>

      <div className="e2main">
        <div className="e2tool">
          <button type="button" className="btn sub" onClick={toggleFold} aria-expanded={!folded}>{folded ? '▶ 메뉴 펼치기' : '◀ 메뉴 접기'}</button>
          <span className="e2zoom" role="group" aria-label="원고지 칸 크기">
            <button type="button" className="btn sub" aria-label="칸 작게" disabled={zoom === 0} onClick={() => changeZoom(-1)}>−</button>
            <span>칸 크기 · {ZOOM_LABEL[zoom]}</span>
            <button type="button" className="btn sub" aria-label="칸 크게" disabled={zoom === 5} onClick={() => changeZoom(1)}>+</button>
          </span>
        </div>
        <div className="e2sheet" ref={paneRef}>
          <div className="e2head"><b>{title.trim() || (topic.trim() ? topic.trim() : '제목 없는 이야기')}</b><span>{genre} · 글 {nickname || '나'}</span></div>
          <div className="wj" style={gridStyle}>
            {cells.map((c, i) => (
              <span key={i} className={`wc${c.kind === 'f' ? ' wf' : ''}${c.cur ? ' cur' : ''}`}>{c.ch}</span>
            ))}
            <textarea
              ref={taRef} className="wjin" value={own} maxLength={MAX_OWN}
              aria-label="원고지에 이어 쓰기" disabled={!first}
              onChange={e => { onOwn(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length) }}
              onKeyUp={sync} onClick={sync} onSelect={sync}
              onFocus={() => { if (step < 3) setStep(3) }}
            />
          </div>
          {!first && <p className="e2empty">먼저 왼쪽에서 첫 문장을 받아 오면 여기에 나타나요.</p>}
          {done && <div className="e2stamp" aria-hidden="true">참 잘했어요</div>}
        </div>
      </div>
    </div>
  )
}
