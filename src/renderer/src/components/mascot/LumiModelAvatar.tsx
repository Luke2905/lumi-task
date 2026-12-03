import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { MASCOT_SKIN_META } from '../../utils/mascotCosmetics'
import { AUTO_IDLE_SEQUENCE, resolveEffectivePose, type LumiAvatarProps } from './LumiAvatar'
import { createLumiModel } from './lumiModel'

interface LumiModelAvatarProps extends LumiAvatarProps {
  onUnavailable: () => void
}

/** Transparent renderer shared by the desktop mascot and its customization preview. */
export default function LumiModelAvatar(props: LumiModelAvatarProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  latest.current = props
  const skin = props.skin ?? 'classic'

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    delete host.dataset.lumiReady
    delete host.dataset.lumiPose
    let renderer: THREE.WebGLRenderer | undefined
    let model: ReturnType<typeof createLumiModel> | undefined
    let scene: THREE.Scene | undefined
    let raf = 0
    let destroyed = false
    let resizeObserver: ResizeObserver | undefined
    let intersectionObserver: IntersectionObserver | undefined
    const cursor = { x: 0, y: 0 }
    const target = { x: 0, y: 0, until: 0 }
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = preference.matches
    let visible = true
    let disposeGround = () => {}
    const syncMotion = () => { reducedMotion = preference.matches }
    const move = (event: MouseEvent) => {
      if (latest.current.followCursor === false || reducedMotion) return
      const bounds = host.getBoundingClientRect()
      target.x = THREE.MathUtils.clamp((event.clientX - bounds.left - bounds.width / 2) / 200, -1, 1)
      target.y = THREE.MathUtils.clamp((event.clientY - bounds.top - bounds.height / 2) / 200, -1, 1)
      target.until = performance.now() + 3500
    }
    const lost = (event: Event) => { event.preventDefault(); if (!destroyed) latest.current.onUnavailable() }

    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
      renderer.setClearColor(0x000000, 0)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.1
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFShadowMap
      renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none'
      renderer.domElement.addEventListener('webglcontextlost', lost)
      host.appendChild(renderer.domElement)

      scene = new THREE.Scene()
      const camera = new THREE.OrthographicCamera(-1.6, 1.6, 1.6, -1.6, .1, 30)
      camera.position.set(3.0, 2.45, 5.5)
      camera.lookAt(0, 1.28, 0)
      scene.add(new THREE.HemisphereLight('#e5e9ff', '#4d5063', .55))
      const key = new THREE.DirectionalLight('#fff1df', 3.0)
      key.position.set(-3, 5, 5)
      key.castShadow = true
      const avatarSize = latest.current.size ?? 128
      const shadowSize = avatarSize > 256 ? 1024 : avatarSize >= 96 ? 512 : 256
      key.shadow.mapSize.set(shadowSize, shadowSize)
      key.shadow.camera.left = key.shadow.camera.bottom = -2
      key.shadow.camera.right = key.shadow.camera.top = 2
      key.shadow.camera.near = .5; key.shadow.camera.far = 12
      key.shadow.normalBias = .015; key.shadow.bias = -.0003
      key.shadow.radius = 3
      key.target.position.set(0, 1.2, 0)
      scene.add(key, key.target)
      const fill = new THREE.DirectionalLight('#acbbde', .22)
      fill.position.set(3, 2, 4); scene.add(fill)
      const rim = new THREE.DirectionalLight('#ffcf9b', .42)
      rim.position.set(2, 4, -3); scene.add(rim)

      // A feathered contact shadow keeps the transparent desktop footprint compact.
      const shadowCanvas = document.createElement('canvas')
      shadowCanvas.width = shadowCanvas.height = 128
      const shadowContext = shadowCanvas.getContext('2d')!
      const contact = shadowContext.createRadialGradient(64, 64, 0, 64, 64, 64)
      contact.addColorStop(0, 'rgba(10,16,27,.6)')
      contact.addColorStop(.45, 'rgba(10,16,27,.22)')
      contact.addColorStop(1, 'rgba(10,16,27,0)')
      shadowContext.fillStyle = contact; shadowContext.fillRect(0, 0, 128, 128)
      const contactTexture = new THREE.CanvasTexture(shadowCanvas)
      const floorGeometry = new THREE.PlaneGeometry(1.7, 1.15)
      const floorMaterial = new THREE.MeshBasicMaterial({ map: contactTexture, transparent: true, opacity: .75, depthWrite: false })
      disposeGround = () => { floorGeometry.dispose(); floorMaterial.dispose(); contactTexture.dispose() }
      const floor = new THREE.Mesh(floorGeometry, floorMaterial)
      floor.rotation.x = -Math.PI / 2; floor.position.y = -.004
      scene.add(floor)
      const palette = MASCOT_SKIN_META[skin] ?? MASCOT_SKIN_META.classic
      model = createLumiModel(palette, skin === 'cat')
      scene.add(model.root)
      const resize = () => {
        if (!renderer || destroyed) return
        const { width, height } = host.getBoundingClientRect()
        renderer.setSize(Math.max(1, width), Math.max(1, height), false)
        const aspect = Math.max(1, width) / Math.max(1, height)
        camera.left = -1.6 * aspect; camera.right = 1.6 * aspect
        camera.updateProjectionMatrix()
      }
      resize()
      resizeObserver = new ResizeObserver(resize); resizeObserver.observe(host)
      intersectionObserver = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true })
      intersectionObserver.observe(host)
      let previous = performance.now()
      let elapsed = 0
      let lastRender = 0
      let ready = false
      const tick = (now: number) => {
        if (destroyed) return
        raf = requestAnimationFrame(tick)
        const delta = Math.min((now - previous) / 1000, .05)
        previous = now
        if (!visible || document.hidden) return
        elapsed += delta
        const state = latest.current
        const fps = (state.size ?? 128) < 96 ? 12 : 30
        if (now - lastRender < 1000 / fps) return
        const renderDelta = Math.min((now - lastRender) / 1000, .1)
        lastRender = now
        const idle = state.disableAutoIdle ? 'stand' : AUTO_IDLE_SEQUENCE[Math.floor(elapsed / 9) % AUTO_IDLE_SEQUENCE.length]
        const pose = resolveEffectivePose(state.mood ?? 'idle', state.pose ?? 'auto', state.focusActive ?? false, idle)
        const tracking = state.followCursor !== false && !reducedMotion && pose !== 'sleep'
        const activeCursor = tracking && now < target.until
        const x = activeCursor ? target.x : tracking ? Math.sin(elapsed * .5) * .15 : 0
        const y = activeCursor ? target.y : 0
        const smoothing = 1 - Math.exp(-renderDelta * 7)
        cursor.x += (x - cursor.x) * smoothing; cursor.y += (y - cursor.y) * smoothing
        model!.update({ time: elapsed, delta: renderDelta, pose, face: state.face ?? 'cute', cursor, reducedMotion, level: state.level ?? 1 })
        floorMaterial.opacity = pose === 'focus' || pose === 'dragging' ? .3 : .75
        renderer!.render(scene!, camera)
        host.dataset.lumiPose = pose
        if (!ready) { host.dataset.lumiReady = 'true'; ready = true }
      }
      preference.addEventListener('change', syncMotion)
      window.addEventListener('mousemove', move)
      raf = requestAnimationFrame(tick)

      return () => {
        destroyed = true
        cancelAnimationFrame(raf)
        resizeObserver?.disconnect(); intersectionObserver?.disconnect()
        window.removeEventListener('mousemove', move)
        preference.removeEventListener('change', syncMotion)
        renderer?.domElement.removeEventListener('webglcontextlost', lost)
        model?.dispose()
        disposeGround()
        scene?.clear(); renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove()
      }
    } catch (error) {
      console.warn('Lumi 3D renderer unavailable:', error)
      destroyed = true
      cancelAnimationFrame(raf)
      resizeObserver?.disconnect(); intersectionObserver?.disconnect()
      disposeGround(); model?.dispose(); scene?.clear(); renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove()
      latest.current.onUnavailable()
    }
  }, [skin])

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label="Lumi, robô companheiro em 3D"
      data-lumi-renderer="webgl"
      data-lumi-skin={skin}
      data-lumi-face={props.face ?? 'cute'}
      style={{ width: props.size ?? 128, height: props.size ?? 128, flexShrink: 0 }}
      className="relative select-none"
    />
  )
}
