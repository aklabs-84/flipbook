import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../styles/together.css'
import Footer from '../components/together/Footer'
import { useAuthStore } from '../store/authStore'
import { amTeacher, registerTeacher } from '../lib/relay'
import { copyDeskKey, downloadDeskKey, loadDeskSession, maskDeskKey, type DeskSession } from '../lib/desk'
import { whenSynced } from '../lib/writerSync'

export default function Profile() {
  const { user, signOut, isInitialized } = useAuthStore()
  const [teacher, setTeacher] = useState<boolean | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  // 작가의 책상 열쇠 코드 (계정 서랍에서 따라온 것까지 기다렸다가 읽는다)
  const [deskKey, setDeskKey] = useState<DeskSession | null>(null)
  const [keyLoading, setKeyLoading] = useState(true)
  const [showKey, setShowKey] = useState(false)
  const [keyCopied, setKeyCopied] = useState(false)

  useEffect(() => {
    if (!user) return
    let off = false
    setKeyLoading(true)
    void whenSynced(user.id).then(() => { if (!off) { setDeskKey(loadDeskSession()); setKeyLoading(false) } })
    return () => { off = true }
  }, [user])

  useEffect(() => {
    if (!user) return
    amTeacher().then(setTeacher).catch(() => setTeacher(false))
  }, [user])

  async function register() {
    setBusy(true); setErr(''); setOk('')
    try {
      await registerTeacher(code)
      setTeacher(true); setCode(''); setOk('선생님으로 등록했어요! 이제 선생님 화면이 코드 없이 열려요.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : '잠시 후 다시 해 보세요')
    } finally { setBusy(false) }
  }

  const how = user?.app_metadata?.provider === 'kakao' ? '카카오' : user?.app_metadata?.provider === 'google' ? '구글' : (user?.app_metadata?.provider ?? '-')

  if (!isInitialized) return <div className="tg"><div className="wrap"><p className="sub">불러오는 중…</p></div><Footer /></div>

  return (
    <div className="tg">
      <div className="wrap">
        <h1>🙋 내 정보</h1>
        {!user ? (
          <div className="card">
            <p>로그인하면 내 정보를 볼 수 있어요.</p>
            <div className="row"><Link className="btn" to="/login">로그인</Link></div>
          </div>
        ) : (
          <>
            <div className="card" style={{ marginBottom: 14 }}>
              <b>로그인한 계정</b>
              <p style={{ margin: '8px 0 0' }}>{user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0]}</p>
              <p className="sub" style={{ margin: '2px 0 0' }}>{user.email} · {how} 로그인</p>
            </div>

            <div className="card" style={{ marginBottom: 14 }}>
              <b>내 열쇠 코드 (작가의 책상)</b>
              {keyLoading ? (
                <p className="sub" style={{ margin: '8px 0 0' }}>불러오는 중…</p>
              ) : deskKey ? (
                <>
                  <p style={{ margin: '8px 0 0' }}>별명 · {deskKey.nickname}</p>
                  <p style={{ margin: '6px 0 0', font: '700 22px/1.4 monospace', letterSpacing: '.1em' }} aria-label="열쇠 코드">
                    {showKey ? deskKey.key : maskDeskKey(deskKey.key)}
                  </p>
                  <p className="sub" style={{ margin: '4px 0 0' }}>이 계정으로 로그인하면 열쇠 코드 없이도 내 글이 열려요. 코드는 로그인 없이 다른 기기에서 열 때 필요해요.</p>
                  <div className="row" style={{ marginTop: 12 }}>
                    <button className="btn ghost" type="button" onClick={() => setShowKey(v => !v)}>{showKey ? '가리기' : '보기'}</button>
                    <button className="btn ghost" type="button" onClick={() => void copyDeskKey(deskKey.key).then(setKeyCopied)}>{keyCopied ? '복사했어요 ✓' : '복사하기'}</button>
                    <button className="btn ghost" type="button" onClick={() => downloadDeskKey(deskKey)}>파일로 저장</button>
                  </div>
                </>
              ) : (
                <p style={{ margin: '8px 0 0' }}>아직 작가의 책상이 없어요. <Link to="/desk">작가의 책상 가기</Link></p>
              )}
            </div>

            <div className="card" style={{ marginBottom: 14 }}>
              <b>선생님 등록</b>
              {teacher ? (
                <p style={{ margin: '8px 0 0' }}>✅ 선생님으로 등록됨. <Link to="/together">이야기 교실</Link>의 선생님 화면이 코드 없이 열려요.</p>
              ) : (
                <form onSubmit={e => { e.preventDefault(); void register() }}>
                  <p className="sub" style={{ margin: '4px 0 0' }}>선생님 코드를 한 번만 넣으면, 이 계정은 다음부터 코드 없이 선생님 화면에 들어가요.</p>
                  <label className="fld" htmlFor="pf-tc">선생님 코드</label>
                  <input id="pf-tc" type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} />
                  {err && <div className="err" role="alert">{err}</div>}
                  <div className="row" style={{ marginTop: 12 }}>
                    <button className="btn" type="submit" disabled={busy || !code}>{busy ? '확인 중…' : '선생님으로 등록'}</button>
                  </div>
                </form>
              )}
              {ok && <div className="cmsg good" style={{ marginTop: 8 }}>{ok}</div>}
            </div>

            <div className="row">
              <button className="btn ghost" type="button" onClick={() => void signOut()}>로그아웃</button>
            </div>
          </>
        )}
      </div>
      <Footer />
    </div>
  )
}
