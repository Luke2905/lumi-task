import zlib from 'node:zlib'
import { Menu, Tray, nativeImage } from 'electron'

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function createLumiTrayPng(size = 32): Buffer {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  const center = (size - 1) / 2
  const radius = size * 0.44

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1)
    raw[rowStart] = 0
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4
      const dx = x - center
      const dy = y - center
      const dist = Math.sqrt(dx * dx + dy * dy)

      if (dist <= radius) {
        // Indigo-to-cyan gradient circle with two glowing Lumi eyes
        const isLeftEye = Math.abs(x - size * 0.38) <= size * 0.06 && Math.abs(y - size * 0.46) <= size * 0.09
        const isRightEye = Math.abs(x - size * 0.62) <= size * 0.06 && Math.abs(y - size * 0.46) <= size * 0.09
        if (isLeftEye || isRightEye) {
          raw[idx] = 255
          raw[idx + 1] = 255
          raw[idx + 2] = 255
          raw[idx + 3] = 255
        } else {
          const t = (x + y) / (size * 2)
          raw[idx] = Math.round(79 + t * 20)
          raw[idx + 1] = Math.round(70 + t * 110)
          raw[idx + 2] = Math.round(229 + t * 15)
          raw[idx + 3] = 255
        }
      } else {
        raw[idx + 3] = 0
      }
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const idat = zlib.deflateSync(raw)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

export interface TrayCallbacks {
  onOpenMain: () => void
  onToggleMascot: () => void
  onOpenMascotChat: () => void
  onSyncNow: () => void
  onQuit: () => void
}

export function createAppTray(callbacks: TrayCallbacks): Tray {
  const icon = nativeImage.createFromBuffer(createLumiTrayPng(32))
  const tray = new Tray(icon)
  tray.setToolTip('LumiTask — Tarefas, Gantt, Calendário & Lumi')

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Abrir LumiTask', click: callbacks.onOpenMain },
    { label: 'Falar com o Lumi (Ctrl+Shift+Space)', click: callbacks.onOpenMascotChat },
    { label: 'Mostrar / Ocultar Mascote', click: callbacks.onToggleMascot },
    { type: 'separator' },
    { label: 'Sincronizar Calendários Agora', click: callbacks.onSyncNow },
    { type: 'separator' },
    { label: 'Sair', click: callbacks.onQuit }
  ])

  tray.setContextMenu(contextMenu)
  tray.on('double-click', callbacks.onOpenMain)
  return tray
}
