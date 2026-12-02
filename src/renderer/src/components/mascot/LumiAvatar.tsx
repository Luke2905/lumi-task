import { useEffect, useId, useState } from 'react'
import { motion } from 'framer-motion'
import type { MascotFace, MascotMood, MascotSkin } from '@shared/types'
import { MASCOT_SKIN_META } from '../../utils/mascotCosmetics'

interface LumiAvatarProps {
  mood?: MascotMood
  skin?: MascotSkin
  face?: MascotFace
  size?: number
  followCursor?: boolean
  level?: number
  focusActive?: boolean
}

interface LimbPose {
  leftArm: number | number[]
  rightArm: number | number[]
  leftLeg: number | number[]
  rightLeg: number | number[]
  headRotate: number | number[]
  headY: number | number[]
  torsoRotate: number | number[]
}

const MOOD_POSES: Record<MascotMood, LimbPose> = {
  idle: {
    leftArm: [6, -4, 6],
    rightArm: [-6, 4, -6],
    leftLeg: 0,
    rightLeg: 0,
    headRotate: [-1.5, 1.5, -1.5],
    headY: [0, -1, 0],
    torsoRotate: 0
  },
  listening: {
    leftArm: 12,
    rightArm: [-148, -142, -148],
    leftLeg: 3,
    rightLeg: -3,
    headRotate: -7,
    headY: 1,
    torsoRotate: -4
  },
  thinking: {
    leftArm: 34,
    rightArm: [122, 127, 122],
    leftLeg: 4,
    rightLeg: -2,
    headRotate: [9, 12, 9],
    headY: -1,
    torsoRotate: 3
  },
  happy: {
    leftArm: [126, 144, 126],
    rightArm: [-126, -144, -126],
    leftLeg: [16, -4, 16],
    rightLeg: [-16, 4, -16],
    headRotate: [-6, 6, -6],
    headY: [0, -3, 0],
    torsoRotate: [-4, 4, -4]
  },
  playing: {
    leftArm: [132, 28, 132],
    rightArm: [-28, -132, -28],
    leftLeg: [15, -8, 15],
    rightLeg: [-8, 15, -8],
    headRotate: [-8, 8, -8],
    headY: [0, -2.5, 0],
    torsoRotate: [-6, 6, -6]
  },
  petted: {
    leftArm: [-40, -32, -40],
    rightArm: [40, 32, 40],
    leftLeg: -3,
    rightLeg: 3,
    headRotate: [-7, 7, -7],
    headY: 1.5,
    torsoRotate: [-3, 3, -3]
  },
  eating: {
    leftArm: -34,
    rightArm: [132, 120, 132],
    leftLeg: 0,
    rightLeg: 0,
    headRotate: [3, -2, 3],
    headY: [0, 1.5, 0],
    torsoRotate: 2
  },
  alert: {
    leftArm: [82, 96, 82],
    rightArm: [-82, -96, -82],
    leftLeg: 10,
    rightLeg: -10,
    headRotate: [-3, 3, -3],
    headY: -2,
    torsoRotate: 0
  },
  dragging: {
    leftArm: [118, 145, 118],
    rightArm: [-118, -145, -118],
    leftLeg: [20, -14, 20],
    rightLeg: [-14, 20, -14],
    headRotate: [-6, 6, -6],
    headY: -1,
    torsoRotate: [-5, 5, -5]
  },
  sleepy: {
    leftArm: -6,
    rightArm: 6,
    leftLeg: -4,
    rightLeg: 4,
    headRotate: [-10, -7, -10],
    headY: [3, 4.5, 3],
    torsoRotate: -2
  }
}

