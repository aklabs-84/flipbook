import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// 그림 아래에 붙는 짧은 글. 쪽의 text_layers 안에 caption 키로만 저장한다 (DB 구조는 그대로).
export const CAPTION_MAX = 60
export const CAPTION_BAND = 140 // 글이 있는 쪽에서 아래에 비워 두는 높이 (쪽 높이 850 기준)

export function readCaption(textLayers: unknown): string {
    try {
        const tl = typeof textLayers === 'string' ? JSON.parse(textLayers) : textLayers
        const c = (tl as { caption?: unknown } | null)?.caption
        return typeof c === 'string' ? c : ''
    } catch {
        return ''
    }
}

// 다른 값(그림 등)은 그대로 두고 글만 바꾼 새 text_layers 를 만든다
export function withCaption(textLayers: unknown, caption: string): Record<string, unknown> {
    let base: unknown = textLayers
    if (typeof base === 'string') { try { base = JSON.parse(base) } catch { base = {} } }
    const obj: Record<string, unknown> = base && typeof base === 'object' && !Array.isArray(base) ? { ...(base as Record<string, unknown>) } : {}
    // 글을 지운 경우에도 키를 남겨(null) "일부러 지웠다"는 걸 에디터가 구분하게 한다
    obj.caption = caption.trim().slice(0, CAPTION_MAX) || null
    return obj
}

export function CaptionBand({ text }: { text: string }) {
    if (!text) return null
    return (
        <div
            className="absolute inset-x-0 bottom-0 z-[16] flex items-center justify-center px-14 pb-6 pointer-events-none"
            style={{ height: CAPTION_BAND }}
        >
            <p
                className="text-center font-medium text-gray-800 line-clamp-3"
                style={{ fontSize: 26, lineHeight: 1.45, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}
            >
                {text}
            </p>
        </div>
    )
}

export function CaptionPad({ initial, onDone, onCancel }: {
    initial: string
    onDone: (text: string) => void
    onCancel: () => void
}) {
    const [text, setText] = useState(initial)

    useEffect(() => {
        const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onCancel() } }
        window.addEventListener('keydown', k, true)
        return () => window.removeEventListener('keydown', k, true)
    }, [onCancel])

    const btn = 'min-h-[48px] px-5 rounded-xl font-bold text-base transition border-2 '
    return createPortal(
        <div
            className="fixed inset-0 z-[300] bg-black/60 flex items-center justify-center p-3"
            onPointerDown={e => e.stopPropagation()}
            onClick={e => e.stopPropagation()}
            onKeyDown={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-label="그림 아래 글"
        >
            <div className="bg-white rounded-3xl shadow-2xl p-4 sm:p-5 flex flex-col gap-3 w-full max-w-md max-h-full overflow-auto">
                <p className="text-lg font-bold text-gray-800">그림 아래에 넣을 글</p>
                <textarea
                    autoFocus
                    value={text}
                    rows={3}
                    maxLength={CAPTION_MAX}
                    placeholder="예) 강아지가 공원에서 신나게 뛰어놀아요."
                    aria-label="그림 아래에 넣을 글"
                    className="w-full rounded-xl border-2 border-gray-300 p-3 text-lg text-gray-800 resize-none focus:border-brand-purple focus:outline-none"
                    onFocus={e => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
                    onChange={e => setText(e.target.value.replace(/\n/g, ' '))}
                    onKeyDown={e => {
                        // 한글 조합 중의 Enter 는 글자를 완성하는 것이므로 넘긴다
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onDone(text) }
                    }}
                />
                <p className="text-sm text-gray-500 text-right">{text.length} / {CAPTION_MAX}자</p>
                <div className="flex flex-wrap justify-end gap-2">
                    {initial && (
                        <button type="button" onClick={() => onDone('')} className={btn + 'border-gray-200 text-gray-600 mr-auto'}>글 지우기</button>
                    )}
                    <button type="button" onClick={onCancel} className={btn + 'border-gray-300 text-gray-600'}>그만두기</button>
                    <button type="button" onClick={() => onDone(text)} className={btn + 'border-brand-purple bg-brand-purple text-white'}>글 넣기</button>
                </div>
            </div>
        </div>,
        document.body,
    )
}
