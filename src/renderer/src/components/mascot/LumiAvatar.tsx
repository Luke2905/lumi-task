import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { MascotFace, MascotMood, MascotPose, MascotSkin } from '@shared/types'
import { MASCOT_SKIN_META } from '../../utils/mascotCosmetics'
import { LumiChassis } from './LumiChassis'

export type ResolvedPose =
  | 'stand'
  | 'wave'
  | 'sit'
  | 'focus'
  | 'think'
  | 'celebrate'
  | 'salute'
  | 'stretch'
  | 'dance'
  | 'petted'
  | 'eating'
  | 'alert'
  | 'dragging'
  | 'sleep'

export interface LumiAvatarProps {
  mood?: MascotMood
  pose?: MascotPose
  skin?: MascotSkin
  face?: MascotFace
  size?: number
  followCursor?: boolean
  level?: number
  focusActive?: boolean
  disableAutoIdle?: boolean
  dimensional?: boolean
}

/* ------------------------------------------------------------------ */
/*  Procedural rig                                                     */
/* ------------------------------------------------------------------ */

const JOINTS = [
  'bodyY',
  'bodyRot',
  'torso',
  'head',
  'headY',
  'lSh',
  'lEl',
  'rSh',
  'rEl',
  'lHip',
  'lKnee',
  'rHip',
  'rKnee',
  'antenna'
] as const
type Joint = (typeof JOINTS)[number]

/** [amplitude, hertz, phase(rad)] */
type Osc = [number, number, number?]

interface PoseDef {
  base: Partial<Record<Joint, number>>
  osc?: Partial<Record<Joint, Osc>>
  /** body hops: lift = amp * |sin(pi * hz * t)| */
  bounce?: { amp: number; hz: number }
  breath?: { amp: number; hz: number }
  wind?: number
  fidget?: boolean
  /** eyes offset (x, y) in viewBox units, overrides wandering */
  gaze?: [number, number]
}

const NEUTRAL: Record<Joint, number> = {
  bodyY: 0,
  bodyRot: 0,
  torso: 0,
  head: 0,
  headY: 0,
  lSh: 9,
  lEl: -14,
  rSh: -9,
  rEl: 14,
  lHip: 3,
  lKnee: -2,
  rHip: -3,
  rKnee: 2,
  antenna: 0
}

const PI = Math.PI

