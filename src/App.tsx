
import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import { supabase } from './lib/supabase'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import Dashboard from './pages/Dashboard'
import Editor from './pages/Editor'
import Viewer from './pages/Viewer'
import Gallery from './pages/Gallery'
import Writer from './pages/Writer'
import WriterTeacher from './pages/WriterTeacher'
import Together from './pages/Together'
import Desk from './pages/Desk'
import Profile from './pages/Profile'
import Navbar from './components/Navbar'
import { startSync, stopSync } from './lib/writerSync'

// Layout component to conditionally show Navbar
function Layout({ children }: { children: React.ReactNode }) {
    const location = useLocation()
    // Hide navbar on Editor and Viewer pages
    const hideNavbar = location.pathname.startsWith('/edit/') || location.pathname.startsWith('/view/')

    return (
        <>
            {!hideNavbar && <Navbar />}
            {children}
        </>
    )
}

function App() {
    const { setSession } = useAuthStore()

    useEffect(() => {
        // 로그인한 사람이면 AI 작가 기록을 계정 서랍과 합쳐 맞춘다 (같은 사람이면 한 번만 시작됨)
        const sync = (uid: string | undefined) => { if (uid) startSync(uid); else stopSync() }

        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session)
            sync(session?.user.id)
        })

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session)
            sync(session?.user.id)
        })

        return () => subscription.unsubscribe()
    }, [setSession])

    return (
        <BrowserRouter>
            <Layout>
                <Routes>
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/gallery" element={<Gallery />} />
                    <Route path="/writer" element={<Writer />} />
                    <Route path="/writer/teacher" element={<WriterTeacher />} />
                    <Route path="/together" element={<Together />} />
                    <Route path="/desk" element={<Desk />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/edit/:bookId" element={<Editor />} />
                    <Route path="/view/:bookId" element={<Viewer />} />
                </Routes>
            </Layout>
        </BrowserRouter>
    )
}

export default App
