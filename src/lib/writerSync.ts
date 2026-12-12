// AI 작가 계정 서랍 동기화 — 로그인하면 이 브라우저의 기록을 계정 서랍(writer_vault)과 합치고,
// 이후 바뀔 때마다 몇 초 뒤 한 번만 올린다. 로그인 안 한 사람은 이 파일이 아무것도 하지 않는다.
import { supabase } from './supabase'
import { useWriterStore } from '../store/writerStore'
import { applyXp, LIBRARY_XP, MAX_LIBRARY, STAMP_XP } from './writerPrompt'
import { clearAnswers, loadAnswers, saveAnswers } from '../data/interview'
import type { Answers } from '../data/interview'
import { clearDeskSession, loadDeskSession, saveDeskDraft, saveDeskSession } from './desk'
import type { DeskSession } from './desk'
import type { LibraryItem, QuestRecord, StampKind, Stats, Writer } from '../types/writer'

export interface Vault {
    v: 1
    writer: Writer | null
    quests: QuestRecord[]
    activeQuestId: string | null
    library: LibraryItem[]
    libXp: string[]
    answers: Answers
    desk: DeskSession | null
    // 합치다 밀려난 예전 열쇠 코드 (글을 잃지 않게 보관만 한다)
    deskOld: DeskSession[]
}

const OWNER_KEY = 'ai-writer-owner'
const PUSH_DELAY = 4000
const STAT_BY_STAMP: Record<StampKind, keyof Stats> = { adopt: 'expression', fix: 'imagination', discard: 'judgment' }

// ---------- 이 브라우저의 기록 ----------
export function snapshotLocal(): Vault {
    const s = useWriterStore.getState()
    return {
        v: 1, writer: s.writer, quests: s.quests, activeQuestId: s.activeQuestId,
        library: s.library, libXp: s.libXp, answers: loadAnswers(), desk: loadDeskSession(), deskOld: [],
    }
}

const isEmpty = (v: Vault) =>
    !v.writer && v.quests.length === 0 && v.library.length === 0 && v.libXp.length === 0 && Object.keys(v.answers).length === 0 && !v.desk

function applyLocal(v: Vault) {
    useWriterStore.setState({
        writer: v.writer, quests: v.quests, activeQuestId: v.activeQuestId, library: v.library, libXp: v.libXp,
    })
    saveAnswers(v.answers)
    if (v.desk) saveDeskSession(v.desk)
}

// ---------- 합치기 (순수 함수: 입력만으로 결과가 정해진다) ----------
const stampedCount = (q: QuestRecord) => q.stanzas.filter((s) => s.stamp).length
const wRank = (w: Writer | null) => (w ? w.level * 100000 + w.xp : -1)

