import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Character, { CHAR_VIEWBOX } from './Character'
import {
    CHAPTERS, DUNNO, FREE, QUESTIONS, answerValue, buildCopyText, emptyAnswer, hasPrivacy, isDone,
    loadAnswers, questionTitle, saveAnswers, type Answer, type Answers, type Question,
} from '../../data/interview'
import type { Look, Temper } from '../../types/writer'

const TOTAL = QUESTIONS.length
const COLORS = ['#E8553E', '#F7C844', '#66A844', '#4A90B8', '#A9743F', '#7A5F52']
const SAY = ['편하게 골라요. 정답은 없어요!', '좋아요, 하나씩 알아 갈게요.', '오, 그렇구나!', '말투를 조금씩 알 것 같아요.', '잘하고 있어요!']
const PRIVACY_WARN = '개인정보처럼 보여요. 복사할 때 ○○로 가려져요.'
const FINISH_SAY = '다 모였어요! 이제 AI에게 가져가요.'
const LIST_SAY = '고치고 싶은 답을 눌러요.'

// 이어서 하기: 답한 적이 있으면 처음 비어 있는 문항부터
function startIndex(answers: Answers) {
    if (!Object.keys(answers).length) return 0
    const first = QUESTIONS.findIndex((q) => !isDone(q, answers))
    return first === -1 ? TOTAL : first
}

