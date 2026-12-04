
import { useEffect, useRef, useState, useCallback } from 'react'
import { Howl, Howler } from 'howler'
import { useBookStore } from '../store/bookStore'

export const useAudio = () => {
    const { bgmUrl } = useBookStore()

    // Global Mute (Master Switch)
    const [isMuted, setIsMuted] = useState(false)

    // BGM States
    const [bgmVolume, setBgmVolume] = useState(0.2)
    const [isBgmPlaying, setIsBgmPlaying] = useState(false)
    const [isBgmMuted, setIsBgmMuted] = useState(false)
    const bgmRef = useRef<Howl | null>(null)
    const bgmIdRef = useRef<number | undefined>(undefined)
    const bgmMutedRef = useRef(false)

    // 같은 소리 번호로 틀어서, 두 번 불러도 음악이 겹치지 않게 한다
    const startBgm = useCallback(() => {
        const sound = bgmRef.current
        if (sound) bgmIdRef.current = sound.play(bgmIdRef.current)
    }, [])

    // SFX States
    const [sfxVolume, setSfxVolume] = useState(1.0)
    // Typewriter Speed (ms delay) - Lower is faster
    const [typingSpeed, setTypingSpeed] = useState(50)
    const [isTypewriterEnabled, setIsTypewriterEnabled] = useState(true)
    const sfxRef = useRef<Howl | null>(null)

    const [audioContextUnlocked, setAudioContextUnlocked] = useState(false)

    // Unlock Audio Context on first interaction
    useEffect(() => {
        const unlockAudio = () => {
            if (Howler.ctx.state === 'suspended') {
                Howler.ctx.resume().then(() => {
                    setAudioContextUnlocked(true)
                })
            } else {
                setAudioContextUnlocked(true)
            }
        }
        document.addEventListener('click', unlockAudio)
        document.addEventListener('touchstart', unlockAudio)
        document.addEventListener('keydown', unlockAudio)

        return () => {
            document.removeEventListener('click', unlockAudio)
            document.removeEventListener('touchstart', unlockAudio)
            document.removeEventListener('keydown', unlockAudio)
        }
    }, [])

    // Load SFX
    useEffect(() => {
        sfxRef.current = new Howl({
            src: ['/sounds/page-flip.mp3'],
            volume: 1.0,
            preload: true,
            onload: () => console.log("SFX Loaded"),
            onloaderror: (_id, err) => console.warn("SFX Load Error:", err)
        })
        return () => {
            sfxRef.current?.unload()
        }
    }, [])

    // SFX Volume Update
    useEffect(() => {
        if (sfxRef.current) {
            // If master mute is on, volume is 0. Otherwise use sfxVolume.
            sfxRef.current.volume(isMuted ? 0 : sfxVolume)
        }
    }, [sfxVolume, isMuted])

    // Load/Init BGM — 재생기는 음악 주소가 바뀔 때만 새로 만든다.
    // (첫 클릭 때 다시 만들면 아이폰·사파리에서 '누른 순간'을 놓쳐 재생이 막힌다)
    useEffect(() => {
        if (!bgmUrl) return

        const sound: Howl = new Howl({
            src: [bgmUrl],
            html5: true,
            loop: true,
            volume: bgmMutedRef.current ? 0 : bgmVolume,
            autoplay: false, // Manual control
            preload: true,
            onplay: () => setIsBgmPlaying(true),
            onpause: () => setIsBgmPlaying(false),
            onstop: () => setIsBgmPlaying(false),
            onend: () => { if (!sound.loop()) setIsBgmPlaying(false) },
            onloaderror: (_id, err) => console.error("BGM Load Error:", err),
            // 브라우저가 막으면, 다음 터치로 잠금이 풀릴 때 다시 튼다
            onplayerror: (id) => {
                setIsBgmPlaying(false)
                sound.once('unlock', () => { sound.play(id) })
            }
        })

        bgmRef.current = sound
        bgmIdRef.current = undefined

        // 이미 화면을 누른 뒤에 음악이 정해졌으면 바로 튼다
        if (audioContextUnlocked && !bgmMutedRef.current) startBgm()

        // Cleanup on unmount or URL change
        return () => {
            sound.unload()
            bgmRef.current = null
            bgmIdRef.current = undefined
            setIsBgmPlaying(false)
        }
    }, [bgmUrl])

    // 첫 클릭·터치 뒤 자동 재생 (이미 틀었으면 그대로)
    useEffect(() => {
        if (audioContextUnlocked && !isMuted && !isBgmMuted) startBgm()
    }, [audioContextUnlocked])

    // BGM Volume/Mute Update
    useEffect(() => {
        bgmMutedRef.current = isMuted || isBgmMuted
        if (bgmRef.current) {
            const effectiveVolume = (isMuted || isBgmMuted) ? 0 : bgmVolume
            bgmRef.current.volume(effectiveVolume)

            // If muted, pause? No, just volume 0 is better for "mute" behavior usually, 
            // but for streaming audio, sometimes pause is better. 
            // User asked for "Mute", usually implies silent playback.
            // Let's keep it playing but silent.
        }
    }, [bgmVolume, isMuted, isBgmMuted])

    const toggleBgmPlay = useCallback(() => {
        if (!bgmRef.current) return
        if (isBgmPlaying) {
            bgmRef.current.pause()
        } else {
            startBgm()
        }
    }, [isBgmPlaying, startBgm])

    const toggleBgmMute = useCallback(() => {
        setIsBgmMuted(prev => !prev)
    }, [])

    const changeBgmVolume = useCallback((val: number) => setBgmVolume(val), [])
    const changeSfxVolume = useCallback((val: number) => setSfxVolume(val), [])
    const changeTypingSpeed = useCallback((val: number) => setTypingSpeed(val), [])
    const toggleTypewriter = useCallback(() => setIsTypewriterEnabled(prev => !prev), [])

    const playPageFlip = useCallback(() => {
        if (isMuted || sfxVolume === 0) return
        if (sfxRef.current) {
            const rate = 0.9 + Math.random() * 0.2
            sfxRef.current.rate(rate)
            // Ensure volume is correct right before playing
            sfxRef.current.volume(isMuted ? 0 : sfxVolume)
            sfxRef.current.seek(0)
            sfxRef.current.play()
        }
    }, [isMuted, sfxVolume])

    const toggleMute = useCallback(() => {
        setIsMuted(prev => !prev)
    }, [])

    // Helpers
    const playBGM = useCallback(() => {
        if (!bgmRef.current?.playing()) startBgm()
    }, [startBgm])

    const pauseBGM = useCallback(() => {
        bgmRef.current?.pause()
    }, [])

    return {
        // BGM
        isBgmPlaying,
        toggleBgmPlay,
        bgmVolume,
        changeBgmVolume,
        isBgmMuted,
        toggleBgmMute,
        playBGM, // keeping legacy
        pauseBGM, // keeping legacy

        // SFX
        playPageFlip,
        sfxVolume,
        changeSfxVolume,

        // Typewriter Only
        typingSpeed,
        changeTypingSpeed,
        isTypewriterEnabled,
        toggleTypewriter,

        // Global
        toggleMute,
        isMuted
    }
}
