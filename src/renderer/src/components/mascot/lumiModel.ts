import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { MascotFace } from '@shared/types'
import type { MascotSkinPalette } from '../../utils/mascotCosmetics'
import type { ResolvedPose } from './LumiAvatar'

type Point = [number, number, number]

export interface LumiModelFrame {
  time: number
  delta: number
  pose: ResolvedPose
  face: MascotFace
  cursor: { x: number; y: number }
  reducedMotion: boolean
  level: number
}

/** Actual articulated geometry; surface maps are generated locally, without network assets. */
export function createLumiModel(palette: MascotSkinPalette, catEars: boolean) {
  const root = new THREE.Group()
  root.name = 'Lumi'
  const textures = new Set<THREE.Texture>()
  const materials = new Set<THREE.Material>()
  const geometries = new Set<THREE.BufferGeometry>()
  const material = <T extends THREE.Material>(value: T): T => {
    materials.add(value)
    return value
  }
  const texture = (canvas: HTMLCanvasElement, color = false) => {
    const value = new THREE.CanvasTexture(canvas)
    if (color) value.colorSpace = THREE.SRGBColorSpace
    textures.add(value)
    return value
  }
  const canvas = (width: number, height = width) => {
    const value = document.createElement('canvas')
    value.width = width; value.height = height
    return value
  }

  // Jersey-knit loops, slub and micro-fibres are baked into albedo and tangent normals.
  const clothCanvas = canvas(512)
  const clothContext = clothCanvas.getContext('2d')!
  const clothPixels = clothContext.createImageData(512, 512)
  const normalCanvas = canvas(512)
  const normalContext = normalCanvas.getContext('2d')!
  const normals = normalContext.createImageData(512, 512)
  const knitHeight = (x: number, y: number) => {
    const row = Math.floor(y / 12)
    const u = ((x + (row % 2) * 4) % 8) / 8
    const v = (y % 12) / 12
    const thread = Math.exp(-Math.pow((Math.abs(u - .5) - (.12 + v * .29)) / .1, 2))
    return thread * .68 + Math.sin(x * 2.5 + y * 1.7) * .035
  }
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const i = (y * 512 + x) * 4
    const grain = ((x * 73 + y * 151 + x * y * 19) % 97) / 97
    const h = knitHeight(x, y)
    const slub = Math.sin(x * .19 + Math.sin(y * .13)) * 4
    const tone = 191 + h * 43 + grain * 14 + slub
    clothPixels.data.set([tone, tone, tone + 2, 255], i)
    const dx = knitHeight(x + 1, y) - knitHeight(x - 1, y)
    const dy = knitHeight(x, y + 1) - knitHeight(x, y - 1)
    normals.data.set([128 - dx * 78, 128 - dy * 78, 245, 255], i)
  }
  // Sparse fibres break the mathematically regular knit at close range.
  clothContext.putImageData(clothPixels, 0, 0)
  clothContext.strokeStyle = 'rgba(235,239,247,.18)'
  clothContext.lineWidth = .5
  for (let i = 0; i < 1400; i++) {
    const x = (i * 137.53) % 512, y = (i * 79.37) % 512
    clothContext.beginPath(); clothContext.moveTo(x, y); clothContext.lineTo(x + 1.5, y + 3); clothContext.stroke()
  }
  normalContext.putImageData(normals, 0, 0)
  const weave = texture(clothCanvas, true)
  const normal = texture(normalCanvas)
  for (const map of [weave, normal]) {
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.repeat.set(1, 1)
    map.anisotropy = 4
  }
  // Three deliberate lighting bands, sampled without interpolation like painted anime cels.
  const ramp = new Uint8Array(256)
  for (let i = 0; i < ramp.length; i++) ramp[i] = i < 140 ? 68 : i < 205 ? 154 : 250
  const gradient = new THREE.DataTexture(ramp, 256, 1, THREE.RedFormat)
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter
  gradient.generateMipmaps = false
  gradient.needsUpdate = true
  textures.add(gradient)
  const toon = (color: THREE.ColorRepresentation) => material(new THREE.MeshToonMaterial({ color, gradientMap: gradient }))
  const shell = toon(palette.shellMid)
  const shellPanel = toon(palette.shellLight)
  const darkMetal = toon(palette.trimDark)
  const joint = toon(palette.jointLight)
  const warmMetal = toon(palette.copper)
  const fabric = material(new THREE.MeshToonMaterial({ color: new THREE.Color(palette.jointDark).multiplyScalar(2.3), gradientMap: gradient, map: weave, normalMap: normal, normalScale: new THREE.Vector2(.13, .13) }))
  const fabricDark = material(new THREE.MeshToonMaterial({ color: new THREE.Color(palette.jointDark).multiplyScalar(1.5), gradientMap: gradient, map: weave, normalMap: normal, normalScale: new THREE.Vector2(.13, .13) }))
  const seam = toon(palette.trimLight)
  const cord = toon('#aab7ca')
  const sole = toon('#c7cbd4')
  const rubber = toon('#171e30')
  const glass = toon(palette.visorTop)
  const amber = material(new THREE.MeshToonMaterial({ color: palette.accent, gradientMap: gradient, emissive: palette.accent, emissiveIntensity: .16 }))
  // Inverted hulls add actual ink silhouettes; small hardware stays uncluttered.
  const ink = material(new THREE.ShaderMaterial({
    uniforms: { lumiInk: { value: new THREE.Color('#121c30') } },
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.011,1.0);}',
    fragmentShader: 'uniform vec3 lumiInk; void main(){gl_FragColor=vec4(lumiInk,1.0);\n#include <colorspace_fragment>\n}',
    side: THREE.BackSide,
    toneMapped: false
  }))

  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, surface: THREE.Material | THREE.Material[], position: Point) => {
    geometries.add(geometry)
    const value = new THREE.Mesh(geometry, surface)
    value.position.set(...position)
    value.castShadow = true; value.receiveShadow = true
    parent.add(value)
    geometry.computeBoundingBox()
    const extent = geometry.boundingBox!.getSize(new THREE.Vector3())
    if (Math.min(extent.x, extent.y, extent.z) > .035 && Math.max(extent.x, extent.y, extent.z) > .18) {
      const outline = new THREE.Mesh(geometry, ink)
      outline.name = 'ink-outline'
      outline.castShadow = false; outline.receiveShadow = false
      value.add(outline)
    }
    return value
  }
  const box = (parent: THREE.Object3D, dimensions: Point, position: Point, surface: THREE.Material, radius = .04) => mesh(parent, new RoundedBoxGeometry(...dimensions, 3, radius), surface, position)
  const ball = (parent: THREE.Object3D, radius: number, position: Point, surface: THREE.Material, scale: Point = [1, 1, 1]) => {
    const value = mesh(parent, new THREE.SphereGeometry(radius, 24, 16), surface, position)
    value.scale.set(...scale); return value
  }
  const ring = (parent: THREE.Object3D, radius: number, thickness: number, position: Point, surface: THREE.Material) => mesh(parent, new THREE.TorusGeometry(radius, thickness, 8, 32), surface, position)
  const tube = (parent: THREE.Object3D, points: Point[], radius: number, surface: THREE.Material) => mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 24, radius, 6, false), surface, [0, 0, 0])
  const group = (parent: THREE.Object3D, position: Point, name: string) => {
    const value = new THREE.Group(); value.position.set(...position); value.name = name; parent.add(value); return value
  }

  const folded = (geometry: THREE.BufferGeometry, amount: number, phase = 0) => {
    const positions = geometry.getAttribute('position')
    const min = new THREE.Vector3(), max = new THREE.Vector3()
    geometry.computeBoundingBox()
    min.copy(geometry.boundingBox!.min); max.copy(geometry.boundingBox!.max)
    const height = max.y - min.y
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
      const along = (y - min.y) / Math.max(height, .001)
      const angle = Math.atan2(x, z)
      const envelope = Math.pow(Math.sin(Math.PI * along), .65)
      const compression = Math.exp(-Math.pow((along - .28) / .22, 2))
      const crease = Math.sin(along * 17 + angle * 2.2 + phase) * (.35 + compression * .65)
      const diagonal = Math.sin(along * 39 - angle * 3.4 + phase) * .28
      const displacement = amount * envelope * (crease + diagonal)
      const radius = Math.hypot(x, z)
      if (radius > .005) positions.setXYZ(i, x + x / radius * displacement, y, z + z / radius * displacement)
    }
    geometry.computeVertexNormals()
    return geometry
  }
  const sleeveGeometry = (length: number, radius: number, phase: number) => {
    const profile = new THREE.SplineCurve([
      new THREE.Vector2(radius * .79, -length), new THREE.Vector2(radius * .95, -length * .82),
      new THREE.Vector2(radius * 1.08, -length * .48), new THREE.Vector2(radius, -length * .2),
      new THREE.Vector2(radius * .76, 0)
    ]).getPoints(32)
    return folded(new THREE.LatheGeometry(profile, 32), radius * .11, phase)
  }

  const body = group(root, [0, .91, 0], 'jacket')
  const bodyProfile = new THREE.SplineCurve([
    new THREE.Vector2(.28, -.12), new THREE.Vector2(.34, -.075), new THREE.Vector2(.35, .08),
    new THREE.Vector2(.32, .39), new THREE.Vector2(.27, .56), new THREE.Vector2(.18, .65)
  ]).getPoints(44)
  const bodyMesh = mesh(body, folded(new THREE.LatheGeometry(bodyProfile, 48), .017, .8), fabric, [0, 0, 0])
  bodyMesh.scale.z = .76
  const hem = mesh(body, new THREE.CylinderGeometry(.315, .32, .065, 48), fabricDark, [0, -.09, 0])
  hem.scale.z = .76
  for (let i = 0; i < 2; i++) {
    const stitch = ring(body, .317, .0025, [0, -.075 - i * .027, 0], seam)
    stitch.rotation.x = Math.PI / 2; stitch.scale.y = .76
  }
  tube(body, [[0, -.08, .255], [0, .18, .275], [0, .42, .25], [0, .55, .22]], .008, cord)
  for (let i = 0; i < 22; i++) box(body, [.026, .006, .013], [0, -.05 + i * .026, .275], joint, .002)
  box(body, [.034, .05, .018], [0, .42, .29], joint, .006)
  ring(body, .017, .004, [0, .39, .31], joint)
  for (const sign of [-1, 1]) {
    const pocket = mesh(body, folded(new RoundedBoxGeometry(.21, .16, .023, 7, .01), .005, sign), fabric, [sign * .17, .035, .24])
    pocket.rotation.z = sign * .1
    tube(body, [[sign * .08, .09, .274], [sign * .17, .12, .277], [sign * .25, .1, .255]], .004, seam)
    tube(body, [[sign * .08, -.08, .24], [sign * .21, -.06, .235], [sign * .29, -.02, .18]], .003, seam)
    tube(body, [[sign * .13, .58, .235], [sign * .16, .48, .285], [sign * .17, .33, .29]], .007, cord)
    box(body, [.018, .045, .018], [sign * .17, .31, .29], joint, .004)
  }
  ball(body, .30, [0, .57, -.07], fabricDark, [1.08, .7, .95])
  const hood = ring(body, .22, .095, [0, .58, -.02], fabric)
  hood.rotation.x = Math.PI / 2; hood.scale.y = 1.15
  tube(body, [[-.24, .56, .03], [-.18, .62, .18], [0, .57, .22], [.18, .62, .18], [.24, .56, .03]], .017, seam)
  box(body, [.17, .11, .025], [.21, .43, .25], fabricDark, .02)
  box(body, [.055, .045, .012], [.21, .43, .27], shell, .007)

  const neck = mesh(root, new THREE.CylinderGeometry(.095, .11, .19, 20), darkMetal, [0, 1.58, 0])
  for (let i = 0; i < 3; i++) { const r = ring(neck, .1, .009, [0, -.06 + i * .05, 0], joint); r.rotation.x = Math.PI / 2 }
  const head = group(root, [0, 1.69, 0], 'head')
  // A broad curved crown and tapered chin replace the flat box silhouette.
  // The visor remains part of the same mesh, including the rounded cheeks.
  const frontProfile = (z: number) => z > .12 ? .12 + .28 * Math.pow((z - .12) / .28, .45) : z
  const helmetGeometry = new RoundedBoxGeometry(1.08, .78, .80, 10, .235)
  const helmetPositions = helmetGeometry.getAttribute('position')
  const helmetNormals = helmetGeometry.getAttribute('normal')
  const smoothNormal = new THREE.Vector3()
  for (let i = 0; i < helmetPositions.count; i++) {
    const x = helmetPositions.getX(i), y = helmetPositions.getY(i), z = helmetPositions.getZ(i)
    const chinTaper = 1 - .075 * Math.max(0, -y / .39)
    const crown = .045 * Math.max(0, y / .39) * (1 - Math.pow(x / .54, 2))
    helmetPositions.setXYZ(i, x * chinTaper, y + crown, frontProfile(z))
    const b = y < 0 ? x * .075 / .39 : 0
    const c = y > 0 ? -.09 * y / .39 * x / (.54 * .54) : 0
    const d = y > 0 ? 1 + .045 / .39 * (1 - Math.pow(x / .54, 2)) : 1
    const determinant = chinTaper * d - b * c
    const frontDerivative = z > .12 ? .45 * Math.pow((z - .12) / .28, -.55) : 1
    const nx = helmetNormals.getX(i), ny = helmetNormals.getY(i)
    smoothNormal.set((d * nx - c * ny) / determinant, (-b * nx + chinTaper * ny) / determinant, helmetNormals.getZ(i) / frontDerivative).normalize()
    helmetNormals.setXYZ(i, smoothNormal.x, smoothNormal.y, smoothNormal.z)
  }
  helmetGeometry.computeBoundingSphere()
  const helmet = mesh(head, helmetGeometry,
    [shell, shell, shell, shell, glass, shell], [0, .30, 0])
  helmet.name = 'integrated-helmet'
  // Flush service plate and narrow seams establish a manufactured crown.
  const crownSurface = (x: number, z: number) => {
    const dx = Math.max(Math.abs(x) - .305, 0)
    const dz = Math.max(Math.abs(z) - .165, 0)
    const y = .155 + Math.sqrt(Math.max(.0001, .235 * .235 - dx * dx - dz * dz))
    return .30 + y + .045 * y / .39 * (1 - Math.pow(x / .54, 2))
  }
  const crownGeometry = new THREE.PlaneGeometry(.50, .37, 24, 18)
  const crownPositions = crownGeometry.getAttribute('position')
  for (let i = 0; i < crownPositions.count; i++) {
    const x = crownPositions.getX(i), z = -crownPositions.getY(i) - .025
    crownPositions.setXYZ(i, x, crownSurface(x, z) + .002, frontProfile(z))
  }
  crownGeometry.computeVertexNormals()
  mesh(head, crownGeometry, shellPanel, [0, 0, 0]).name = 'crown-service-plate'
  for (const sign of [-1, 1]) {
    const seamPoints: Point[] = []
    for (let i = 0; i <= 14; i++) {
      const z = -.23 + i * .43 / 14, x = sign * .265
      seamPoints.push([x, crownSurface(x, z) + .002, frontProfile(z)])
    }
    tube(head, seamPoints, .0035, darkMetal)
  }
  const latch = box(head, [.075, .012, .055], [.11, crownSurface(.11, -.10) + .008, -.10], joint, .004)
  latch.rotation.z = -.025
  const sideSurface = (y: number, z: number) => {
    const dy = Math.max(Math.abs(y - .30) - .155, 0)
    const dz = Math.max(Math.abs(z) - .165, 0)
    return .305 + Math.sqrt(Math.max(.0001, .235 * .235 - dy * dy - dz * dz))
  }
  const templeGeometry = new THREE.PlaneGeometry(.20, .095, 14, 8)
  const templePositions = templeGeometry.getAttribute('position')
  for (let i = 0; i < templePositions.count; i++) {
    const z = -templePositions.getX(i) - .06, y = templePositions.getY(i) + .54
    templePositions.setXYZ(i, sideSurface(y, z) + .002, y, z)
  }
  templeGeometry.computeVertexNormals()
  const temple = mesh(head, templeGeometry, shellPanel, [0, 0, 0])
  temple.name = 'temple-panel-right'
  const leftTemple = temple.clone()
  leftTemple.name = 'temple-panel-left'
  leftTemple.scale.x = -1
  head.add(leftTemple)
  for (const sign of [-1, 1]) for (let i = 0; i < 3; i++) {
    const y = .52 + i * .021
    tube(head, [[sign * (sideSurface(y, -.09) + .005), y, -.09], [sign * (sideSurface(y, -.02) + .005), y, -.02]], .0025, darkMetal)
  }


  for (const sign of [-1, 1]) {
    const ear = mesh(head, new THREE.CylinderGeometry(.205, .205, .11, 40), darkMetal, [sign * .545, .30, .015]); ear.rotation.z = Math.PI / 2
    const cap = mesh(head, new THREE.CylinderGeometry(.173, .18, .035, 40), shell, [sign * .613, .30, .015]); cap.rotation.z = Math.PI / 2
    const inset = ring(head, .15, .012, [sign * .638, .30, .015], warmMetal); inset.rotation.y = Math.PI / 2
    const hub = mesh(head, new THREE.CylinderGeometry(.046, .055, .012, 24), joint, [sign * .638, .30, .015]); hub.rotation.z = Math.PI / 2
    for (const z of [-.09, .09]) {
      const screw = mesh(head, new THREE.CylinderGeometry(.012, .012, .012, 12), darkMetal, [sign * .64, .30, z]); screw.rotation.z = Math.PI / 2
    }
  }
  const antenna = group(head, [.63, .30, .015], 'signal-fin')
  const finShape = new THREE.Shape()
  finShape.moveTo(-.02, -.04); finShape.lineTo(.09, .01); finShape.lineTo(.16, .50); finShape.lineTo(.09, .57); finShape.lineTo(.015, .45); finShape.closePath()
  const fin = mesh(antenna, new THREE.ExtrudeGeometry(finShape, { depth: .036, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .012, bevelThickness: .01 }), shell, [0, 0, 0]); fin.rotation.y = Math.PI / 2
  tube(antenna, [[.051, .03, -.055], [.052, .19, -.08], [.052, .36, -.11]], .006, amber)
  antenna.name = 'signal-fin-right'
  antenna.rotation.z = -.1
  const leftAntenna = antenna.clone(true)
  leftAntenna.name = 'signal-fin-left'
  leftAntenna.position.x = -.63
  leftAntenna.scale.x = -1
  leftAntenna.rotation.z = .1
  head.add(leftAntenna)
  const catTail = group(root, [.22, .98, -.15], 'cat-tail')
  catTail.visible = catEars
  if (catEars) {
    for (const sign of [-1, 1]) {
      const ear = group(head, [sign * .34, .73, -.02], 'cat-ear')
      ear.rotation.z = -sign * .2
      mesh(ear, new THREE.ConeGeometry(.13, .28, 4), shell, [0, 0, 0])
      mesh(ear, new THREE.ConeGeometry(.075, .18, 3), warmMetal, [0, .015, .055])
    }
    tube(catTail, [[0, 0, 0], [.23, -.05, -.02], [.39, .06, .02], [.4, .24, .035], [.3, .34, .05]], .037, shell)
    ball(catTail, .043, [.3, .34, .05], warmMetal)
  }
  const rank = box(head, [.006, .04, .05], [.643, .20, .09], warmMetal, .003)
  rank.name = 'level-badge'

  const eyeCanvas = canvas(768, 512)
  const eyeContext = eyeCanvas.getContext('2d')!
  const eyeTexture = texture(eyeCanvas, true)
  glass.emissive.set('#ffffff')
  glass.emissiveMap = eyeTexture
  glass.emissiveIntensity = .7
  glass.needsUpdate = true
  const eyeLight = new THREE.PointLight(palette.eyeColor, .035, 1)
  eyeLight.position.set(0, .2, .6); head.add(eyeLight)

  const arms = ([-1, 1] as const).map(sign => {
    const shoulder = group(root, [sign * .38, 1.43, 0], sign < 0 ? 'left-arm' : 'right-arm')
    ball(shoulder, .14, [0, -.035, 0], fabricDark)
    const sleeve = mesh(shoulder, sleeveGeometry(.34, .14, sign * .7), fabric, [sign * .025, 0, 0]); sleeve.rotation.z = sign * .06
    box(shoulder, [.09, .08, .02], [sign * .035, -.14, .123], fabricDark, .015)
    box(shoulder, [.055, .038, .012], [sign * .035, -.14, .14], shell, .008)
    const elbow = group(shoulder, [sign * .035, -.34, 0], 'elbow')
    ball(elbow, .112, [0, 0, 0], fabricDark)
    mesh(elbow, sleeveGeometry(.26, .128, sign + 1.6), fabric, [0, 0, 0])
    for (let i = 0; i < 4; i++) { const cuff = ring(elbow, .106, .009, [0, -.225 - i * .011, 0], fabricDark); cuff.rotation.x = Math.PI / 2 }
    const hand = group(elbow, [0, -.29, .005], 'hand')
    box(hand, [.145, .155, .09], [0, -.07, 0], darkMetal, .025)
    box(hand, [.12, .085, .02], [0, -.045, .056], shell, .012)
    for (let i = 0; i < 4; i++) {
      const finger = mesh(hand, new THREE.CapsuleGeometry(.017, .063 - Math.abs(i - 1.5) * .012, 4, 8), joint, [-.051 + i * .034, -.17, .01])
      finger.rotation.x = -.18 - i * .025
      const knuckle = ring(hand, .018, .004, [-.051 + i * .034, -.15, .01], darkMetal); knuckle.rotation.x = Math.PI / 2
    }
    const thumb = mesh(hand, new THREE.CapsuleGeometry(.021, .06, 4, 8), joint, [-sign * .09, -.075, .02]); thumb.rotation.z = -sign * .55
    return { shoulder, elbow, hand }
  })
  const cookie = mesh(arms[1].hand, new THREE.CylinderGeometry(.072, .072, .025, 20), toon('#c89454'), [0, -.20, .07])
  cookie.rotation.x = Math.PI / 2; cookie.visible = false
  for (const [x,z] of [[-.02,.02],[.025,-.02],[-.03,-.03],[.04,.01]]) ball(cookie, .009, [x, .016, z], darkMetal)

  const legs = ([-1, 1] as const).map(sign => {
    const hip = group(root, [sign * .18, .78, 0], sign < 0 ? 'left-leg' : 'right-leg')
    mesh(hip, folded(new THREE.CapsuleGeometry(.135, .16, 8, 28), .01, sign), fabricDark, [0, -.13, 0])
    tube(hip, [[sign * .12, -.04, .045], [sign * .13, -.15, .045], [sign * .115, -.23, .045]], .004, seam)
    const knee = group(hip, [0, -.29, 0], 'knee')
    ball(knee, .10, [0, 0, 0], darkMetal)
    mesh(knee, folded(new THREE.CapsuleGeometry(.13, .10, 8, 28), .01, sign + .5), fabricDark, [0, -.105, 0])
    const rolled = mesh(knee, new THREE.CylinderGeometry(.144, .144, .09, 24), fabric, [0, -.20, 0]); rolled.scale.z = .9
    const cuff = ring(knee, .13, .015, [0, -.245, 0], fabric); cuff.rotation.x = Math.PI / 2; cuff.scale.y = .9
    box(knee, [.26, .145, .37], [0, -.27, .075], fabricDark, .05)
    box(knee, [.275, .065, .39], [0, -.34, .08], sole, .028)
    box(knee, [.28, .018, .4], [0, -.377, .08], rubber, .008)
    box(knee, [.24, .085, .13], [0, -.285, .235], sole, .035)
    for (let i = 0; i < 3; i++) tube(knee, [[-.075, -.205 + i * .012, .08 + i * .042], [0, -.19 + i * .012, .09 + i * .042], [.075, -.205 + i * .012, .08 + i * .042]], .005, cord)
    return { hip, knee }
  })

  let faceKey = ''
  const paintFace = (frame: LumiModelFrame, t: number) => {
    const sleep = frame.pose === 'sleep'
    const blink = sleep || (t % 4.6 > 4.43)
    const joyful = ['celebrate', 'dance', 'petted', 'stretch'].includes(frame.pose)
    const key = [frame.pose, frame.face, blink, Math.round(frame.cursor.x * 8), Math.round(frame.cursor.y * 8)].join(':')
    if (key === faceKey) return
    faceKey = key
    const ctx = eyeContext
    ctx.clearRect(0, 0, 768, 512)
    const displayColor = new THREE.Color(palette.eyeColor).offsetHSL(0, .08, -.1).getStyle()
    const color = sleep ? '#64748b' : frame.pose === 'alert' ? '#ffd58d' : frame.pose === 'petted' ? '#ffa4ce' : displayColor
    const dx = sleep ? 0 : frame.cursor.x * 17
    const dy = sleep ? 0 : -frame.cursor.y * 11
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.shadowColor = color; ctx.shadowBlur = 6
    for (const x of [245, 523]) {
      ctx.save(); ctx.translate(x + dx, 235 + dy)
      if (blink) {
        ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(-40, 3); ctx.quadraticCurveTo(0, 24, 40, 3); ctx.stroke()
      } else if (joyful || frame.pose === 'focus') {
        ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(-42, 25); ctx.quadraticCurveTo(0, -52, 42, 25); ctx.stroke()
      } else {
        const minimal = frame.face === 'minimal'
        if (frame.face === 'kawaii') {
          ctx.beginPath(); ctx.ellipse(0, 0, 48, 72, 0, 0, Math.PI * 2); ctx.fill()
          ctx.shadowBlur = 0
          ctx.fillStyle = 'rgba(20,25,40,.56)'
          ctx.beginPath(); ctx.ellipse(5, 10, 24, 43, 0, 0, Math.PI * 2); ctx.fill()
          ctx.fillStyle = '#fff5fb'
          ctx.beginPath(); ctx.ellipse(-13, -29, 15, 21, -.3, 0, Math.PI * 2); ctx.fill()
          ctx.beginPath(); ctx.ellipse(21, 35, 7, 10, -.2, 0, Math.PI * 2); ctx.fill()
          ctx.fillStyle = color
        } else {
          ctx.beginPath()
          if (minimal) ctx.ellipse(0, 0, 18, 22, 0, 0, Math.PI * 2)
          else if (frame.face === 'pixel') {
            ctx.moveTo(-30, -66); ctx.lineTo(30, -66); ctx.lineTo(30, -57); ctx.lineTo(39, -57)
            ctx.lineTo(39, 57); ctx.lineTo(30, 57); ctx.lineTo(30, 66); ctx.lineTo(-30, 66)
            ctx.lineTo(-30, 57); ctx.lineTo(-39, 57); ctx.lineTo(-39, -57); ctx.lineTo(-30, -57); ctx.closePath()
          } else ctx.roundRect(-34, -65, 68, 130, 24)
          ctx.fill(); ctx.shadowBlur = 0
          if (frame.face === 'cute') {
            ctx.fillStyle = '#fff3fb'
            ctx.beginPath(); ctx.ellipse(-10, -30, 7, 12, -.22, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = color
          }
          if (frame.face === 'pixel') {
            ctx.fillStyle = 'rgba(10,15,25,.47)'
            for (let y = -59; y < 67; y += 9) ctx.fillRect(-39, y, 78, 3)
            ctx.fillStyle = color
          }
        }
      }
      ctx.restore()
    }
    ctx.shadowBlur = 8; ctx.strokeStyle = color; ctx.lineWidth = 6
    ctx.beginPath()
    if (frame.face === 'minimal') { ctx.moveTo(370, 355); ctx.lineTo(398, 355) }
    else if (frame.face === 'pixel') { ctx.moveTo(352, 350); ctx.lineTo(352, 362); ctx.lineTo(416, 362); ctx.lineTo(416, 350) }
    else if (frame.face === 'kawaii') { ctx.moveTo(351, 352); ctx.quadraticCurveTo(369, 375, 384, 352); ctx.quadraticCurveTo(399, 375, 417, 352) }
    else { ctx.moveTo(352, 355); ctx.quadraticCurveTo(384, joyful ? 389 : 373, 416, 355) }
    ctx.stroke()
    if (frame.face === 'glasses' || frame.pose === 'focus') {
      ctx.shadowBlur = 0; ctx.strokeStyle = '#a4afbc'; ctx.lineWidth = 6
      for (const x of [245, 523]) { ctx.beginPath(); ctx.roundRect(x - 78, 153, 156, 159, 30); ctx.stroke() }
      ctx.beginPath(); ctx.moveTo(323, 217); ctx.lineTo(445, 217); ctx.stroke()
    }
    // Emissive maps ignore alpha: composite onto black for crisp, antialiased ink and eyes.
    ctx.shadowBlur = 0
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, 768, 512)
    ctx.globalCompositeOperation = 'source-over'
    eyeTexture.needsUpdate = true
    eyeLight.color.set(color)
  }

  const update = (frame: LumiModelFrame) => {
    const t = frame.reducedMotion ? 0 : frame.time
    const pose = frame.pose
    const damping = frame.reducedMotion ? 1 : 1 - Math.exp(-frame.delta * 11)
    const move = (object: THREE.Object3D, axis: 'x'|'y'|'z', target: number) => { object.rotation[axis] += (target - object.rotation[axis]) * damping }
    let ly = -.09, ry = .09, le = -.12, re = .12, ax = 0, legX = 0, kneeX = 0, lift = 0
    if (pose === 'wave') { ry = 2.28; re = .5 + Math.sin(t * 6) * .27 }
    if (pose === 'salute') { ry = 2.1; re = 1.2 }
    if (pose === 'think' || pose === 'eating') { ry = -.62; re = -2.1; ax = -.5 }
    if (pose === 'celebrate' || pose === 'stretch') { ly = -2.1; ry = 2.1; le = -.15; re = .15; lift = pose === 'celebrate' ? Math.abs(Math.sin(t * 4)) * .09 : 0 }
    if (pose === 'dance') { ly = -1.3 - Math.sin(t * 3) * .45; ry = 1.3 + Math.cos(t * 3) * .45; le = -.65; re = .65; lift = Math.abs(Math.sin(t * 4)) * .05 }
    if (pose === 'petted') { ly = -.55; ry = .55; le = 2.0; re = -2.0; ax = -.38 }
    if (pose === 'dragging') { ly = -.9; ry = .9; legX = -.2; kneeX = .4; lift = .12 }
    if (pose === 'sit') { legX = -1.15; kneeX = 1.15; lift = -.22 }
    if (pose === 'focus') { legX = -1.3; kneeX = -1.15; lift = .12 + Math.sin(t * 2) * .035; ly = -.45; ry = .45; le = -.5; re = .5 }
    const relaxed = pose === 'stand' || pose === 'sleep'
    root.position.y += (lift + (relaxed ? Math.sin(t * 1.7) * .008 : 0) - root.position.y) * damping
    move(root, 'y', frame.reducedMotion ? 0 : frame.cursor.x * .08)
    move(root, 'z', pose === 'dance' ? Math.sin(t * 3) * .055 : 0)
    move(head, 'y', frame.reducedMotion ? 0 : frame.cursor.x * .15 + (relaxed ? Math.sin(t * .8) * .035 : 0))
    move(head, 'x', pose === 'sleep' ? .14 : frame.cursor.y * -.08)
    move(head, 'z', pose === 'think' ? -.09 : pose === 'sleep' ? .10 : pose === 'petted' ? Math.sin(t * 5) * .045 : 0)
    move(antenna, 'x', frame.reducedMotion ? 0 : Math.sin(t * 2) * .018)
    move(leftAntenna, 'x', frame.reducedMotion ? 0 : Math.sin(t * 2 + .2) * .018)
    move(catTail, 'y', frame.reducedMotion ? 0 : Math.sin(t * 1.8) * .18)
    body.scale.x = body.scale.z = 1 + Math.sin(t * 1.8) * .004
    move(arms[0].shoulder, 'z', ly); move(arms[1].shoulder, 'z', ry)
    for (const arm of arms) move(arm.shoulder, 'x', ax)
    move(arms[0].elbow, 'z', le); move(arms[1].elbow, 'z', re)
    for (const leg of legs) { move(leg.hip, 'x', legX); move(leg.knee, 'x', kneeX) }
    rank.visible = frame.level >= 2
    cookie.visible = pose === 'eating'
    paintFace(frame, t)
  }

  const dispose = () => {
    for (const geometry of geometries) geometry.dispose()
    for (const surface of materials) surface.dispose()
    for (const map of textures) map.dispose()
    root.clear()
  }
  return { root, update, dispose }
}
