import type {
  AppSettings,
  LlmProviderType,
  MascotFace,
  MascotInteractionType,
  MascotPose,
  MascotSkin,
  MascotStats
} from '@shared/types'
import { decryptSecret, encryptSecret } from '../../utils/crypto'
import type { LumiDatabase } from '../database'

const DEFAULT_SETTINGS: Omit<
  AppSettings,
  'hasGoogleClientSecret' | 'hasGeminiApiKey' | 'hasOpenAiApiKey'
> = {
  theme: 'light',
  mascotEnabled: true,
  mascotAlwaysOnTop: true,
  mascotPosition: null,
  mascotName: 'Lumi',
  mascotSkin: 'classic',
  mascotFace: 'cute',
  mascotPose: 'auto',
  mascotSleepMinutes: 3,
  mascotSleepMode: false,
  reminderMinutesBefore: 10,
  syncIntervalMinutes: 5,
  minimizeToTrayOnClose: true,
  launchOnStartup: false,
  googleClientId: '',
  outlookClientId: '',
  llmProvider: 'none',
  llmModel: 'gemini-2.5-flash',
  ollamaBaseUrl: 'http://localhost:11434'
}

function defaultMascotStats(): MascotStats {
  return {
    energy: 82,
    happiness: 85,
    xp: 0,
    level: 1,
    tasksCompletedCount: 0,
    lastInteractionAt: new Date().toISOString()
  }
}

export class SettingsRepository {
  constructor(private db: LumiDatabase) {}

  getSettings(): AppSettings {
    const rows = this.db.queryAll<{ key: string; value: string }>('SELECT key, value FROM settings')
    const map = new Map<string, string>(rows.map((r) => [r.key, r.value]))

    const parseJson = <T>(key: string, fallback: T): T => {
      const raw = map.get(key)
      if (!raw) return fallback
      try {
        return JSON.parse(raw) as T
      } catch {
        return fallback
      }
    }

    return {
      theme: parseJson('theme', DEFAULT_SETTINGS.theme),
      mascotEnabled: parseJson('mascotEnabled', DEFAULT_SETTINGS.mascotEnabled),
      mascotAlwaysOnTop: parseJson('mascotAlwaysOnTop', DEFAULT_SETTINGS.mascotAlwaysOnTop),
      mascotPosition: parseJson('mascotPosition', DEFAULT_SETTINGS.mascotPosition),
      mascotName: parseJson('mascotName', DEFAULT_SETTINGS.mascotName),
      mascotSkin: parseJson<MascotSkin>('mascotSkin', DEFAULT_SETTINGS.mascotSkin),
      mascotFace: parseJson<MascotFace>('mascotFace', DEFAULT_SETTINGS.mascotFace),
      mascotPose: parseJson<MascotPose>('mascotPose', DEFAULT_SETTINGS.mascotPose),
      mascotSleepMinutes: parseJson('mascotSleepMinutes', DEFAULT_SETTINGS.mascotSleepMinutes),
      mascotSleepMode: parseJson('mascotSleepMode', DEFAULT_SETTINGS.mascotSleepMode),
      reminderMinutesBefore: parseJson('reminderMinutesBefore', DEFAULT_SETTINGS.reminderMinutesBefore),
      syncIntervalMinutes: parseJson('syncIntervalMinutes', DEFAULT_SETTINGS.syncIntervalMinutes),
      minimizeToTrayOnClose: parseJson('minimizeToTrayOnClose', DEFAULT_SETTINGS.minimizeToTrayOnClose),
      launchOnStartup: parseJson('launchOnStartup', DEFAULT_SETTINGS.launchOnStartup),
      googleClientId: parseJson('googleClientId', DEFAULT_SETTINGS.googleClientId),
      outlookClientId: parseJson('outlookClientId', DEFAULT_SETTINGS.outlookClientId),
      llmProvider: parseJson<LlmProviderType>('llmProvider', DEFAULT_SETTINGS.llmProvider),
      llmModel: parseJson('llmModel', DEFAULT_SETTINGS.llmModel),
      ollamaBaseUrl: parseJson('ollamaBaseUrl', DEFAULT_SETTINGS.ollamaBaseUrl),
      hasGoogleClientSecret: Boolean(map.get('secret:googleClientSecret')),
      hasGeminiApiKey: Boolean(map.get('secret:geminiApiKey')),
      hasOpenAiApiKey: Boolean(map.get('secret:openAiApiKey'))
    }
  }