const POSES: Record<ResolvedPose, PoseDef> = {
  stand: {
    base: {},
    osc: {
      bodyRot: [1.3, 0.33, 0.4],
      torso: [1.1, 0.33, 1.6],
      head: [2.4, 0.41],
      lSh: [3.2, 0.5, 0.4],
      rSh: [3.2, 0.5, 2.1],
      lEl: [3, 0.5, 1],
      rEl: [3, 0.5, 2.6],
      antenna: [7, 0.9],
      lHip: [1.4, 0.33, PI],
      rHip: [1.4, 0.33]
    },
    breath: { amp: 0.016, hz: 0.38 },
    wind: 3,
    fidget: true
  },
  wave: {
    base: { rSh: -122, rEl: -52, lSh: 16, lEl: -16, head: -6, torso: -2, lHip: 5, rHip: -5 },
    osc: {
      rEl: [30, 2.7],
      rSh: [5, 2.7, 1.2],
      bodyRot: [1.8, 1.35],
      head: [3.4, 1.35, 0.6],
      antenna: [14, 2.7],
      lSh: [3, 0.6]
    },
    bounce: { amp: 1.6, hz: 1.35 },
    breath: { amp: 0.014, hz: 0.5 },
    wind: 6,
    gaze: [-2, -0.6]
  },
  sit: {
    base: {
      bodyY: 14,
      lHip: 72,
      lKnee: -66,
      rHip: -72,
      rKnee: 66,
      lSh: 24,
      lEl: -22,
      rSh: -24,
      rEl: 22
    },
    osc: {
      head: [3, 0.45],
      torso: [1.4, 0.35, 1],
      lSh: [3, 0.5],
      rSh: [3, 0.5, 1.4],
      antenna: [6, 0.7],
      lKnee: [3, 0.9],
      rKnee: [3, 0.9, PI]
    },
    breath: { amp: 0.02, hz: 0.33 },
    wind: 2,
    fidget: true
  },
  focus: {
    base: {
      bodyY: -11,
      lHip: 74,
      lKnee: -142,
      rHip: -74,
      rKnee: 142,
      lSh: 30,
      lEl: -52,
      rSh: -30,
      rEl: 52,
      head: 0
    },
    osc: {
      bodyY: [3.6, 0.45],
      torso: [1, 0.3],
      head: [1.2, 0.3, 1],
      antenna: [3, 0.45]
    },
    breath: { amp: 0.024, hz: 0.25 },
    wind: 1.5,
    gaze: [0, 0.8]
  },
  think: {
    base: { head: 9, torso: 2, lSh: 46, lEl: -88, rSh: 82, rEl: 96, lHip: 5, rHip: -2 },
    osc: {
      head: [3.2, 0.55],
      rEl: [4, 0.8, 1],
      rSh: [2.5, 0.8],
      bodyRot: [1.2, 0.4],
      antenna: [12, 1.1]
    },
    breath: { amp: 0.014, hz: 0.38 },
    wind: 2,
    fidget: false,
    gaze: [2.6, -2.2]
  },
  celebrate: {
    base: { lSh: 144, lEl: -14, rSh: -144, rEl: 14, lHip: 14, lKnee: -22, rHip: -14, rKnee: 22 },
    osc: {
      lSh: [12, 2.4],
      rSh: [12, 2.4],
      torso: [4, 1.2, 1],
      head: [6, 1.2],
      antenna: [18, 2.4],
      lHip: [9, 1.2, PI],
      rHip: [9, 1.2]
    },
    bounce: { amp: 10, hz: 1.2 },
    breath: { amp: 0.02, hz: 1.2 },
    wind: 10
  },
  salute: {
    base: { rSh: -146, rEl: -60, lSh: 8, lEl: -10, head: -2, headY: -1, bodyY: -1 },
    osc: {
      rSh: [1.6, 1.1],
      head: [1.2, 0.7],
      bodyRot: [0.6, 0.5],
      antenna: [4, 0.9]
    },
    breath: { amp: 0.02, hz: 0.45 },
    wind: 3
  },
  stretch: {
    base: { lSh: 136, lEl: 4, rSh: -136, rEl: -4, head: -5, headY: -2, bodyY: -3, lHip: 8, rHip: -8 },
    osc: {
      torso: [4, 0.55],
      bodyRot: [1.5, 0.55, 0.5],
      lSh: [10, 0.55],
      rSh: [10, 0.55],
      bodyY: [2.5, 0.55, PI / 2],
      head: [3, 0.55, 1],
      antenna: [10, 0.55]
    },
    breath: { amp: 0.03, hz: 0.28 },
    wind: 6
  },
  dance: {
    base: { lSh: 100, lEl: -42, rSh: -100, rEl: 42, lHip: 10, rHip: -10, lKnee: -12, rKnee: 12 },
    osc: {
      lSh: [40, 1.05],
      rSh: [40, 1.05],
      lEl: [24, 2.1, PI / 2],
      rEl: [24, 2.1, PI / 2],
      bodyRot: [6, 1.05, PI / 2],
      torso: [8, 1.05],
      head: [10, 1.05, 1],
      lHip: [15, 1.05],
      rHip: [15, 1.05],
      lKnee: [14, 2.1],
      rKnee: [14, 2.1],
      antenna: [20, 2.1]
    },
    bounce: { amp: 6, hz: 2.1 },
    breath: { amp: 0.02, hz: 2.1 },
    wind: 10
  },
  petted: {
    base: { lSh: -8, lEl: -104, rSh: 8, rEl: 104, bodyY: 1 },
    osc: {
      head: [8, 2.4],
      torso: [3, 2.4, 1],
      bodyRot: [2, 2.4],
      antenna: [16, 3]
    },
    bounce: { amp: 1.6, hz: 2.4 },
    breath: { amp: 0.02, hz: 1.4 },
    wind: 6,
    gaze: [0, 0]
  },
  eating: {
    base: { rSh: 104, rEl: 62, lSh: 18, lEl: -28, head: 2 },
    osc: {
      rEl: [8, 3.2],
      head: [4.5, 3.2, 1],
      bodyY: [1.4, 3.2],
      antenna: [8, 3.2]
    },
    breath: { amp: 0.018, hz: 0.9 },
    wind: 3
  },
  alert: {
    base: { lSh: 104, lEl: -34, rSh: -104, rEl: 34, lHip: 9, rHip: -9 },
    osc: {
      lSh: [9, 5.2],
      rSh: [9, 5.2],
      head: [4.5, 5.2, 1],
      bodyRot: [3, 5.2],
      antenna: [22, 5.2]
    },
    bounce: { amp: 4, hz: 2.6 },
    breath: { amp: 0.02, hz: 2.2 },
    wind: 8
  },
  dragging: {
    base: { lSh: 140, lEl: -24, rSh: -140, rEl: 24, bodyY: -3, lHip: 10, rHip: -10 },
    osc: {
      lSh: [18, 3.2],
      rSh: [18, 3.2, 1],
      lHip: [14, 2.2],
      rHip: [14, 2.2, PI],
      lKnee: [16, 2.2, PI / 2],
      rKnee: [16, 2.2, PI / 2],
      bodyRot: [6, 1.6],
      head: [6, 1.6, 1],
      antenna: [24, 3.2]
    },
    breath: { amp: 0.02, hz: 1.8 },
    wind: 14,
    gaze: [0, -1]
  },
  sleep: {
    base: {
      head: 13,
      headY: 4,
      torso: -2,
      bodyY: 5,
      lSh: 13,
      lEl: -8,
      rSh: -13,
      rEl: 8,
      lHip: 8,
      lKnee: -6,
      rHip: -8,
      rKnee: 6
    },
    osc: {
      head: [1.6, 0.22],
      bodyY: [1.5, 0.22],
      antenna: [4, 0.22]
    },
    breath: { amp: 0.03, hz: 0.22 },
    wind: 1
  }
}

export const AUTO_IDLE_SEQUENCE: Exclude<MascotPose, 'auto'>[] = [
  'stand',
  'wave',
  'stand',
  'stretch',
  'stand',
  'sit',
  'stand',
  'think',
  'stand',
  'dance'
]

export function resolveEffectivePose(
  mood: MascotMood,
  requestedPose: MascotPose,
  focusActive: boolean,
  autoIdlePose: Exclude<MascotPose, 'auto'>
): ResolvedPose {
  if (mood === 'dragging') return 'dragging'
  if (mood === 'alert') return 'alert'
  if (mood === 'petted') return 'petted'
  if (mood === 'eating') return 'eating'
  if (mood === 'sleepy') return 'sleep'
  if (mood === 'thinking') return 'think'
  if (mood === 'listening') return 'salute'
  if (mood === 'happy') return 'celebrate'
  if (mood === 'playing') return 'dance'
  if (focusActive && requestedPose === 'auto') return 'focus'
  if (requestedPose !== 'auto') return requestedPose
  return autoIdlePose
}

type Num = Record<Joint, number>
const zero = (): Num =>
  Object.fromEntries(JOINTS.map((j) => [j, 0])) as unknown as Num

const f2 = (n: number): number => Math.round(n * 100) / 100

const LumiModelAvatar = lazy(() => import('./LumiModelAvatar'))