export function mergeVaults(a: Vault, b: Vault): Vault {
    // 레벨·경험치가 더 높은 쪽을 바탕(base)으로 삼고, 다른 쪽(other)에만 있던 활동의 경험치를 더한다
    const [base, other] = wRank(a.writer) >= wRank(b.writer) ? [a, b] : [b, a]

    // 퀘스트: 번호가 같으면 도장이 더 많이 찍힌 쪽
    const qMap = new Map<string, QuestRecord>()
    for (const q of [...other.quests, ...base.quests]) {
        const old = qMap.get(q.id)
        if (!old || stampedCount(q) >= stampedCount(old)) qMap.set(q.id, q)
    }
    const quests = [...qMap.values()].sort((x, y) => x.createdAt.localeCompare(y.createdAt))

    // 내 글 책장: 같은 글(출처+번호)이면 더 최근 것, 가득 차면 최근 것부터 남김
    const lMap = new Map<string, LibraryItem>()
    for (const it of [...other.library, ...base.library]) {
        const k = `${it.source}:${it.ref}`
        const old = lMap.get(k)
        if (!old || it.addedAt >= old.addedAt) lMap.set(k, it)
    }
    const library = [...lMap.values()].sort((x, y) => y.addedAt.localeCompare(x.addedAt)).slice(0, MAX_LIBRARY)

    const libXp = [...new Set([...base.libXp, ...other.libXp])]

    // 다른 쪽에만 있던 활동의 경험치 보너스
    let writer = base.writer
    if (writer) {
        const baseQ = new Set(base.quests.map((q) => q.id))
        const baseL = new Set(base.libXp)
        let gain = 0
        const stats = { ...writer.stats }
        for (const q of other.quests) {
            if (baseQ.has(q.id)) continue
            for (const st of q.stanzas) {
                if (!st.stamp) continue
                gain += STAMP_XP[st.stamp]
                stats[STAT_BY_STAMP[st.stamp]] += 1
                stats.persistence += 1
            }
        }
        for (const k of other.libXp) if (!baseL.has(k)) gain += LIBRARY_XP
        if (gain > 0) {
            const { level, xp } = applyXp(writer.level, writer.xp, gain)
            writer = { ...writer, level, xp, stats }
        }
    }

    const activeQuestId = quests.some((q) => q.id === base.activeQuestId) ? base.activeQuestId : null
    // 인터뷰 답안: 바탕 쪽이 우선, 비어 있던 칸은 다른 쪽 것으로 채움
    const answers: Answers = { ...other.answers, ...base.answers }

    // 책상 열쇠: 계정 쪽(b가 계정이라고 가정하지 않고) 바탕 쪽을 쓰고, 다른 열쇠는 보관
    const keys = [base.desk, other.desk, ...base.deskOld, ...other.deskOld].filter((d): d is DeskSession => !!d)
    const uniq: DeskSession[] = []
    for (const k of keys) if (!uniq.some((u) => u.key === k.key)) uniq.push(k)
    return { v: 1, writer, quests, activeQuestId, library, libXp, answers, desk: uniq[0] ?? null, deskOld: uniq.slice(1) }
}

// ---------- 서버 읽기·쓰기 ----------
type VaultRow = { data: Vault; updated_at: string }
interface Table {
    select: (cols: string) => { eq: (c: string, v: string) => { maybeSingle: () => Promise<{ data: unknown; error: { message: string } | null }> } }
    upsert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }>
}
const table = () => (supabase as unknown as { from: (n: string) => Table }).from('writer_vault')

let userId: string | null = null
let lastRemoteAt = ''      // 서버 서랍의 마지막 고친 시각 (내가 아는 것)
let lastSent = ''          // 마지막으로 서버에 올린 내용 (같으면 또 올리지 않음)
let timer: ReturnType<typeof setTimeout> | null = null
let unsub: (() => void) | null = null
let busy: Promise<void> = Promise.resolve()
let ready: Promise<boolean> = Promise.resolve(false)   // 첫 합치기 결과

async function fetchRemote(uid: string): Promise<VaultRow | null> {
    const { data, error } = await table().select('data, updated_at').eq('user_id', uid).maybeSingle()
    if (error) throw new Error(error.message)
    return (data as VaultRow | null) ?? null
}

async function upload(uid: string, v: Vault) {
    const text = JSON.stringify(v)
    if (text === lastSent) return
    const at = new Date().toISOString()
    const { error } = await table().upsert({ user_id: uid, data: v, updated_at: at })
    if (error) throw new Error(error.message)
    lastSent = text
    lastRemoteAt = at
}

// 서버 것과 합쳐서 이 브라우저에 적용하고, 달라졌으면 서버에도 올린다
async function reconcile(uid: string) {
    const remote = await fetchRemote(uid)
    const local = snapshotLocal()
    const foreign = (() => { try { const o = localStorage.getItem(OWNER_KEY); return !!o && o !== uid } catch { return false } })()
    let merged: Vault
    if (foreign) {
        // 이 브라우저 기록이 다른 계정의 것이면 섞지 않고 내 서랍으로 바꾼다
        merged = remote?.data ?? snapshotEmpty()
    } else if (!remote) merged = local
    else merged = mergeVaults(local, remote.data)
    if (remote) lastRemoteAt = remote.updated_at
    if (JSON.stringify(merged) !== JSON.stringify(local)) applyLocal(merged)
    try { localStorage.setItem(OWNER_KEY, uid) } catch { /* 무시 */ }
    if (!isEmpty(merged) && (!remote || JSON.stringify(merged) !== JSON.stringify(remote.data))) await upload(uid, merged)
    else if (remote) lastSent = JSON.stringify(merged)
}