  updateSettings(
    partial: Partial<
      Omit<AppSettings, 'hasGoogleClientSecret' | 'hasGeminiApiKey' | 'hasOpenAiApiKey'>
    >
  ): AppSettings {
    this.db.transaction(() => {
      for (const [key, val] of Object.entries(partial)) {
        if (val !== undefined) {
          this.db.run(
            'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
            [key, JSON.stringify(val)]
          )
        }
      }
    })
    return this.getSettings()
  }

  getMascotStats(): MascotStats {
    const row = this.db.queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', [
      'mascotStats'
    ])
    if (!row) {
      const initial = defaultMascotStats()
      this.saveMascotStats(initial)
      return initial
    }
    try {
      const stored = JSON.parse(row.value) as MascotStats
      // Gentle natural Tamagotchi decay based on hours since last interaction
      const hours = Math.max(
        0,
        (Date.now() - new Date(stored.lastInteractionAt).getTime()) / 3_600_000
      )
      const decay = Math.floor(hours * 2)
      if (decay <= 0) return stored
      return {
        ...stored,
        energy: Math.max(15, stored.energy - decay),
        happiness: Math.max(20, stored.happiness - Math.floor(decay * 0.8))
      }
    } catch {
      return defaultMascotStats()
    }
  }

  interactWithMascot(type: MascotInteractionType | 'task_done'): {
    stats: MascotStats
    leveledUp: boolean
  } {
    const curr = this.getMascotStats()
    let energy = curr.energy
    let happiness = curr.happiness
    let xpGain = 0
    let tasksCompletedCount = curr.tasksCompletedCount

    switch (type) {
      case 'pet':
        happiness = Math.min(100, happiness + 14)
        xpGain = 5
        break
      case 'feed':
        energy = Math.min(100, energy + 24)
        happiness = Math.min(100, happiness + 6)
        xpGain = 5
        break
      case 'play':
        happiness = Math.min(100, happiness + 18)
        energy = Math.max(10, energy - 8)
        xpGain = 10
        break
      case 'focus_complete':
        xpGain = 35
        happiness = Math.min(100, happiness + 12)
        energy = Math.max(10, energy - 10)
        break
      case 'task_done':
        xpGain = 25
        happiness = Math.min(100, happiness + 15)
        tasksCompletedCount += 1
        break
    }

    let xp = curr.xp + xpGain
    let level = curr.level
    let leveledUp = false

    const xpNeeded = (lvl: number): number => lvl * 100
    while (xp >= xpNeeded(level)) {
      xp -= xpNeeded(level)
      level += 1
      leveledUp = true
      energy = 100
      happiness = 100
    }

    const next: MascotStats = {
      energy,
      happiness,
      xp,
      level,
      tasksCompletedCount,
      lastInteractionAt: new Date().toISOString()
    }
    this.saveMascotStats(next)
    return { stats: next, leveledUp }
  }

  private saveMascotStats(stats: MascotStats): void {
    this.db.run(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      ['mascotStats', JSON.stringify(stats)]
    )
  }

  setSecret(
    secretKey: 'googleClientSecret' | 'geminiApiKey' | 'openAiApiKey',
    value: string
  ): void {
    const dbKey = `secret:${secretKey}`
    if (!value.trim()) {
      this.db.run('DELETE FROM settings WHERE key = ?', [dbKey])
      return
    }
    const encrypted = encryptSecret(value.trim())
    this.db.run(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [dbKey, encrypted]
    )
  }

  getSecret(secretKey: 'googleClientSecret' | 'geminiApiKey' | 'openAiApiKey'): string | null {
    const row = this.db.queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', [
      `secret:${secretKey}`
    ])
    return decryptSecret(row?.value)
  }
}