export function LumiAvatar(props: LumiAvatarProps) {
  const [unavailable, setUnavailable] = useState(false)
  if (props.dimensional && !unavailable) {
    return (
      <Suspense fallback={<LumiVectorAvatar {...props} />}>
        <LumiModelAvatar {...props} onUnavailable={() => setUnavailable(true)} />
      </Suspense>
    )
  }
  return <LumiVectorAvatar {...props} />
}

function LumiVectorAvatar({
  mood = 'idle',
  pose = 'auto',
  skin = 'classic',
  face = 'cute',
  size = 92,
  followCursor = true,
  level = 1,
  focusActive = false,
  disableAutoIdle = false,
  dimensional = false
}: LumiAvatarProps) {
  const uid = useId().replace(/:/g, '')
  const shellGradId = `lumi-shell-${uid}`
  const torsoGradId = `lumi-torso-${uid}`
  const sideGradId = `lumi-side-${uid}`
  const fabricGradId = `lumi-fabric-${uid}`
  const weaveId = `lumi-weave-${uid}`
  const trimGradId = `lumi-trim-${uid}`
  const jointGradId = `lumi-joint-${uid}`
  const visorGradId = `lumi-visor-${uid}`
  const opticGlowId = `lumi-glow-${uid}`
  const shadowGradId = `lumi-shadow-${uid}`
  const auraGradId = `lumi-aura-${uid}`
  const visorClipId = `lumi-visorclip-${uid}`

  const [blinking, setBlinking] = useState(false)
  const [autoIdleIdx, setAutoIdleIdx] = useState(0)

  const palette = MASCOT_SKIN_META[skin] ?? MASCOT_SKIN_META.classic
  const activePose = resolveEffectivePose(
    mood,
    pose,
    focusActive,
    disableAutoIdle ? 'stand' : AUTO_IDLE_SEQUENCE[autoIdleIdx]
  )

  /* ---------- refs for imperative rig ---------- */
  const el = useRef<Record<string, SVGElement | null>>({})
  const avatarRef = useRef<HTMLDivElement>(null)
  const depthRef = useRef<HTMLDivElement>(null)
  const dimensionalRef = useRef(dimensional)
  const reducedMotionRef = useRef(false)
  dimensionalRef.current = dimensional
  const reg = (k: string) => (node: SVGElement | null) => {
    el.current[k] = node
  }

  const poseRef = useRef<ResolvedPose>(activePose)
  const prevPoseRef = useRef<ResolvedPose>(activePose)
  const followRef = useRef(followCursor)
  followRef.current = followCursor
  poseRef.current = activePose

  const mouseRef = useRef<{ x: number; y: number; t: number }>({ x: 0, y: 0, t: -99 })

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = (): void => { reducedMotionRef.current = preference.matches }
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])

  /* ---------- blink ---------- */
  useEffect(() => {
    let active = true
    let timeoutId: ReturnType<typeof setTimeout>
    const schedule = (): void => {
      timeoutId = setTimeout(() => {
        if (!active) return
        setBlinking(true)
        setTimeout(() => active && setBlinking(false), 130)
        // occasional double blink
        if (Math.random() < 0.25) {
          setTimeout(() => active && setBlinking(true), 260)
          setTimeout(() => active && setBlinking(false), 380)
        }
        schedule()
      }, 2400 + Math.random() * 2600)
    }
    schedule()
    return () => {
      active = false
      clearTimeout(timeoutId)
    }
  }, [])

  /* ---------- automatic idle rotation ---------- */
  useEffect(() => {
    if (disableAutoIdle || pose !== 'auto' || mood !== 'idle' || focusActive) return
    const timer = setInterval(() => {
      setAutoIdleIdx((i) => (i + 1) % AUTO_IDLE_SEQUENCE.length)
    }, 9000)
    return () => clearInterval(timer)
  }, [disableAutoIdle, pose, mood, focusActive])

  /* ---------- cursor ---------- */
  useEffect(() => {
    if (!followCursor) return
    const onMove = (e: MouseEvent): void => {
      const bounds = avatarRef.current?.getBoundingClientRect()
      if (!bounds) return
      const cx = bounds.left + bounds.width / 2
      const cy = bounds.top + bounds.height / 2
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 180))
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 180))
      mouseRef.current = { x: dx * 3.4, y: dy * 2.3, t: performance.now() }
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [followCursor])

  /* ---------- rig simulation ---------- */
  const sim = useRef({
    x: { ...NEUTRAL } as Num,
    v: zero(),
    amp: zero(),
    hz: zero(),
    ph: zero(),
    breathAmp: 0.016,
    breathHz: 0.38,
    wind: 3,
    windCur: 3,
    scarf: -30,
    scarfV: 0,
    eye: { x: 0, y: 0 },
    gaze: { x: 0, y: 0, until: 0 },
    fid: { head: 0, headTarget: 0, antenna: 0, until: 0, kick: 0 },
    lastT: 0,
    time: 0,
    squash: 0,
    squashV: 0,
    lift: 0
  })

  const apply = (): void => {
    const s = sim.current
    const g = el.current
    const T = s.time
    const poseKey = poseRef.current
    const def = POSES[poseKey]

    const val = zero()
    for (const j of JOINTS) {
      val[j] = s.x[j] + s.amp[j] * Math.sin(2 * PI * s.hz[j] * T + s.ph[j])
    }

    // hopping
    let lift = 0
    if (def.bounce) {
      lift = def.bounce.amp * Math.abs(Math.sin(PI * def.bounce.hz * T))
    }
    s.lift += (lift - s.lift) * 0.35
    const ty = val.bodyY - s.lift

    const head = val.head + s.fid.head
    const antenna = val.antenna + s.fid.antenna

    const set = (k: string, v: string): void => {
      const node = g[k]
      if (node) node.setAttribute('transform', v)
    }

    const sqy = 1 + s.squash
    const sqx = 1 - s.squash * 0.6
    set('squash', `translate(80 162) scale(${f2(sqx)} ${f2(sqy)}) translate(-80 -162)`)
    set('root', `translate(0 ${f2(ty)}) rotate(${f2(val.bodyRot)} 80 120)`)
    set('torso', `rotate(${f2(val.torso)} 80 118)`)
    set('armsLayer', `rotate(${f2(val.torso)} 80 118)`)
    const breath = 1 + s.breathAmp * Math.sin(2 * PI * s.breathHz * T)
    set('chest', `translate(80 129) scale(${f2(1 + (1 - breath) * -0.35)} ${f2(breath)}) translate(-80 -129)`)
    set('head', `translate(0 ${f2(val.headY)}) rotate(${f2(head)} 80 80)`)
    set('antenna', `rotate(${f2(antenna)} 128 52)`)
    set('antennaLeft', `rotate(${f2(-antenna)} 32 52)`)
    set('lSh', `rotate(${f2(val.lSh)} 50 96)`)
    set('lEl', `rotate(${f2(val.lEl)} 50 113)`)
    set('rSh', `rotate(${f2(val.rSh)} 110 96)`)
    set('rEl', `rotate(${f2(val.rEl)} 110 113)`)
    set('lHip', `rotate(${f2(val.lHip)} 66 134)`)
    set('lKnee', `rotate(${f2(val.lKnee)} 66 145)`)
    set('rHip', `rotate(${f2(val.rHip)} 94 134)`)
    set('rKnee', `rotate(${f2(val.rKnee)} 94 145)`)
    set('scarf', `rotate(${f2(s.scarf)} 90 90)`)
    set('tail', `rotate(${f2(-18 + Math.sin(T * 2.1) * 14 + val.torso * -1.5)} 104 128)`)
    set('eyes', `translate(${f2(s.eye.x)} ${f2(s.eye.y)})`)

    // A solid three-quarter drawing plus restrained perspective gives desktop depth.
    if (depthRef.current) {
      const depth = dimensionalRef.current && !reducedMotionRef.current
      const bob = depth && poseKey === 'stand' ? Math.sin(T * 1.8) * 1.1 : 0
      depthRef.current.style.transform = depth
        ? `translateY(${f2(bob)}px) rotateX(${f2(-s.eye.y * 1.4)}deg) rotateY(${f2(s.eye.x * 1.5)}deg)`
        : 'none'
    }

    const shadow = g.shadow
    if (shadow) {
      const elevated = Math.max(0, -ty + s.lift * 0.4)
      shadow.setAttribute('rx', String(f2(Math.max(14, 30 - elevated * 0.9 + (poseKey === 'sit' ? 6 : 0)))))
      shadow.setAttribute('opacity', String(f2(Math.max(0.25, 1 - elevated * 0.045))))
    }
  }

  useLayoutEffect(() => {
    // Seed sim with the first pose so there is no pop on mount
    const s = sim.current
    const def = POSES[poseRef.current]
    for (const j of JOINTS) {
      s.x[j] = def.base[j] ?? NEUTRAL[j]
      const o = def.osc?.[j]
      s.amp[j] = o ? o[0] : 0
      s.hz[j] = o ? o[1] : 0
      s.ph[j] = o ? (o[2] ?? 0) : 0
    }
    s.breathAmp = def.breath?.amp ?? 0.016
    s.breathHz = def.breath?.hz ?? 0.38
    s.wind = s.windCur = def.wind ?? 3
    apply()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Kick a little spring impulse whenever the pose changes
  useEffect(() => {
    if (prevPoseRef.current !== activePose) {
      const s = sim.current
      s.v.bodyY += -70
      s.squashV += -2.2
      s.v.head += (Math.random() < 0.5 ? -1 : 1) * 40
      s.v.antenna += 120
      prevPoseRef.current = activePose
    }
  }, [activePose])

  useEffect(() => {
    let raf = 0
    const s = sim.current
    s.lastT = performance.now()

    const tick = (now: number): void => {
      raf = requestAnimationFrame(tick)
      let dt = (now - s.lastT) / 1000
      s.lastT = now
      if (dt <= 0) return
      dt = Math.min(dt, 0.05)
      s.time += dt

      const def = POSES[poseRef.current]
      const fast = poseRef.current === 'dragging' || poseRef.current === 'alert'
      const w = fast ? 22 : 15
      const zeta = fast ? 0.7 : 0.58
      const steps = Math.ceil(dt / 0.016)
      const h = dt / steps
      for (let i = 0; i < steps; i++) {
        for (const j of JOINTS) {
          const target = def.base[j] ?? NEUTRAL[j]
          const acc = (target - s.x[j]) * w * w - 2 * zeta * w * s.v[j]
          s.v[j] += acc * h
          s.x[j] += s.v[j] * h
        }
        // squash spring
        const sa = (0 - s.squash) * 260 - 2 * 0.55 * 16 * s.squashV
        s.squashV += sa * h
        s.squash += s.squashV * h
      }

      // oscillator envelopes follow the pose smoothly
      const ka = 1 - Math.exp(-dt * 6)
      for (const j of JOINTS) {
        const o = def.osc?.[j]
        const ta = o ? o[0] : 0
        if (o) {
          s.hz[j] = o[1]
          s.ph[j] = o[2] ?? 0
        }
        s.amp[j] += (ta - s.amp[j]) * ka
      }
      s.breathAmp += ((def.breath?.amp ?? 0.016) - s.breathAmp) * ka
      s.breathHz += ((def.breath?.hz ?? 0.38) - s.breathHz) * ka
      s.windCur += ((def.wind ?? 3) - s.windCur) * ka

      // idle fidgets
      if (def.fidget && now > s.fid.until) {
        s.fid.until = now + 1800 + Math.random() * 3200
        s.fid.headTarget = (Math.random() - 0.5) * 16
        if (Math.random() < 0.4) s.fid.kick = 1
        if (Math.random() < 0.5) s.v.antenna += (Math.random() - 0.5) * 260
        if (Math.random() < 0.3) s.v.lSh += (Math.random() - 0.5) * 140
      }
      if (!def.fidget) s.fid.headTarget = 0
      s.fid.head += (s.fid.headTarget - s.fid.head) * (1 - Math.exp(-dt * 5))
      s.fid.antenna += (0 - s.fid.antenna) * (1 - Math.exp(-dt * 4))

      // scarf: slow, lagging follower of the body motion + wind
      const lagTarget =
        -26 -
        0.9 * (s.x.bodyRot + s.x.torso + s.amp.bodyRot * Math.sin(2 * PI * s.hz.bodyRot * s.time + s.ph.bodyRot)) +
        s.windCur * Math.sin(s.time * 3.1) +
        s.windCur * 0.5 * Math.sin(s.time * 5.3 + 1)
      const sacc = (lagTarget - s.scarf) * 90 - 2 * 0.35 * 9.5 * s.scarfV
      s.scarfV += sacc * dt
      s.scarf += s.scarfV * dt

      // eyes: cursor > scripted gaze > wandering
      let tx = 0
      let ty = 0
      const m = mouseRef.current
      const cursorActive = followRef.current && now - m.t < 3500
      if (poseRef.current === 'sleep' || poseRef.current === 'focus') {
        tx = 0
        ty = poseRef.current === 'focus' ? 0.6 : 0.8
      } else if (cursorActive) {
        tx = m.x
        ty = m.y
      } else if (def.gaze) {
        tx = def.gaze[0]
        ty = def.gaze[1]
      } else {
        if (now > s.gaze.until) {
          s.gaze.until = now + 900 + Math.random() * 2600
          s.gaze.x = (Math.random() - 0.5) * 5.2
          s.gaze.y = (Math.random() - 0.5) * 2.6
        }
        tx = s.gaze.x
        ty = s.gaze.y
      }
      const ke = 1 - Math.exp(-dt * 12)
      s.eye.x += (tx - s.eye.x) * ke
      s.eye.y += (ty - s.eye.y) * ke

      apply()
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ------------------------------------------------------------------ */
  /*  Derived visual state                                               */
  /* ------------------------------------------------------------------ */
  const isSleep = activePose === 'sleep'
  const isJoyful =
    activePose === 'celebrate' ||
    activePose === 'petted' ||
    activePose === 'dance' ||
    activePose === 'stretch'
  const isFocused = activePose === 'focus' || focusActive
  const showGlasses = (face === 'glasses' || isFocused) && !isSleep

  const eyeColor = isSleep
    ? '#64748b'
    : activePose === 'alert'
      ? '#f59e0b'
      : activePose === 'petted'
        ? '#f472b6'
        : activePose === 'celebrate'
          ? '#34d399'
          : palette.eyeColor

  const accentColor = isSleep
    ? '#64748b'
    : activePose === 'alert'
      ? '#f59e0b'
      : activePose === 'petted'
        ? '#f472b6'
        : palette.accent


  const renderEyebrows = () => {
    if (isSleep || face === 'minimal') return null
    if (activePose === 'think') return <path d="M58 44Q65 40 70 44M90 45L102 42" fill="none" stroke={eyeColor} strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
    if (activePose === 'alert') return <path d="M58 44Q64 38 70 44M90 44Q96 38 102 44" fill="none" stroke={eyeColor} strokeWidth="1.6" strokeLinecap="round" opacity=".8" />
    return null
  }

  const renderEyes = () => {
    if (isSleep || blinking) {
      return <path d="M58 57Q64 62 70 57M90 57Q96 62 102 57" fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" />
    }
    if (isJoyful || activePose === 'focus') {
      return <path d="M58 58Q64 48 70 58M90 58Q96 48 102 58" fill="none" stroke={eyeColor} strokeWidth={isJoyful ? 3.4 : 2.3} strokeLinecap="round" filter={'url(#' + opticGlowId + ')'} />
    }
    const surprised = activePose === 'alert' || activePose === 'dragging'
    return (
      <g filter={'url(#' + opticGlowId + ')'}>
        {[64, 96].map((cx) => (
          <g key={cx}>
            {face === 'pixel' ? (
              <>
                <rect x={cx - 5} y="49" width="10" height="14" rx="1" fill={eyeColor} />
                {[51,53,55,57,59,61].map(y=><path key={y} d={'M'+(cx-5)+' '+y+'h10'} stroke={palette.visorTop} strokeWidth=".7" opacity=".45" />)}
              </>
            ) : face === 'minimal' ? (
              <ellipse cx={cx} cy="56" rx="3" ry="4" fill={eyeColor} />
            ) : face === 'kawaii' ? (
              <>
                <ellipse cx={cx} cy="56" rx="6" ry="8" fill={eyeColor} />
                <ellipse cx={cx+.8} cy="57.3" rx="2.8" ry="4" fill={palette.visorTop} opacity=".4" />
                <circle cx={cx-1.8} cy="53" r="2.1" fill={palette.eyeGlow} />
                <circle cx={cx+2.4} cy="59" r="1.1" fill={palette.eyeGlow} />
              </>
            ) : (
              <>
                <rect x={cx - (surprised ? 5.8 : 4.5)} y={surprised ? 47 : 48.5} width={surprised ? 11.6 : 9} height={surprised ? 17 : 15} rx={surprised ? 5.8 : 4.2} fill={eyeColor} />
                <rect x={cx - 2.7} y="50" width="5.4" height="10" rx="2.7" fill={palette.eyeGlow} opacity=".55" />
                {[51.5,54,56.5,59,61.5].map(y=><path key={y} d={'M'+(cx-4)+' '+y+'h8'} stroke={palette.visorTop} strokeWidth=".5" opacity=".2" />)}
              </>
            )}
          </g>
        ))}
      </g>
    )
  }

  const renderMouth = () => {
    if (activePose === 'celebrate' || activePose === 'dance') {
      return <path d="M 72.5 66 Q 80 75 87.5 66 Z" fill={eyeColor} opacity="0.92" />
    }
    if (activePose === 'petted' || activePose === 'wave' || activePose === 'stretch') {
      return (
        <path
          d="M 73 66.5 Q 80 72.5 87 66.5"
          fill="none"
          stroke={eyeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )
    }
    if (activePose === 'eating') {
      return (
        <ellipse cx="80" cy="68" rx="4.2" ry="3.2" fill="#fbbf24">
          <animate
            attributeName="ry"
            values="1.4;4;1.4"
            dur="0.34s"
            repeatCount="indefinite"
          />
        </ellipse>
      )
    }
    if (activePose === 'think') {
      return (
        <path
          d="M 75.5 68.5 Q 80 66.8 84.5 69"
          fill="none"
          stroke={eyeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.88"
        />
      )
    }
    if (activePose === 'alert' || activePose === 'dragging') {
      return <ellipse cx="80" cy="68.5" rx="3" ry="3.8" fill="#fbbf24" />
    }
    if (activePose === 'salute') {
      return (
        <path
          d="M 74 67.5 Q 80 71 86 67"
          fill="none"
          stroke={eyeColor}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      )
    }
    if (activePose === 'focus') {
      return (
        <path
          d="M 76 68 Q 80 69.8 84 68"
          fill="none"
          stroke={eyeColor}
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.8"
        />
      )
    }
    if (isSleep) {
      return (
        <circle cx="80" cy="68.5" r="2.1" fill="#94a3b8">
          <animate attributeName="r" values="1.5;2.9;1.5" dur="4.4s" repeatCount="indefinite" />
        </circle>
      )
    }
    if (face === 'kawaii' || skin === 'cat') {
      return (
        <path
          d="M 73.5 67.5 Q 76.8 70.8 80 67.5 Q 83.2 70.8 86.5 67.5"
          fill="none"
          stroke={palette.blush}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      )
    }
    if (face === 'pixel') {
      return <rect x="74.5" y="67.5" width="11" height="2.2" fill={eyeColor} opacity="0.82" />
    }
    if (face === 'minimal') {
      return (
        <line
          x1="76"
          y1="68"
          x2="84"
          y2="68"
          stroke="#94a3b8"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )
    }
    return (
      <path
        d="M 74.5 67.5 Q 80 71 85.5 67.5"
        fill="none"
        stroke={eyeColor}
        strokeWidth="2.1"
        strokeLinecap="round"
        opacity="0.8"
      />
    )
  }

  const renderChestDisplay = () => {
    if (activePose === 'petted' || activePose === 'celebrate') {
      return (
        <g transform="translate(80 110)">
          <path
            d="M0 6C0 6-7 1.3-7-2.4C-7-4.4-5.4-5.8-3.5-5.8C-2-5.8-.7-4.9 0-3.7C.7-4.9 2-5.8 3.5-5.8C5.4-5.8 7-4.4 7-2.4C7 1.3 0 6 0 6Z"
            fill={activePose === 'petted' ? '#f472b6' : '#34d399'}
          >
            <animateTransform
              attributeName="transform"
              type="scale"
              values="1 1;1.18 1.18;1 1"
              dur="0.7s"
              repeatCount="indefinite"
              additive="sum"
            />
          </path>
        </g>
      )
    }

    if (activePose === 'dance') {
      return (
        <g fill={accentColor}>
          {[71.5, 77, 83, 88.5].map((bx, i) => (
            <rect key={bx} x={bx - 1.4} y={104.5} width="2.8" height="10.5" rx="1.4">
              <animate
                attributeName="height"
                values="3;10.5;3"
                dur="0.48s"
                begin={`${i * 0.1}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="y"
                values="112;104.5;112"
                dur="0.48s"
                begin={`${i * 0.1}s`}
                repeatCount="indefinite"
              />
            </rect>
          ))}
        </g>
      )
    }

    if (activePose === 'think') {
      return (
        <g fill={eyeColor}>
          {[73, 80, 87].map((dx, i) => (
            <circle key={dx} cx={dx} cy={110} r="2.1">
              <animate
                attributeName="opacity"
                values="0.25;1;0.25"
                dur="1s"
                begin={`${i * 0.2}s`}
                repeatCount="indefinite"
              />
            </circle>
          ))}
        </g>
      )
    }

    if (activePose === 'eating') {
      return (
        <g>
          <rect
            x="69.5"
            y="105.5"
            width="21"
            height="9"
            rx="2.2"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.4"
          />
          <rect x="71.5" y="107.4" width="17" height="5.2" rx="1" fill="#34d399">
            <animate attributeName="width" values="4;17;17" dur="0.9s" repeatCount="indefinite" />
          </rect>
        </g>
      )
    }

    if (activePose === 'alert') {
      return (
        <g>
          <rect x="78.6" y="103.8" width="2.8" height="7.6" rx="1.4" fill="#fbbf24" />
          <circle cx="80" cy="114.2" r="1.6" fill="#fbbf24" />
          <animate attributeName="opacity" values="0.35;1;0.35" dur="0.45s" repeatCount="indefinite" />
        </g>
      )
    }

    if (activePose === 'focus') {
      return (
        <g>
          <circle
            cx="80"
            cy="110"
            r="5.5"
            fill="none"
            stroke={eyeColor}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          >
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 80 110"
              to="360 80 110"
              dur="6s"
              repeatCount="indefinite"
            />
          </circle>
          <circle cx="80" cy="110" r="2.2" fill={eyeColor} />
        </g>
      )
    }

    if (isSleep) {
      return (
        <circle cx="80" cy="110" r="3.2" fill="#64748b">
          <animate attributeName="opacity" values="0.18;0.6;0.18" dur="4.4s" repeatCount="indefinite" />
        </circle>
      )
    }

    return (
      <g>
        <circle cx="80" cy="110" r="5.6" fill="none" stroke={eyeColor} strokeWidth="1.4" opacity="0.45" />
        <circle cx="80" cy="110" r="2.8" fill={eyeColor}>
          <animate attributeName="r" values="2.3;3.2;2.3" dur="2.6s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.7;1;0.7" dur="2.6s" repeatCount="indefinite" />
        </circle>
        <line x1="68" y1="110" x2="72" y2="110" stroke={eyeColor} strokeWidth="1.2" opacity="0.35" strokeLinecap="round" />
        <line x1="88" y1="110" x2="92" y2="110" stroke={eyeColor} strokeWidth="1.2" opacity="0.35" strokeLinecap="round" />
      </g>
    )
  }

  return (
    <div
      ref={avatarRef}
      data-lumi-dimensional={dimensional || undefined}
      style={{ width: size, height: size, perspective: dimensional ? 600 : undefined }}
      className="relative flex items-center justify-center select-none"
      onMouseEnter={() => {
        const s = sim.current
        s.v.bodyY += -45
        s.v.antenna += (Math.random() < 0.5 ? -1 : 1) * 160
      }}
      onPointerDown={() => {
        const s = sim.current
        s.v.bodyY += -95
        s.squashV += -3.2
        s.v.head += (Math.random() < 0.5 ? -1 : 1) * 65
        s.v.antenna += 200
      }}
    >
      <div
        ref={depthRef}
        style={{ width: '100%', height: '100%', transformStyle: 'preserve-3d', willChange: dimensional ? 'transform' : undefined }}
      >
      <svg role="img" aria-label="Lumi, robô companheiro" viewBox="0 -8 160 186" className="relative w-full h-full overflow-visible">
        <defs>
          <linearGradient id={shellGradId} x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0%" stopColor={palette.shellLight} />
            <stop offset="52%" stopColor={palette.shellMid} />
            <stop offset="100%" stopColor={palette.shellDark} />
          </linearGradient>
          <linearGradient id={sideGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.shellMid} />
            <stop offset="48%" stopColor={palette.shellDark} />
            <stop offset="100%" stopColor={palette.jointLight} />
          </linearGradient>
          <linearGradient id={fabricGradId} x1="0%" y1="15%" x2="100%" y2="90%">
            <stop offset="0%" stopColor={palette.jointLight} />
            <stop offset="38%" stopColor={palette.jointDark} />
            <stop offset="100%" stopColor={palette.trimDark} />
          </linearGradient>
          <pattern id={weaveId} width="2.5" height="2.5" patternUnits="userSpaceOnUse">
            <path d="M0 .5H2.5M.5 0V2.5" stroke={palette.shellLight} strokeWidth=".3" opacity=".09" />
            <path d="M0 2H2.5" stroke={palette.trimDark} strokeWidth=".4" opacity=".12" />
          </pattern>
          <linearGradient id={torsoGradId} x1="18%" y1="0%" x2="82%" y2="100%">
            <stop offset="0%" stopColor={palette.shellLight} />
            <stop offset="48%" stopColor={palette.shellMid} />
            <stop offset="100%" stopColor={palette.shellDark} />
          </linearGradient>
          <linearGradient id={trimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.trimLight} />
            <stop offset="100%" stopColor={palette.trimDark} />
          </linearGradient>
          <linearGradient id={jointGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.jointLight} />
            <stop offset="100%" stopColor={palette.jointDark} />
          </linearGradient>
          <linearGradient id={visorGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.visorTop} />
            <stop offset="100%" stopColor={palette.visorBottom} />
          </linearGradient>
          <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0f172a" stopOpacity="0.32" />
            <stop offset="65%" stopColor="#0f172a" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={auraGradId} cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.12" />
            <stop offset="60%" stopColor={accentColor} stopOpacity="0.04" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </radialGradient>
          <filter id={opticGlowId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="1.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id={visorClipId}>
            <path d="M38 40L97 43Q101 43 101 48L99 70Q99 75 94 76L41 72Q37 72 37 67L35 47Q35 41 38 40Z" />
          </clipPath>
        </defs>

        {/* Warm ambient aura */}
        <ellipse cx="80" cy="102" rx="66" ry="70" fill={`url(#${auraGradId})`}>
          <animate attributeName="opacity" values="0.7;1;0.7" dur="4s" repeatCount="indefinite" />
        </ellipse>

        {/* Ground shadow */}
        <ellipse
          ref={reg('shadow')}
          cx="80"
          cy="167"
          rx="30"
          ry="5.5"
          fill={`url(#${shadowGradId})`}
        />

        {/* Zen aura ring in Focus pose */}
        {activePose === 'focus' && (
          <g>
            <ellipse
              cx="80"
              cy="160"
              rx="32"
              ry="6.5"
              fill="none"
              stroke={accentColor}
              strokeWidth="1.4"
              strokeDasharray="6 5"
            >
              <animate attributeName="opacity" values="0.25;0.85;0.25" dur="3.2s" repeatCount="indefinite" />
              <animate attributeName="rx" values="30;36;30" dur="3.2s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="80" cy="160" rx="22" ry="4" fill="none" stroke={accentColor} strokeWidth="1" opacity="0.5">
              <animate attributeName="rx" values="26;18;26" dur="2.4s" repeatCount="indefinite" />
            </ellipse>
          </g>
        )}

        <LumiChassis
          palette={palette}
          skin={skin}
          pose={activePose}
          level={level}
          accent={accentColor}
          eyeColor={eyeColor}
          register={reg}
          paint={{
            shell: shellGradId,
            torso: torsoGradId,
            side: sideGradId,
            fabric: fabricGradId,
            weave: weaveId,
            trim: trimGradId,
            joint: jointGradId,
            visor: visorGradId,
            clip: visorClipId
          }}
          display={renderChestDisplay()}
          mouth={renderMouth()}
          eyes={
            <>
              {renderEyebrows()}
              {renderEyes()}
              {showGlasses && (
                <g fill="rgba(255,255,255,.025)" stroke={palette.shellDark} strokeWidth="1.5">
                  <rect x="54" y="47" width="20" height="17" rx="5" />
                  <rect x="86" y="47" width="20" height="17" rx="5" />
                  <path d="M74 54h12M50 52l4 1M106 53l4-1" fill="none" />
                </g>
              )}
            </>
          }
        />

        {/* FX */}
        {activePose === 'petted' && (
          <g>
            {[
              { x: 24, d: '0s', c: '#f43f5e' },
              { x: 132, d: '0.5s', c: '#fb7185' },
              { x: 80, d: '0.9s', c: '#f472b6' }
            ].map((h) => (
              <path
                key={h.x}
                d="M 0 8 C 0 8 -5 4.8 -5 2.1 C -5 0.7 -3.8 -0.2 -2.5 -0.2 C -1.4 -0.2 -0.5 0.4 0 1.3 C 0.5 0.4 1.4 -0.2 2.5 -0.2 C 3.8 -0.2 5 0.7 5 2.1 C 5 4.8 0 8 0 8 Z"
                fill={h.c}
                transform={`translate(${h.x} 34)`}
              >
                <animate attributeName="opacity" values="0;1;0" dur="1.4s" begin={h.d} repeatCount="indefinite" />
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  values={`${h.x} 40;${h.x} 12`}
                  dur="1.4s"
                  begin={h.d}
                  repeatCount="indefinite"
                />
              </path>
            ))}
          </g>
        )}

        {activePose === 'think' && (
          <g fill={accentColor}>
            <circle cx="124" cy="32" r="2.4">
              <animate attributeName="opacity" values="0.3;0.95;0.3" dur="1.6s" repeatCount="indefinite" />
            </circle>
            <circle cx="132" cy="22" r="3.8">
              <animate attributeName="opacity" values="0.25;0.95;0.25" dur="1.6s" begin="0.25s" repeatCount="indefinite" />
            </circle>
            <circle cx="142" cy="11" r="5.4" fill="none" stroke={accentColor} strokeWidth="1.6">
              <animate attributeName="opacity" values="0.25;0.95;0.25" dur="1.6s" begin="0.45s" repeatCount="indefinite" />
            </circle>
          </g>
        )}

        {activePose === 'alert' && (
          <g transform="translate(132 24)">
            <circle cx="0" cy="0" r="9" fill="#d97706">
              <animate attributeName="r" values="8;10.5;8" dur="0.6s" repeatCount="indefinite" />
            </circle>
            <rect x="-1.4" y="-5.8" width="2.8" height="7" rx="1.4" fill="#ffffff" />
            <circle cx="0" cy="4.2" r="1.5" fill="#ffffff" />
          </g>
        )}

        {isSleep && (
          <g fill="#94a3b8" fontWeight="700" fontFamily="system-ui, sans-serif">
            <text x="120" y="32" fontSize="13">
              Z
              <animate attributeName="opacity" values="0.1;0.95;0.1" dur="2.8s" repeatCount="indefinite" />
              <animate attributeName="y" values="36;22;36" dur="2.8s" repeatCount="indefinite" />
            </text>
            <text x="132" y="20" fontSize="10">
              z
              <animate attributeName="opacity" values="0.1;0.85;0.1" dur="2.8s" begin="0.8s" repeatCount="indefinite" />
              <animate attributeName="y" values="24;10;24" dur="2.8s" begin="0.8s" repeatCount="indefinite" />
            </text>
          </g>
        )}

        {(activePose === 'celebrate' || activePose === 'dance' || activePose === 'stretch') && (
          <g>
            {[
              { x: 22, y: 30, c: '#f59e0b', d: '0s' },
              { x: 138, y: 24, c: accentColor, d: '0.35s' },
              { x: 30, y: 70, c: accentColor, d: '0.7s' },
              { x: 132, y: 66, c: '#f59e0b', d: '0.15s' }
            ].map((s) => (
              <path
                key={`${s.x}-${s.y}`}
                d="M 0 -6 L 1.8 -1.8 L 6 0 L 1.8 1.8 L 0 6 L -1.8 1.8 L -6 0 L -1.8 -1.8 Z"
                fill={s.c}
                transform={`translate(${s.x} ${s.y})`}
              >
                <animate attributeName="opacity" values="0;1;0" dur="1s" begin={s.d} repeatCount="indefinite" />
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  values={`${s.x} ${s.y + 4};${s.x} ${s.y - 10}`}
                  dur="1s"
                  begin={s.d}
                  repeatCount="indefinite"
                />
              </path>
            ))}
            {activePose === 'dance' && (
              <text x="18" y="52" fontSize="15" fontWeight="700" fill={accentColor} fontFamily="system-ui, sans-serif">
                ♪
                <animate attributeName="opacity" values="0;1;0" dur="1.2s" repeatCount="indefinite" />
                <animate attributeName="y" values="58;40;58" dur="1.2s" repeatCount="indefinite" />
              </text>
            )}
          </g>
        )}

        {/* Ambient twinkle so idle never feels frozen */}
        {activePose === 'stand' && (
          <g fill={accentColor}>
            <circle cx="30" cy="48" r="1.6">
              <animate attributeName="opacity" values="0;0.8;0" dur="3.6s" repeatCount="indefinite" />
            </circle>
            <circle cx="132" cy="70" r="1.3">
              <animate attributeName="opacity" values="0;0.7;0" dur="4.2s" begin="1.4s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
      </svg>
      </div>
    </div>
  )
}
