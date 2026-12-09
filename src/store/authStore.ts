import { create } from 'zustand'
import { User, Session } from '@supabase/supabase-js'

interface AuthState {
    user: User | null
    session: Session | null
    isInitialized: boolean

    setSession: (session: Session | null) => void
    initialize: () => void
    signInWithGoogle: () => Promise<void>
    signInWithKakao: () => Promise<void>
    signOut: () => Promise<void>
}

import { supabase } from '../lib/supabase'
import { syncAndClearOnSignOut } from '../lib/writerSync'

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    session: null,
    isInitialized: false,

    setSession: (session) => set({
        session,
        user: session?.user ?? null,
        isInitialized: true
    }),

    initialize: () => set({ isInitialized: true }),

    signInWithGoogle: async () => {
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: window.location.origin
            }
        })
        if (error) throw error
    },

    signInWithKakao: async () => {
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'kakao',
            options: {
                redirectTo: window.location.origin
            }
        })
        if (error) throw error
    },

    signOut: async () => {
        // 로그아웃 전에 내 AI 작가 기록을 계정 서랍에 올리고, 올린 뒤에만 이 브라우저에서 지운다
        try { await syncAndClearOnSignOut() } catch { /* 올리지 못해도 로그아웃은 진행 */ }
        await supabase.auth.signOut()
        set({ user: null, session: null })
    }
}))
