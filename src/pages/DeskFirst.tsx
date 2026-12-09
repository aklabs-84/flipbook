import { useState, type ReactNode } from 'react'
import { sentences } from './Desk'

const ASK = '초등학생이 이어 쓸 수 있는 이야기의 첫 문장을 딱 한 문장만 써 줘.'
const MAX_FIRST = 200

interface Hint { index: number; len: number; wrong: string; right: string }

// "첫 문장 이어 쓰기": ① AI에게 첫 문장 받아 붙여넣기 → ② 3~5문장 이어 쓰기 → ③ 서재에 저장
export default function DeskFirst({ first, own, title, busy, note, hints, onHint, onFirst, onClear, onOwn, onTitle, onDraft, onSave, onNew }: {
  first: string; own: string; title: string; busy: boolean; note: ReactNode; hints: Hint[]
  onHint: (h: Hint) => void; onFirst: (f: string) => void; onClear: () => void; onOwn: (v: string) => void
  onTitle: (v: string) => void; onDraft: () => void; onSave: () => void; onNew: () => void
}) {
  const [pasted, setPasted] = useState('')
  const [copied, setCopied] = useState(false)
  const count = sentences(own).length
  const step = !first ? 1 : count < 3 ? 2 : 3

  const copy = async () => {
    try { await navigator.clipboard.writeText(ASK); setCopied(true) } catch { setCopied(false) }
  }
  const start = () => {
    const f = pasted.trim().replace(/\s+/g, ' ').slice(0, MAX_FIRST)
    if (f) { onFirst(f); setPasted('') }
  }

  return (
    <article className="ms solo">
      <ol className="fsteps" aria-label="이어 쓰는 순서">
        {['첫 문장 받기', '이어 쓰기', '저장하기'].map((l, i) => (
          <li key={l} className={step === i + 1 ? 'now' : step > i + 1 ? 'done' : ''} aria-current={step === i + 1 ? 'step' : undefined}>
            <i aria-hidden="true">{step > i + 1 ? '✓' : i + 1}</i>{l}
          </li>
        ))}
      </ol>
      {!first ? (
        <>
          <h2>AI에게 첫 문장을 받아 와요</h2>
          <p className="guide">쓰고 있는 AI에게 아래처럼 부탁해요.</p>
          <p className="askline">{ASK}</p>
          <button className="btn sub" type="button" onClick={() => void copy()}>{copied ? '복사했어요 ✓' : '부탁할 말 복사하기'}</button>
          <label className="paste" htmlFor="dk-first">AI가 준 첫 문장을 붙여넣어요</label>
          <textarea id="dk-first" className="fin" rows={3} value={pasted} maxLength={MAX_FIRST} onChange={e => setPasted(e.target.value)} />
          <button className="btn big" type="button" disabled={!pasted.trim()} onClick={start}>이 문장으로 이어 쓰기 →</button>
        </>
      ) : (
        <>
          <p className="firstline">{first}</p>
          {!own.trim() && <button className="btn sub" type="button" onClick={onClear}>첫 문장 바꾸기</button>}
          <textarea className="body" value={own} maxLength={5000} aria-label="이어지는 문장" placeholder="이어서 3~5문장을 써 보세요…" onChange={e => onOwn(e.target.value)} />
          <p className="count" role="status">
            내가 쓴 문장 <b>{count}개</b>
            {count < 3 ? ` · ${3 - count}개만 더 쓰면 좋아요` : count <= 5 ? ' · 좋아요, 이제 저장해요' : ' · 이야기가 길어졌네요!'}
          </p>
          {hints.length > 0 && (
            <div className="spell">
              <ul>
                {hints.map(h => (
                  <li key={h.index + h.wrong}>
                    <span><s>{h.wrong}</s> → <b>{h.right}</b></span>
                    <button type="button" className="btn sub" onClick={() => onHint(h)}>고치기</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <label className="paste" htmlFor="dk-ftitle">제목 (안 써도 돼요)</label>
          <input id="dk-ftitle" className="fin" value={title} maxLength={60} onChange={e => onTitle(e.target.value)} />
        </>
      )}
      {note}
      {first && (
        <div className="ft">
          <span className="acts">
            <button className="btn sub" type="button" onClick={onNew}>새 글 쓰기</button>
            <button className="btn sub" type="button" disabled={busy} onClick={onDraft}>임시 저장</button>
          </span>
          <button className="btn big" type="button" disabled={busy || !own.trim()} onClick={onSave}>{busy ? '저장 중…' : '서재에 저장 →'}</button>
        </div>
      )}
      <p className="privacy">실명·학교·연락처는 쓰지 않아요</p>
    </article>
  )
}
