import { useEffect, useState } from 'react'
import { useParams, useLocation, useSearchParams, Link } from 'react-router-dom'
import { useBookStore } from '../store/bookStore'
import { useUIStore } from '../store/uiStore'
import { useAuthStore } from '../store/authStore'
import { useResponsiveBook } from '../hooks/useResponsive'
import Book from '../components/Book'
import PasswordGate from '../components/PasswordGate'
import AudioController from '../components/AudioController'
import { useAudio } from '../hooks/useAudio'
import Modal from '../components/Modal'
import { Volume2, BookOpen, MousePointer } from 'lucide-react'

export default function Viewer() {
    const { bookId } = useParams()
    // 갤러리에서 들어온 경우, 나가기를 누르면 갤러리로 돌아간다
    const fromGallery = useLocation().state?.from === '/gallery'
    // 책 주인이 만든 공유 링크(?shared=1)로 들어온 사람은 이 책만 본다 → 다른 화면으로 가는 버튼을 숨긴다
    const isShared = useSearchParams()[0].get('shared') === '1'
    const {
        fetchBookDetails,
        resetBook,
        title,
        passwordHash,
        checkPassword,
        initDummyData,
        bookType
    } = useBookStore()
    const { setLoading } = useUIStore()

    const [isAuthorized, setIsAuthorized] = useState(false)
    const [isCheckingAuth, setIsCheckingAuth] = useState(true)
    const [showWelcomeModal, setShowWelcomeModal] = useState(false)
    const [notFound, setNotFound] = useState(false)

    const {
        playPageFlip,
        toggleMute,
        isMuted,
        bgmVolume,
        changeBgmVolume,
        isBgmPlaying,
        toggleBgmPlay,
        isBgmMuted,
        toggleBgmMute,
        sfxVolume,
        changeSfxVolume,
        typingSpeed,
        changeTypingSpeed,
        isTypewriterEnabled,
        toggleTypewriter
    } = useAudio()

    useResponsiveBook({ mobileHeaderOffset: 64 })

    useEffect(() => {
        resetBook()
        if (bookId) {
            setLoading(true)
            fetchBookDetails(bookId).then((ok) => {
                setLoading(false)
                setIsCheckingAuth(false)
                if (!ok) setNotFound(true)
            })
        } else {
            initDummyData()
            setIsCheckingAuth(false)
            setIsAuthorized(true) // Helper for dev
        }
    }, [bookId, fetchBookDetails, resetBook, setLoading, initDummyData])

    useEffect(() => {
        // Show welcome modal when authorized and loading is done
        if (isAuthorized && !isCheckingAuth) {
            setShowWelcomeModal(true)
        }
    }, [isAuthorized, isCheckingAuth])

    useEffect(() => {
        // Auto-authorize if no password
        if (!isCheckingAuth && !passwordHash) {
            setIsAuthorized(true)
        }
    }, [passwordHash, isCheckingAuth])

    const { user } = useAuthStore()

    // Book not found, or private and viewer isn't the owner
    if (!isCheckingAuth && notFound) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-warm-cream font-sans text-earth-brown p-4">
                <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center border-4 border-mustard-yellow/20">
                    <div className="text-6xl mb-6">📕</div>
                    <h2 className="text-2xl font-black mb-2 text-earth-brown">작품을 찾을 수 없어요</h2>
                    <p className="text-earth-brown/70 mb-8 font-medium">
                        비공개 작품이거나, 링크가 잘못되었거나<br />
                        삭제된 작품일 수 있어요.
                    </p>
                    {!isShared && (
                    <Link
                        to="/gallery"
                        className="block w-full py-4 bg-brand-purple text-white font-bold rounded-xl shadow-lg hover:shadow-xl hover:bg-indigo-600 transition-all transform hover:-translate-y-1"
                    >
                        전시관으로 가기
                    </Link>
                    )}
                </div>
            </div>
        )
    }

    const handlePasswordSubmit = async (password: string) => {
        const isValid = await checkPassword(password)
        if (isValid) {
            setIsAuthorized(true)
            return true
        }
        return false
    }

    // 1. Loading State
    if (isCheckingAuth) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-warm-cream">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-mustard-yellow/30 border-t-mustard-yellow rounded-full animate-spin"></div>
                    <span className="font-bold text-earth-brown animate-pulse">페이지를 준비 중입니다...</span>
                </div>
            </div>
        )
    }

    // 2. Password Gate (Already Themed in Component)
    if (!isAuthorized && passwordHash) {
        return (
            <PasswordGate
                bookTitle={title}
                onPasswordSubmit={handlePasswordSubmit}
            />
        )
    }

    // 3. Main Viewer
    return (
        <div className="h-screen flex flex-col bg-warm-cream overflow-hidden relative font-sans text-earth-brown">
            {/* Background Decoration */}
            <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#F39233 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>

            {/* Minimal Header */}
            <header className="absolute top-0 left-0 right-0 h-14 md:h-20 flex items-start pt-3 md:pt-6 px-3 md:px-6 justify-between z-10 pointer-events-none">
                <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2 min-w-0">
                    {!isShared && <Link
                        to={fromGallery || !user ? '/gallery' : '/dashboard'}
                        className="group flex items-center gap-1.5 md:gap-2 bg-white/80 backdrop-blur-md border border-white/50 px-2.5 md:px-4 py-1.5 md:py-2 rounded-2xl shadow-sm hover:shadow-md hover:bg-white transition-all text-earth-brown hover:text-carrot-orange shrink-0"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4 transition-transform group-hover:-translate-x-1">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                        </svg>
                        <span className="font-bold text-xs md:text-sm">나가기</span>
                    </Link>}
                    {!user && !isShared && (
                        <Link
                            to="/login"
                            state={{ from: `/view/${bookId}` }}
                            className="flex items-center gap-1.5 md:gap-2 bg-brand-purple text-white px-2.5 md:px-4 py-1.5 md:py-2 rounded-2xl shadow-sm hover:shadow-md hover:bg-indigo-600 transition-all text-xs md:text-sm font-bold truncate"
                        >
                            <span className="hidden sm:inline">회원가입하고 더 보기</span>
                            <span className="sm:hidden">회원가입</span>
                        </Link>
                    )}
                </div>

                {/* Title */}
                <h1 className="hidden md:block font-bold text-earth-brown bg-white/80 backdrop-blur-md border border-white/50 px-6 py-2 rounded-2xl shadow-sm text-sm pointer-events-auto opacity-0 hover:opacity-100 transition-opacity translate-y-[-10px] hover:translate-y-0 duration-300">
                    {title}
                </h1>

                <div className="pointer-events-auto shrink-0">
                    <AudioController
                        isMuted={isMuted}
                        toggleMute={toggleMute}
                        isBgmPlaying={isBgmPlaying}
                        toggleBgmPlay={toggleBgmPlay}
                        bgmVolume={bgmVolume}
                        changeBgmVolume={changeBgmVolume}
                        isBgmMuted={isBgmMuted}
                        toggleBgmMute={toggleBgmMute}
                        sfxVolume={sfxVolume}
                        changeSfxVolume={changeSfxVolume}
                        typingSpeed={typingSpeed}
                        changeTypingSpeed={changeTypingSpeed}
                        isTypewriterEnabled={isTypewriterEnabled}
                        toggleTypewriter={toggleTypewriter}
                        bookType={bookType}
                    />
                </div>
            </header>

            {/* BGM & Guide Modal */}
            <Modal
                isOpen={showWelcomeModal}
                onClose={() => {
                    setShowWelcomeModal(false)
                    // Try to play BGM on interaction if not playing
                    if (!isBgmPlaying && !isBgmMuted) {
                        toggleBgmPlay()
                    }
                }}
                title="환영합니다! 👋"
                actions={
                    <button
                        onClick={() => {
                            setShowWelcomeModal(false)
                            // Try to play BGM on interaction
                            if (!isBgmPlaying && !isBgmMuted) {
                                toggleBgmPlay()
                            }
                        }}
                        className="w-full py-3 bg-brand-purple text-white rounded-xl font-bold shadow-lg hover:bg-indigo-600 transition-all flex items-center justify-center gap-2"
                    >
                        <span>책 읽기 시작</span>
                        <BookOpen className="w-4 h-4" />
                    </button>
                }
            >
                <div className="flex flex-col gap-6">
                    <div className="bg-mustard-yellow/10 p-4 rounded-2xl border border-mustard-yellow/20 flex items-start gap-3">
                        <div className="p-2 bg-white rounded-full shadow-sm text-mustard-yellow shrink-0">
                            <Volume2 className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="font-bold text-earth-brown mb-1">배경음악이 재생됩니다 🎵</h4>
                            <p className="text-sm text-earth-brown/80 leading-relaxed">
                                이 책에는 배경음악이 포함되어 있습니다.
                                <br />
                                놀라지 마세요! 상단 설정창에서 언제든지 끄거나 볼륨을 조절할 수 있어요.
                            </p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h4 className="font-bold text-gray-700 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-purple" />
                            이렇게 읽어보세요
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 flex flex-col items-center text-center gap-2">
                                <div className="p-2 bg-white rounded-lg shadow-sm">
                                    <MousePointer className="w-4 h-4 text-gray-400" />
                                </div>
                                <span className="text-xs font-bold text-gray-600">클릭하거나 터치해서<br />페이지 넘기기</span>
                            </div>
                            <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 flex flex-col items-center text-center gap-2">
                                <div className="p-2 bg-white rounded-lg shadow-sm flex gap-1">
                                    <div className="w-4 h-4 border border-gray-300 rounded flex items-center justify-center text-[8px] font-bold text-gray-400">←</div>
                                    <div className="w-4 h-4 border border-gray-300 rounded flex items-center justify-center text-[8px] font-bold text-gray-400">→</div>
                                </div>
                                <span className="text-xs font-bold text-gray-600">키보드 방향키로<br />이동 가능</span>
                            </div>
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Book Stage */}
            <main className="flex-1 flex items-center justify-center relative perspective-3000 overflow-hidden pt-16 md:pt-0">
                <div className="relative transform-style-3d transition-transform duration-300 drop-shadow-2xl">
                    <Book
                        onFlipPage={playPageFlip}
                        isLocked={true}
                        showRestart
                        typingSpeed={typingSpeed}
                        isTypewriterEnabled={isTypewriterEnabled}
                    />
                </div>
            </main>
        </div>
    )
}