export default function Interview({ look, temper, onClose }: { look: Look; temper: Temper; onClose: () => void }) {
    const [answers, setAnswers] = useState<Answers>(loadAnswers)
    const [i, setI] = useState(() => startIndex(answers))
    // 다 답한 뒤에 다시 열면 답안 목록부터 보여 준다
    const [list, setList] = useState(() => i >= TOTAL)
    const [fix, setFix] = useState<number | null>(null) // 목록에서 고치는 중인 문항
    const lastFixed = useRef<number | null>(null)
    const [bubble, setBubble] = useState(() => (i >= TOTAL ? LIST_SAY : SAY[0]))
    const [cheers, setCheers] = useState(0)
    const screen = useRef<HTMLDivElement>(null)

    useEffect(() => { saveAnswers(answers) }, [answers])

    useEffect(() => {
        const prev = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => { document.body.style.overflow = prev }
    }, [])

    // 화면이 바뀌면 맨 위로 올리고 질문에 초점. 고치고 돌아온 목록은 그 답 자리로
    useEffect(() => {
        screen.current?.scrollTo(0, 0)
        const back = list && fix === null && lastFixed.current !== null
            ? screen.current?.querySelector<HTMLElement>(`[data-fix="${lastFixed.current}"]`)
            : null
        if (back) {
            back.scrollIntoView({ block: 'center' })
            back.focus({ preventScroll: true })
        } else screen.current?.querySelector<HTMLElement>('.iv-q')?.focus({ preventScroll: true })
    }, [i, list, fix])

    const patch = (n: number, next: Partial<Answer>) => setAnswers((all) => ({ ...all, [n]: { ...emptyAnswer(), ...all[n], ...next } }))
    const cheer = () => { setBubble(SAY[(i % 4) + 1]); setCheers((c) => c + 1) }
    const go = (n: number) => {
        if (n >= TOTAL) setBubble(FINISH_SAY)
        else if (n === 0) setBubble(SAY[0])
        else if (QUESTIONS[n].c !== QUESTIONS[n - 1].c) setBubble(`이제 '${CHAPTERS[QUESTIONS[n].c]}' 이야기!`)
        setI(n)
    }
    const advance = () => { cheer(); go(i + 1) }
    const openList = () => { lastFixed.current = null; setBubble(LIST_SAY); setList(true) }
    const startFix = (k: number) => { lastFixed.current = k; setBubble('천천히 다시 골라요.'); setFix(k) }
    const endFix = () => { setBubble('고쳤어요! 다시 복사해서 AI에게 보여 줘요.'); setCheers((c) => c + 1); setFix(null) }
    const reviewing = list && fix === null
    const books = QUESTIONS.filter((q) => q.t !== 'ai' && isDone(q, answers))

    return createPortal(
        <div className="wr iv-screen" ref={screen} role="dialog" aria-modal="true" aria-label="나를 닮은 AI 작가 인터뷰"
            onKeyDown={(e) => { if (e.key === 'Escape' && !e.nativeEvent.isComposing) onClose() }}>
            <div className="iv-wrap">
                <header className="iv-top">
                    <h1>나를 닮은 AI 작가 인터뷰</h1>
                    <button className="iv-close" onClick={onClose}>← 작가 설정서로</button>
                </header>
                <div className="iv-xp" aria-hidden="true">
                    {QUESTIONS.map((q, k) => <i key={q.n} className={k === (fix ?? i) ? 'now' : (fix !== null || k < i) && isDone(q, answers) ? 'on' : ''} />)}
                </div>
                <div className={reviewing ? 'iv-grid review' : 'iv-grid'}>
                    <section className="iv-scene" aria-label="작가의 방">
                        <div className="iv-win" />
                        <div className="iv-floor" />
                        <p className="iv-bubble" aria-live="polite">{bubble}</p>
                        <div className="iv-shelf">
                            {books.map((q) => <span key={q.n} className="iv-book" title={q.k} style={{ background: COLORS[q.c], height: 60 + (q.n * 13) % 40 }} />)}
                        </div>
                        <span className="iv-shelfname">대답할 때마다 책이 꽂혀요</span>
                        <svg key={cheers} className={cheers ? 'iv-friend hop' : 'iv-friend'} viewBox={CHAR_VIEWBOX} aria-hidden="true">
                            <Character look={look} mood={cheers ? 'happy' : 'idle'} temper={temper} />
                        </svg>
                    </section>
                    <div className="iv-panel">
                        {fix !== null ? (
                            <Step key={`fix${fix}`} q={QUESTIONS[fix]} index={fix} answers={answers} patch={patch} cheer={cheer} advance={endFix} fixing />
                        ) : list ? (
                            <Review answers={answers} onFix={startFix} back={() => { setList(false); setBubble(FINISH_SAY) }} />
                        ) : i < TOTAL ? (
                            <Step key={i} q={QUESTIONS[i]} index={i} answers={answers} patch={patch} cheer={cheer} advance={advance} back={() => go(i - 1)} />
                        ) : (
                            <Finish answers={answers} onList={openList} back={() => go(TOTAL - 1)} />
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body,
    )
}

interface StepProps {
    q: Question
    index: number
    answers: Answers
    patch: (n: number, next: Partial<Answer>) => void
    cheer: () => void
    advance: () => void
    back?: () => void
    fixing?: boolean // 목록에서 이 문항 하나만 고치는 중
}

function Step({ q, index, answers, patch, cheer, advance, back, fixing }: StepProps) {
    const a = answers[q.n] ?? emptyAnswer()
    const typed = q.t === 'text' || q.t === 'long'
    const [ab, setAb] = useState(false)
    const [freeOpen, setFreeOpen] = useState(!!a.free)
    const [warn, setWarn] = useState(() => (hasPrivacy(typed ? a.text : a.free) ? PRIVACY_WARN : ''))
    const [shake, setShake] = useState(0)
    const freeRef = useRef<HTMLInputElement>(null)

    const check = (v: string) => setWarn(hasPrivacy(v) ? PRIVACY_WARN : '')
    const next = () => {
        if (isDone(q, answers)) return advance()
        setWarn(typed ? '한 글자라도 써 주세요.' : '하나를 골라 주세요.')
        setShake((s) => s + 1)
    }
    const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) next() }
    const choose = (o: string) => {
        if (q.t === 'multi') patch(q.n, { pick: a.pick.includes(o) ? a.pick.filter((x) => x !== o) : [...a.pick, o], skip: false })
        else { patch(q.n, { pick: [o], free: '', skip: false }); setFreeOpen(false) }
        setWarn('')
        cheer()
    }
    const openFree = () => {
        setFreeOpen(true)
        requestAnimationFrame(() => freeRef.current?.focus())
    }

    return (
        <div className="iv-step">
            <p className="iv-kicker">{index + 1} / {TOTAL} · {CHAPTERS[q.c]}</p>
            <h2 className="iv-q" tabIndex={-1}>{questionTitle(q, answers)}</h2>
            {q.hint && <p className="iv-hint">{q.hint}</p>}

            {q.t === 'text' && (
                <input className="iv-line" aria-label={q.q} value={a.text} placeholder={q.ph} maxLength={40} onKeyDown={enter}
                    onChange={(e) => { patch(q.n, { text: e.target.value, skip: false }); check(e.target.value) }} />
            )}
            {q.t === 'long' && (
                <textarea className="iv-text" aria-label={q.q} value={a.text} placeholder={q.ph} maxLength={600}
                    onChange={(e) => { patch(q.n, { text: e.target.value, skip: false }); check(e.target.value) }} />
            )}
            {typed && q.skip && <button className="iv-link" onClick={() => { patch(q.n, { skip: true, text: '' }); advance() }}>{q.skip}</button>}

            {(q.t === 'pick' || q.t === 'multi') && q.o && (ab && q.ab ? (
                <>
                    <p className="iv-hint">그럼 둘 중에 골라 볼까요?</p>
                    <div className="iv-ab">
                        {q.ab.map((x, k) => (
                            <button key={x} onClick={() => { patch(q.n, { pick: [q.o![x]], free: '', skip: false }); advance() }}>
                                <b>{k ? 'B' : 'A'}</b>{q.o![x]}
                            </button>
                        ))}
                    </div>
                    <button className="iv-link" onClick={() => setAb(false)}>보기 전체 다시 보기</button>
                </>
            ) : (
                <>
                    <ul className="iv-opts">
                        {q.o.map((o, k) => (
                            <li key={o}><button className="iv-opt" aria-pressed={a.pick.includes(o)} onClick={() => choose(o)}><span className="iv-no">{k + 1}</span><span>{o}</span></button></li>
                        ))}
                        <li><button className="iv-opt sub" onClick={openFree}><span className="iv-no">✎</span><span>{FREE}</span></button></li>
                        <li><button className="iv-opt sub" onClick={() => setAb(true)}><span className="iv-no">?</span><span>{DUNNO}</span></button></li>
                    </ul>
                    {freeOpen && (
                        <input ref={freeRef} className="iv-line" aria-label={FREE} placeholder="내 말로 써 주세요" value={a.free} maxLength={60} onKeyDown={enter}
                            onChange={(e) => {
                                const v = e.target.value
                                patch(q.n, q.t === 'pick' && v ? { free: v, pick: [], skip: false } : { free: v, skip: false })
                                check(v)
                            }} />
                    )}
                </>
            ))}

            <p key={shake} className={shake && warn ? 'iv-warn shake' : 'iv-warn'} role="status">{warn}</p>
            <div className="iv-nav">
                {index && !fixing ? <button className="iv-back" onClick={back}>← 뒤로</button> : <span />}
                <button className="iv-go" onClick={next}>{fixing ? '고치고 돌아가기' : index === TOTAL - 1 ? '다 했어요!' : '다음 →'}</button>
            </div>
        </div>
    )
}

