import { useEffect, useRef, useState } from 'react'
import { useAsk } from './useAsk'
import DrawBoard from './DrawBoard'
import MotionPicker from '../MotionPicker'
import { asMotion, motionClass, type Motion } from '../../lib/motion'
import {
  motionsGet, motionSave, pagesGet, pageSave, shrinkImage, bgOf, emojiOf, bgmSave, fileToDataUrl,
  type RelayLine, type RelayMember, type PageData,
} from '../../lib/relay'

interface Props {
  code: string
  token: string
  me: number
  lines: RelayLine[]
  members: RelayMember[]
  leader: number | null
  bgmName: string | null
  onRefreshLines: () => Promise<void>
  onBack: () => void
}

interface Draft { img: string | null; font: number; dirty: boolean }

export default function PageDecorator({ code, token, me, lines, members, leader, bgmName, onRefreshLines, onBack }: Props) {
  const bgmRef = useRef<HTMLInputElement>(null)
  const [bgmBusy, setBgmBusy] = useState(false)
  const [bgmMsg, setBgmMsg] = useState('')
  const isLeader = leader !== null && leader === me
  async function pickBgm(f?: File) {
    if (!f) return
    if (!f.type.startsWith('audio/')) { setBgmMsg('음악 파일(mp3 등)을 골라 주세요.'); return }
    if (f.size > 5 * 1024 * 1024) { setBgmMsg('음악이 너무 커요. 5MB 이하로 골라 주세요.'); return }
    setBgmBusy(true); setBgmMsg('')
    try {
      await bgmSave(code, token, f.name.replace(/\.[^.]+$/, ''), await fileToDataUrl(f))
      await onRefreshLines()
      setBgmMsg('책 음악을 정했어요! 🎵')
    } catch (e) { setBgmMsg(e instanceof Error ? e.message : '잠시 후 다시 해 보세요') }
    finally { setBgmBusy(false); if (bgmRef.current) bgmRef.current.value = '' }
  }
  async function clearBgm() {
    setBgmBusy(true); setBgmMsg('')
    try { await bgmSave(code, token, null, null); await onRefreshLines(); setBgmMsg('책 음악을 뺐어요.') }
    catch (e) { setBgmMsg(e instanceof Error ? e.message : '잠시 후 다시 해 보세요') }
    finally { setBgmBusy(false) }
  }
  const story = lines.filter(l => !l.sys && l.w !== null)
  const [sel, setSel] = useState(() => Math.max(0, story.findIndex(l => l.w === me)))
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const sinceRef = useRef<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const { ask, box } = useAsk()
  // 움직임: 서버에 저장된 것(motions)과 아직 저장 안 한 것(moEdit)을 따로 둔다
  const [motions, setMotions] = useState<Record<number, Motion | null>>({})
  const [moEdit, setMoEdit] = useState<Record<number, Motion | null>>({})
  const [moReady, setMoReady] = useState(false)

  function applyPages(ps: PageData[]) {
    setDrafts(old => {
      const next = { ...old }
      for (const p of ps) {
        // 내가 아직 저장하지 않은 고침은 지키고, 나머지는 서버 내용으로 바꾼다
        if (!next[p.seq]?.dirty) next[p.seq] = { img: p.img, font: p.font, dirty: false }
      }
      return next
    })
  }

  // 움직임 기능이 서버에 아직 없으면 고르기 줄만 숨기고 나머지는 그대로 쓴다
  async function loadMotions() {
    try {
      const rows = await motionsGet(code, token)
      setMotions(Object.fromEntries(rows.map(x => [x.seq, asMotion(x.motion)])))
      setMoReady(true)
    } catch { /* 넘어감 */ }
  }

  async function loadPages() {
    const r = await pagesGet(code, token, sinceRef.current)
    sinceRef.current = r.now
    applyPages(r.pages)
    await loadMotions()
    return r.pages.length
  }

  useEffect(() => {
    setBusy(true)
    loadPages().catch(() => setMsg('쪽을 가져오지 못했어요. 🔄 새 쪽 확인을 눌러 봐요.')).finally(() => setBusy(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function refresh() {
    setBusy(true); setMsg('')
    try {
      await onRefreshLines()
      const n = await loadPages()
      setMsg(n ? `친구 쪽 ${n}개를 새로 가져왔어요.` : '아직 새로 꾸민 쪽이 없어요.')
    } catch { setMsg('잘 안 됐어요. 다시 눌러 볼까요?') }
    finally { setBusy(false) }
  }

  const cur = story[sel]
  const owner = cur ? members.find(m => m.seq === cur.w) : undefined
  const mine = !!cur && cur.w === me
  const d: Draft = (cur && drafts[cur.seq]) || { img: null, font: 22, dirty: false }

  const moDirty = !!cur && cur.seq in moEdit
  const mo: Motion | null = !cur ? null : moDirty ? moEdit[cur.seq] : motions[cur.seq] ?? null
  const dirty = d.dirty || moDirty

  function pickMotion(m: Motion | null) {
    if (!cur) return
    const seq = cur.seq
    setMoEdit(old => {
      const next = { ...old }
      if ((motions[seq] ?? null) === m) delete next[seq]
      else next[seq] = m
      return next
    })
    setMsg('')
  }

  function patch(p: Partial<Draft>) {
    if (!cur) return
    setDrafts(old => ({ ...old, [cur.seq]: { ...(old[cur.seq] ?? { img: null, font: 22 }), ...p, dirty: true } as Draft }))
  }

  async function onFile(f: File | undefined) {
    if (!f) return
    setBusy(true); setMsg('사진을 줄이는 중…')
    try { patch({ img: await shrinkImage(f) }); setMsg('사진을 넣었어요. 마음에 들면 💾 이 쪽 저장을 눌러요.') }
    catch (e) { setMsg(e instanceof Error ? e.message : '사진을 넣지 못했어요') }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = '' }
  }

  async function save() {
    if (!cur) return
    setBusy(true); setMsg('')
    try {
      const seq = cur.seq
      // 움직임만 바꿨을 때는 그림을 다시 보내지 않는다
      if (d.dirty) {
        await pageSave(code, token, seq, d.img, d.font)
        setDrafts(old => ({ ...old, [seq]: { ...d, dirty: false } }))
      }
      if (moDirty) {
        await motionSave(code, token, seq, mo)
        setMotions(old => ({ ...old, [seq]: mo }))
        setMoEdit(old => { const next = { ...old }; delete next[seq]; return next })
      }
      setMsg('저장했어요! 👍')
    } catch (e) { setMsg(e instanceof Error ? e.message : '저장하지 못했어요. 다시 눌러 봐요.') }
    finally { setBusy(false) }
  }

  function leave() {
    if (Object.keys(moEdit).length > 0 || Object.values(drafts).some(x => x.dirty)) { ask('저장하지 않은 쪽이 있어요. 그래도 나갈까요?', onBack); return }
    onBack()
  }

  function go(i: number) { setSel(i); setMsg('') }

  return (
    <div className="pd">
      <h2>
        🎨 내 쪽 꾸미기
        <button className="link" type="button" onClick={leave}>← 이야기로 돌아가기</button>
      </h2>
      {box}
      <p className="sub">내가 쓴 문장이 내 쪽이에요. ✏️ 표시가 있는 쪽에 그림을 넣어 봐요.</p>

      <div className="pd-bgm">
        <b>🎵 책 음악</b>{' '}
        {bgmName ? <span>지금: {bgmName}</span> : <span>아직 정하지 않았어요</span>}
        {isLeader ? (
          <>
            <button className="btn ghost sm" type="button" disabled={bgmBusy} onClick={() => bgmRef.current?.click()}>{bgmBusy ? '올리는 중…' : '🎵 책 음악 고르기'}</button>
            {bgmName && <button className="btn ghost sm" type="button" disabled={bgmBusy} onClick={() => void clearBgm()}>음악 빼기</button>}
            <input ref={bgmRef} type="file" accept="audio/*" hidden onChange={e => void pickBgm(e.target.files?.[0])} />
            <div className="pd-note">👑 나는 방 대표예요! 우리 책에 깔릴 음악을 골라요. 저작권이 없는 음악만 써요. (5MB 이하)</div>
          </>
        ) : (
          <div className="pd-note">음악은 방 대표{leader !== null ? ` (${members.find(m => m.seq === leader)?.nickname ?? ''})` : ''} 친구만 고를 수 있어요.</div>
        )}
        {bgmMsg && <div className="pd-note" role="status">{bgmMsg}</div>}
      </div>

      {story.length === 0 ? (
        <div className="empty">아직 쓴 이야기가 없어요. 이야기가 쓰이면 쪽이 생겨요.</div>
      ) : (
        <>
          <div className="pd-tabs" role="tablist">
            {story.map((l, i) => {
              const m = members.find(x => x.seq === l.w)
              const done = !!drafts[l.seq]?.img
              return (
                <button key={l.seq} role="tab" aria-selected={i === sel} type="button"
                  className={`${i === sel ? 'on' : ''}${l.w === me ? ' mine' : ''}`} onClick={() => go(i)}>
                  {m ? emojiOf(m.emoji) : ''} {i + 1}쪽{l.w === me ? ' ✏️' : ''}{done ? ' ✔' : ''}
                </button>
              )
            })}
          </div>

          <div className="pd-page">
            <div className="art">
              {d.img ? <img src={d.img} alt={`${sel + 1}쪽 그림`} className={motionClass(mo)} />
                : <div className="none">{mine ? <>📷 여기에 그림을<br />넣어 주세요</> : '아직 그림이 없어요'}</div>}
            </div>
            <div className="tx" style={{ fontSize: d.font }}>{cur?.t}</div>
          </div>
          <p className="pd-who">
            {owner && <i style={{ background: bgOf(owner.emoji) }}>{emojiOf(owner.emoji)}</i>}
            {owner?.nickname}{mine ? ' (나)' : ''} 가 쓴 문장 · {mine ? '내가 꾸밀 수 있어요' : '친구 쪽이라 구경만 해요'}
          </p>

          {mine && (
            <>
              {moReady && d.img && (
                <>
                  <div className="pd-note">✨ 그림이 어떻게 움직일까요?</div>
                  <MotionPicker value={mo} onChange={pickMotion} />
                </>
              )}
              <div className="pd-tools">
                <button className="btn" type="button" disabled={busy} onClick={() => fileRef.current?.click()}>📷 종이 그림 사진 올리기</button>
                <button className="btn ghost" type="button" disabled={busy} onClick={() => setDrawing(true)}>🖍️ 화면에서 그리기</button>
                <div className="pd-step" aria-label="글자 크기">
                  <button type="button" aria-label="글자 작게" onClick={() => patch({ font: Math.max(12, d.font - 2) })}>A−</button>
                  <span>글자 크기 {d.font}</span>
                  <button type="button" aria-label="글자 크게" onClick={() => patch({ font: Math.min(60, d.font + 2) })}>A+</button>
                </div>
                {d.img && <button className="btn ghost sm" type="button" onClick={() => { patch({ img: null }); pickMotion(null) }}>그림 지우기</button>}
                <button className="btn red save" type="button" disabled={busy || !dirty} onClick={() => void save()}>
                  {busy ? '잠깐만요…' : dirty ? '💾 이 쪽 저장' : '✔ 저장됨'}
                </button>
              </div>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => void onFile(e.target.files?.[0])} />
              <div className="pd-note">📌 사진에는 <b>얼굴·이름·학교 이름</b>이 나오지 않게 찍어요.</div>
            </>
          )}

          <div className="chk" style={{ marginTop: 12 }}>
            <button className="cbtn" type="button" disabled={busy} onClick={() => void refresh()}>🔄 새 쪽 확인</button>
            <div className="cmsg" role="status">{msg || '친구가 꾸민 쪽이 있는지 눌러서 확인해요.'}</div>
          </div>
        </>
      )}

      {drawing && (
        <DrawBoard
          onCancel={() => setDrawing(false)}
          onDone={async c => {
            try { patch({ img: await shrinkImage(c) }); setMsg('그림을 넣었어요. 💾 이 쪽 저장을 눌러요.') }
            catch (e) { setMsg(e instanceof Error ? e.message : '그림을 넣지 못했어요') }
            setDrawing(false)
          }}
        />
      )}
    </div>
  )
}
