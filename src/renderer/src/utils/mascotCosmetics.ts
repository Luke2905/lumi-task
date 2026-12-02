import type { MascotFace, MascotSkin } from '@shared/types'

export const MASCOT_SKIN_META: Record<
  MascotSkin,
  {
    label: string
    from: string
    to: string
    glow: string
    eyeColor: string
    visorTop: string
    visorBottom: string
  }
> = {
  classic: {
    label: 'Clássico',
    from: '#6366f1',
    to: '#0ea5e9',
    glow: 'rgba(99,102,241,0.38)',
    eyeColor: '#38bdf8',
    visorTop: '#0f172a',
    visorBottom: '#1e293b'
  },
  cat: {
    label: 'Gatinho',
    from: '#a855f7',
    to: '#ec4899',
    glow: 'rgba(236,72,153,0.40)',
    eyeColor: '#fbcfe8',
    visorTop: '#1e1b4b',
    visorBottom: '#312e81'
  },
  cyber: {
    label: 'Cyber Neon',
    from: '#7c3aed',
    to: '#06b6d4',
    glow: 'rgba(6,182,212,0.45)',
    eyeColor: '#22d3ee',
    visorTop: '#020617',
    visorBottom: '#0f172a'
  },
  sakura: {
    label: 'Sakura',
    from: '#fb7185',
    to: '#f472b6',
    glow: 'rgba(251,113,133,0.40)',
    eyeColor: '#fef08a',
    visorTop: '#3b0764',
    visorBottom: '#581c87'
  },
  stealth: {
    label: 'Stealth',
    from: '#334155',
    to: '#0f172a',
    glow: 'rgba(51,65,85,0.42)',
    eyeColor: '#34d399',
    visorTop: '#020617',
    visorBottom: '#111827'
  },
  gold: {
    label: 'Dourado',
    from: '#f59e0b',
    to: '#eab308',
    glow: 'rgba(245,158,11,0.45)',
    eyeColor: '#fef08a',
    visorTop: '#292524',
    visorBottom: '#44403c'
  }
}

export const MASCOT_FACE_META: Record<MascotFace, { label: string }> = {
  cute: { label: 'Fofo' },
  kawaii: { label: 'Kawaii' },
  pixel: { label: 'Pixel' },
  minimal: { label: 'Minimal' },
  glasses: { label: 'Óculos Foco' }
}
