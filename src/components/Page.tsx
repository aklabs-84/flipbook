import React, { forwardRef, useEffect, useState } from 'react'
import { Database } from '../types/supabase'
import FabricCanvas from './FabricCanvas'
import { useEditorStore } from '../store/editorStore'
import { DrawingPad, DrawingOverlay, readDrawing, withDrawing, type Drawing } from './DrawingPad'
import { MotionButton } from './MotionPicker'
import { readMotion, motionClass } from '../lib/motion'
import { CaptionBand, CaptionPad, CAPTION_BAND, captionLayout, readCaption, readCaptionStyle, withCaption } from './Caption'

type PageData = Database['public']['Tables']['pages']['Row']

interface PageProps {
    page: PageData
    index: number
    showPageNumbers: boolean
    onPageClick: () => void
    onUpdateLayers: (pageId: string, fabricJson: any) => void
    command?: { type: string; payload?: any; timestamp: number }
    isLocked?: boolean
    shouldLoad?: boolean
    style?: React.CSSProperties
    className?: string
    isRtl?: boolean
    width?: number
    height?: number
    canDraw?: boolean // true면 이 쪽에 [그리기] 버튼을 보여 준다 (이미지·PDF 책 편집 화면)
}

const PAGE_WIDTH = 650
const PAGE_HEIGHT = 850

// 그림의 가로÷세로 비율 (글과 묶어 놓을 자리를 계산할 때 쓴다)
function useImageRatio(url: string | null) {
    const [loaded, setLoaded] = useState<{ url: string; ratio: number } | null>(null)
    useEffect(() => {
        if (!url) return
        let alive = true
        const img = new Image()
        img.crossOrigin = 'anonymous' // 캔버스와 같은 방식으로 받아 한 번만 내려받는다
        img.onload = () => { if (alive && img.naturalHeight) setLoaded({ url, ratio: img.naturalWidth / img.naturalHeight }) }
        img.src = url
        return () => { alive = false }
    }, [url])
    return loaded && loaded.url === url ? loaded.ratio : null
}

