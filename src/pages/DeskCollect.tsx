import { useCallback, useEffect, useMemo, useState } from 'react'
import { deskList, deskDelete, type DeskPieceItem, type DeskSession } from '../lib/desk'
import DeskSubmit from './DeskSubmit'

const fmtDate = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}월 ${d.getDate()}일` }

// 내가 쓴 글을 한 줄씩 모아 보고 고치거나 지우는 목록 (AI 작가 책장에는 저절로 담긴다)
export default function DeskCollect({ session, onEdit }: { session: DeskSession; onEdit: (id: string) => void }) {
  const [items, setItems] = useState<DeskPieceItem[] | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    try { setItems(await deskList(session.key)); setErr('') }
    catch (e) { setErr(e instanceof Error ? e.message : '글 목록을 불러오지 못했어요') }
  }, [session.key])
  useEffect(() => { void load() }, [load])

  const rows = useMemo(() => [...(items ?? [])].sort((a, b) => b.updated_at.localeCompare(a.updated_at)), [items])

  const remove = async (i: DeskPieceItem) => {
    if (!window.confirm(`'${i.title || '(제목 없음)'}' 글을 지울까요? 지우면 되돌릴 수 없어요.`)) return
    setBusy(true)
    try {
      await deskDelete(session.key, i.id)
      setMsg('')
      await load()
    } catch (e) { setMsg(e instanceof Error ? e.message : '지우지 못했어요') }
    finally { setBusy(false) }
  }
  if (err) return <div className="collect"><h2>전체 글</h2><p role="alert" style={{ color: 'var(--red)' }}>{err}</p></div>
  if (!items) return <div className="collect"><h2>전체 글</h2><p style={{ color: 'var(--mute)' }}>글을 불러오는 중…</p></div>

  return (
    <div className="collect">
      <div className="chead">
        <div>
          <h2>내가 쓴 글 {rows.length}편</h2>
          <p className="cdesc">쓴 글을 보고, 고치고, 지울 수 있어요.</p>
        </div>
      </div>
      {msg && <p role="alert" className="cmsg" style={{ color: 'var(--red)' }}>{msg}</p>}
      {rows.length === 0 && <p className="empty">아직 쓴 글이 없어요. '쓰는 중'에서 먼저 써 볼까요?</p>}
      <ul className="clist">
        {rows.map(i => (
          <li key={i.id}>
            <span className="tt">
              <b>{i.title || '(제목 없음)'}</b>
              <small>{i.genre || '글'} · {i.len}자 · {fmtDate(i.updated_at)}{i.status === 'draft' && ' · 쓰다 만 글'}</small>
            </span>
            <button className="btn sub" type="button" disabled={busy} onClick={() => onEdit(i.id)}>{i.status === 'draft' ? '이어 쓰기' : '고치기'}</button>
            <DeskSubmit session={session} id={i.id} disabled={busy} />
            <button className="btn sub del" type="button" disabled={busy} onClick={() => void remove(i)}>🗑 지우기</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