export function LumiAvatar({
  mood = 'idle',
  skin = 'classic',
  face = 'cute',
  size = 84,
  followCursor = true,
  level = 1,
  focusActive = false
}: LumiAvatarProps) {
  const uid = useId().replace(/:/g, '')
  const bodyGradId = `lumi-body-${uid}`
  const visorGradId = `lumi-visor-${uid}`
  const metalGradId = `lumi-metal-${uid}`

  const [look, setLook] = useState({ x: 0, y: 0 })
  const [blinking, setBlinking] = useState(false)

  useEffect(() => {
    const interval = setInterval(() => {
      setBlinking(true)
      setTimeout(() => setBlinking(false), 150)
    }, 4000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!followCursor) return
    const onMove = (e: MouseEvent): void => {
      const cx = window.innerWidth / 2
      const cy = window.innerHeight / 2
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 220))
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 220))
      setLook({ x: dx * 2.8, y: dy * 2.0 })
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [followCursor])

  const skinMeta = MASCOT_SKIN_META[skin] ?? MASCOT_SKIN_META.classic

  const moodOverlay = {
    idle: null,
    listening: { from: '#0ea5e9', to: '#22d3ee', glow: 'rgba(14,165,233,0.45)' },
    thinking: { from: '#8b5cf6', to: '#6366f1', glow: 'rgba(139,92,246,0.45)' },
    happy: { from: '#10b981', to: '#06b6d4', glow: 'rgba(16,185,129,0.5)' },
    alert: { from: '#f59e0b', to: '#f97316', glow: 'rgba(245,158,11,0.5)' },
    dragging: { from: skinMeta.from, to: '#ec4899', glow: 'rgba(236,72,153,0.42)' },
    petted: { from: '#ec4899', to: '#8b5cf6', glow: 'rgba(236,72,153,0.5)' },
    eating: { from: '#f59e0b', to: '#10b981', glow: 'rgba(245,158,11,0.45)' },
    playing: { from: '#06b6d4', to: '#8b5cf6', glow: 'rgba(6,182,212,0.5)' },
    sleepy: null
  }[mood]

  const bodyColors = moodOverlay ?? {
    from: skinMeta.from,
    to: skinMeta.to,
    glow: mood === 'sleepy' ? 'rgba(100,116,139,0.22)' : skinMeta.glow
  }

  const eyeColor = skinMeta.eyeColor
  const eyeScaleY = blinking ? 0.12 : 1
  const showGlasses = face === 'glasses' || focusActive
  const pose = MOOD_POSES[mood]

  const isEnergetic =
    mood === 'happy' || mood === 'playing' || mood === 'petted' || mood === 'dragging'
  const limbDuration = isEnergetic
    ? 0.65
    : mood === 'sleepy'
      ? 3.8
      : mood === 'eating'
        ? 0.55
        : 2.6

  const containerAnim =
    mood === 'happy' || mood === 'playing'
      ? { y: [0, -8, 0, -5, 0] }
      : mood === 'petted'
        ? { scale: [1, 1.04, 1] }
        : mood === 'eating'
          ? { y: [0, -2, 0, -2, 0] }
          : mood === 'alert'
            ? { y: [0, -5, 0], rotate: [-2.5, 2.5, -2.5, 2.5, 0] }
            : mood === 'dragging'
              ? { y: [0, -3, 0], rotate: [-4, 4, -4] }
              : mood === 'sleepy'
                ? { y: [0, 2.5, 0] }
                : { y: [0, -3.5, 0] }

  const renderEyes = () => {
    if (mood === 'sleepy') {
      return (
        <>
          <path d="M 48 39 Q 53 43.5 58 39" fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 72 39 Q 77 43.5 82 39" fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )
    }

    if (mood === 'happy' || mood === 'petted' || mood === 'playing') {
      return (
        <>
          <path
            d="M 48.5 40 Q 53 34 57.5 40"
            fill="none"
            stroke={mood === 'petted' ? '#f472b6' : eyeColor}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M 72.5 40 Q 77 34 81.5 40"
            fill="none"
            stroke={mood === 'petted' ? '#f472b6' : eyeColor}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )
    }

    if (mood === 'dragging') {
      return (
        <>
          <circle cx="53" cy="39" r="4.6" fill="none" stroke={eyeColor} strokeWidth="2.2" />
          <circle cx="77" cy="39" r="4.6" fill="none" stroke={eyeColor} strokeWidth="2.2" />
          <circle cx="53" cy="39" r="1.4" fill={eyeColor} />
          <circle cx="77" cy="39" r="1.4" fill={eyeColor} />
        </>
      )
    }

    if (face === 'pixel') {
      return (
        <>
          <rect x="49.5" y={blinking ? 39 : 34.5} width="6" height={blinking ? 2 : 8} fill={eyeColor} />
          <rect x="74.5" y={blinking ? 39 : 34.5} width="6" height={blinking ? 2 : 8} fill={eyeColor} />
          {!blinking && (
            <>
              <rect x="50.5" y="35.5" width="2.2" height="2.2" fill="#ffffff" />
              <rect x="75.5" y="35.5" width="2.2" height="2.2" fill="#ffffff" />
            </>
          )}
        </>
      )
    }

    if (face === 'kawaii') {
      return (
        <>
          <ellipse cx="53" cy="39" rx="5.2" ry={6 * eyeScaleY} fill={eyeColor} />
          <ellipse cx="77" cy="39" rx="5.2" ry={6 * eyeScaleY} fill={eyeColor} />
          {!blinking && (
            <>
              <circle cx="51.3" cy="36.5" r="2" fill="#ffffff" />
              <circle cx="55.2" cy="41.2" r="1" fill="#ffffff" />
              <circle cx="75.3" cy="36.5" r="2" fill="#ffffff" />
              <circle cx="79.2" cy="41.2" r="1" fill="#ffffff" />
            </>
          )}
        </>
      )
    }

    if (face === 'minimal') {
      return (
        <>
          <circle cx="53" cy="39" r={blinking ? 1 : 2.8} fill={eyeColor} />
          <circle cx="77" cy="39" r={blinking ? 1 : 2.8} fill={eyeColor} />
        </>
      )
    }

    // Default 'cute' or 'glasses'
    return (
      <>
        <ellipse cx="53" cy="39" rx="4.2" ry={5.3 * eyeScaleY} fill={eyeColor} />
        <ellipse cx="77" cy="39" rx="4.2" ry={5.3 * eyeScaleY} fill={eyeColor} />
        {!blinking && (
          <>
            <circle cx="51.7" cy="36.8" r="1.4" fill="#ffffff" />
            <circle cx="75.7" cy="36.8" r="1.4" fill="#ffffff" />
          </>
        )}
      </>
    )
  }

  const renderMouth = () => {
    if (mood === 'happy' || mood === 'petted' || mood === 'playing') {
      return (
        <path
          d="M 58 47 Q 65 54 72 47"
          fill="none"
          stroke={mood === 'petted' ? '#f472b6' : '#34d399'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )
    }
    if (mood === 'eating') {
      return (
        <motion.ellipse
          cx="65"
          cy="49"
          rx="3.6"
          ry="3"
          fill="#fbbf24"
          animate={{ ry: [1.3, 3.6, 1.3] }}
          transition={{ duration: 0.32, repeat: Infinity }}
        />
      )
    }
    if (mood === 'thinking') {
      return <path d="M 61 49 Q 65 47.5 69 49.5" fill="none" stroke="#a78bfa" strokeWidth="2.2" strokeLinecap="round" />
    }
    if (mood === 'alert' || mood === 'dragging') {
      return <ellipse cx="65" cy="49.5" rx="2.8" ry="3.5" fill="#fbbf24" />
    }
    if (mood === 'listening') {
      return <circle cx="65" cy="49" r="2.3" fill="#38bdf8" />
    }
    if (mood === 'sleepy') {
      return (
        <motion.circle
          cx="65"
          cy="49.5"
          r="2"
          fill="#94a3b8"
          animate={{ r: [1.6, 2.7, 1.6] }}
          transition={{ duration: 2.8, repeat: Infinity }}
        />
      )
    }

    if (face === 'kawaii' || skin === 'cat') {
      return (
        <path
          d="M 59 48.5 Q 62 51.5 65 48.5 Q 68 51.5 71 48.5"
          fill="none"
          stroke="#f472b6"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )
    }
    if (face === 'pixel') {
      return <rect x="60.5" y="48.5" width="9" height="2" fill={eyeColor} opacity="0.85" />
    }
    if (face === 'minimal') {
      return <line x1="61" y1="49" x2="69" y2="49" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
    }
    return <path d="M 60 48.5 Q 65 51.5 70 48.5" fill="none" stroke="#94a3b8" strokeWidth="2.1" strokeLinecap="round" />
  }

  const renderChestDisplay = () => {
    if (mood === 'happy' || mood === 'petted') {
      return (
        <motion.path
          d="M 65 92 C 65 92 58 87.5 58 83.8 C 58 81.8 59.6 80.5 61.5 80.5 C 63 80.5 64.3 81.4 65 82.6 C 65.7 81.4 67 80.5 68.5 80.5 C 70.4 80.5 72 81.8 72 83.8 C 72 87.5 65 92 65 92 Z"
          fill={mood === 'petted' ? '#f472b6' : '#34d399'}
          animate={{ scale: [0.92, 1.14, 0.92] }}
          transition={{ duration: 0.7, repeat: Infinity }}
          style={{ transformOrigin: '65px 86px', transformBox: 'view-box' }}
        />
      )
    }

    if (mood === 'listening') {
      return (
        <g fill="#38bdf8">
          {[58, 63, 68, 72].map((bx, i) => (
            <motion.rect
              key={bx}
              x={bx - 1.2}
              y={82}
              width="2.4"
              height="9"
              rx="1.2"
              animate={{ scaleY: [0.4, 1.15, 0.4] }}
              transition={{ duration: 0.55, delay: i * 0.1, repeat: Infinity }}
              style={{ transformOrigin: `${bx}px 86.5px`, transformBox: 'view-box' }}
            />
          ))}
        </g>
      )
    }

    if (mood === 'thinking') {
      return (
        <g fill="#c4b5fd">
          {[59, 65, 71].map((dx, i) => (
            <motion.circle
              key={dx}
              cx={dx}
              cy={86.5}
              r="2"
              animate={{ opacity: [0.25, 1, 0.25], y: [0, -1.5, 0] }}
              transition={{ duration: 0.9, delay: i * 0.2, repeat: Infinity }}
            />
          ))}
        </g>
      )
    }

    if (mood === 'eating') {
      return (
        <g>
          <rect x="55.5" y="82.5" width="19" height="8" rx="2" fill="none" stroke="#fbbf24" strokeWidth="1.4" />
          <motion.rect
            x="57.2"
            y="84.2"
            width="15.5"
            height="4.6"
            rx="1"
            fill="#34d399"
            animate={{ width: [4, 15.5, 15.5] }}
            transition={{ duration: 0.9, repeat: Infinity }}
          />
        </g>
      )
    }

    if (mood === 'alert') {
      return (
        <motion.g
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.45, repeat: Infinity }}
        >
          <rect x="63.6" y="80.5" width="2.8" height="7.5" rx="1.4" fill="#fbbf24" />
          <circle cx="65" cy="91" r="1.6" fill="#fbbf24" />
        </motion.g>
      )
    }

    if (mood === 'playing') {
      return (
        <motion.g
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '65px 86.5px', transformBox: 'view-box' }}
        >
          <circle cx="65" cy="86.5" r="4.8" fill="none" stroke="#22d3ee" strokeWidth="1.8" strokeDasharray="4 3" />
          <circle cx="65" cy="86.5" r="2" fill="#f472b6" />
        </motion.g>
      )
    }

    if (mood === 'sleepy') {
      return (
        <motion.circle
          cx="65"
          cy="86.5"
          r="3.2"
          fill="#64748b"
          animate={{ opacity: [0.2, 0.65, 0.2] }}
          transition={{ duration: 3, repeat: Infinity }}
        />
      )
    }

    return (
      <g>
        <circle cx="65" cy="86.5" r="5" fill="none" stroke={eyeColor} strokeWidth="1.6" opacity="0.55" />
        <motion.circle
          cx="65"
          cy="86.5"
          r="2.6"
          fill={eyeColor}
          animate={{ scale: [0.85, 1.15, 0.85], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 2.2, repeat: Infinity }}
          style={{ transformOrigin: '65px 86.5px', transformBox: 'view-box' }}
        />
      </g>
    )
  }

  return (
    <motion.div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center select-none"
      animate={containerAnim}
      transition={{
        duration:
          mood === 'happy' || mood === 'playing' || mood === 'petted'
            ? 0.8
            : mood === 'sleepy'
              ? 3.8
              : 2.8,
        repeat: Infinity,
        ease: 'easeInOut'
      }}
    >
      <div
        className="absolute inset-2 rounded-full blur-md transition-colors duration-300"
        style={{ background: bodyColors.glow }}
      />

      <svg viewBox="0 0 130 138" className="relative w-full h-full drop-shadow-lg overflow-visible">
        <defs>
          <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={bodyColors.from} />
            <stop offset="100%" stopColor={bodyColors.to} />
          </linearGradient>
          <linearGradient id={visorGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={skinMeta.visorTop} />
            <stop offset="100%" stopColor={skinMeta.visorBottom} />
          </linearGradient>
          <linearGradient id={metalGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
        </defs>

        {/* Sombra no chão */}
        <motion.ellipse
          cx="65"
          cy="132"
          rx="24"
          ry="4.2"
          fill="rgba(15, 23, 42, 0.18)"
          animate={{
            rx: mood === 'happy' || mood === 'playing' || mood === 'dragging' ? [24, 17, 24] : 24,
            opacity: mood === 'dragging' ? 0.08 : 0.2
          }}
          transition={{ duration: 0.8, repeat: Infinity }}
        />

        {/* Jatinhos nas botinhas quando voando/pulando/arrastando */}
        {(mood === 'dragging' || mood === 'happy' || mood === 'playing') && (
          <motion.g
            animate={{ opacity: [0.45, 0.95, 0.45], scaleY: [0.8, 1.25, 0.8] }}
            transition={{ duration: 0.35, repeat: Infinity }}
            style={{ transformOrigin: '65px 124px', transformBox: 'view-box' }}
          >
            <polygon points="48,124 55,124 51.5,134" fill="#38bdf8" opacity="0.85" />
            <polygon points="75,124 82,124 78.5,134" fill="#38bdf8" opacity="0.85" />
          </motion.g>
        )}

        {/* Rabinho articulado na skin 'cat' */}
        {skin === 'cat' && (
          <motion.path
            d="M 86 101 Q 108 100 107 82"
            fill="none"
            stroke={bodyColors.to}
            strokeWidth="5.5"
            strokeLinecap="round"
            animate={{
              rotate: mood === 'sleepy' ? [-3, 3, -3] : [-10, 14, -10]
            }}
            transition={{ duration: mood === 'sleepy' ? 3 : 1.1, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '86px 101px', transformBox: 'view-box' }}
          />
        )}

        {/* Corpo articulado */}
        <motion.g
          animate={{ rotate: pose.torsoRotate }}
          transition={{ duration: limbDuration, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '65px 92px', transformBox: 'view-box' }}
        >
          {/* Perna Esquerda */}
          <motion.g
            animate={{ rotate: pose.leftLeg }}
            transition={{ duration: limbDuration, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '53px 108px', transformBox: 'view-box' }}
          >
            <rect x="48" y="106" width="10" height="12" rx="4" fill={`url(#${metalGradId})`} />
            <rect x="43.5" y="115" width="16" height="9" rx="4.5" fill={`url(#${bodyGradId})`} />
            <rect x="46" y="121.5" width="11" height="2" rx="1" fill={eyeColor} opacity="0.8" />
          </motion.g>

          {/* Perna Direita */}
          <motion.g
            animate={{ rotate: pose.rightLeg }}
            transition={{ duration: limbDuration, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '77px 108px', transformBox: 'view-box' }}
          >
            <rect x="72" y="106" width="10" height="12" rx="4" fill={`url(#${metalGradId})`} />
            <rect x="70.5" y="115" width="16" height="9" rx="4.5" fill={`url(#${bodyGradId})`} />
            <rect x="73" y="121.5" width="11" height="2" rx="1" fill={eyeColor} opacity="0.8" />
          </motion.g>

          {/* Braço Esquerdo (atrás da cabeça se levantado, pivot no ombro 41,77) */}
          <motion.g
            animate={{ rotate: pose.leftArm }}
            transition={{ duration: limbDuration, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '41px 77px', transformBox: 'view-box' }}
          >
            <circle cx="41" cy="77" r="5" fill={`url(#${metalGradId})`} />
            <rect x="35.5" y="77" width="10.5" height="20" rx="5.2" fill={`url(#${bodyGradId})`} />
            <circle cx="40.7" cy="99" r="5.2" fill={`url(#${metalGradId})`} />
            <circle cx="40.7" cy="99" r="2.2" fill={eyeColor} />
          </motion.g>

          {/* Braço Direito (pivot no ombro 89,77) */}
          <motion.g
            animate={{ rotate: pose.rightArm }}
            transition={{ duration: limbDuration, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '89px 77px', transformBox: 'view-box' }}
          >
            <circle cx="89" cy="77" r="5" fill={`url(#${metalGradId})`} />
            <rect x="84" y="77" width="10.5" height="20" rx="5.2" fill={`url(#${bodyGradId})`} />
            <circle cx="89.3" cy="99" r="5.2" fill={`url(#${metalGradId})`} />
            <circle cx="89.3" cy="99" r="2.2" fill={eyeColor} />

            {/* Biscoito na mão direita durante mood 'eating' */}
            {mood === 'eating' && (
              <g transform="translate(89, 104)">
                <circle cx="0" cy="0" r="5.5" fill="#fbbf24" stroke="#d97706" strokeWidth="1.4" />
                <circle cx="-1.8" cy="-1.5" r="1" fill="#78350f" />
                <circle cx="1.8" cy="1.2" r="1" fill="#78350f" />
                <circle cx="-1" cy="2.2" r="0.8" fill="#78350f" />
              </g>
            )}
          </motion.g>

          {/* Pescoço articulado */}
          <rect x="58" y="63" width="14" height="9" rx="3.5" fill={`url(#${metalGradId})`} />
          <line x1="59.5" y1="67.5" x2="70.5" y2="67.5" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" />

          {/* Tronco do robozinho */}
          <rect x="42" y="70" width="46" height="38" rx="15" fill={`url(#${bodyGradId})`} />
          <ellipse cx="57" cy="74.5" rx="11" ry="2.2" fill="rgba(255,255,255,0.25)" />
          {/* Detalhe de cinto/cintura */}
          <rect x="48" y="102.5" width="34" height="4.5" rx="2.2" fill={`url(#${metalGradId})`} opacity="0.85" />

          {/* Painel do peito */}
          <rect
            x="51"
            y="77"
            width="28"
            height="19"
            rx="6.5"
            fill={`url(#${visorGradId})`}
            stroke={skin === 'cyber' ? 'rgba(34,211,238,0.55)' : 'rgba(255,255,255,0.22)'}
            strokeWidth="1.5"
          />
          {renderChestDisplay()}
        </motion.g>

        {/* Cabeça articulada */}
        <motion.g
          animate={{ rotate: pose.headRotate, y: pose.headY }}
          transition={{ duration: limbDuration, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '65px 62px', transformBox: 'view-box' }}
        >
          {/* Orelhinhas de gatinho na skin 'cat' */}
          {skin === 'cat' && (
            <>
              <polygon points="34,26 39,5 52,18" fill={bodyColors.from} />
              <polygon points="37.5,23 40.5,10 49,18" fill="#fbcfe8" opacity="0.68" />
              <polygon points="96,26 91,5 78,18" fill={bodyColors.to} />
              <polygon points="92.5,23 89.5,10 81,18" fill="#fbcfe8" opacity="0.68" />
            </>
          )}

          {/* Coroa nível 2+ */}
          {level >= 2 && (
            <path
              d="M 52 16 L 55.5 7.5 L 61 12.5 L 65 4.5 L 69 12.5 L 74.5 7.5 L 78 16 Z"
              fill="#fbbf24"
              stroke="#f59e0b"
              strokeWidth="1.2"
            />
          )}

          {/* Antena (quando não é gatinho nem coroa) */}
          {level < 2 && skin !== 'cat' && (
            <>
              <line
                x1="65"
                y1="16"
                x2="65"
                y2="6.5"
                stroke={bodyColors.to}
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <motion.circle
                cx="65"
                cy="5.2"
                r="4.2"
                fill={
                  mood === 'sleepy'
                    ? '#94a3b8'
                    : mood === 'alert'
                      ? '#fbbf24'
                      : mood === 'petted'
                        ? '#f472b6'
                        : eyeColor
                }
                animate={{
                  scale: mood === 'thinking' || mood === 'alert' ? [1, 1.35, 1] : [1, 1.08, 1]
                }}
                transition={{ duration: mood === 'sleepy' ? 3 : 1.2, repeat: Infinity }}
                style={{ transformOrigin: '65px 5.2px', transformBox: 'view-box' }}
              />
            </>
          )}

          {/* Fones laterais */}
          <rect x="24.5" y="33" width="9" height="19" rx="4.5" fill={bodyColors.from} />
          <rect x="96.5" y="33" width="9" height="19" rx="4.5" fill={bodyColors.to} />

          {/* Cabeça */}
          <rect x="31" y="15" width="68" height="50" rx="22" fill={`url(#${bodyGradId})`} />
          <ellipse cx="55" cy="21.5" rx="15" ry="3" fill="rgba(255,255,255,0.28)" />

          {/* Visor */}
          <rect
            x="39"
            y="25"
            width="52"
            height="32"
            rx="13.5"
            fill={`url(#${visorGradId})`}
            stroke={skin === 'cyber' ? 'rgba(34,211,238,0.55)' : 'rgba(255,255,255,0.22)'}
            strokeWidth="1.8"
          />

          {/* Bochechas */}
          <circle
            cx="46"
            cy="48.5"
            r={mood === 'petted' ? 4.4 : 3.2}
            fill="#fb7185"
            opacity={mood === 'petted' ? 0.92 : mood === 'happy' || skin === 'sakura' ? 0.72 : 0.35}
          />
          <circle
            cx="84"
            cy="48.5"
            r={mood === 'petted' ? 4.4 : 3.2}
            fill="#fb7185"
            opacity={mood === 'petted' ? 0.92 : mood === 'happy' || skin === 'sakura' ? 0.72 : 0.35}
          />

          {/* Bigodinhos na skin 'cat' */}
          {skin === 'cat' && (
            <g stroke="rgba(255,255,255,0.45)" strokeWidth="1.3" strokeLinecap="round">
              <line x1="34" y1="43.5" x2="42" y2="45.5" />
              <line x1="33" y1="48.5" x2="42" y2="48.5" />
              <line x1="96" y1="43.5" x2="88" y2="45.5" />
              <line x1="97" y1="48.5" x2="88" y2="48.5" />
            </g>
          )}

          {/* Olhos */}
          <g transform={mood === 'sleepy' ? 'translate(0, 1)' : `translate(${look.x}, ${look.y})`}>
            {renderEyes()}
            {showGlasses && mood !== 'sleepy' && (
              <g stroke="#e2e8f0" strokeWidth="1.8" fill="rgba(56,189,248,0.12)">
                <rect x="45" y="32" width="16" height="13" rx="4.5" />
                <rect x="69" y="32" width="16" height="13" rx="4.5" />
                <line x1="61" y1="38" x2="69" y2="38" />
              </g>
            )}
          </g>

          {/* Boca */}
          {renderMouth()}
        </motion.g>

        {/* Corações no carinho */}
        {mood === 'petted' && (
          <motion.g
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: [0, 1, 0], y: -16 }}
            transition={{ duration: 1.1, repeat: Infinity }}
          >
            <text x="15" y="26" fontSize="13" fill="#f43f5e">
              ♥
            </text>
            <text x="103" y="22" fontSize="15" fill="#ec4899">
              ♥
            </text>
            <text x="61" y="11" fontSize="12" fill="#fb7185">
              ♥
            </text>
          </motion.g>
        )}

        {/* Pensando (?) */}
        {mood === 'thinking' && (
          <motion.text
            x="102"
            y="20"
            fontSize="15"
            fontWeight="bold"
            fill="#a78bfa"
            animate={{ opacity: [0.4, 1, 0.4], y: [22, 16, 22] }}
            transition={{ duration: 1.4, repeat: Infinity }}
          >
            ?
          </motion.text>
        )}

        {/* Alerta (!) */}
        {mood === 'alert' && (
          <motion.g
            animate={{ scale: [0.9, 1.2, 0.9], y: [0, -3, 0] }}
            transition={{ duration: 0.6, repeat: Infinity }}
            style={{ transformOrigin: '104px 18px', transformBox: 'view-box' }}
          >
            <circle cx="104" cy="18" r="8" fill="#f59e0b" />
            <text x="101.5" y="22.5" fontSize="12" fontWeight="bold" fill="#ffffff">
              !
            </text>
          </motion.g>
        )}

        {/* Zzz flutuante no modo soneca */}
        {mood === 'sleepy' && (
          <g>
            <motion.text
              x="96"
              y="26"
              fontSize="12"
              fontWeight="bold"
              fill="#94a3b8"
              animate={{ opacity: [0.2, 1, 0.2], y: [28, 16, 28] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            >
              Z
            </motion.text>
            <motion.text
              x="106"
              y="16"
              fontSize="10"
              fontWeight="bold"
              fill="#cbd5e1"
              animate={{ opacity: [0.1, 0.9, 0.1], y: [18, 7, 18] }}
              transition={{ duration: 2.4, delay: 0.6, repeat: Infinity }}
            >
              z
            </motion.text>
          </g>
        )}

        {/* Estrelinhas / Notas musicais */}
        {(mood === 'happy' || mood === 'playing') && (
          <motion.g
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: [0, 1, 0], scale: [0.85, 1.2, 0.9], y: [0, -10] }}
            transition={{ duration: 0.95, repeat: Infinity }}
          >
            <circle cx="16" cy="24" r="3" fill="#fbbf24" />
            <circle cx="112" cy="22" r="3.2" fill="#34d399" />
            <circle cx="103" cy="10" r="2.4" fill="#38bdf8" />
            {mood === 'playing' && (
              <text x="14" y="42" fontSize="13" fontWeight="bold" fill="#22d3ee">
                ♪
              </text>
            )}
          </motion.g>
        )}
      </svg>
    </motion.div>
  )
}
