import type { ReactNode } from 'react'
import type { MascotSkin } from '@shared/types'
import type { MascotSkinPalette } from '../../utils/mascotCosmetics'
import type { ResolvedPose } from './LumiAvatar'

interface LumiChassisProps {
  palette: MascotSkinPalette
  skin: MascotSkin
  pose: ResolvedPose
  level: number
  accent: string
  eyeColor: string
  paint: {
    shell: string
    side: string
    torso: string
    trim: string
    joint: string
    visor: string
    fabric: string
    weave: string
    clip: string
  }
  register: (key: string) => (node: SVGElement | null) => void
  eyes: ReactNode
  mouth: ReactNode
  display: ReactNode
}

/** Three-quarter ceramic chassis, padded graphite clothing and articulated mechanics. */
export function LumiChassis({
  palette: p, skin, pose, level, accent, eyeColor, paint, register: reg, eyes, mouth, display
}: LumiChassisProps) {
  const fill = (key: keyof typeof paint) => `url(#${paint[key]})`
  const sleeping = pose === 'sleep'

  const leg = (side: 'l' | 'r') => {
    const mirror = side === 'l' ? undefined : 'translate(160 0) scale(-1 1)'
    return (
      <g ref={reg(`${side}Hip`)}>
        <g transform={mirror}>
          <circle cx="66" cy="134" r="5.5" fill={p.jointDark} stroke={p.trimLight} strokeWidth="1.1" />
          <path d="M59 134Q66 130 73 134L74 145L69 150L59 147Z" fill={fill('fabric')} stroke={p.trimDark} strokeWidth=".9" />
          <path d="M59 134Q66 130 73 134L74 145L69 150L59 147Z" fill={fill('weave')} />
          <path d="M60 136L69 135L70 141L60 142Z" fill={fill('shell')} stroke={p.shellDark} strokeWidth=".7" />
          <path d="M61 137h3" stroke={p.copperDark} strokeWidth=".8" strokeLinecap="round" />
          <path d="M70 142l2 4" stroke={p.jointLight} strokeWidth=".9" />
        </g>
        <g ref={reg(`${side}Knee`)}>
          <g transform={mirror}>
            <circle cx="66" cy="145" r="4.2" fill={p.jointDark} stroke={p.jointLight} />
            <circle cx="66" cy="145" r="2.3" fill={p.trimLight} stroke={p.copper} strokeWidth=".8" />
            <path d="M60 148L72 148L73 155L66 158L58 155Z" fill={fill('fabric')} stroke={p.trimDark} strokeWidth=".9" />
            <path d="M61 149l9 1m-10 2 10 1" stroke={p.jointLight} strokeWidth=".8" strokeLinecap="round" />
            <path d="M60 153Q65 151 72 154L74 159Q75 162 71 163H54Q49 162 51 158Q53 154 60 153Z" fill={fill('shell')} stroke={p.trimDark} strokeWidth="1" />
            <path d="M58 154Q64 152 68 155L66 160H51Q51 156 58 154Z" fill={fill('trim')} />
            <path d="M56 157L63 158M58 155L65 156" stroke={p.shellLight} strokeWidth="1" strokeLinecap="round" />
            <path d="M52 161H73" stroke={p.shellLight} strokeWidth="2.7" strokeLinecap="round" />
            <path d="M52 163H73" stroke={p.trimDark} strokeWidth="1.1" strokeLinecap="round" />
            <path d="M68 156l3 1" stroke={p.copper} strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </g>
      </g>
    )
  }

  const arm = (side: 'l' | 'r') => {
    const mirror = side === 'l' ? undefined : 'translate(160 0) scale(-1 1)'
    return (
      <g ref={reg(`${side}Sh`)}>
        <g transform={mirror}>
          <circle cx="50" cy="96" r="6.7" fill={p.jointDark} stroke={p.trimLight} strokeWidth="1.1" />
          <path d="M42 95Q41 89 47 88Q54 88 57 94L55 99L43 100Z" fill={fill('shell')} stroke={p.trimDark} strokeWidth=".9" />
          <path d="M44 92Q48 89 53 92" fill="none" stroke={p.shellLight} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M43 100Q49 96 56 99L57 111Q52 117 43 113Z" fill={fill('fabric')} stroke={p.trimDark} strokeWidth=".9" />
          <path d="M43 100Q49 96 56 99L57 111Q52 117 43 113Z" fill={fill('weave')} />
          <path d="M45 101Q49 99 53 101M45 108Q50 111 54 108" fill="none" stroke={p.jointLight} strokeWidth=".8" strokeLinecap="round" />
          {side === 'r' && <path d="M46 101h7v4h-7Z" fill={p.shellDark} stroke={p.trimLight} strokeWidth=".5" />}
        </g>
        <g ref={reg(`${side}El`)}>
          <g transform={mirror}>
            <circle cx="50" cy="113" r="4" fill={p.jointDark} stroke={p.jointLight} />
            <path d="M43 114Q50 116 56 113L57 124Q51 129 43 124Z" fill={fill('fabric')} stroke={p.trimDark} strokeWidth=".9" />
            <path d="M43 114Q50 116 56 113L57 124Q51 129 43 124Z" fill={fill('weave')} />
            <path d="M44 115Q50 118 55 115" fill="none" stroke={p.jointLight} strokeWidth=".9" />
            <path d="M44 118L51 118L53 124L44 124Z" fill={fill('side')} stroke={p.trimDark} strokeWidth=".7" />
            <path d="M44 125Q50 128 56 125" fill="none" stroke={p.trimLight} strokeWidth="2.4" />
            <path d="M46 128Q43 129 44 133L45 137Q46 139 48 138L50 139L53 137L54 133Q58 134 58 131Q57 128 54 128Z" fill={fill('joint')} stroke={p.trimDark} strokeWidth=".9" />
            <path d="M46 129L51 130V133L46 132Z" fill={p.shellDark} />
            <path d="M47 134l1 3m2-3 1 3m2-5v3" stroke={p.trimDark} strokeWidth="1" strokeLinecap="round" />
            <path d="M46 130l4 1" stroke={p.shellLight} strokeWidth=".7" opacity=".65" />
          </g>
          {side === 'r' && pose === 'eating' && <g transform="translate(110 138)"><circle r="6" fill="#e7b66d" stroke="#9f683a" strokeWidth="1.1" /><path d="M-2-2h.1m4 3h.1m-4 2h.1m4-6h.1" stroke="#70452f" strokeWidth="2" strokeLinecap="round" /></g>}
        </g>
      </g>
    )
  }

  return (
    <g ref={reg('squash')}>
      <g ref={reg('root')}>
        {skin === 'cat' && <g ref={reg('tail')}><path d="M105 129Q133 133 128 108" fill="none" stroke={p.jointDark} strokeWidth="6" strokeLinecap="round" /><path d="M128 109l-1-4" stroke={p.copper} strokeWidth="5" strokeLinecap="round" /></g>}

        <g ref={reg('torso')}>
          <path d="M94 93L111 90Q119 97 116 119L108 131L99 129Z" fill={p.jointDark} stroke={p.trimDark} strokeWidth="1.2" />
          <path d="M109 97l4 2v16l-4 4Z" fill={p.trimLight} />
          <path d="M110 101v10" stroke={accent} strokeWidth="1.5" strokeLinecap="round" opacity=".65" />
          {leg('l')}
          {leg('r')}

          <g ref={reg('chest')}>
            {/* Padded jacket, visible weave, folded hem and a real central zipper. */}
            <path d="M61 90Q80 85 99 91L106 118L104 132Q82 142 56 132L54 115Z" fill={fill('fabric')} stroke={p.trimDark} strokeWidth="1.1" />
            <path d="M61 90Q80 85 99 91L106 118L104 132Q82 142 56 132L54 115Z" fill={fill('weave')} />
            <path d="M59 116L60 128Q80 134 101 127" fill="none" stroke={p.jointLight} strokeWidth=".8" />
            <path d="M57 131Q80 139 103 131L102 135Q80 144 57 135Z" fill={p.jointDark} stroke={p.trimLight} strokeWidth=".7" />
            <path d="M80 119V136" stroke={p.shellDark} strokeWidth="1.3" />
            <path d="M78.7 120V135" stroke={p.trimDark} strokeWidth=".7" strokeDasharray="1 1" />
            <path d="M64 120l9 1v8l-10-2Zm23 1 9-2 2 7-10 3Z" fill={p.jointDark} stroke={p.jointLight} strokeWidth=".6" />
            <path d="M65 122l6 1m18 0 5-2" stroke={p.jointLight} strokeWidth=".7" />

            {/* Offset side plane makes the chest read as a solid part. */}
            <path d="M94 97L104 101L103 117L95 122L91 114Z" fill={fill('side')} stroke={p.trimDark} strokeWidth=".8" />
            <path d="M61 98Q77 93 95 98L98 113L93 119L60 116L57 110Z" fill={fill('torso')} stroke={p.trimDark} strokeWidth="1" />
            <path d="M62 99Q77 96 92 99" fill="none" stroke={p.shellLight} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M61 112L92 115" stroke={p.shellDark} strokeWidth=".8" />
            <rect x="63" y="101" width="4" height="1.5" rx=".5" fill={p.trimLight} />
            <rect x="89" y="102" width="3" height="1.5" rx=".5" fill={p.trimLight} />
            <circle cx="77" cy="107.5" r="3.2" fill={p.copper} stroke={p.copperDark} strokeWidth=".7" />
            <circle cx="77" cy="107.5" r="1.5" fill={accent} opacity={sleeping ? .25 : .8} />
            <g transform="translate(90 109) scale(.27) translate(-80 -110)">{display}</g>
            <path d="M61 104l2-1m0 8 2 1m23 1 2-1" stroke={p.shellDark} strokeWidth=".8" strokeLinecap="round" />
          </g>

          {/* Hood folds and soft drawstrings frame the mechanical neck. */}
          <path d="M58 94Q53 83 65 81L94 81Q108 86 101 96L92 100L66 99Z" fill={p.jointDark} stroke={p.trimLight} strokeWidth="1" />
          <path d="M61 92Q59 85 67 85L92 85Q99 88 97 93" fill="none" stroke={p.jointLight} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M68 88v-9h18l4 9-11 8Z" fill={fill('joint')} stroke={p.trimDark} />
          <path d="M72 83l12 1m-11 3 10 1" stroke={p.trimLight} strokeWidth="1.2" />
          <path d="M66 93l-1 9m28-10 1 9" stroke={p.shellDark} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M65 100v3m29-4v3" stroke={p.copper} strokeWidth="1.4" strokeLinecap="round" />
        </g>

        <g ref={reg('head')}>
          {/* Three visible shell planes: bevelled top, shaded side and warm front. */}
          <path d="M33 31L49 16Q52 13 61 13L116 17Q125 18 128 27L110 39Z" fill={fill('shell')} stroke={p.trimDark} strokeWidth="1.1" />
          <path d="M109 30L127 24Q135 29 136 39L136 66Q136 74 128 79L106 87L109 72Z" fill={fill('side')} stroke={p.trimDark} strokeWidth="1.1" />
          <path d="M32 31Q35 26 44 27L101 29Q110 30 111 39L110 75Q110 84 101 87L39 82Q30 81 29 73L27 43Q27 36 32 31Z" fill={fill('shell')} stroke={p.trimDark} strokeWidth="1.2" />
          <path d="M31 40Q30 32 40 31L99 33Q105 33 107 39" fill="none" stroke={p.shellLight} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M31 71Q32 79 40 79L100 84L107 79L103 87L39 82Q30 81 29 73Z" fill={p.shellDark} opacity=".8" />

          {/* Panel seams on the top and tiny restrained wear marks. */}
          <path d="M47 17L40 28M89 16L82 28M114 19L104 29" stroke={p.shellDark} strokeWidth=".8" />
          <path d="M50 16L65 16L61 19L47 20Z" fill={p.trimLight} opacity=".8" />
          <path d="M91 20L108 21L111 24L94 23Z" fill="none" stroke={p.shellDark} strokeWidth=".8" />
          <path d="M116 33l10-3m-10 6 10-3" stroke={p.shellLight} strokeWidth=".8" opacity=".45" />
          <path d="M37 33l4-1m-8 40 2 2m5 4 4 .4m54 4 3-1" stroke={p.copperDark} strokeWidth=".65" strokeLinecap="round" opacity=".55" />

          {/* Deep visor: dark gasket, inset bevel, cool glass and a soft reflection. */}
          <path d="M36 37L99 40Q104 40 104 46L102 72Q102 78 96 79L39 75Q34 74 34 68L32 44Q32 38 36 37Z" fill={p.trimDark} />
          <path d="M38 40L97 43Q101 43 101 48L99 70Q99 75 94 76L41 72Q37 72 37 67L35 47Q35 41 38 40Z" fill={fill('visor')} stroke={p.visorRim} strokeWidth=".9" />
          <g clipPath={fill('clip')}>
            <path d="M35 41L72 42L45 74H35Z" fill={p.shellLight} opacity=".055" />
            <path d="M94 43H99L73 75H68Z" fill={p.shellLight} opacity=".025" />
            <path d="M39 44L91 46" stroke={p.eyeGlow} strokeWidth=".7" opacity=".12" />
            <g transform="matrix(.88 .045 0 1 -1 -2)">
              <g ref={reg('eyes')}>{eyes}</g>
              {mouth}
            </g>
          </g>
          {/* Four recessed corner fasteners, as in a miniature serviceable appliance. */}
          {[[38,42],[98,46],[40,70],[96,74]].map(([x,y])=><g key={x+':'+y}><circle cx={x} cy={y} r="2.4" fill={p.copperDark}/><circle cx={x-.3} cy={y-.4} r="1.6" fill={p.copper}/><path d={'M'+(x-.7)+' '+(y-.3)+'l1.1 .4'} stroke={p.trimDark} strokeWidth=".6"/></g>)}

          {/* Recessed acoustic disc and long rear fin carry the three-quarter depth. */}
          <ellipse cx="121" cy="55" rx="12.3" ry="16.5" fill={p.trimDark} stroke={p.shellDark} strokeWidth="1.1" />
          <ellipse cx="123" cy="54" rx="10.2" ry="14.4" fill={fill('joint')} stroke={p.copperDark} strokeWidth="1.2" />
          <ellipse cx="124" cy="53.5" rx="8.1" ry="11.6" fill={fill('side')} stroke={p.copper} strokeWidth="1.6" />
          <path d="M122 43Q130 46 130 53" fill="none" stroke={p.shellLight} strokeWidth="1" strokeLinecap="round" opacity=".6" />
          <ellipse cx="124" cy="54" rx="2.4" ry="3.6" fill={p.trimLight} />
          <path d="M118 59l3 2m5-15 2 2" stroke={p.copperDark} strokeWidth="1" strokeLinecap="round" />
          <g ref={reg('antennaLeft')}>
            <path d="M32 50L23 17L17 12L14 19L24 52Q28 57 32 55Z" fill={fill('side')} stroke={p.trimDark} strokeWidth="1" strokeLinejoin="round" />
            <path d="M29 47L21 21" stroke={p.copper} strokeWidth="1.2" strokeLinecap="round" opacity={sleeping ? .25 : .9} />
          </g>
          <g ref={reg('antenna')}>
            <path d="M128 50L137 17L143 12L146 19L136 52Q132 57 128 55Z" fill={fill('side')} stroke={p.trimDark} strokeWidth="1" strokeLinejoin="round" />
            <path d="M131 47L139 21" stroke={p.copper} strokeWidth="1.2" strokeLinecap="round" opacity={sleeping ? .25 : .9} />
            <path d="M140 19l3-2" stroke={p.shellLight} strokeWidth="1" />
          </g>
          {skin === 'cat' && <g fill={fill('shell')} stroke={p.trimDark} strokeWidth="1"><path d="M36 29L40 10L55 25Z"/><path d="M96 29L110 13L114 32Z"/><path d="M41 23l1-8 7 8m51 3 8-8 1 10" fill={p.blush} stroke="none"/></g>}
          {level >= 2 && <g transform="translate(114 75)"><path d="M-3-2L0-4L3-2V3L0 5L-3 3Z" fill={p.copper} stroke={p.copperDark} strokeWidth=".5"/><path d="M-1 0L0 2L2-1" fill="none" stroke={p.trimDark} strokeWidth=".8"/></g>}
        </g>

        <g ref={reg('armsLayer')}>
          {arm('l')}
          {arm('r')}
        </g>
      </g>
    </g>
  )
}
