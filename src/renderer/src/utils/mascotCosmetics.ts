import type { MascotFace, MascotPose, MascotSkin } from '@shared/types'

export interface MascotSkinPalette {
  label: string
  from: string
  to: string
  glow: string
  shellLight: string
  shellMid: string
  shellDark: string
  trimLight: string
  trimDark: string
  jointLight: string
  jointDark: string
  accent: string
  eyeColor: string
  eyeGlow: string
  visorTop: string
  visorBottom: string
  visorRim: string
  blush: string
  swatch: string
}

export const MASCOT_SKIN_META: Record<MascotSkin, MascotSkinPalette> = {
  classic: {
    label: 'Porcelana',
    from: '#f8fafc',
    to: '#cbd5e1',
    glow: 'rgba(14, 165, 233, 0.16)',
    shellLight: '#ffffff',
    shellMid: '#eef2f6',
    shellDark: '#cbd5e1',
    trimLight: '#475569',
    trimDark: '#1e293b',
    jointLight: '#64748b',
    jointDark: '#334155',
    accent: '#0ea5e9',
    eyeColor: '#38bdf8',
    eyeGlow: '#7dd3fc',
    visorTop: '#0b1220',
    visorBottom: '#1c283d',
    visorRim: '#94a3b8',
    blush: '#fb7185',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #dbe4ee 55%, #0ea5e9 100%)'
  },
  cat: {
    label: 'Gatinho',
    from: '#faf5ff',
    to: '#e9d5ff',
    glow: 'rgba(236, 72, 153, 0.16)',
    shellLight: '#fffbfd',
    shellMid: '#f3e8ff',
    shellDark: '#d8b4fe',
    trimLight: '#c084fc',
    trimDark: '#7e22ce',
    jointLight: '#7c6a96',
    jointDark: '#4c3b66',
    accent: '#f472b6',
    eyeColor: '#f9a8d4',
    eyeGlow: '#fbcfe8',
    visorTop: '#19132e',
    visorBottom: '#2d224f',
    visorRim: '#c084fc',
    blush: '#f472b6',
    swatch: 'linear-gradient(135deg, #f3e8ff 0%, #d8b4fe 55%, #f472b6 100%)'
  },
  cyber: {
    label: 'Cyber',
    from: '#334155',
    to: '#0f172a',
    glow: 'rgba(6, 182, 212, 0.22)',
    shellLight: '#475569',
    shellMid: '#263244',
    shellDark: '#0f172a',
    trimLight: '#22d3ee',
    trimDark: '#0891b2',
    jointLight: '#334155',
    jointDark: '#0f172a',
    accent: '#06b6d4',
    eyeColor: '#22d3ee',
    eyeGlow: '#67e8f9',
    visorTop: '#020617',
    visorBottom: '#0c1829',
    visorRim: '#22d3ee',
    blush: '#38bdf8',
    swatch: 'linear-gradient(135deg, #334155 0%, #0f172a 60%, #22d3ee 100%)'
  },
  sakura: {
    label: 'Sakura',
    from: '#fff1f2',
    to: '#fecdd3',
    glow: 'rgba(244, 114, 182, 0.16)',
    shellLight: '#fff5f7',
    shellMid: '#ffe4e8',
    shellDark: '#fda4af',
    trimLight: '#e2a38a',
    trimDark: '#b46e5a',
    jointLight: '#9f7a7a',
    jointDark: '#6b4d4d',
    accent: '#fb7185',
    eyeColor: '#fde68a',
    eyeGlow: '#fef3c7',
    visorTop: '#2a1623',
    visorBottom: '#432136',
    visorRim: '#f9a8d4',
    blush: '#fb7185',
    swatch: 'linear-gradient(135deg, #fff1f2 0%, #fda4af 60%, #e2a38a 100%)'
  },
  stealth: {
    label: 'Stealth',
    from: '#27272a',
    to: '#18181b',
    glow: 'rgba(52, 211, 153, 0.16)',
    shellLight: '#3f3f46',
    shellMid: '#27272a',
    shellDark: '#141416',
    trimLight: '#52525b',
    trimDark: '#18181b',
    jointLight: '#3f3f46',
    jointDark: '#18181b',
    accent: '#34d399',
    eyeColor: '#34d399',
    eyeGlow: '#6ee7b7',
    visorTop: '#09090b',
    visorBottom: '#18181b',
    visorRim: '#52525b',
    blush: '#10b981',
    swatch: 'linear-gradient(135deg, #3f3f46 0%, #18181b 65%, #34d399 100%)'
  },
  gold: {
    label: 'Latão',
    from: '#fef3c7',
    to: '#d97706',
    glow: 'rgba(217, 119, 6, 0.18)',
    shellLight: '#fef3c7',
    shellMid: '#e8b959',
    shellDark: '#b4781f',
    trimLight: '#78350f',
    trimDark: '#451a03',
    jointLight: '#78716c',
    jointDark: '#44403c',
    accent: '#f59e0b',
    eyeColor: '#fef08a',
    eyeGlow: '#fef9c3',
    visorTop: '#1c1917',
    visorBottom: '#292524',
    visorRim: '#d97706',
    blush: '#fb923c',
    swatch: 'linear-gradient(135deg, #fef3c7 0%, #e8b959 55%, #92400e 100%)'
  }
}

export const MASCOT_FACE_META: Record<MascotFace, { label: string }> = {
  cute: { label: 'Expressivo' },
  kawaii: { label: 'Kawaii' },
  pixel: { label: 'Pixel' },
  minimal: { label: 'Minimal' },
  glasses: { label: 'Óculos' }
}

export const MASCOT_POSE_META: Record<MascotPose, { label: string; hint: string }> = {
  auto: { label: 'Automático', hint: 'Muda conforme o momento' },
  stand: { label: 'Prontidão', hint: 'Postura relaxada' },
  wave: { label: 'Acenar', hint: 'Saudação amigável' },
  sit: { label: 'Sentado', hint: 'Descansando no desktop' },
  focus: { label: 'Foco Zen', hint: 'Flutuando em concentração' },
  think: { label: 'Pensativo', hint: 'Mão no queixo' },
  celebrate: { label: 'Comemorar', hint: 'Vitória e energia' },
  salute: { label: 'Continência', hint: 'Pronto para a missão' },
  stretch: { label: 'Alongar', hint: 'Pausa para respirar' },
  dance: { label: 'Dançar', hint: 'No ritmo do dia' }
}

export const CYCLABLE_POSES: Exclude<MascotPose, 'auto'>[] = [
  'stand',
  'wave',
  'sit',
  'focus',
  'think',
  'salute',
  'stretch',
  'celebrate',
  'dance'
]
