import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BrowserWindow, screen } from 'electron'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const MASCOT_COMPACT_SIZE = { width: 170, height: 185 }
export const MASCOT_BUBBLE_SIZE = { width: 340, height: 220 }
export const MASCOT_PANEL_SIZE = { width: 420, height: 610 }

export type MascotWindowMode = 'compact' | 'bubble' | 'panel'

export class MascotWindowController {
  public readonly window: BrowserWindow
  private mode: MascotWindowMode = 'compact'
  private anchorX: number
  private anchorY: number
  private saveTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    initialPosition: { x: number; y: number } | null,
    alwaysOnTop: boolean,
    private onSavePosition: (pos: { x: number; y: number }) => void
  ) {
    const primary = screen.getPrimaryDisplay().workArea
    let startX = initialPosition?.x ?? primary.x + primary.width - MASCOT_COMPACT_SIZE.width - 24
    let startY = initialPosition?.y ?? primary.y + primary.height - MASCOT_COMPACT_SIZE.height - 24

    if (initialPosition) {
      const nearest = screen.getDisplayNearestPoint({
        x: Math.round(initialPosition.x + MASCOT_COMPACT_SIZE.width / 2),
        y: Math.round(initialPosition.y + MASCOT_COMPACT_SIZE.height / 2)
      }).workArea
      startX = Math.max(
        nearest.x,
        Math.min(initialPosition.x, nearest.x + nearest.width - MASCOT_COMPACT_SIZE.width)
      )
      startY = Math.max(
        nearest.y,
        Math.min(initialPosition.y, nearest.y + nearest.height - MASCOT_COMPACT_SIZE.height)
      )
    }

    this.anchorX = Math.round(startX)
    this.anchorY = Math.round(startY)

    this.window = new BrowserWindow({
      width: MASCOT_COMPACT_SIZE.width,
      height: MASCOT_COMPACT_SIZE.height,
      x: this.anchorX,
      y: this.anchorY,
      transparent: true,
      frame: false,
      hasShadow: false,
      resizable: false,
      alwaysOnTop,
      skipTaskbar: true,
      focusable: true,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    this.window.setAlwaysOnTop(alwaysOnTop, 'screen-saver')
    this.window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    this.window.setIgnoreMouseEvents(true, { forward: true })

    if (process.env.ELECTRON_RENDERER_URL) {
      void this.window.loadURL(`${process.env.ELECTRON_RENDERER_URL}/mascot.html`)
    } else {
      void this.window.loadFile(path.join(__dirname, '../renderer/mascot.html'))
    }
  }

  setIgnoreMouse(ignore: boolean): void {
    if (this.window.isDestroyed()) return
    if (this.mode === 'panel') {
      this.window.setIgnoreMouseEvents(false)
      return
    }
    this.window.setIgnoreMouseEvents(ignore, { forward: true })
  }

  setAlwaysOnTop(enabled: boolean): void {
    if (this.window.isDestroyed()) return
    this.window.setAlwaysOnTop(enabled, 'screen-saver')
  }

  setMode(mode: MascotWindowMode): { openLeft: boolean; openUp: boolean } {
    if (this.window.isDestroyed()) return { openLeft: true, openUp: true }
    this.mode = mode

    const targetSize =
      mode === 'panel'
        ? MASCOT_PANEL_SIZE
        : mode === 'bubble'
          ? MASCOT_BUBBLE_SIZE
          : MASCOT_COMPACT_SIZE

    const mascotCenterX = this.anchorX + MASCOT_COMPACT_SIZE.width / 2
    const mascotCenterY = this.anchorY + MASCOT_COMPACT_SIZE.height / 2
    const display = screen.getDisplayNearestPoint({
      x: Math.round(mascotCenterX),
      y: Math.round(mascotCenterY)
    }).workArea

    const openLeft = mascotCenterX > display.x + display.width / 2
    const openUp = mascotCenterY > display.y + display.height / 2

    let nextX = openLeft
      ? this.anchorX + MASCOT_COMPACT_SIZE.width - targetSize.width
      : this.anchorX
    let nextY = openUp
      ? this.anchorY + MASCOT_COMPACT_SIZE.height - targetSize.height
      : this.anchorY

    nextX = Math.max(display.x + 8, Math.min(nextX, display.x + display.width - targetSize.width - 8))
    nextY = Math.max(display.y + 8, Math.min(nextY, display.y + display.height - targetSize.height - 8))

    this.window.setBounds({ x: Math.round(nextX), y: Math.round(nextY), width: targetSize.width, height: targetSize.height })

    if (mode === 'panel') {
      this.window.setIgnoreMouseEvents(false)
      this.window.focus()
    } else {
      this.window.setIgnoreMouseEvents(true, { forward: true })
    }

    return { openLeft, openUp }
  }

  moveBy(dx: number, dy: number): void {
    if (this.window.isDestroyed()) return
    const bounds = this.window.getBounds()
    const width = this.mode === 'compact' ? MASCOT_COMPACT_SIZE.width : bounds.width
    const height = this.mode === 'compact' ? MASCOT_COMPACT_SIZE.height : bounds.height

    const targetX = bounds.x + dx
    const targetY = bounds.y + dy
    const centerPoint = {
      x: Math.round(targetX + width / 2),
      y: Math.round(targetY + height / 2)
    }

    const nearest = screen.getDisplayNearestPoint(centerPoint)
    const area = nearest.workArea
    const dBounds = nearest.bounds
    const displays = screen.getAllDisplays()

    const overlapsY = (d: Electron.Display): boolean =>
      d.bounds.y < targetY + height && d.bounds.y + d.bounds.height > targetY
    const overlapsX = (d: Electron.Display): boolean =>
      d.bounds.x < targetX + width && d.bounds.x + d.bounds.width > targetX

    const hasLeftNeighbor = displays.some(
      (d) => d.id !== nearest.id && d.bounds.x + d.bounds.width <= dBounds.x + 16 && overlapsY(d)
    )
    const hasRightNeighbor = displays.some(
      (d) => d.id !== nearest.id && d.bounds.x >= dBounds.x + dBounds.width - 16 && overlapsY(d)
    )
    const hasTopNeighbor = displays.some(
      (d) => d.id !== nearest.id && d.bounds.y + d.bounds.height <= dBounds.y + 16 && overlapsX(d)
    )
    const hasBottomNeighbor = displays.some(
      (d) => d.id !== nearest.id && d.bounds.y >= dBounds.y + dBounds.height - 16 && overlapsX(d)
    )

    const minX = hasLeftNeighbor ? -Infinity : area.x
    const maxX = hasRightNeighbor ? Infinity : area.x + area.width - width
    const minY = hasTopNeighbor ? -Infinity : area.y
    const maxY = hasBottomNeighbor ? Infinity : area.y + area.height - height

    const nextX = Math.round(Math.max(minX, Math.min(targetX, maxX)))
    const nextY = Math.round(Math.max(minY, Math.min(targetY, maxY)))

    this.window.setBounds({ x: nextX, y: nextY, width, height })
    if (this.mode === 'compact') {
      this.anchorX = nextX
      this.anchorY = nextY
      if (this.saveTimer) clearTimeout(this.saveTimer)
      this.saveTimer = setTimeout(() => {
        this.onSavePosition({ x: this.anchorX, y: this.anchorY })
      }, 250)
    }
  }

  getAnchorPosition(): { x: number; y: number } {
    return { x: this.anchorX, y: this.anchorY }
  }
}
