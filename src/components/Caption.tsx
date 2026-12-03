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

// 글 모양 선택값 (text_layers.captionStyle)
export type CaptionStyle = {
    pos: 'below' | 'above' | 'bottom'  // 그림 바로 아래 / 그림 위 / 쪽 맨 아래
    size: 'normal' | 'big'             // 글자 크기
    image: 'fit' | 'big'               // 그림 전체 보이기 / 크게
}
export const DEFAULT_CAPTION_STYLE: CaptionStyle = { pos: 'below', size: 'normal', image: 'fit' }

export function readCaptionStyle(textLayers: unknown): CaptionStyle {
    try {
        const tl = typeof textLayers === 'string' ? JSON.parse(textLayers) : textLayers
        const v = (tl as { captionStyle?: Partial<CaptionStyle> } | null)?.captionStyle
        return {
            pos: v?.pos === 'above' || v?.pos === 'bottom' ? v.pos : 'below',
            size: v?.size === 'big' ? 'big' : 'normal',
            image: v?.image === 'big' ? 'big' : 'fit',
        }
    } catch {
        return DEFAULT_CAPTION_STYLE
    }
}

// 그림 전체가 보이게(contain) 놓은 쪽에서, 그림과 글을 한 묶음으로 놓을 자리를 계산한다
export function captionLayout(pageW: number, pageH: number, ratio: number, style: CaptionStyle) {
    const bandH = style.size === 'big' ? 170 : 132
    const fitW = Math.min(pageW, pageH * ratio)
    const fitH = fitW / ratio
    const scale = Math.min(style.image === 'big' ? 1.3 : 1, (pageH - bandH) / fitH)
    const h = fitH * scale
    let imgTop: number
    let textTop: number
    if (style.pos === 'bottom') {
        imgTop = (pageH - bandH - h) / 2
        textTop = pageH - bandH
    } else {
        const top = (pageH - h - bandH) / 2
        imgTop = style.pos === 'above' ? top + bandH : top
        textTop = style.pos === 'above' ? top : top + h
    }
    // 그림은 쪽 가운데에 있으므로, 위쪽 기준으로 줄인 뒤 원하는 높이까지 옮긴다
    const shiftY = imgTop - scale * ((pageH - fitH) / 2)
    return { scale, shiftY, textTop, bandH }
}

// 다른 값(그림 등)은 그대로 두고 글만 바꾼 새 text_layers 를 만든다
export function withCaption(textLayers: unknown, caption: string, style?: CaptionStyle): Record<string, unknown> {
    let base: unknown = textLayers
    if (typeof base === 'string') { try { base = JSON.parse(base) } catch { base = {} } }
    const obj: Record<string, unknown> = base && typeof base === 'object' && !Array.isArray(base) ? { ...(base as Record<string, unknown>) } : {}
    // 글을 지운 경우에도 키를 남겨(null) "일부러 지웠다"는 걸 에디터가 구분하게 한다
    obj.caption = caption.trim().slice(0, CAPTION_MAX) || null
    if (style) obj.captionStyle = style
    return obj
}

