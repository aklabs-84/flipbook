// 공유 링크 도장 찍는 함수: "로그인한 책 주인 + 공개된 책"일 때만 그 책 한 권짜리 링크를 만들어 준다.
// 도장 글자(GATE_COOKIE_SECRET)는 이 서버 안에서만 쓴다. 문지기(middleware.js)가 같은 방식으로 도장을 확인한다.
import { createHmac } from 'node:crypto'

const BOOK_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' })

  const secret = process.env.GATE_COOKIE_SECRET
  const supaUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!secret || !supaUrl || !anonKey) return res.status(500).json({ error: '서버 설정이 필요해요' })

  // 같은 사이트에서 온 요청만 (보조 수단)
  const origin = req.headers.origin
  if (origin && req.headers.host && new URL(origin).host !== req.headers.host) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  const bookId = req.body && typeof req.body.bookId === 'string' ? req.body.bookId.trim() : ''
  if (!BOOK_ID_RE.test(bookId)) return res.status(400).json({ error: '책 번호가 올바르지 않아요' })

  const auth = String(req.headers.authorization || '')
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) return res.status(401).json({ error: '로그인이 필요해요' })

  try {
    // 1) 로그인한 사람이 누구인지 Supabase에 확인
    const userRes = await fetch(`${supaUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    })
    if (!userRes.ok) return res.status(401).json({ error: '로그인이 필요해요' })
    const user = await userRes.json()
    if (!user || !user.id) return res.status(401).json({ error: '로그인이 필요해요' })

    // 2) 그 사람의 권한으로 책을 읽어 주인·공개 여부 확인
    const bookRes = await fetch(
      `${supaUrl}/rest/v1/books?id=eq.${bookId}&select=id,user_id,is_public`,
      { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } },
    )
    if (!bookRes.ok) return res.status(502).json({ error: '책 정보를 확인하지 못했어요' })
    const rows = await bookRes.json()
    const book = Array.isArray(rows) ? rows[0] : null
    if (!book || book.user_id !== user.id) return res.status(403).json({ error: '내 책만 공유할 수 있어요' })
    if (!book.is_public) return res.status(409).json({ error: '비공개 책은 공유할 수 없어요. 설정에서 공개로 바꿔 주세요.' })

    // 3) 도장 찍기
    const sig = createHmac('sha256', secret).update(`share:${bookId}`).digest('base64url')
    const host = req.headers.host || ''
    const proto = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https'
    return res.status(200).json({ url: `${proto}://${host}/view/${bookId}?s=${sig}` })
  } catch (err) {
    console.error('share sign failed', err && err.message)
    return res.status(502).json({ error: '링크를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.' })
  }
}
