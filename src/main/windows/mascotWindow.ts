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

  constructor(
    initialPosition: { x: number; y: number } | null,
    alwaysOnTop: boolean,
    private onSavePosition: (pos: { x: number; y: number }) => void
  ) {
    const primary = screen.getPrimaryDisplay().workArea
    this.anchorX = initialPosition?.x ?? primary.x + primary.width - MASCOT_COMPACT_SIZE.width - 24
    this.anchorY = initialPosition?.y ?? primary.y + primary.height - MASCOT_COMPACT_SIZE.height - 24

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

    const display = screen.getDisplayNearestPoint({ x: this.anchorX, y: this.anchorY }).workArea
    const mascotCenterX = this.anchorX + MASCOT_COMPACT_SIZE.width / 2
    const mascotCenterY = this.anchorY + MASCOT_COMPACT_SIZE.height / 2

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
    const display = screen.getDisplayNearestPoint({ x: bounds.x, y: bounds.y }).workArea

    const nextX = Math.max(
      display.x,
      Math.min(bounds.x + dx, display.x + display.width - bounds.width)
    )
    const nextY = Math.max(
      display.y,
      Math.min(bounds.y + dy, display.y + display.height - bounds.height)
    )

    this.window.setPosition(Math.round(nextX), Math.round(nextY))
    if (this.mode === 'compact') {
      this.anchorX = Math.round(nextX)
      this.anchorY = Math.round(nextY)
      this.onSavePosition({ x: this.anchorX, y: this.anchorY })
    }
  }

  getAnchorPosition(): { x: number; y: number } {
    return { x: this.anchorX, y: this.anchorY }
  }
}
