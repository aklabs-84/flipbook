import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/writer.css'
import { useWriterStore } from '../store/writerStore'
import { useAuthStore } from '../store/authStore'
import Character, { CHAR_VIEWBOX } from '../components/writer/Character'
import LookEditor from '../components/writer/LookEditor'
import Interview from '../components/writer/Interview'
import { QUESTIONS, clearAnswers, isDone, loadAnswers } from '../data/interview'
import { DEFAULT_LOOK, SAMPLES, normalizeLook } from '../data/charParts'
import { EVENT_MOOD, getTemper, moodLine } from '../lib/writerLook'
import { GENRES, getGenre } from '../data/genres'
import { STAMP_LABEL, xpForNext } from '../lib/writerPrompt'
import { loadDeskDraft, saveDeskDraft, DESK_COLORS, DESK_GENRES } from '../lib/desk'
import { sendToBook } from '../lib/writerBook'
import { syncDeskLibrary } from '../lib/deskLibrary'
import { buildExportText, downloadText, exportSources, privacyProblems } from '../lib/writerLibrary'
import { joinClass, leaveClass, loadMembership, sendReport, useClassSync, type ClassMembership } from '../lib/writerClass'
import type { Look, Mood, LibraryItem } from '../types/writer'

type View = 'quest' | 'dex' | 'desk' | 'writer'
const LV_NAMES = ['견습 작가', '신인 작가', '인기 작가', '베스트셀러 작가']
const SPLIT_KEY = 'ai-writer-split'
const SPLIT_MIN = 0.3
const SPLIT_MAX = 0.7
const SPLIT_DEFAULT = 0.6
const SPLIT_GAP = 40

export default function Writer() {
    const writer = useWriterStore((s) => s.writer)
    if (!writer) return <CreateWriter />
    return <Room />
}

/* ───────── 작가 만들기 ───────── */
type Step = 'kind' | 'gender' | 'sample' | 'detail'

function CreateWriter() {
    const createWriter = useWriterStore((s) => s.createWriter)
    const [step, setStep] = useState<Step>('kind')
    const [kind, setKind] = useState<'person' | 'tool'>('person')
    const [gender, setGender] = useState<'girl' | 'boy'>('girl')
    const [name, setName] = useState('')
    const [persona, setPersona] = useState({ personality: '', tone: '', likes: '', avoids: '' })
    const [look, setLook] = useState<Look>(DEFAULT_LOOK)
    const [pmood, setPmood] = useState<Mood>('happy')
    const fields: [keyof typeof persona, string, string][] = [
        ['personality', '성격', '예: 조용하고 관찰을 잘해요'],
        ['tone', '말투', '예: 짧고 부드럽게 말해요'],
        ['likes', '좋아하는 것', '예: 비 오는 날, 고양이'],
        ['avoids', '쓰지 않는 것', '예: 어려운 한자어'],
    ]
    const list = kind === 'tool' ? SAMPLES.tool : SAMPLES[gender]
    const pickSample = (l: Look) => { setLook(l); setPmood('idle'); setStep('detail') }
    const back = () => setStep(step === 'detail' ? 'sample' : step === 'sample' ? (kind === 'person' ? 'gender' : 'kind') : 'kind')
    const stepNo = { kind: 1, gender: 2, sample: 3, detail: 4 }[step]

    return (
        <div className="wr" style={{ minHeight: '100vh' }}>
            <div className="wrap">
                <header className="top"><h1>나만의 AI 작가 만들기</h1></header>
                <div className="grid">
                    <section className="sticky">
                        <div className="room" style={{ background: 'var(--wall)', padding: 24 }}>
                            <svg viewBox={CHAR_VIEWBOX} style={{ width: '100%', maxHeight: 420 }} role="img" aria-label="내 AI 작가"><Character look={look} mood={pmood} temper={getTemper(persona)} /></svg>
                        </div>
                    </section>
                    <aside className="panel">
                        <p className="kicker">{stepNo} / 4 단계</p>
                        {step !== 'kind' && <button type="button" className="backbtn" onClick={back}>← 뒤로</button>}

                        {step === 'kind' && (<>
                            <h2>어떤 친구와 글을 쓸까요?</h2>
                            <div className="pick-kind">
                                <button type="button" onClick={() => { setKind('person'); setStep('gender') }}>사람 친구<small>동글동글 작가</small></button>
                                <button type="button" onClick={() => { setKind('tool'); setLook(SAMPLES.tool[0].look); setStep('sample') }}>도구 친구<small>연필·책·잉크병</small></button>
                            </div>
                        </>)}

                        {step === 'gender' && (<>
                            <h2>여자 친구? 남자 친구?</h2>
                            <div className="pick-kind">
                                <button type="button" onClick={() => { setGender('girl'); setLook(SAMPLES.girl[0].look); setStep('sample') }}>여자 친구</button>
                                <button type="button" onClick={() => { setGender('boy'); setLook(SAMPLES.boy[0].look); setStep('sample') }}>남자 친구</button>
                            </div>
                        </>)}

                        {step === 'sample' && (<>
                            <h2>마음에 드는 친구를 골라요</h2>
                            <div className="pick-samples">
                                {list.map((sm) => (
                                    <button key={sm.id} type="button" className="pick-sample" onClick={() => pickSample(sm.look)}>
                                        <svg viewBox={CHAR_VIEWBOX} aria-hidden="true"><Character look={sm.look} mood="idle" /></svg>
                                        {sm.name}<small>{sm.hint}</small>
                                    </button>
                                ))}
                            </div>
                        </>)}

                        {step === 'detail' && (<>
                            <h2>이름과 성격 정하기</h2>
                            <p className="lead">진짜 이름 말고 별명을 지어 주세요. 이 설정서가 AI에게 보내는 글 맨 앞에 붙어요.</p>
                            <label className="dl"><dt>작가 이름 (별명)</dt>
                                <input className="wr-input" value={name} maxLength={12} onChange={(e) => setName(e.target.value)} placeholder="예: 달이" />
                            </label>
                            {fields.map(([k, label, ph]) => (
                                <label key={k} className="dl"><dt>{label}</dt>
                                    <input className="wr-input" value={persona[k]} maxLength={40} placeholder={ph} onChange={(e) => setPersona({ ...persona, [k]: e.target.value })} />
                                </label>
                            ))}
                            <div className="dl"><dt>모습 꾸미기</dt>
                                <LookEditor look={look} level={1} onChange={setLook} mood={pmood} onMood={setPmood} />
                            </div>
                            <button className="linkbtn" style={{ marginTop: 24 }} disabled={name.trim().length < 1} onClick={() => createWriter(name.trim(), persona, look)}>이 친구로 시작!</button>
                            <p className="note">안경·망토 같은 꾸미기는 레벨이 오르면 하나씩 열려요.</p>
                        </>)}
                    </aside>
                </div>
            </div>
        </div>
    )
}