function CopyAnswers({ answers }: { answers: Answers }) {
    const [msg, setMsg] = useState('')
    const [manual, setManual] = useState('')
    const box = useRef<HTMLTextAreaElement>(null)
    const answered = QUESTIONS.some((q) => q.t !== 'ai' && answerValue(q, answers) !== '')

    const copy = async () => {
        const text = buildCopyText(answers)
        try {
            await navigator.clipboard.writeText(text)
            setManual('')
            setMsg('복사했어요! 이제 붙여 넣으면 돼요.')
        } catch {
            setManual(text)
            setMsg('아래 글을 길게 눌러 직접 복사해 주세요.')
            requestAnimationFrame(() => box.current?.select())
        }
    }

    return (
        <>
            <button className="iv-go" onClick={copy} disabled={!answered}>내 답안 복사</button>
            <p className="iv-warn" role="status">{msg}</p>
            {manual && <textarea ref={box} className="iv-text iv-out" aria-label="복사할 내용" readOnly value={manual} />}
        </>
    )
}

function Finish({ answers, onList, back }: { answers: Answers; onList: () => void; back: () => void }) {
    return (
        <div className="iv-step">
            <p className="iv-kicker">인터뷰 끝</p>
            <h2 className="iv-q" tabIndex={-1}>내 답안을 AI에게 보여 주세요</h2>
            <ol className="iv-how">
                <li>아래 [내 답안 복사]를 눌러요</li>
                <li>ChatGPT나 Gemini에 붙여 넣어요</li>
                <li>AI가 보여 주는 특징 카드를 확인해요</li>
            </ol>
            <p className="iv-hint">AI가 쓰는 건 이야기의 <b>첫 문장</b>뿐이에요. 나머지는 내가 써요. 이 단계는 <b>나중에 해도 돼요</b> — 작가의 책상에서는 설정서 없이도 글을 쓸 수 있어요.</p>
            <CopyAnswers answers={answers} />
            <div className="iv-nav">
                <button className="iv-back" onClick={back}>← 뒤로</button>
                <button className="iv-back" onClick={onList}>내 답안 보기·고치기</button>
            </div>
        </div>
    )
}

function Review({ answers, onFix, back }: { answers: Answers; onFix: (index: number) => void; back: () => void }) {
    return (
        <div className="iv-step">
            <h2 className="iv-q" tabIndex={-1}>내 답안</h2>
            <p className="iv-hint">고친 뒤에는 다시 복사해서 AI에게 붙여 넣어요.</p>
            <CopyAnswers answers={answers} />
            {CHAPTERS.map((chapter, c) => (
                <section key={chapter} className="iv-sec">
                    <h3>{chapter}</h3>
                    <ul>
                        {QUESTIONS.map((q, k) => {
                            if (q.c !== c || q.t === 'ai') return null
                            const value = answerValue(q, answers)
                            return (
                                <li key={q.n}>
                                    <div>
                                        <p className="iv-ask">{questionTitle(q, answers)}</p>
                                        <p className={value ? 'iv-ans' : 'iv-ans none'}>{value || '(답 안 함)'}</p>
                                    </div>
                                    <button className="iv-back" data-fix={k} onClick={() => onFix(k)} aria-label={`${q.k} 고치기`}>고치기</button>
                                </li>
                            )
                        })}
                    </ul>
                </section>
            ))}
            <div className="iv-nav"><button className="iv-back" onClick={back}>← 복사 안내 보기</button></div>
        </div>
    )
}
