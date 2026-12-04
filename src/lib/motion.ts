// 그림 움직임 종류 (이야기 교실과 플립북 편집 화면이 같이 씀). 실제 움직임 모양은 index.css 의 .mo-*
export const MOTIONS = [
  { id: 'sway', label: '흔들흔들' },
  { id: 'float', label: '둥실둥실' },
  { id: 'bounce', label: '콩콩' },
  { id: 'twinkle', label: '반짝' },
] as const

export type Motion = typeof MOTIONS[number]['id']

export function asMotion(v: unknown): Motion | null {
  return MOTIONS.some(m => m.id === v) ? (v as Motion) : null
}

// 쪽의 text_layers 에서 움직임 읽기
export function readMotion(textLayers: unknown): Motion | null {
  return asMotion((textLayers as { motion?: unknown } | null | undefined)?.motion)
}

export function motionClass(m: Motion | null): string {
  return m ? `mo-${m}` : ''
}
