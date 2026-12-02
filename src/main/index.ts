import path from 'node:path'
import { app, BrowserWindow, globalShortcut, Tray } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import type { AppView } from '@shared/types'
import { ReminderScheduler } from './assistant/reminderScheduler'
import { CalendarSyncService } from './calendar/syncService'
import { LumiDatabase } from './db/database'
import { CalendarRepository } from './db/repositories/calendarRepository'
import { ProjectRepository } from './db/repositories/projectRepository'
import { SettingsRepository } from './db/repositories/settingsRepository'
import { TaskRepository } from './db/repositories/taskRepository'
import { registerIpcHandlers } from './ipcHandlers'
import { createAppTray } from './tray'
import { createMainWindow } from './windows/mainWindow'
import { MascotWindowController } from './windows/mascotWindow'

let mainWindow: BrowserWindow | null = null
let mascotController: MascotWindowController | null = null
let tray: Tray | null = null
let db: LumiDatabase | null = null
let syncTimer: NodeJS.Timeout | null = null
let reminderScheduler: ReminderScheduler | null = null
let isQuitting = false

const gotTheLock = app.requestSingleInstanceLock()
if (!gotTheLock) {
  app.quit()
}

app.on('second-instance', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
})

app.whenReady().then(async () => {
  const dbPath = path.join(app.getPath('userData'), 'lumitask.sqlite')
  db = await LumiDatabase.open(dbPath, true)

  const projectRepo = new ProjectRepository(db)
  const taskRepo = new TaskRepository(db)
  const calendarRepo = new CalendarRepository(db)
  const settingsRepo = new SettingsRepository(db)
  const syncService = new CalendarSyncService(calendarRepo, settingsRepo)

  const broadcastDataChanged = (): void => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.DATA_CHANGED)
    }
    if (mascotController && !mascotController.window.isDestroyed()) {
      mascotController.window.webContents.send(IPC_CHANNELS.DATA_CHANGED)
    }
  }

  const navigateMainView = (view: AppView): void => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
      mainWindow.webContents.send(IPC_CHANNELS.NAVIGATE_VIEW, view)
    }
  }

  const spawnMascot = (): void => {
    const settings = settingsRepo.getSettings()
    if (!settings.mascotEnabled) return
    if (mascotController && !mascotController.window.isDestroyed()) {
      mascotController.window.showInactive()
      return
    }
    mascotController = new MascotWindowController(
      settings.mascotPosition,
      settings.mascotAlwaysOnTop,
      (pos) => {
        settingsRepo.updateSettings({ mascotPosition: pos })
      }
    )
  }

  const setMascotVisibility = (enabled: boolean): void => {
    if (enabled) {
      spawnMascot()
    } else if (mascotController && !mascotController.window.isDestroyed()) {
      mascotController.window.close()
      mascotController = null
    }
  }

  const applyLaunchOnStartup = (enabled: boolean): void => {
    if (process.platform !== 'win32' && process.platform !== 'darwin') return
    try {
      if (app.isPackaged) {
        app.setLoginItemSettings({ openAtLogin: enabled })
      } else {
        app.setLoginItemSettings({
          openAtLogin: enabled,
          path: process.execPath,
          args: [path.resolve(app.getAppPath())]
        })
      }
    } catch {
      // Ignore environments where login item registration is restricted
    }
  }

  if (app.isPackaged && (process.platform === 'win32' || process.platform === 'darwin')) {
    try {
      const loginSettings = app.getLoginItemSettings()
      const currentSettings = settingsRepo.getSettings()
      if (loginSettings.openAtLogin !== currentSettings.launchOnStartup) {
        settingsRepo.updateSettings({ launchOnStartup: loginSettings.openAtLogin })
      }
    } catch {
      // Ignore
    }
  }

  const restartSyncSchedule = (): void => {
    if (syncTimer) {
      clearInterval(syncTimer)
      syncTimer = null
    }
    const mins = Math.max(1, settingsRepo.getSettings().syncIntervalMinutes)
    syncTimer = setInterval(() => {
      void syncService.syncAll().then(() => broadcastDataChanged())
    }, mins * 60_000)
  }

  registerIpcHandlers({
    db,
    projectRepo,
    taskRepo,
    calendarRepo,
    settingsRepo,
    syncService,
    getMainWindow: () => mainWindow,
    getMascotController: () => mascotController,
    onMascotVisibilityChange: setMascotVisibility,
    onLaunchOnStartupChange: applyLaunchOnStartup,
    onSyncSettingsChanged: restartSyncSchedule,
    broadcastDataChanged,
    navigateMainView
  })

  mainWindow = createMainWindow(
    () => settingsRepo.getSettings().minimizeToTrayOnClose,
    () => isQuitting
  )

  spawnMascot()

  tray = createAppTray({
    onOpenMain: () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show()
        mainWindow.focus()
      }
    },
    onToggleMascot: () => {
      const current = settingsRepo.getSettings().mascotEnabled
      const next = !current
      settingsRepo.updateSettings({ mascotEnabled: next })
      setMascotVisibility(next)
      broadcastDataChanged()
    },
    onOpenMascotChat: () => {
      if (!settingsRepo.getSettings().mascotEnabled) {
        settingsRepo.updateSettings({ mascotEnabled: true })
        spawnMascot()
      }
      mascotController?.setMode('panel')
      mascotController?.window.webContents.send(IPC_CHANNELS.NAVIGATE_VIEW, 'chat')
    },
    onSyncNow: () => {
      void syncService.syncAll().then(() => broadcastDataChanged())
    },
    onQuit: () => {
      isQuitting = true
      app.quit()
    }
  })

  globalShortcut.register('CommandOrControl+Shift+Space', () => {
    if (!settingsRepo.getSettings().mascotEnabled) {
      settingsRepo.updateSettings({ mascotEnabled: true })
      spawnMascot()
    }
    mascotController?.setMode('panel')
    mascotController?.window.webContents.send(IPC_CHANNELS.NAVIGATE_VIEW, 'chat')
  })

  reminderScheduler = new ReminderScheduler(calendarRepo, settingsRepo, (payload) => {
    if (mascotController && !mascotController.window.isDestroyed()) {
      mascotController.window.webContents.send(IPC_CHANNELS.MASCOT_REMINDER, payload)
    }
  })
  reminderScheduler.start()
  restartSyncSchedule()
})

app.on('before-quit', () => {
  isQuitting = true
  globalShortcut.unregisterAll()
  reminderScheduler?.stop()
  if (syncTimer) clearInterval(syncTimer)
  tray?.destroy()
  db?.close()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit()
  }
})
