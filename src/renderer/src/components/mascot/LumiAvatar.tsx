import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { MascotFace, MascotMood, MascotPose, MascotSkin } from '@shared/types'
import { MASCOT_SKIN_META } from '../../utils/mascotCosmetics'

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

interface LumiAvatarProps {
  mood?: MascotMood
  pose?: MascotPose
  skin?: MascotSkin
  face?: MascotFace
  size?: number
  followCursor?: boolean
  level?: number
  focusActive?: boolean
  disableAutoIdle?: boolean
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

const AUTO_IDLE_SEQUENCE: Exclude<MascotPose, 'auto'>[] = [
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

function resolveEffectivePose(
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

export function LumiAvatar({
  mood = 'idle',
  pose = 'auto',
  skin = 'classic',
  face = 'cute',
  size = 92,
  followCursor = true,
  level = 1,
  focusActive = false,
  disableAutoIdle = false
}: LumiAvatarProps) {
  const uid = useId().replace(/:/g, '')
  const shellGradId = `lumi-shell-${uid}`
  const torsoGradId = `lumi-torso-${uid}`
  const trimGradId = `lumi-trim-${uid}`
  const jointGradId = `lumi-joint-${uid}`
  const visorGradId = `lumi-visor-${uid}`
  const glassSheenId = `lumi-sheen-${uid}`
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
  const reg = (k: string) => (node: SVGElement | null) => {
    el.current[k] = node
  }

  const poseRef = useRef<ResolvedPose>(activePose)
  const prevPoseRef = useRef<ResolvedPose>(activePose)
  const followRef = useRef(followCursor)
  followRef.current = followCursor
  poseRef.current = activePose

  const mouseRef = useRef<{ x: number; y: number; t: number }>({ x: 0, y: 0, t: -99 })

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
      const cx = window.innerWidth / 2
      const cy = window.innerHeight / 2
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 200))
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 200))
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
    set('antenna', `rotate(${f2(antenna)} 80 25)`)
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
  const showThrusters =
    activePose === 'celebrate' || activePose === 'dragging' || activePose === 'dance'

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

  const eyeScaleY = blinking ? 0.1 : 1

  const renderEyebrows = () => {
    if (isSleep || face === 'minimal') return null
    if (activePose === 'think') {
      return (
        <g stroke={eyeColor} strokeWidth="2.1" strokeLinecap="round" opacity="0.85" fill="none">
          <path d="M 58 46 Q 64 43 70 46" />
          <path d="M 90 48.5 Q 96 47 102 44.5" />
        </g>
      )
    }
    if (activePose === 'focus' || activePose === 'salute') {
      return (
        <g stroke={eyeColor} strokeWidth="2.2" strokeLinecap="round" opacity="0.85" fill="none">
          <path d="M 58 46.5 L 70 48.5" />
          <path d="M 102 46.5 L 90 48.5" />
        </g>
      )
    }
    if (activePose === 'alert') {
      return (
        <g stroke={eyeColor} strokeWidth="2.2" strokeLinecap="round" opacity="0.9" fill="none">
          <path d="M 58 45 Q 64 41.5 70 44" />
          <path d="M 90 44 Q 96 41.5 102 45" />
        </g>
      )
    }
    if (activePose === 'wave' || activePose === 'sit') {
      return (
        <g stroke={eyeColor} strokeWidth="1.8" strokeLinecap="round" opacity="0.65" fill="none">
          <path d="M 59 46 Q 64 44 69 46" />
          <path d="M 91 46 Q 96 44 101 46" />
        </g>
      )
    }
    return null
  }

  const renderEyes = () => {
    if (isSleep) {
      return (
        <g stroke={eyeColor} strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M 58 56 Q 64 61 70 56" />
          <path d="M 90 56 Q 96 61 102 56" />
        </g>
      )
    }
    if (activePose === 'focus') {
      return (
        <g stroke={eyeColor} strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M 58.5 56 Q 64 52.5 69.5 56" />
          <path d="M 90.5 56 Q 96 52.5 101.5 56" />
        </g>
      )
    }
    if (isJoyful) {
      return (
        <g
          stroke={eyeColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
          filter={`url(#${opticGlowId})`}
        >
          <path d="M 58.5 57.5 Q 64 50 69.5 57.5" />
          <path d="M 90.5 57.5 Q 96 50 101.5 57.5" />
        </g>
      )
    }
    if (activePose === 'dragging' || activePose === 'alert') {
      return (
        <g filter={`url(#${opticGlowId})`}>
          <circle cx="64" cy="56" r="5.6" fill="none" stroke={eyeColor} strokeWidth="2.3" />
          <circle cx="96" cy="56" r="5.6" fill="none" stroke={eyeColor} strokeWidth="2.3" />
          <circle cx="64" cy="56" r="2.1" fill={eyeColor} />
          <circle cx="96" cy="56" r="2.1" fill={eyeColor} />
          <circle cx="62.8" cy="54.2" r="1.1" fill="#ffffff" />
          <circle cx="94.8" cy="54.2" r="1.1" fill="#ffffff" />
        </g>
      )
    }
    if (face === 'pixel') {
      return (
        <g filter={`url(#${opticGlowId})`}>
          <rect
            x="59.5"
            y={blinking ? 55.5 : 50.5}
            width="8.5"
            height={blinking ? 2.2 : 10.5}
            rx="1"
            fill={eyeColor}
          />
          <rect
            x="92"
            y={blinking ? 55.5 : 50.5}
            width="8.5"
            height={blinking ? 2.2 : 10.5}
            rx="1"
            fill={eyeColor}
          />
          {!blinking && (
            <>
              <rect x="61" y="52" width="2.8" height="2.8" fill="#ffffff" />
              <rect x="93.5" y="52" width="2.8" height="2.8" fill="#ffffff" />
            </>
          )}
        </g>
      )
    }
    if (face === 'kawaii') {
      return (
        <g filter={`url(#${opticGlowId})`}>
          <ellipse cx="64" cy="56" rx="6.2" ry={7.2 * eyeScaleY} fill={eyeColor} />
          <ellipse cx="96" cy="56" rx="6.2" ry={7.2 * eyeScaleY} fill={eyeColor} />
          {!blinking && (
            <>
              <ellipse cx="64" cy="57.2" rx="3.4" ry="4" fill={palette.visorTop} opacity="0.28" />
              <ellipse cx="96" cy="57.2" rx="3.4" ry="4" fill={palette.visorTop} opacity="0.28" />
              <circle cx="61.8" cy="53" r="2.3" fill="#ffffff" />
              <circle cx="66.5" cy="58.6" r="1.2" fill="#ffffff" />
              <circle cx="93.8" cy="53" r="2.3" fill="#ffffff" />
              <circle cx="98.5" cy="58.6" r="1.2" fill="#ffffff" />
            </>
          )}
        </g>
      )
    }
    if (face === 'minimal') {
      return (
        <g filter={`url(#${opticGlowId})`}>
          <ellipse cx="64" cy="56" rx="3.2" ry={3.4 * eyeScaleY} fill={eyeColor} />
          <ellipse cx="96" cy="56" rx="3.2" ry={3.4 * eyeScaleY} fill={eyeColor} />
        </g>
      )
    }
    return (
      <g filter={`url(#${opticGlowId})`}>
        <ellipse cx="64" cy="56" rx="5.1" ry={6.3 * eyeScaleY} fill={eyeColor} />
        <ellipse cx="96" cy="56" rx="5.1" ry={6.3 * eyeScaleY} fill={eyeColor} />
        {!blinking && (
          <>
            <ellipse cx="64" cy="57.2" rx="2.7" ry="3.4" fill={palette.visorTop} opacity="0.24" />
            <ellipse cx="96" cy="57.2" rx="2.7" ry="3.4" fill={palette.visorTop} opacity="0.24" />
            <circle cx="62.2" cy="53.4" r="1.8" fill="#ffffff" />
            <circle cx="66" cy="58.2" r="0.95" fill="#ffffff" opacity="0.8" />
            <circle cx="94.2" cy="53.4" r="1.8" fill="#ffffff" />
            <circle cx="98" cy="58.2" r="0.95" fill="#ffffff" opacity="0.8" />
          </>
        )}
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
        <g style={{ transformOrigin: '80px 110px' }}>
          <path
            d="M 80 116 C 80 116 73 111.3 73 107.6 C 73 105.6 74.6 104.2 76.5 104.2 C 78 104.2 79.3 105.1 80 106.3 C 80.7 105.1 82 104.2 83.5 104.2 C 85.4 104.2 87 105.6 87 107.6 C 87 111.3 80 116 80 116 Z"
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
      style={{ width: size, height: size }}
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
      <svg viewBox="0 -8 160 186" className="relative w-full h-full overflow-visible">
        <defs>
          <linearGradient id={shellGradId} x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0%" stopColor={palette.shellLight} />
            <stop offset="52%" stopColor={palette.shellMid} />
            <stop offset="100%" stopColor={palette.shellDark} />
          </linearGradient>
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
          <linearGradient id={glassSheenId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0f172a" stopOpacity="0.32" />
            <stop offset="65%" stopColor="#0f172a" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={auraGradId} cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.30" />
            <stop offset="60%" stopColor={accentColor} stopOpacity="0.09" />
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
            <rect x="48" y="37.5" width="64" height="38" rx="16" />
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

        <g ref={reg('squash')}>
          <g ref={reg('root')}>
            {/* Cat tail */}
            {skin === 'cat' && (
              <g ref={reg('tail')}>
                <path
                  d="M 103 128 C 122 128 134 118 131 102 C 129 94 123 93 122 98"
                  fill="none"
                  stroke={palette.trimDark}
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 103 128 C 122 128 134 118 131 102 C 129 94 123 93 122 98"
                  fill="none"
                  stroke={`url(#${shellGradId})`}
                  strokeWidth="4.8"
                  strokeLinecap="round"
                />
                <circle cx="122.5" cy="97.5" r="3.2" fill={palette.accent} />
              </g>
            )}

            <g ref={reg('torso')}>
              {/* Backpack */}
              <rect
                x="49"
                y="93"
                width="62"
                height="34"
                rx="11"
                fill={`url(#${jointGradId})`}
                stroke={palette.trimDark}
                strokeWidth="1.2"
              />
              <rect x="58" y="125" width="9" height="5" rx="2" fill={palette.trimDark} />
              <rect x="93" y="125" width="9" height="5" rx="2" fill={palette.trimDark} />
              {showThrusters && (
                <g>
                  <polygon points="59,130 66,130 62.5,144" fill={accentColor} opacity="0.85">
                    <animate attributeName="opacity" values="0.5;1;0.5" dur="0.22s" repeatCount="indefinite" />
                  </polygon>
                  <polygon points="60.5,130 64.5,130 62.5,138" fill="#ffffff" opacity="0.85" />
                  <polygon points="94,130 101,130 97.5,144" fill={accentColor} opacity="0.85">
                    <animate attributeName="opacity" values="0.5;1;0.5" dur="0.22s" repeatCount="indefinite" />
                  </polygon>
                  <polygon points="95.5,130 99.5,130 97.5,138" fill="#ffffff" opacity="0.85" />
                </g>
              )}

              {/* Scarf tail, drawn behind torso so it peeks out and flutters */}
              <g ref={reg('scarf')}>
                <path
                  d="M 88 88 C 98 88 106 92 108 102 C 109 108 107 112 105 116 L 101.5 110 L 98 117 L 96 104 C 95 98 91 93 88 88 Z"
                  fill={accentColor}
                  stroke={palette.trimDark}
                  strokeWidth="1.1"
                  strokeLinejoin="round"
                />
                <path d="M 99 98 L 103 108" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1.2" strokeLinecap="round" />
              </g>

              {/* LEFT LEG */}
              <g ref={reg('lHip')}>
                <circle cx="66" cy="134" r="5.5" fill={`url(#${jointGradId})`} />
                <rect
                  x="60"
                  y="133"
                  width="12"
                  height="13.5"
                  rx="5"
                  fill={`url(#${shellGradId})`}
                  stroke={palette.trimDark}
                  strokeWidth="1"
                />
                <g ref={reg('lKnee')}>
                  <circle cx="66" cy="145" r="4.6" fill={`url(#${jointGradId})`} />
                  <circle cx="66" cy="145" r="1.8" fill={palette.shellLight} opacity="0.55" />
                  <path
                    d="M 60 146 L 72 146 L 73 157 C 73 160 70.5 161.5 67.5 161.5 L 55.5 161.5 C 52.2 161.5 51 159.2 52 156.5 C 53 153.5 56.5 152.5 59.5 151.5 Z"
                    fill={`url(#${shellGradId})`}
                    stroke={palette.trimDark}
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <rect x="60.5" y="147.5" width="11" height="3" rx="1.5" fill={`url(#${trimGradId})`} />
                  <rect x="52.5" y="159.2" width="20" height="3.2" rx="1.6" fill={palette.trimDark} />
                  <rect x="56" y="155.8" width="9" height="1.8" rx="0.9" fill={accentColor} opacity="0.9" />
                </g>
              </g>

              {/* RIGHT LEG */}
              <g ref={reg('rHip')}>
                <circle cx="94" cy="134" r="5.5" fill={`url(#${jointGradId})`} />
                <rect
                  x="88"
                  y="133"
                  width="12"
                  height="13.5"
                  rx="5"
                  fill={`url(#${shellGradId})`}
                  stroke={palette.trimDark}
                  strokeWidth="1"
                />
                <g ref={reg('rKnee')}>
                  <circle cx="94" cy="145" r="4.6" fill={`url(#${jointGradId})`} />
                  <circle cx="94" cy="145" r="1.8" fill={palette.shellLight} opacity="0.55" />
                  <path
                    d="M 88 146 L 100 146 L 100.5 151.5 C 103.5 152.5 107 153.5 108 156.5 C 109 159.2 107.8 161.5 104.5 161.5 L 92.5 161.5 C 89.5 161.5 87 160 87 157 Z"
                    fill={`url(#${shellGradId})`}
                    stroke={palette.trimDark}
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <rect x="88.5" y="147.5" width="11" height="3" rx="1.5" fill={`url(#${trimGradId})`} />
                  <rect x="87.5" y="159.2" width="20" height="3.2" rx="1.6" fill={palette.trimDark} />
                  <rect x="95" y="155.8" width="9" height="1.8" rx="0.9" fill={accentColor} opacity="0.9" />
                </g>
              </g>

              {/* Pelvis */}
              <path
                d="M 60 125 L 100 125 L 97 135 C 96 137 93 138 89 138 L 71 138 C 67 138 64 137 63 135 Z"
                fill={`url(#${jointGradId})`}
                stroke={palette.trimDark}
                strokeWidth="1.1"
              />
              <rect x="75" y="128" width="10" height="5.5" rx="2" fill={`url(#${trimGradId})`} />
              <circle cx="80" cy="130.7" r="1.4" fill={accentColor} />

              {/* Chest chassis (breathes) */}
              <g ref={reg('chest')}>
                <path
                  d="M 54 96 C 54 88.5 61 86 80 86 C 99 86 106 88.5 106 96 L 104 121 C 103.5 126.5 98 129 80 129 C 62 129 56.5 126.5 56 121 Z"
                  fill={`url(#${torsoGradId})`}
                  stroke={palette.trimDark}
                  strokeWidth="1.4"
                />
                <ellipse cx="70" cy="92" rx="12" ry="2.6" fill="#ffffff" opacity="0.5" />
                <path
                  d="M 57 104 L 63 104 M 97 104 L 103 104"
                  stroke={palette.trimDark}
                  strokeWidth="1.1"
                  opacity="0.28"
                  strokeLinecap="round"
                />
                <path
                  d="M 62 88.5 Q 80 93.5 98 88.5"
                  fill="none"
                  stroke={`url(#${trimGradId})`}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <rect
                  x="63"
                  y="98.5"
                  width="34"
                  height="23"
                  rx="7.5"
                  fill={`url(#${visorGradId})`}
                  stroke={palette.visorRim}
                  strokeWidth="1.5"
                />
                <path
                  d="M 67 100.5 L 82 100.5 L 70 116 L 65.5 116 C 64.8 111 65 103 67 100.5 Z"
                  fill={`url(#${glassSheenId})`}
                />
                {renderChestDisplay()}
              </g>

              {/* Neck + scarf band */}
              <rect x="72" y="77.5" width="16" height="11" rx="4" fill={`url(#${jointGradId})`} />
              <line x1="74" y1="81.5" x2="86" y2="81.5" stroke="#ffffff" strokeOpacity="0.24" strokeWidth="1.3" />
              <rect
                x="68"
                y="83"
                width="24"
                height="8"
                rx="4"
                fill={accentColor}
                stroke={palette.trimDark}
                strokeWidth="1.1"
              />
              <path d="M 71 85.5 Q 80 88 89 85.5" fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
            </g>

            {/* HEAD */}
            <g ref={reg('head')}>
              {skin === 'cat' && (
                <g>
                  <path
                    d="M 41 38 L 45 13 C 45.6 10.2 48.8 9.5 51 11.4 L 64 25 Z"
                    fill={`url(#${shellGradId})`}
                    stroke={palette.trimDark}
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                  <polygon points="45.5,33.5 48,17.5 59.5,27" fill={palette.accent} opacity="0.72" />
                  <path
                    d="M 119 38 L 115 13 C 114.4 10.2 111.2 9.5 109 11.4 L 96 25 Z"
                    fill={`url(#${shellGradId})`}
                    stroke={palette.trimDark}
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                  <polygon points="114.5,33.5 112,17.5 100.5,27" fill={palette.accent} opacity="0.72" />
                </g>
              )}

              {skin === 'cyber' && level < 2 && (
                <g>
                  <path d="M 60 26 L 52 11" stroke={palette.trimLight} strokeWidth="2.4" strokeLinecap="round" />
                  <circle cx="51.5" cy="10" r="2.6" fill={eyeColor} />
                  <path d="M 100 26 L 108 11" stroke={palette.trimLight} strokeWidth="2.4" strokeLinecap="round" />
                  <circle cx="108.5" cy="10" r="2.6" fill={eyeColor} />
                </g>
              )}

              {level >= 2 && (
                <g>
                  <path
                    d="M 64 25 L 67 12.5 L 74.5 19 L 80 8.5 L 85.5 19 L 93 12.5 L 96 25 Z"
                    fill="#f59e0b"
                    stroke="#92400e"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                  <path d="M 66.5 22.5 L 93.5 22.5" stroke="#fef3c7" strokeWidth="1.5" opacity="0.85" />
                  <circle cx="80" cy="17.5" r="1.8" fill="#fef3c7">
                    <animate attributeName="opacity" values="1;0.35;1" dur="2.2s" repeatCount="indefinite" />
                  </circle>
                  <circle cx="71.5" cy="19.5" r="1.3" fill="#fef3c7" />
                  <circle cx="88.5" cy="19.5" r="1.3" fill="#fef3c7" />
                </g>
              )}

              {level < 2 && skin !== 'cat' && skin !== 'cyber' && (
                <g ref={reg('antenna')}>
                  <rect x="74" y="21.5" width="12" height="5" rx="2.5" fill={`url(#${trimGradId})`} />
                  <line
                    x1="80"
                    y1="22"
                    x2="80"
                    y2="11"
                    stroke={`url(#${jointGradId})`}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <circle cx="80" cy="9.5" r="4.6" fill={accentColor} stroke={palette.trimDark} strokeWidth="1">
                    <animate
                      attributeName="r"
                      values={
                        activePose === 'think' || activePose === 'alert'
                          ? '4;5.8;4'
                          : '4.3;4.9;4.3'
                      }
                      dur={isSleep ? '4s' : '1.3s'}
                      repeatCount="indefinite"
                    />
                  </circle>
                  <circle cx="78.5" cy="8" r="1.4" fill="#ffffff" opacity="0.85" />
                </g>
              )}

              {/* Earpods */}
              <rect
                x="28.5"
                y="43"
                width="11"
                height="24"
                rx="5.5"
                fill={`url(#${trimGradId})`}
                stroke={palette.trimDark}
                strokeWidth="1.2"
              />
              <rect x="30.5" y="48.5" width="3" height="13" rx="1.5" fill={accentColor} opacity="0.95">
                <animate attributeName="opacity" values="0.55;1;0.55" dur="2.4s" repeatCount="indefinite" />
              </rect>
              <rect
                x="120.5"
                y="43"
                width="11"
                height="24"
                rx="5.5"
                fill={`url(#${trimGradId})`}
                stroke={palette.trimDark}
                strokeWidth="1.2"
              />
              <rect x="126.5" y="48.5" width="3" height="13" rx="1.5" fill={accentColor} opacity="0.95">
                <animate attributeName="opacity" values="0.55;1;0.55" dur="2.4s" begin="1.2s" repeatCount="indefinite" />
              </rect>

              {/* Helmet shell */}
              <path
                d="M 41 44 C 41 28 54 24 80 24 C 106 24 119 28 119 44 L 118 65 C 117.5 76.5 107 82 80 82 C 53 82 42.5 76.5 42 65 Z"
                fill={`url(#${shellGradId})`}
                stroke={palette.trimDark}
                strokeWidth="1.5"
              />
              <ellipse cx="67" cy="30.5" rx="18" ry="3.6" fill="#ffffff" opacity="0.55" />
              <path
                d="M 55 28.5 Q 80 26 105 28.5"
                fill="none"
                stroke={palette.trimDark}
                strokeWidth="0.9"
                opacity="0.16"
              />
              <path
                d="M 62 79.5 Q 80 81.5 98 79.5"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.2"
                opacity="0.35"
                strokeLinecap="round"
              />

              <rect x="46.5" y="36.5" width="67" height="40" rx="17" fill={palette.trimDark} opacity="0.22" />
              <rect
                x="48"
                y="37.5"
                width="64"
                height="38"
                rx="16"
                fill={`url(#${visorGradId})`}
                stroke={palette.visorRim}
                strokeWidth="1.8"
              />
              <path
                d="M 60 39 L 83 39 L 62 74 L 54 74 C 49.8 68 49.5 44 60 39 Z"
                fill={`url(#${glassSheenId})`}
              />

              {/* Moving glass shimmer */}
              <g clipPath={`url(#${visorClipId})`}>
                <rect x="-20" y="30" width="9" height="50" fill="#ffffff" opacity="0.12" transform="skewX(-20)">
                  <animate
                    attributeName="x"
                    values="30;150;150"
                    keyTimes="0;0.35;1"
                    dur="7s"
                    repeatCount="indefinite"
                  />
                </rect>
              </g>

              {/* Cheeks */}
              <ellipse
                cx="56.5"
                cy="65.5"
                rx={activePose === 'petted' ? 5.2 : 3.8}
                ry={activePose === 'petted' ? 3.2 : 2.3}
                fill={palette.blush}
                opacity={activePose === 'petted' ? 0.9 : isJoyful || skin === 'sakura' ? 0.65 : 0.3}
              />
              <ellipse
                cx="103.5"
                cy="65.5"
                rx={activePose === 'petted' ? 5.2 : 3.8}
                ry={activePose === 'petted' ? 3.2 : 2.3}
                fill={palette.blush}
                opacity={activePose === 'petted' ? 0.9 : isJoyful || skin === 'sakura' ? 0.65 : 0.3}
              />

              {skin === 'cat' && (
                <g stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round">
                  <line x1="42" y1="60" x2="50.5" y2="62" />
                  <line x1="41" y1="65.5" x2="50.5" y2="65.5" />
                  <line x1="118" y1="60" x2="109.5" y2="62" />
                  <line x1="119" y1="65.5" x2="109.5" y2="65.5" />
                </g>
              )}

              <g ref={reg('eyes')}>
                {renderEyebrows()}
                {renderEyes()}
                {showGlasses && (
                  <g stroke="#e2e8f0" strokeWidth="1.9" fill="rgba(255,255,255,0.06)">
                    <rect x="54" y="48.5" width="20" height="15" rx="5" />
                    <rect x="86" y="48.5" width="20" height="15" rx="5" />
                    <line x1="74" y1="55.5" x2="86" y2="55.5" />
                    <line x1="49" y1="54.5" x2="54" y2="54.5" />
                    <line x1="106" y1="54.5" x2="111" y2="54.5" />
                  </g>
                )}
              </g>

              {renderMouth()}
            </g>

            {/* FOREGROUND ARMS (follow torso tilt, render in front of chin/visor) */}
            <g ref={reg('armsLayer')}>
              {/* LEFT ARM */}
              <g ref={reg('lSh')}>
                <circle cx="50" cy="96" r="5.6" fill={`url(#${jointGradId})`} />
                <path
                  d="M 43 96 C 43 90.5 47 88 53 89.5 L 54.5 97.5 L 43.5 99 Z"
                  fill={`url(#${trimGradId})`}
                  stroke={palette.trimDark}
                  strokeWidth="1"
                />
                <rect
                  x="45.2"
                  y="97"
                  width="9.6"
                  height="16.5"
                  rx="4.8"
                  fill={`url(#${shellGradId})`}
                  stroke={palette.trimDark}
                  strokeWidth="1.1"
                />
                <g ref={reg('lEl')}>
                  <circle cx="50" cy="113" r="4.5" fill={`url(#${jointGradId})`} />
                  <rect
                    x="44.8"
                    y="113"
                    width="10.4"
                    height="13.5"
                    rx="4.8"
                    fill={`url(#${shellGradId})`}
                    stroke={palette.trimDark}
                    strokeWidth="1.1"
                  />
                  <rect x="45.5" y="122.5" width="9" height="2.4" rx="1.2" fill={accentColor} opacity="0.9" />
                  <circle
                    cx="50"
                    cy="128.5"
                    r="5.6"
                    fill={`url(#${jointGradId})`}
                    stroke={palette.trimDark}
                    strokeWidth="1"
                  />
                  <circle cx="54.2" cy="126.5" r="2.2" fill={`url(#${jointGradId})`} />
                  <circle cx="50" cy="128.5" r="2.1" fill={eyeColor} opacity="0.9" />
                </g>
              </g>

              {/* RIGHT ARM */}
              <g ref={reg('rSh')}>
                <circle cx="110" cy="96" r="5.6" fill={`url(#${jointGradId})`} />
                <path
                  d="M 117 96 C 117 90.5 113 88 107 89.5 L 105.5 97.5 L 116.5 99 Z"
                  fill={`url(#${trimGradId})`}
                  stroke={palette.trimDark}
                  strokeWidth="1"
                />
                <rect
                  x="105.2"
                  y="97"
                  width="9.6"
                  height="16.5"
                  rx="4.8"
                  fill={`url(#${shellGradId})`}
                  stroke={palette.trimDark}
                  strokeWidth="1.1"
                />
                <g ref={reg('rEl')}>
                  <circle cx="110" cy="113" r="4.5" fill={`url(#${jointGradId})`} />
                  <rect
                    x="104.8"
                    y="113"
                    width="10.4"
                    height="13.5"
                    rx="4.8"
                    fill={`url(#${shellGradId})`}
                    stroke={palette.trimDark}
                    strokeWidth="1.1"
                  />
                  <rect x="105.5" y="122.5" width="9" height="2.4" rx="1.2" fill={accentColor} opacity="0.9" />
                  <circle
                    cx="110"
                    cy="128.5"
                    r="5.6"
                    fill={`url(#${jointGradId})`}
                    stroke={palette.trimDark}
                    strokeWidth="1"
                  />
                  <circle cx="105.8" cy="126.5" r="2.2" fill={`url(#${jointGradId})`} />
                  <circle cx="110" cy="128.5" r="2.1" fill={eyeColor} opacity="0.9" />

                  {activePose === 'eating' && (
                    <g transform="translate(110, 136)">
                      <circle cx="0" cy="0" r="6.4" fill="#eab308" stroke="#b45309" strokeWidth="1.3" />
                      <circle cx="-2" cy="-1.6" r="1.2" fill="#78350f" />
                      <circle cx="2" cy="1.4" r="1.2" fill="#78350f" />
                      <circle cx="-1" cy="2.6" r="1" fill="#78350f" />
                      <circle cx="2.2" cy="-2.1" r="0.9" fill="#78350f" />
                    </g>
                  )}
                </g>
              </g>
            </g>
          </g>
        </g>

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
  )
}
