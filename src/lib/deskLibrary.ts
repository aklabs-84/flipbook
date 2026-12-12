// 서재에 저장해 둔 글을 AI 작가의 "내 글 책장"에 자동으로 담는다.
// 목록(가벼움)을 한 번 보고, 지난번 이후에 바뀐 글만 불러온다. 책장에서 뺀 글은 다시 고치기 전까지 안 담긴다.
import { useWriterStore } from '../store/writerStore'
import { deskGet, deskList, loadDeskSession, ownText } from './desk'

const SYNC_KEY = 'desk.libsync'
const MIN_CHARS = 10

export async function syncDeskLibrary(): Promise<void> {
  const session = loadDeskSession()
  if (!session) return
  const mark = `${session.key.slice(0, 4)}|`
  let since = ''
  try { const v = localStorage.getItem(SYNC_KEY) ?? ''; if (v.startsWith(mark)) since = v.slice(mark.length) } catch { /* 무시 */ }
  try {
    const rows = (await deskList(session.key)).filter(p => p.updated_at > since && p.len >= MIN_CHARS).sort((a, b) => a.updated_at.localeCompare(b.updated_at))
    for (const p of rows) {
      const g = await deskGet(session.key, p.id)
      const text = ownText(g.body, g.memo).trim()
      if (text.length >= MIN_CHARS && useWriterStore.getState().addToLibrary({ source: 'desk', ref: g.id, title: g.title.trim() || '(제목 없음)', text, genre: g.genre }) === 'full') return
      try { localStorage.setItem(SYNC_KEY, mark + p.updated_at) } catch { /* 무시 */ }
    }
  } catch { /* 연결이 안 되면 다음에 들어올 때 다시 */ }
}