// top 을 주면 그 높이에, 안 주면 쪽 맨 아래에 붙는다
export function CaptionBand({ text, size = 'normal', top, height = CAPTION_BAND }: {
    text: string
    size?: CaptionStyle['size']
    top?: number
    height?: number
}) {
    if (!text) return null
    return (
        <div
            className={`absolute inset-x-0 z-[16] flex items-center justify-center px-14 pointer-events-none ${top === undefined ? 'bottom-0 pb-6' : ''}`}
            style={{ top, height }}
        >
            <p
                className="text-center font-medium text-gray-800 line-clamp-3"
                style={{ fontSize: size === 'big' ? 33 : 26, lineHeight: 1.45, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}
            >
                {text}
            </p>
        </div>
    )
}

// 하나만 고르는 버튼 한 줄
function Choice<T extends string>({ label, value, options, onChange }: {
    label: string
    value: T
    options: [T, string][]
    onChange: (v: T) => void
}) {
    return (
        <div role="group" aria-label={label}>
            <p className="text-sm font-bold text-gray-600 mb-1">{label}</p>
            <div className="flex gap-2">
                {options.map(([v, name]) => (
                    <button
                        key={v}
                        type="button"
                        aria-pressed={value === v}
                        onClick={() => onChange(v)}
                        className={`flex-1 min-h-[44px] px-2 rounded-xl border-2 font-bold text-sm transition ${value === v ? 'border-brand-purple bg-brand-purple/10 text-brand-purple' : 'border-gray-200 text-gray-600'}`}
                        style={{ wordBreak: 'keep-all' }}
                    >
                        {name}
                    </button>
                ))}
            </div>
        </div>
    )
}

export function CaptionPad({ initial, initialStyle, canResizeImage, onDone, onCancel }: {
    initial: string
    initialStyle: CaptionStyle
    canResizeImage: boolean // 그림 전체가 보이게 놓은 쪽에서만 위치·크기를 고를 수 있다
    onDone: (text: string, style: CaptionStyle) => void
    onCancel: () => void
}) {
    const [text, setText] = useState(initial)
    const [style, setStyle] = useState(initialStyle)

    useEffect(() => {
        const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onCancel() } }
        window.addEventListener('keydown', k, true)
        return () => window.removeEventListener('keydown', k, true)
    }, [onCancel])

    const btn = 'min-h-[48px] px-3 sm:px-5 whitespace-nowrap rounded-xl font-bold text-base transition border-2 '
    return createPortal(
        <div
            className="fixed inset-0 z-[300] bg-black/60 flex items-center justify-center p-3"
            onPointerDown={e => e.stopPropagation()}
            onClick={e => e.stopPropagation()}
            onKeyDown={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-label="그림에 넣는 글"
        >
            <div className="bg-white rounded-3xl shadow-2xl p-4 sm:p-5 flex flex-col gap-3 w-full max-w-md max-h-full overflow-auto">
                <p className="text-lg font-bold text-gray-800">그림에 넣을 글</p>
                <textarea
                    autoFocus
                    value={text}
                    rows={3}
                    maxLength={CAPTION_MAX}
                    placeholder="예) 강아지가 공원에서 신나게 뛰어놀아요."
                    aria-label="그림에 넣을 글"
                    className="w-full rounded-xl border-2 border-gray-300 p-3 text-lg text-gray-800 resize-none focus:border-brand-purple focus:outline-none"
                    onFocus={e => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
                    onChange={e => setText(e.target.value.replace(/\n/g, ' '))}
                    onKeyDown={e => {
                        // 한글 조합 중의 Enter 는 글자를 완성하는 것이므로 넘긴다
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onDone(text, style) }
                    }}
                />
                <p className="text-sm text-gray-500 text-right">{text.length} / {CAPTION_MAX}자</p>
                {canResizeImage && (
                    <Choice label="글 위치" value={style.pos} onChange={pos => setStyle(v => ({ ...v, pos }))}
                        options={[['below', '그림 아래'], ['above', '그림 위'], ['bottom', '쪽 맨 아래']]} />
                )}
                <Choice label="글자 크기" value={style.size} onChange={size => setStyle(v => ({ ...v, size }))}
                    options={[['normal', '보통'], ['big', '크게']]} />
                {canResizeImage && (
                    <Choice label="그림 크기" value={style.image} onChange={image => setStyle(v => ({ ...v, image }))}
                        options={[['fit', '전체 보이기'], ['big', '크게 (옆이 조금 잘려요)']]} />
                )}
                <div className="flex flex-wrap justify-end gap-2">
                    {initial && (
                        <button type="button" onClick={() => onDone('', style)} className={btn + 'border-gray-200 text-gray-600 mr-auto'}>글 지우기</button>
                    )}
                    <button type="button" onClick={onCancel} className={btn + 'border-gray-300 text-gray-600'}>그만두기</button>
                    <button type="button" onClick={() => onDone(text, style)} className={btn + 'border-brand-purple bg-brand-purple text-white'}>{initial ? '바꾸기' : '글 넣기'}</button>
                </div>
            </div>
        </div>,
        document.body,
    )
}