/* ───────── 방 ───────── */
function Room() {
    const { writer, quests, activeQuestId } = useWriterStore()
    const navigate = useNavigate()
    useClassSync()
    // 작가의 책상에서 저장한 글을 책장에 저절로 담는다 (바뀐 글만)
    useEffect(() => { void syncDeskLibrary() }, [])
    const [view, setView] = useState<View>('dex')
    const [open, setOpen] = useState(false)
    const [reading, setReading] = useState<LibraryItem | null>(null)
    const [toast, setToast] = useState('')
    const w = writer!
    const showToast = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2200) }
    const active = quests.find((q) => q.id === activeQuestId) ?? null
    const lastEvent = useWriterStore((s) => s.lastEvent)
    const mountT = useRef(Date.now())
    const roomRef = useRef<HTMLDivElement>(null)
    const [flash, setFlash] = useState<Mood | null>(null)
    const [preview, setPreview] = useState<Mood | null>(null)
    const [seen, setSeen] = useState(true)
    const temper = useMemo(() => getTemper(w.persona), [w.persona])
    useEffect(() => {
        if (!lastEvent || lastEvent.t < mountT.current) return
        setFlash(EVENT_MOOD[lastEvent.kind])
        const id = window.setTimeout(() => setFlash(null), 3200)
        return () => window.clearTimeout(id)
    }, [lastEvent])
    // 화면 밖에 있으면 움직임을 멈춘다
    useEffect(() => {
        const el = roomRef.current
        if (!el || typeof IntersectionObserver === 'undefined') return
        const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting))
        io.observe(el)
        return () => io.disconnect()
    }, [])
    // 오른쪽 칸 전체화면 + 경계선 끌어서 너비 조절 (왼쪽 칸 비율 0.3~0.7, 브라우저에만 저장)
    const [full, setFull] = useState(false)
    const gridRef = useRef<HTMLDivElement>(null)
    const [ratio, setRatio] = useState(() => {
        try { const v = parseFloat(localStorage.getItem(SPLIT_KEY) ?? ''); if (v >= SPLIT_MIN && v <= SPLIT_MAX) return v } catch { /* 저장소를 못 쓰면 기본값 */ }
        return SPLIT_DEFAULT
    })
    const saveRatio = (r: number) => { setRatio(r); try { localStorage.setItem(SPLIT_KEY, String(r)) } catch { /* 무시 */ } }
    const clampR = (r: number) => Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, r))
    const liveR = useRef(ratio)
    const onSplitDown = (e: React.PointerEvent<HTMLDivElement>) => {
        const grid = gridRef.current
        if (!grid) return
        e.preventDefault()
        const handle = e.currentTarget
        handle.setPointerCapture(e.pointerId)
        grid.classList.add('dragging')
        const move = (ev: PointerEvent) => {
            const rect = grid.getBoundingClientRect()
            const r = clampR((ev.clientX - rect.left - SPLIT_GAP / 2) / (rect.width - SPLIT_GAP))
            liveR.current = r
            grid.style.setProperty('--r', String(r))
        }
        const up = () => {
            handle.removeEventListener('pointermove', move)
            handle.removeEventListener('pointerup', up)
            handle.removeEventListener('pointercancel', up)
            grid.classList.remove('dragging')
            saveRatio(liveR.current)
        }
        handle.addEventListener('pointermove', move)
        handle.addEventListener('pointerup', up)
        handle.addEventListener('pointercancel', up)
    }
    const onSplitKey = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); saveRatio(clampR(ratio - 0.03)) }
        else if (e.key === 'ArrowRight') { e.preventDefault(); saveRatio(clampR(ratio + 0.03)) }
        else if (e.key === 'Home') { e.preventDefault(); saveRatio(SPLIT_DEFAULT) }
    }
    useEffect(() => { liveR.current = ratio; gridRef.current?.style.setProperty('--r', String(ratio)) }, [ratio])
    // 전체화면: Esc로 닫기, 뒤쪽 화면 스크롤 잠그기
    useEffect(() => {
        if (!full) return
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false) }
        const prev = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', onKey)
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
    }, [full])

    const shown: Mood | null = (view === 'writer' ? preview : null) ?? flash
    const baseMood: Mood = active?.status === 'stamping' ? 'think' : view === 'desk' ? 'happy' : (normalizeLook(w.look).rest ?? 'idle')
    const mood: Mood = shown ?? baseMood
    const need = xpForNext(w.level)
    const doneGenres = useMemo(() => new Set(quests.filter((q) => q.status === 'done').map((q) => q.genre)), [quests])
    const say: Record<View, string> = {
        quest: '글은 작가의 책상에서 써 보자!',
        dex: '쓴 글이 장르별로 모여 있어!',
        desk: '완성한 글을 책으로 묶어 볼까?',
        writer: '이게 나의 설정서야. 마음에 들어?',
    }
    const objs: { id: View; label: string; aria: string }[] = [
        { id: 'dex', label: '내 글 도감', aria: '내 글 도감 열기' },
        { id: 'quest', label: '글 쓰러 가기', aria: '작가의 책상으로 글 쓰러 가기' },
        { id: 'desk', label: '내 책 만들기', aria: '내 책 만들기 열기' },
        { id: 'writer', label: '작가 설정서', aria: '작가 설정서 열기' },
    ]
    const go = (id: View) => { if (id === 'quest') { navigate('/desk'); return } setView(id); setReading(null); setOpen(true) }
    const key = (id: View) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(id) } }
    const oc = (id: View) => ({ role: 'button' as const, tabIndex: 0, onClick: () => go(id), onKeyDown: key(id) })

    return (
        <div className="wr" style={{ minHeight: '100vh' }}>
            <div className="wrap">
                <header className="top">
                    <h1>{w.name}의 방</h1>
                    <div className="sub"><Link to="/dashboard">← 내 책장으로</Link></div>
                </header>
                <div className="grid split" ref={gridRef} style={{ '--r': ratio } as React.CSSProperties}>
                    <section>
                        <div className={`room${seen ? '' : ' wr-still'}`} ref={roomRef}>
                            <svg id="room" viewBox="0 0 800 520" role="group" aria-label={`${w.name}의 방`}>
                                <defs><pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.7" fill="#EBD6A6" /></pattern></defs>
                                <rect width="800" height="372" fill="var(--wall)" />
                                <rect width="800" height="372" fill="url(#dots)" />
                                <rect y="372" width="800" height="148" fill="var(--wood)" />
                                <g stroke="var(--wood-d)" strokeWidth="2" opacity=".45"><line x1="0" y1="414" x2="800" y2="414" /><line x1="0" y1="458" x2="800" y2="458" /><line x1="0" y1="500" x2="800" y2="500" /></g>
                                <rect y="366" width="800" height="10" fill="var(--wood-d)" />
                                <rect x="326" y="48" width="148" height="150" fill="var(--wood-d)" />
                                <rect x="334" y="56" width="63" height="134" fill="var(--sky)" /><rect x="403" y="56" width="63" height="134" fill="var(--sky)" />
                                <circle cx="372" cy="96" r="19" fill="#FFF3B0" /><circle cx="380" cy="90" r="17" fill="var(--sky)" />
                                <ellipse cx="400" cy="446" rx="190" ry="40" fill="#F2B6A3" />

                                <g className={`obj${view === 'dex' ? ' on' : ''}`} aria-label={objs[0].aria} {...oc('dex')}>
                                    <g className="lift">
                                    <rect x="34" y="106" width="200" height="268" fill="#B07A48" /><rect x="46" y="118" width="176" height="244" fill="#8E5F34" />
                                    {GENRES.map((g, i) => (
                                        <g key={g.id} opacity={doneGenres.has(g.id) ? 1 : 0.35}>
                                            <rect x={58 + i * 50} y={142} width="38" height="54" fill={['#F7C844', '#E8553E', '#66A844'][i]} />
                                        </g>
                                    ))}
                                    <g stroke="#B07A48" strokeWidth="8"><line x1="46" y1="196" x2="222" y2="196" /><line x1="46" y1="276" x2="222" y2="276" /><line x1="46" y1="356" x2="222" y2="356" /></g>
                                    <g className="tag"><rect x="54" y="380" width="160" height="42" /><text x="134" y="410">내 글 도감</text></g>
                                    </g>
                                    <rect className="hit" x="30" y="100" width="208" height="326" rx="4" />
                                </g>

                                <g className={`obj${view === 'quest' ? ' on' : ''}`} aria-label={objs[1].aria} {...oc('quest')}>
                                    <g className="lift">
                                    <rect x="562" y="62" width="206" height="170" fill="#A9743F" /><rect x="572" y="72" width="186" height="150" fill="#E0B27A" />
                                    <g transform="rotate(-4 610 120)"><rect x="586" y="88" width="72" height="64" fill="#fff" /><g stroke="#BDA98A" strokeWidth="3"><line x1="594" y1="104" x2="650" y2="104" /><line x1="594" y1="116" x2="642" y2="116" /><line x1="594" y1="128" x2="650" y2="128" /></g></g>
                                    <g transform="rotate(5 700 130)"><rect x="672" y="84" width="74" height="70" fill="var(--mustard)" /><text x="709" y="124" fontSize="20" fontWeight="700" textAnchor="middle" fill="var(--ink)" fontFamily="Gowun Dodum">퀘스트</text></g>
                                    <g className="tag"><rect x="573" y="238" width="184" height="42" /><text x="665" y="268">글 쓰러 가기</text></g>
                                    </g>
                                    <rect className="hit" x="558" y="58" width="214" height="226" />
                                </g>

                                <g className={`obj${view === 'desk' ? ' on' : ''}`} aria-label={objs[2].aria} {...oc('desk')}>
                                    <g className="lift">
                                    <rect x="548" y="338" width="228" height="20" fill="#B07A48" /><rect x="560" y="358" width="14" height="60" fill="#8E5F34" /><rect x="750" y="358" width="14" height="60" fill="#8E5F34" />
                                    <polygon points="590,336 662,322 662,338 590,342" fill="#fff" /><polygon points="662,322 734,336 734,342 662,338" fill="#FFF8E7" />
                                    <g className="tag"><rect x="575" y="420" width="170" height="42" /><text x="660" y="450">내 책 만들기</text></g>
                                    </g>
                                    <rect className="hit" x="544" y="292" width="236" height="174" />
                                </g>

                                <g transform="translate(320 214)">
                                    <g className={`obj${view === 'writer' ? ' on' : ''}`} aria-label={objs[3].aria} {...oc('writer')}>
                                        <g className="lift">
                                        <g transform="translate(-20 0)"><Character look={w.look} mood={mood} temper={temper} /></g>
                                        <g className="tag"><rect x="0" y="236" width="160" height="42" /><text x="80" y="266">작가 설정서</text></g>
                                        </g>
                                        <rect className="hit" x="0" y="0" width="160" height="280" />
                                    </g>
                                </g>
                            </svg>
                            <div className="bubble" role="status"><b>{w.name}</b><span>{(shown && moodLine(shown, temper)) || say[view]}</span></div>
                        </div>

                        <div className="stats" aria-label="작가 상태">
                            <div className="lv">
                                <div className="name">{LV_NAMES[Math.min(w.level - 1, LV_NAMES.length - 1)]}</div>
                                <div className="big">Lv.{w.level}</div>
                                <div className="xpbar"><i style={{ width: `${Math.min(100, (w.xp / need) * 100)}%` }} /></div>
                                <div className="xpnum">{w.xp} / {need} XP</div>
                            </div>
                            {([['imagination', '상상력'], ['expression', '표현력'], ['judgment', '판단력'], ['persistence', '끈기']] as const).map(([k, l]) => (
                                <div className="st" key={k}><span className="n">{w.stats[k]}</span><div className="l">{l}</div></div>
                            ))}
                        </div>
                    </section>

                    <div
                        hidden
                        className="splitter" role="separator" aria-orientation="vertical" tabIndex={0}
                        aria-label="왼쪽 칸과 오른쪽 칸 너비 조절 (좌우 화살표 키, 더블클릭하면 처음 크기)"
                        aria-valuemin={Math.round(SPLIT_MIN * 100)} aria-valuemax={Math.round(SPLIT_MAX * 100)} aria-valuenow={Math.round(ratio * 100)}
                        onPointerDown={onSplitDown} onKeyDown={onSplitKey} onDoubleClick={() => saveRatio(SPLIT_DEFAULT)}
                    ><i /></div>

                    {open && (
                        <aside className="panel full" aria-live="polite">
                            <button type="button" className="fullbtn" onClick={() => { setOpen(false); setReading(null) }} aria-label="방으로 돌아가기">← 방으로</button>
                            {reading ? <ReadView item={reading} onBack={() => setReading(null)} toast={showToast} />
                                : <>
                                    {view === 'dex' && <DexPanel onRead={setReading} />}
                                    {view === 'desk' && <DeskPanel toast={showToast} onRead={setReading} />}
                                    {view === 'writer' && <SheetPanel toast={showToast} mood={preview ?? 'idle'} onMood={setPreview} />}
                                </>}
                        </aside>
                    )}
                </div>
            </div>
            <div className={`toast${toast ? ' show' : ''}`} role="status">{toast}</div>
        </div>
    )
}

