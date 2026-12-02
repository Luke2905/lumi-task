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
      setLook({ x: dx * 3.2, y: dy * 2.2 })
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

  const containerAnim =
    mood === 'happy' || mood === 'playing'
      ? { y: [0, -10, 0, -6, 0], rotate: [0, -6, 6, 0] }
      : mood === 'petted'
        ? { rotate: [-5, 5, -5, 5, 0], scale: [1, 1.05, 1] }
        : mood === 'eating'
          ? { y: [0, -3, 0, -3, 0], scale: [1, 1.03, 1, 1.03, 1] }
          : mood === 'alert'
            ? { rotate: [-4, 4, -4, 4, 0] }
            : mood === 'sleepy'
              ? { y: [0, 3, 0], scaleY: [1, 0.97, 1], rotate: [-2, -1, -2] }
              : { y: [0, -4, 0] }

  const renderEyes = () => {
    if (mood === 'sleepy') {
      // Peaceful closed sleeping eyelids
      return (
        <>
          <path d="M 40 55 Q 46 60 52 55" fill="none" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M 68 55 Q 74 60 80 55" fill="none" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" />
        </>
      )
    }

    if (mood === 'happy' || mood === 'petted' || mood === 'playing') {
      return (
        <>
          <path
            d="M 41 56 Q 46 49 51 56"
            fill="none"
            stroke={mood === 'petted' ? '#f472b6' : eyeColor}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 69 56 Q 74 49 79 56"
            fill="none"
            stroke={mood === 'petted' ? '#f472b6' : eyeColor}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </>
      )
    }

    if (mood === 'dragging') {
      return (
        <>
          <circle cx="46" cy="55" r="5.5" fill="none" stroke={eyeColor} strokeWidth="2.5" />
          <circle cx="74" cy="55" r="5.5" fill="none" stroke={eyeColor} strokeWidth="2.5" />
        </>
      )
    }

    if (face === 'pixel') {
      return (
        <>
          <rect x="42" y={blinking ? 55 : 50} width="7" height={blinking ? 2 : 9} fill={eyeColor} />
          <rect x="71" y={blinking ? 55 : 50} width="7" height={blinking ? 2 : 9} fill={eyeColor} />
          {!blinking && (
            <>
              <rect x="43" y="51" width="2.5" height="2.5" fill="#ffffff" />
              <rect x="72" y="51" width="2.5" height="2.5" fill="#ffffff" />
            </>
          )}
        </>
      )
    }

    if (face === 'kawaii') {
      return (
        <>
          <ellipse cx="46" cy="55" rx="6.2" ry={7.2 * eyeScaleY} fill={eyeColor} />
          <ellipse cx="74" cy="55" rx="6.2" ry={7.2 * eyeScaleY} fill={eyeColor} />
          {!blinking && (
            <>
              <circle cx="44" cy="52" r="2.3" fill="#ffffff" />
              <circle cx="48.5" cy="57.5" r="1.1" fill="#ffffff" />
              <circle cx="72" cy="52" r="2.3" fill="#ffffff" />
              <circle cx="76.5" cy="57.5" r="1.1" fill="#ffffff" />
            </>
          )}
        </>
      )
    }

    if (face === 'minimal') {
      return (
        <>
          <circle cx="46" cy="55" r={blinking ? 1 : 3.2} fill={eyeColor} />
          <circle cx="74" cy="55" r={blinking ? 1 : 3.2} fill={eyeColor} />
        </>
      )
    }

    // Default 'cute' or 'glasses'
    return (
      <>
        <ellipse cx="46" cy="55" rx="4.8" ry={6.2 * eyeScaleY} fill={eyeColor} />
        <ellipse cx="74" cy="55" rx="4.8" ry={6.2 * eyeScaleY} fill={eyeColor} />
        {!blinking && (
          <>
            <circle cx="44.5" cy="52.5" r="1.6" fill="#ffffff" />
            <circle cx="72.5" cy="52.5" r="1.6" fill="#ffffff" />
          </>
        )}
      </>
    )
  }

  const renderMouth = () => {
    if (mood === 'happy' || mood === 'petted' || mood === 'playing') {
      return (
        <path
          d="M 52 64 Q 60 72 68 64"
          fill="none"
          stroke={mood === 'petted' ? '#f472b6' : '#34d399'}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )
    }
    if (mood === 'eating') {
      return (
        <motion.ellipse
          cx="60"
          cy="66"
          rx="4.2"
          ry="3.5"
          fill="#fbbf24"
          animate={{ ry: [1.5, 4.2, 1.5] }}
          transition={{ duration: 0.35, repeat: Infinity }}
        />
      )
    }
    if (mood === 'thinking') {
      return <circle cx="60" cy="67" r="2.6" fill="#a78bfa" />
    }
    if (mood === 'alert' || mood === 'dragging') {
      return <ellipse cx="60" cy="67" rx="3.2" ry="4" fill="#fbbf24" />
    }
    if (mood === 'sleepy') {
      return (
        <motion.circle
          cx="60"
          cy="67"
          r="2.2"
          fill="#94a3b8"
          animate={{ r: [1.8, 3, 1.8] }}
          transition={{ duration: 2.8, repeat: Infinity }}
        />
      )
    }

    if (face === 'kawaii' || skin === 'cat') {
      return (
        <path
          d="M 53 66 Q 56.5 69.5 60 66 Q 63.5 69.5 67 66"
          fill="none"
          stroke="#f472b6"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )
    }
    if (face === 'pixel') {
      return <rect x="55" y="66" width="10" height="2.4" fill={eyeColor} opacity="0.85" />
    }
    if (face === 'minimal') {
      return <line x1="56" y1="67" x2="64" y2="67" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
    }
    return <path d="M 54 66 Q 60 69.5 66 66" fill="none" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
  }

  return (
    <motion.div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center select-none"
      animate={containerAnim}
      transition={{
        duration:
          mood === 'happy' || mood === 'playing' || mood === 'petted'
            ? 0.85
            : mood === 'sleepy'
              ? 4.0
              : 3.2,
        repeat: mood === 'idle' || mood === 'sleepy' || mood === 'thinking' ? Infinity : 1,
        ease: 'easeInOut'
      }}
    >
      <div
        className="absolute inset-2 rounded-full blur-md transition-colors duration-300"
        style={{ background: bodyColors.glow }}
      />

      <svg viewBox="0 0 120 120" className="relative w-full h-full drop-shadow-lg overflow-visible">
        <defs>
          <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={bodyColors.from} />
            <stop offset="100%" stopColor={bodyColors.to} />
          </linearGradient>
          <linearGradient id={visorGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={skinMeta.visorTop} />
            <stop offset="100%" stopColor={skinMeta.visorBottom} />
          </linearGradient>
        </defs>

        {/* Orelhinhas de gatinho na skin 'cat' */}
        {skin === 'cat' && (
          <>
            <polygon points="24,34 30,10 46,24" fill={bodyColors.from} />
            <polygon points="28,30 32,16 42,24" fill="#fbcfe8" opacity="0.65" />
            <polygon points="96,34 90,10 74,24" fill={bodyColors.to} />
            <polygon points="92,30 88,16 78,24" fill="#fbcfe8" opacity="0.65" />
          </>
        )}

        {/* Coroa nível 2+ */}
        {level >= 2 && (
          <path
            d="M 46 21 L 50 11 L 56 17 L 60 9 L 64 17 L 70 11 L 74 21 Z"
            fill="#fbbf24"
            stroke="#f59e0b"
            strokeWidth="1.2"
          />
        )}

        {/* Antena (quando não é gatinho nem coroa) */}
        {level < 2 && skin !== 'cat' && (
          <>
            <line
              x1="60"
              y1="22"
              x2="60"
              y2="10"
              stroke={bodyColors.to}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <motion.circle
              cx="60"
              cy="8"
              r="5"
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
            />
          </>
        )}

        {/* Fones laterais */}
        <rect x="13" y="48" width="11" height="24" rx="5.5" fill={bodyColors.from} />
        <rect x="96" y="48" width="11" height="24" rx="5.5" fill={bodyColors.to} />

        {/* Corpo */}
        <rect x="20" y="22" width="80" height="76" rx="30" fill={`url(#${bodyGradId})`} />
        <ellipse cx="48" cy="30" rx="18" ry="4" fill="rgba(255,255,255,0.28)" />

        {/* Visor */}
        <rect
          x="30"
          y="38"
          width="60"
          height="40"
          rx="18"
          fill={`url(#${visorGradId})`}
          stroke={skin === 'cyber' ? 'rgba(34,211,238,0.55)' : 'rgba(255,255,255,0.22)'}
          strokeWidth="2"
        />

        {/* Bochechas */}
        <circle
          cx="38"
          cy="66"
          r={mood === 'petted' ? 5 : 3.8}
          fill="#fb7185"
          opacity={mood === 'petted' ? 0.9 : mood === 'happy' || skin === 'sakura' ? 0.72 : 0.35}
        />
        <circle
          cx="82"
          cy="66"
          r={mood === 'petted' ? 5 : 3.8}
          fill="#fb7185"
          opacity={mood === 'petted' ? 0.9 : mood === 'happy' || skin === 'sakura' ? 0.72 : 0.35}
        />

        {/* Bigodinhos na skin 'cat' */}
        {skin === 'cat' && (
          <g stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round">
            <line x1="25" y1="60" x2="34" y2="62" />
            <line x1="24" y1="66" x2="34" y2="66" />
            <line x1="86" y1="62" x2="95" y2="60" />
            <line x1="86" y1="66" x2="96" y2="66" />
          </g>
        )}

        {/* Olhos */}
        <g transform={mood === 'sleepy' ? 'translate(0, 1)' : `translate(${look.x}, ${look.y})`}>
          {renderEyes()}
          {showGlasses && mood !== 'sleepy' && (
            <g stroke="#e2e8f0" strokeWidth="2" fill="rgba(56,189,248,0.12)">
              <rect x="37" y="47" width="18" height="14" rx="5" />
              <rect x="65" y="47" width="18" height="14" rx="5" />
              <line x1="55" y1="53" x2="65" y2="53" />
            </g>
          )}
        </g>

        {/* Boca */}
        {renderMouth()}

        {/* Sombra */}
        <ellipse cx="60" cy="107" rx="22" ry="4.5" fill="rgba(15, 23, 42, 0.16)" />

        {/* Corações */}
        {mood === 'petted' && (
          <motion.g
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: [0, 1, 0], y: -18 }}
            transition={{ duration: 1.1 }}
          >
            <text x="16" y="28" fontSize="14" fill="#f43f5e">
              ♥
            </text>
            <text x="94" y="24" fontSize="16" fill="#ec4899">
              ♥
            </text>
            <text x="56" y="14" fontSize="12" fill="#fb7185">
              ♥
            </text>
          </motion.g>
        )}

        {/* Lanche */}
        {mood === 'eating' && (
          <motion.g
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: [0, 1, 0], y: 2 }}
            transition={{ duration: 0.9 }}
          >
            <circle cx="88" cy="64" r="6" fill="#fbbf24" stroke="#d97706" strokeWidth="1.5" />
            <circle cx="86" cy="62" r="1.2" fill="#78350f" />
            <circle cx="90" cy="66" r="1.2" fill="#78350f" />
          </motion.g>
        )}

        {/* Zzz flutuante no modo soneca */}
        {mood === 'sleepy' && (
          <g>
            <motion.text
              x="90"
              y="28"
              fontSize="12"
              fontWeight="bold"
              fill="#94a3b8"
              animate={{ opacity: [0.2, 1, 0.2], y: [30, 18, 30] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            >
              Z
            </motion.text>
            <motion.text
              x="100"
              y="18"
              fontSize="10"
              fontWeight="bold"
              fill="#cbd5e1"
              animate={{ opacity: [0.1, 0.9, 0.1], y: [20, 9, 20] }}
              transition={{ duration: 2.4, delay: 0.6, repeat: Infinity }}
            >
              z
            </motion.text>
          </g>
        )}

        {/* Estrelinhas */}
        {(mood === 'happy' || mood === 'playing') && (
          <motion.g
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, 1, 0], scale: [0.8, 1.25, 0.9], y: [0, -12] }}
            transition={{ duration: 0.9 }}
          >
            <circle cx="16" cy="24" r="3" fill="#fbbf24" />
            <circle cx="104" cy="22" r="3.5" fill="#34d399" />
            <circle cx="96" cy="10" r="2.5" fill="#38bdf8" />
          </motion.g>
        )}
      </svg>
    </motion.div>
  )
}
