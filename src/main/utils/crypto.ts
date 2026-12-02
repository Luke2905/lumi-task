export function encryptSecret(plainText: string): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const electron = require('electron')
    if (electron?.safeStorage?.isEncryptionAvailable?.()) {
      const encrypted = electron.safeStorage.encryptString(plainText)
      return `safe:${encrypted.toString('base64')}`
    }
  } catch {
    // Fallback outside Electron runtime (e.g., unit tests)
  }
  return `b64:${Buffer.from(plainText, 'utf8').toString('base64')}`
}

export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return null
  if (stored.startsWith('safe:')) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const electron = require('electron')
      const buf = Buffer.from(stored.slice(5), 'base64')
      return electron.safeStorage.decryptString(buf)
    } catch {
      return null
    }
  }
  if (stored.startsWith('b64:')) {
    return Buffer.from(stored.slice(4), 'base64').toString('utf8')
  }
  return stored
}