const Page = forwardRef<HTMLDivElement, PageProps>(({
    page,
    index,
    showPageNumbers,
    onPageClick,
    onUpdateLayers,
    command,
    isLocked,
    style,
    className,
    canDraw
}, ref) => {
    const { activeTool, brushColor, brushWidth, setSelectedLayer, setActiveTool } = useEditorStore()
    const [padOpen, setPadOpen] = useState(false)
    const drawing = readDrawing(page.text_layers)
    const motion = readMotion(page.text_layers)
    const [captionOpen, setCaptionOpen] = useState(false)
    const caption = readCaption(page.text_layers)
    const captionStyle = readCaptionStyle(page.text_layers)
    const isContain = page.image_fit === 'contain' && !!page.media_url
    const ratio = useImageRatio(isContain && caption ? page.media_url : null)
    const layout = caption && ratio ? captionLayout(PAGE_WIDTH, PAGE_HEIGHT, ratio, captionStyle) : null

    const handleClick = () => {
        if (activeTool === 'select') {
            setSelectedLayer(null)
        }
        onPageClick()
    }

    const isCover = index === 0

    return (
        <div
            ref={ref}
            data-density="soft"
            className={`
                relative overflow-hidden shadow-inner border-r border-gray-200/50
                ${className || ''}
                ${isCover ? 'rounded-r-sm' : ''}
            `}
            style={{
                ...style,
                backgroundColor: '#fdfbf7', // Hardcode to ensure opacity during flip
                backgroundImage: 'none', // Ensure no conflicting background
                zIndex: isLocked ? 100 : style?.zIndex,
                width: PAGE_WIDTH,
                height: PAGE_HEIGHT
            }}
            onClick={handleClick}
        >
            {/* 글이 있으면 그림과 손그림을 함께 옮기고 줄여 글 자리를 만든다 (서로 어긋나지 않게) */}
            <div
                className="absolute inset-0 z-10 origin-top"
                style={layout
                    ? { transform: `translateY(${layout.shiftY}px) scale(${layout.scale})` }
                    : caption ? { transform: `scale(${(PAGE_HEIGHT - CAPTION_BAND) / PAGE_HEIGHT})` } : undefined}
            >
            {/* Fabric Canvas Layer */}
            <div
                className={`absolute inset-0 z-10 ${activeTool === 'draw' ? 'cursor-crosshair' : activeTool === 'eraser' ? 'cursor-cell' : ''}`}
            >
                <FabricCanvas
                    width={PAGE_WIDTH}
                    height={PAGE_HEIGHT}
                    activeTool={activeTool}
                    brushColor={brushColor}
                    brushWidth={brushWidth}
                    initialData={page.text_layers}
                    backgroundImage={page.media_url || undefined}
                    imageFit={page.image_fit === 'contain' ? 'contain' : 'cover'}
                    clearPaper={isContain && !!caption}
                    pageId={page.id}
                    command={command}
                    onUpdate={(json) => onUpdateLayers(page.id, json)}
                    onSelect={(target) => {
                        if (target) {
                            // Switch to select mode when object selected
                            if (activeTool !== 'select') {
                                setActiveTool('select')
                            }
                            setSelectedLayer((target as any).id || `obj-${Date.now()}`)
                        } else {
                            if (activeTool === 'select') {
                                setSelectedLayer(null)
                            }
                        }
                    }}
                />
            </div>

            {/* 손그림 (글·사진 위에 얹힘) */}
            <div className="absolute inset-0 z-[15] pointer-events-none">
                {/* 움직임은 얹은 손그림에만 (쪽 원본 그림은 움직이지 않음) */}
                <div className={`absolute inset-0 ${motionClass(motion)}`}><DrawingOverlay drawing={drawing} /></div>
            </div>
            </div>

            <CaptionBand text={caption} size={captionStyle.size} top={layout?.textTop} height={layout?.bandH} />

            {canDraw && (
                <div
                    className="absolute top-3 right-3 z-30 flex gap-2"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                >
                    <button
                        type="button"
                        onClick={() => setCaptionOpen(true)}
                        className="min-h-[44px] px-4 rounded-xl bg-white/90 border-2 border-brand-purple text-brand-purple font-bold text-sm shadow hover:bg-brand-purple hover:text-white transition"
                        aria-label="이 쪽에 글 넣기"
                    >
                        {caption ? '글 고치기' : '글 넣기'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setPadOpen(true)}
                        className="min-h-[44px] px-4 rounded-xl bg-white/90 border-2 border-brand-purple text-brand-purple font-bold text-sm shadow hover:bg-brand-purple hover:text-white transition"
                        aria-label="이 쪽에 그림 그리기"
                    >
                        {drawing ? '✏ 그림 고치기' : '✏ 그리기'}
                    </button>
                    {drawing && (
                        <MotionButton
                            value={motion}
                            onChange={(m) => {
                                const base = page.text_layers && typeof page.text_layers === 'object' && !Array.isArray(page.text_layers) ? page.text_layers : {}
                                onUpdateLayers(page.id, { ...(base as Record<string, unknown>), motion: m })
                            }}
                        />
                    )}
                </div>
            )}
            {captionOpen && (
                <CaptionPad
                    initial={caption}
                    initialStyle={captionStyle}
                    canResizeImage={isContain}
                    onCancel={() => setCaptionOpen(false)}
                    onDone={(t, st) => { onUpdateLayers(page.id, withCaption(page.text_layers, t, st)); setCaptionOpen(false) }}
                />
            )}
            {padOpen && (
                <DrawingPad
                    initial={drawing}
                    aspect={PAGE_WIDTH / PAGE_HEIGHT}
                    onCancel={() => setPadOpen(false)}
                    onDone={(d: Drawing | null) => { onUpdateLayers(page.id, withDrawing(page.text_layers, d)); setPadOpen(false) }}
                />
            )}

            {/* Page Number */}
            {showPageNumbers && (
                <div className="absolute bottom-4 right-6 pointer-events-none font-serif text-gray-400/80 font-medium text-xs z-20">
                    {index + 1}
                </div>
            )}

            {/* Subtle Spine Gradient */}
            <div
                className={`absolute top-0 bottom-0 pointer-events-none w-12 z-20 mix-blend-multiply opacity-[0.03]
                    ${index % 2 === 0
                        ? 'left-0 bg-gradient-to-r from-black to-transparent'
                        : 'right-0 bg-gradient-to-l from-black to-transparent'
                    }
                `}
            />
        </div>
    )
})

Page.displayName = 'Page'

export default Page