const snapshotEmpty = (): Vault => ({ v: 1, writer: null, quests: [], activeQuestId: null, library: [], libXp: [], answers: {}, desk: null, deskOld: [] })

const queue = (fn: () => Promise<void>) => { busy = busy.then(fn).catch(() => { /* 저장 실패는 브라우저에 남아 있으니 다음 기회에 */ }); return busy }

function schedulePush() {
    if (!userId) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { void flush() }, PUSH_DELAY)
}

// 서랍이 더 새것이면 먼저 합친 뒤 올린다 (다른 기기가 바꾼 걸 덮어쓰지 않게)
export function flush(): Promise<void> {
    const uid = userId
    if (!uid) return Promise.resolve()
    if (timer) { clearTimeout(timer); timer = null }
    return queue(async () => {
        const remote = await fetchRemote(uid)
        if (remote && remote.updated_at > lastRemoteAt) await reconcile(uid)
        else await upload(uid, snapshotLocal())
    })
}

const onVisible = () => {
    if (document.visibilityState === 'hidden') void flush()
    else if (userId) void queue(async () => {
        // 화면으로 돌아왔을 때: 가벼운 확인(시각만) 후 새것이 있을 때만 전체 합치기
        const { data } = await table().select('updated_at').eq('user_id', userId as string).maybeSingle()
        const at = (data as { updated_at: string } | null)?.updated_at
        if (at && at > lastRemoteAt) await reconcile(userId as string)
    })
}

// ---------- 시작·끝 ----------
export function startSync(uid: string) {
    if (userId === uid) return
    stopSync()
    userId = uid
    // 첫 합치기가 끝났는지 알려 주는 신호 (책상이 "열쇠 없음"이라고 잘못 판단하지 않게)
    ready = new Promise<boolean>((resolve) => {
        void queue(async () => {
            try { await reconcile(uid); resolve(true) } catch (e) { resolve(false); throw e }
        })
    })
    unsub = useWriterStore.subscribe(() => schedulePush())
    document.addEventListener('visibilitychange', onVisible)
}

export function stopSync() {
    if (timer) { clearTimeout(timer); timer = null }
    unsub?.(); unsub = null
    document.removeEventListener('visibilitychange', onVisible)
    userId = null; lastRemoteAt = ''; lastSent = ''; ready = Promise.resolve(false)
}

// 이 계정의 서랍 합치기가 끝날 때까지 기다린다. 끝났으면 true, 실패·시간 초과면 false
// (자식 화면의 효과가 App보다 먼저 돌 수 있어서, 시작될 때까지 잠깐 기다린다)
export async function whenSynced(uid: string, waitMs = 6000): Promise<boolean> {
    const t0 = Date.now()
    while (userId !== uid) {
        if (Date.now() - t0 > waitMs) return false
        await new Promise((r) => setTimeout(r, 100))
    }
    return ready
}

// 로그아웃: 마지막으로 올린 뒤, 성공했을 때만 이 브라우저에서 지운다 (같이 쓰는 컴퓨터에서 다음 사람과 섞이지 않게)
export async function syncAndClearOnSignOut() {
    if (!userId) return
    try {
        if (timer) { clearTimeout(timer); timer = null }
        const uid = userId
        await queue(async () => { await upload(uid, snapshotLocal()) })
        await busy
        if (lastSent !== JSON.stringify(snapshotLocal())) return // 올리지 못했으면 지우지 않는다
        useWriterStore.getState().reset()
        clearAnswers(); clearDeskSession(); saveDeskDraft(null)
        try { localStorage.removeItem(OWNER_KEY) } catch { /* 무시 */ }
    } finally {
        stopSync()
    }
}