/* ───────── 내 글 도감 (책상 장르와 같은 6칸) ───────── */
const GENRE_EMOJI: Record<string, string> = { 일기: '📓', 동화: '📖', 시: '🌙', 편지: '✉️', 소설: '📚', 수필: '🖋️' }
const NO_GENRE = '장르 모름'
const SHELF_COLORS = ['#C2432B', '#2F5D50', '#B8862B', '#4A5F8A', '#7A4E6B', '#5A6B3A']

type ListMode = 'shelf' | 'card' | 'list'
const MODES: { id: ListMode; label: string }[] = [{ id: 'shelf', label: '책장' }, { id: 'card', label: '카드' }, { id: 'list', label: '목록' }]

/* 글 목록: 책장(표지) / 카드 / 목록 중 고른 보기로 보여 준다. 고른 보기는 이 기기에 기억한다 */
function WorkList({ items, onRead, onRemove }: { items: LibraryItem[]; onRead: (x: LibraryItem) => void; onRemove?: (x: LibraryItem) => void }) {
    const [mode, setModeState] = useState<ListMode>(() => {
        try { const v = localStorage.getItem('writer.listmode'); return v === 'card' || v === 'list' ? v : 'shelf' } catch { return 'shelf' }
    })
    const setMode = (m: ListMode) => { setModeState(m); try { localStorage.setItem('writer.listmode', m) } catch { /* 무시 */ } }
    const tone = (x: LibraryItem) => SHELF_COLORS[Math.max(0, DESK_GENRES.indexOf(x.genre ?? '')) % SHELF_COLORS.length]
    const meta = (x: LibraryItem) => `${x.genre ?? NO_GENRE} · ${x.text.length}자`
    return (
        <div className="wk">
            <div className="wk-bar" role="group" aria-label="글 보는 방법">
                {MODES.map((m) => (<button key={m.id} type="button" aria-pressed={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)}>{m.label}</button>))}
            </div>
            {mode === 'shelf' && (
                <ul className="wk-shelf">
                    {items.map((x) => (
                        <li key={x.id}>
                            <button type="button" className="wk-book" style={{ ['--bk' as string]: tone(x) }} onClick={() => onRead(x)} aria-label={`${x.title} 읽기`}>
                                <span className="bt">{x.title}</span><span className="bg">{x.genre ?? NO_GENRE}</span>
                            </button>
                            {onRemove && <button type="button" className="wk-x" onClick={() => onRemove(x)} aria-label={`${x.title} 책장에서 빼기`}>빼기</button>}
                        </li>
                    ))}
                </ul>
            )}
            {mode === 'card' && (
                <ul className="wk-cards">
                    {items.map((x) => (
                        <li key={x.id}>
                            <button type="button" className="wk-card" onClick={() => onRead(x)}>
                                <b>{x.title}</b><span className="pv">{x.text}</span><small>{meta(x)}</small>
                            </button>
                            {onRemove && <button type="button" className="wk-x" onClick={() => onRemove(x)} aria-label={`${x.title} 책장에서 빼기`}>빼기</button>}
                        </li>
                    ))}
                </ul>
            )}
            {mode === 'list' && (
                <ul className="pages">
                    {items.map((x) => (
                        <li key={x.id}>
                            <span className="n">{x.source === 'desk' ? '책상' : '교실'}</span>
                            <button type="button" className="rd" onClick={() => onRead(x)}>{x.title} <small style={{ color: 'var(--ink-2)' }}>· {meta(x)}</small></button>
                            {onRemove ? <button type="button" className="wk-x" onClick={() => onRemove(x)} aria-label={`${x.title} 책장에서 빼기`}>빼기</button> : <span />}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

function DexPanel({ onRead }: { onRead: (x: LibraryItem) => void }) {
    const { library } = useWriterStore()
    const [sel, setSel] = useState<string | null>(null)
    const mine = [...library].sort((a, b) => b.addedAt.localeCompare(a.addedAt))
    const count = (g: string) => mine.filter((x) => (x.genre ?? NO_GENRE) === g).length
    const cells = count(NO_GENRE) > 0 ? [...DESK_GENRES, NO_GENRE] : DESK_GENRES
    const shown = sel ? mine.filter((x) => (x.genre ?? NO_GENRE) === sel) : mine
    return (
        <>
            <p className="kicker">책장</p>
            <h2>내 글 도감</h2>
            <p className="lead">작가의 책상에서 쓴 글이 장르별로 모여요. 칸을 누르면 그 장르 글만 보여요.</p>
            <ul className="gdex">
                {cells.map((g) => {
                    const n = count(g)
                    return (
                        <li key={g}>
                            <button type="button" className={`${n ? 'ok' : ''}${sel === g ? ' on' : ''}`} aria-pressed={sel === g} onClick={() => setSel(sel === g ? null : g)}>
                                <span className="cv">{GENRE_EMOJI[g] ?? '📄'}</span><span className="nm">{g}</span><span className="ct">{n ? `${n}편` : '아직 없어요'}</span>
                            </button>
                        </li>
                    )
                })}
            </ul>
            <h3 style={{ marginTop: 22 }}>{sel ?? '내가 쓴 글'} ({shown.length}편)</h3>
            {!shown.length ? <div className="locked">{sel ? `${sel} 글이 아직 없어요. 작가의 책상에서 ${sel}를 써 보세요.` : '책상이나 이야기 교실에서 글을 쓰면 여기에 저절로 모여요.'}</div> : <WorkList items={shown} onRead={onRead} />}
        </>
    )
}

/* ───────── 책상: 책으로 보내기 ───────── */
function DeskPanel({ toast, onRead }: { toast: (m: string) => void; onRead: (x: LibraryItem) => void }) {
    const { writer, quests } = useWriterStore()
    const user = useAuthStore((s) => s.user)
    const navigate = useNavigate()
    const done = quests.filter((q) => q.status === 'done')
    const [pick, setPick] = useState<string>(done[done.length - 1]?.id ?? '')
    const [title, setTitle] = useState('')
    const [busy, setBusy] = useState(false)
    const q = done.find((x) => x.id === pick)

    const send = async () => {
        if (!user || !writer || !q) return
        setBusy(true)
        const id = await sendToBook(user.id, writer, q, title.trim() || `${writer.name}의 ${getGenre(q.genre).title}`)
        setBusy(false)
        if (id) { toast('책이 만들어졌어요!'); navigate(`/edit/${id}`) } else toast('책 만들기에 실패했어요. 다시 시도해 주세요')
    }

    // 완성한 퀘스트 글을 작가의 책상 초안으로 넘기고 책상으로 이동 (거기서 다듬고 발행)
    const toDesk = () => {
        if (!q) return
        const old = loadDeskDraft()
        if (old && old.body.trim() && !window.confirm('책상에 쓰던 글이 있어요.\n그 글을 지우고 이 글로 바꿀까요?')) return
        const body = q.stanzas.filter((s) => s.stamp !== 'discard').map((s) => s.fixedText || s.text).join('\n\n')
        const deskGenre = q.genre === 'fairytale' ? '동화' : q.genre === 'poem' ? '시' : '일기'
        saveDeskDraft({ id: null, title: title.trim() || `${writer?.name ?? ''}의 ${getGenre(q.genre).title}`, genre: deskGenre, memo: '{}', body, fav: '', color: DESK_COLORS[0], status: 'draft' })
        navigate('/desk')
    }

    return (
        <>
            <p className="kicker">책상</p>
            <h2>내 책 만들기</h2>
            <p className="lead">도장을 모두 찍은 글만 책이 될 수 있어요. 폐기한 문단은 빠지고, 마지막 쪽에 제작 노트가 붙어요.</p>
            {!done.length ? <div className="locked">아직 완성한 퀘스트가 없어요. 오늘의 퀘스트를 먼저 끝내 보세요.</div> : (
                <>
                    <div className="seg">
                        {done.map((d) => <button key={d.id} className={pick === d.id ? 'on' : ''} onClick={() => setPick(d.id)}>{getGenre(d.genre).emoji} {getGenre(d.genre).title}</button>)}
                    </div>
                    {q && <ul className="pages">{q.stanzas.filter((s) => s.stamp !== 'discard').map((s, i) => (<li key={i}><span className="n">{i + 1}</span><span style={{ whiteSpace: 'pre-wrap' }}>{s.fixedText || s.text}</span><span className="t">{STAMP_LABEL[s.stamp!]}</span></li>))}</ul>}
                    <label className="dl"><dt>책 제목</dt><input className="wr-input" value={title} maxLength={30} onChange={(e) => setTitle(e.target.value)} placeholder="비워 두면 자동으로 지어요" /></label>
                    <button className="linkbtn" disabled={!q} onClick={toDesk}>작가의 책상에서 다듬기</button>
                    {user ? <button className="linkbtn" disabled={busy || !q} onClick={send}>{busy ? '만드는 중…' : '바로 플립북으로 보내기'}</button>
                        : <p className="note">책으로 저장하려면 <Link to="/login" style={{ textDecoration: 'underline' }}>로그인</Link>이 필요해요.</p>}
                </>
            )}
            <LibrarySection toast={toast} onRead={onRead} />
        </>
    )
}

// 내 글 책장: 책상·이야기 교실에서 저절로 담긴 글 + 내려받기
function LibrarySection({ toast, onRead }: { toast: (m: string) => void; onRead: (x: LibraryItem) => void }) {
    const { writer, quests, library, removeFromLibrary } = useWriterStore()
    const [problems, setProblems] = useState<{ title: string; found: string }[]>([])
    if (!writer) return null
    const sources = exportSources(library, quests)

    const download = () => {
        const bad = privacyProblems(sources, '')
        setProblems(bad)
        if (bad.length) return toast('개인정보가 든 글이 있어요. 먼저 고쳐 주세요')
        downloadText(`${writer.name}-내글모음.txt`, buildExportText(writer, sources))
        toast('내려받았어요! AI에 올려 보세요')
    }

    return (
        <section className="lib" aria-label="내 글 책장">
            <h3>내 글 책장</h3>
            <p className="lead">작가의 책상이나 이야기 교실에서 쓴 글이 저절로 여기 모여요. 글이 쌓일수록 AI가 내 말투를 더 잘 따라 해요.</p>
            {!library.length ? (
                <div className="locked">아직 책장이 비어 있어요. <Link to="/desk" style={{ textDecoration: 'underline' }}>작가의 책상</Link>이나 <Link to="/together" style={{ textDecoration: 'underline' }}>이야기 교실</Link>에서 글을 써 보세요.</div>
            ) : (
                <WorkList items={library} onRead={onRead} onRemove={(x) => removeFromLibrary(x.id)} />
            )}
            {problems.length > 0 && (
                <div className="locked" role="alert">
                    {problems.map((p) => <p key={p.title} style={{ margin: '0 0 4px' }}>「{p.title}」에 개인정보({p.found})로 보이는 부분이 있어요. 글을 고쳐서 다시 저장하거나, 책장에서 빼 주세요.</p>)}
                </div>
            )}
            {sources.length > 0 && (
                <>
                    <p className="note">특징 카드와 함께 글 {sources.length}편을 파일 하나로 내려받아요. 내려받기 전에 이름·학교·전화번호가 없는지 자동으로 살펴봐요.</p>
                    <button className="linkbtn" onClick={download}>내 글 모음 내려받기</button>
                    <ol className="howto">
                        <li><b>ChatGPT:</b> 프로젝트를 만들고 &ldquo;파일 추가&rdquo;로 이 파일을 올려요.</li>
                        <li><b>Gemini:</b> 노트북(NotebookLM)을 만들고 &ldquo;소스 추가&rdquo;로 이 파일을 올려요.</li>
                        <li>그다음 그 프로젝트·노트북 안에서 AI에게 첫 문장을 부탁해요. (작가의 책상 ② 단계에서 부탁 말을 복사할 수 있어요)</li>
                        <li>파일을 올릴 수 없다면 파일을 열어 글 몇 편을 주문서 아래에 붙여 넣어도 돼요.</li>
                    </ol>
                </>
            )}
        </section>
    )
}


/* ───────── 내 글 읽기 (원고지 느낌) ───────── */
function ReadView({ item: first, onBack, toast }: { item: LibraryItem; onBack: () => void; toast: (m: string) => void }) {
    const navigate = useNavigate()
    const setLibraryGenre = useWriterStore((s) => s.setLibraryGenre)
    const [genre, setGenre] = useState(first.genre ?? '')
    const item = { ...first, genre: genre || first.genre }
    const toDesk = () => {
        const old = loadDeskDraft()
        if (old && old.body.trim() && !window.confirm('책상에 쓰던 글이 있어요.\n그 글을 지우고 이 글을 열까요?')) return
        saveDeskDraft({ id: null, title: item.title, genre: item.genre ?? '일기', memo: '{}', body: item.text, fav: '', color: DESK_COLORS[0], status: 'draft' })
        toast('책상으로 가져갔어요')
        navigate('/desk')
    }
    return (
        <>
            <button type="button" className="linkbtn" onClick={onBack}>← 목록으로</button>
            <p className="kicker">{item.source === 'desk' ? '작가의 책상' : '이야기 교실'}</p>
            <h2>{item.title}</h2>
            <label className="gsel">장르 <select value={item.genre ?? ''} onChange={(e) => { setLibraryGenre(item.id, e.target.value); setGenre(e.target.value) }}>
                {!item.genre && !genre && <option value="">장르 고르기</option>}
                {DESK_GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select></label>
            <div className="paper-read">{item.text}</div>
            <button type="button" className="linkbtn" onClick={toDesk}>책상에서 고치기</button>
        </>
    )
}

/* ───────── 설정서 ───────── */
function SheetPanel({ toast, mood, onMood }: { toast: (m: string) => void; mood: Mood; onMood: (m: Mood) => void }) {
    const { writer, updateLook, reset } = useWriterStore()
    const w = writer!
    const [interview, setInterview] = useState(false)
    const entryRef = useRef<HTMLButtonElement>(null)
    const saved = loadAnswers()
    const started = Object.keys(saved).length > 0
    const finished = started && QUESTIONS.every((q) => isDone(q, saved))
    return (
        <>
            <p className="kicker">작가 설정서</p>
            <h2>{w.name}</h2>
            <dl className="dl">
                <dt>성격</dt><dd>{w.persona.personality || '-'}</dd>
                <dt>말투</dt><dd>{w.persona.tone || '-'}</dd>
                <dt>좋아하는 것</dt><dd>{w.persona.likes || '-'}</dd>
                <dt>쓰지 않는 것</dt><dd>{w.persona.avoids || '-'}</dd>
            </dl>
            <div className="iv-entry">
                <button ref={entryRef} className="linkbtn" onClick={() => setInterview(true)}>{finished ? '내 인터뷰 답안 보기·고치기' : started ? '인터뷰 이어서 하기' : '나를 닮은 AI 작가 인터뷰 하기'}</button>
                <p className="note">{finished ? '답을 다시 보고, 고치고, 복사할 수 있어요.' : '질문에 골라 답하면, AI에게 보여 줄 내 답안이 만들어져요.'}</p>
            </div>
            {interview && <Interview look={normalizeLook(w.look)} temper={getTemper(w.persona)} onClose={() => { setInterview(false); requestAnimationFrame(() => entryRef.current?.focus()) }} />}
            <div className="dl"><dt>모습 꾸미기</dt>
                <LookEditor look={normalizeLook(w.look)} level={w.level} onChange={updateLook} mood={mood} onMood={onMood} />
            </div>
            <p className="note">이 기기의 브라우저에 저장돼요. 다른 기기에서는 보이지 않아요.</p>
            <ClassSection toast={toast} />
            <div className="resetrow">
                <button className="linkbtn" onClick={() => { if (window.confirm(`정말 ${w.name} 작가를 지우고 처음부터 다시 만들까요?\n\n레벨, 경험치, 써 온 글 기록이 모두 사라지고 되돌릴 수 없어요.\n(이미 플립북으로 보낸 책은 그대로 남아요)`)) { reset(); clearAnswers(); toast('새로 시작해요') } }}>처음부터 다시 만들기</button>
                <span>작가를 새로 고르고 싶을 때 눌러요</span>
            </div>
        </>
    )
}

// 선생님께 보여주기: 숫자(레벨·도장 수 등)와 별명만 보낸다. 글 내용은 보내지 않는다
function ClassSection({ toast }: { toast: (m: string) => void }) {
    const [m, setM] = useState<ClassMembership | null>(() => loadMembership())
    const [code, setCode] = useState('')
    const [nick, setNick] = useState('')
    const [busy, setBusy] = useState(false)
    const [err, setErr] = useState('')
    useEffect(() => {
        const on = () => setM(loadMembership())
        window.addEventListener('ai-writer-class-change', on)
        return () => window.removeEventListener('ai-writer-class-change', on)
    }, [])
    const join = async () => {
        setBusy(true); setErr('')
        try { setM(await joinClass(code, nick)); toast('선생님께 보여주기를 켰어요') }
        catch (e) { setErr(e instanceof Error ? e.message : '잠시 후 다시 해 보세요') }
        finally { setBusy(false) }
    }
    const off = async () => {
        if (!m || !window.confirm('선생님께 보여주기를 끌까요?\n선생님 화면에서 내 기록이 지워져요. 내 작가는 그대로예요.')) return
        setBusy(true)
        await leaveClass(m)
        setM(null); setBusy(false); toast('보여주기를 껐어요')
    }
    return (
        <div className="lib" style={{ marginTop: 28 }}>
            <h3>선생님께 보여주기</h3>
            {m ? (
                <>
                    <p className="note" style={{ marginTop: 6 }}>켜져 있어요 · 교실 {m.code} · 별명 <b>{m.nickname}</b></p>
                    <p className="note">레벨, 도장 수 같은 <b>숫자만</b> 가요. 내가 쓴 글은 가지 않아요.</p>
                    <div className="resetrow">
                        <button className="linkbtn" disabled={busy} onClick={async () => { setBusy(true); await sendReport(m); setBusy(false); toast('숫자를 보냈어요') }}>지금 숫자 보내기</button>
                        <button className="linkbtn" disabled={busy} onClick={off}>끄기</button>
                    </div>
                </>
            ) : (
                <>
                    <p className="note" style={{ marginTop: 6 }}>선생님이 알려 준 <b>교실 번호</b>와 내 <b>별명</b>을 쓰면, 선생님이 내 작가의 레벨을 볼 수 있어요. 글 내용은 가지 않고 숫자만 가요.</p>
                    <label className="dl"><dt>교실 번호 (숫자 6개)</dt>
                        <input className="wr-input" inputMode="numeric" maxLength={6} value={code} placeholder="예: 123456" onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                    </label>
                    <label className="dl"><dt>내 별명 (본명 말고 별명)</dt>
                        <input className="wr-input" maxLength={12} value={nick} placeholder="예: 달빛" onChange={(e) => setNick(e.target.value)} />
                    </label>
                    {err && <p className="note" role="alert" style={{ color: 'var(--tomato)' }}>{err}</p>}
                    <button className="linkbtn" disabled={busy || code.length !== 6 || nick.trim().length < 1} onClick={join}>선생님께 보여주기 켜기</button>
                </>
            )}
            <p className="note"><Link to="/writer/teacher">선생님이세요? 교사 보기</Link></p>
        </div>
    )
}
