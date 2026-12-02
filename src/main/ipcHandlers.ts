import { BrowserWindow, ipcMain, shell } from 'electron'
import {
  CreateEventSchema,
  CreateTaskSchema,
  IPC_CHANNELS,
  MascotAskSchema,
  MoveTaskSchema,
  UpdateEventSchema,
  UpdateTaskSchema
} from '@shared/ipc'
import type {
  AppSettings,
  AppView,
  MascotInteractionType,
  TaskStatus,
  WorkspaceSnapshot
} from '@shared/types'
import { AssistantToolExecutor } from './assistant/assistantTools'
import { processMascotPrompt } from './assistant/llmAdapter'
import { runOAuthPkceFlow } from './calendar/oauthServer'
import { CalendarSyncService } from './calendar/syncService'
import type { LumiDatabase } from './db/database'
import { seedSampleWorkspace } from './db/migrations'
import { CalendarRepository } from './db/repositories/calendarRepository'
import { ProjectRepository } from './db/repositories/projectRepository'
import { SettingsRepository } from './db/repositories/settingsRepository'
import { TaskRepository } from './db/repositories/taskRepository'
import type { MascotWindowController, MascotWindowMode } from './windows/mascotWindow'

export interface AppContext {
  db: LumiDatabase
  projectRepo: ProjectRepository
  taskRepo: TaskRepository
  calendarRepo: CalendarRepository
  settingsRepo: SettingsRepository
  syncService: CalendarSyncService
  getMainWindow: () => BrowserWindow | null
  getMascotController: () => MascotWindowController | null
  onMascotVisibilityChange: (enabled: boolean) => void
  onLaunchOnStartupChange: (enabled: boolean) => void
  onSyncSettingsChanged: () => void
  broadcastDataChanged: () => void
  navigateMainView: (view: AppView) => void
}

export function buildWorkspaceSnapshot(ctx: AppContext): WorkspaceSnapshot {
  return {
    projects: ctx.projectRepo.listProjects(),
    columns: ctx.projectRepo.listColumns(),
    tasks: ctx.taskRepo.listTasks(),
    dependencies: ctx.taskRepo.listDependencies(),
    accounts: ctx.calendarRepo.listAccounts(),
    events: ctx.calendarRepo.listEvents(),
    settings: ctx.settingsRepo.getSettings(),
    mascotStats: ctx.settingsRepo.getMascotStats()
  }
}

export function registerIpcHandlers(ctx: AppContext): void {
  const tools = new AssistantToolExecutor({
    projectRepo: ctx.projectRepo,
    taskRepo: ctx.taskRepo,
    calendarRepo: ctx.calendarRepo,
    onDataChanged: ctx.broadcastDataChanged,
    onNavigate: ctx.navigateMainView
  })

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_GET, () => buildWorkspaceSnapshot(ctx))

  ipcMain.handle(IPC_CHANNELS.OPEN_MAIN_WINDOW, (_e, view?: AppView) => {
    const win = ctx.getMainWindow()
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
      if (view) {
        win.webContents.send(IPC_CHANNELS.NAVIGATE_VIEW, view)
      }
    }
  })

  // Projects & Columns
  ipcMain.handle(IPC_CHANNELS.PROJECT_CREATE, (_e, input: { name: string; color?: string; icon?: string }) => {
    const project = ctx.projectRepo.createProject(input)
    ctx.broadcastDataChanged()
    return project
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_UPDATE, (_e, input: { id: string; name?: string; color?: string; icon?: string }) => {
    ctx.projectRepo.updateProject(input)
    ctx.broadcastDataChanged()
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_DELETE, (_e, id: string) => {
    ctx.projectRepo.deleteProject(id)
    ctx.broadcastDataChanged()
  })

  ipcMain.handle(
    IPC_CHANNELS.COLUMN_CREATE,
    (
      _e,
      input: {
        projectId: string
        title: string
        color?: string
        wipLimit?: number | null
        statusMapping?: TaskStatus
      }
    ) => {
      const col = ctx.projectRepo.createColumn(input)
      ctx.broadcastDataChanged()
      return col
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.COLUMN_UPDATE,
    (
      _e,
      input: {
        id: string
        title?: string
        wipLimit?: number | null
        color?: string
        statusMapping?: TaskStatus
      }
    ) => {
      ctx.projectRepo.updateColumn(input)
      ctx.broadcastDataChanged()
    }
  )

  ipcMain.handle(IPC_CHANNELS.COLUMN_DELETE, (_e, id: string) => {
    ctx.projectRepo.deleteColumn(id)
    ctx.broadcastDataChanged()
  })

  // Tasks & Dependencies
  ipcMain.handle(IPC_CHANNELS.TASK_CREATE, (_e, raw) => {
    const input = CreateTaskSchema.parse(raw)
    const task = ctx.taskRepo.createTask(input)
    ctx.broadcastDataChanged()
    return task
  })

  ipcMain.handle(IPC_CHANNELS.TASK_UPDATE, (_e, raw) => {
    const input = UpdateTaskSchema.parse(raw)
    const prev = ctx.taskRepo.getTaskById(input.id)
    const updated = ctx.taskRepo.updateTask(input)
    if (updated && prev && prev.status !== 'done' && updated.status === 'done') {
      ctx.settingsRepo.interactWithMascot('task_done')
      ctx.getMascotController()?.window.webContents.send(IPC_CHANNELS.MASCOT_CELEBRATE, updated.title)
    }
    ctx.broadcastDataChanged()
    return updated
  })

  ipcMain.handle(IPC_CHANNELS.TASK_MOVE, (_e, raw) => {
    const input = MoveTaskSchema.parse(raw)
    const prev = ctx.taskRepo.getTaskById(input.taskId)
    const updated = ctx.taskRepo.moveTask(input.taskId, input.targetColumnId, input.targetPosition)
    if (updated && prev && prev.status !== 'done' && updated.status === 'done') {
      ctx.settingsRepo.interactWithMascot('task_done')
      ctx.getMascotController()?.window.webContents.send(IPC_CHANNELS.MASCOT_CELEBRATE, updated.title)
    }
    ctx.broadcastDataChanged()
    return updated
  })

  ipcMain.handle(IPC_CHANNELS.TASK_DELETE, (_e, id: string) => {
    ctx.taskRepo.deleteTask(id)
    ctx.broadcastDataChanged()
  })

  ipcMain.handle(IPC_CHANNELS.SUBTASK_ADD, (_e, input: { taskId: string; title: string }) => {
    const sub = ctx.taskRepo.addSubtask(input.taskId, input.title)
    ctx.broadcastDataChanged()
    return sub
  })

  ipcMain.handle(IPC_CHANNELS.SUBTASK_TOGGLE, (_e, subtaskId: string) => {
    ctx.taskRepo.toggleSubtask(subtaskId)
    ctx.broadcastDataChanged()
  })

  ipcMain.handle(IPC_CHANNELS.SUBTASK_DELETE, (_e, subtaskId: string) => {
    ctx.taskRepo.deleteSubtask(subtaskId)
    ctx.broadcastDataChanged()
  })

  ipcMain.handle(IPC_CHANNELS.DEPENDENCY_ADD, (_e, input: { predecessorId: string; successorId: string }) => {
    const dep = ctx.taskRepo.addDependency(input.predecessorId, input.successorId)
    ctx.broadcastDataChanged()
    return dep
  })

  ipcMain.handle(IPC_CHANNELS.DEPENDENCY_DELETE, (_e, id: string) => {
    ctx.taskRepo.deleteDependency(id)
    ctx.broadcastDataChanged()
  })

  // Calendar & Sync
  ipcMain.handle(IPC_CHANNELS.CALENDAR_CREATE_EVENT, async (_e, raw) => {
    const input = CreateEventSchema.parse(raw)
    const ev = ctx.calendarRepo.createEvent(input, 'pending_push')
    ctx.broadcastDataChanged()
    // Fire background sync immediately for connected/demo accounts
    void ctx.syncService.syncAll().then(() => ctx.broadcastDataChanged())
    return ev
  })

  ipcMain.handle(IPC_CHANNELS.CALENDAR_UPDATE_EVENT, async (_e, raw) => {
    const input = UpdateEventSchema.parse(raw)
    const ev = ctx.calendarRepo.updateEvent(input, true)
    ctx.broadcastDataChanged()
    void ctx.syncService.syncAll().then(() => ctx.broadcastDataChanged())
    return ev
  })

  ipcMain.handle(IPC_CHANNELS.CALENDAR_DELETE_EVENT, async (_e, id: string) => {
    ctx.calendarRepo.markEventDeleted(id)
    ctx.broadcastDataChanged()
    void ctx.syncService.syncAll().then(() => ctx.broadcastDataChanged())
  })

  ipcMain.handle(IPC_CHANNELS.CALENDAR_SYNC_ALL, async () => {
    const report = await ctx.syncService.syncAll()
    ctx.broadcastDataChanged()
    return report
  })

  ipcMain.handle(IPC_CHANNELS.CALENDAR_TOGGLE_ACCOUNT, (_e, input: { accountId: string; enabled: boolean }) => {
    ctx.calendarRepo.toggleAccount(input.accountId, input.enabled)
    ctx.broadcastDataChanged()
  })

  ipcMain.handle(IPC_CHANNELS.CALENDAR_DISCONNECT_ACCOUNT, (_e, accountId: string) => {
    ctx.calendarRepo.deleteAccount(accountId)
    ctx.broadcastDataChanged()
  })

  ipcMain.handle(IPC_CHANNELS.CALENDAR_CONNECT_OAUTH, async (_e, provider: 'google' | 'outlook') => {
    const settings = ctx.settingsRepo.getSettings()
    const clientId = provider === 'google' ? settings.googleClientId : settings.outlookClientId
    const clientSecret =
      provider === 'google' ? ctx.settingsRepo.getSecret('googleClientSecret') : null
    const res = await runOAuthPkceFlow({
      provider,
      clientId,
      clientSecret,
      openExternal: (url) => shell.openExternal(url)
    })

    const account = ctx.calendarRepo.upsertAccount({
      provider,
      email: res.email,
      displayName: res.displayName,
      color: provider === 'google' ? '#4285F4' : '#0078D4',
      tokens: res.tokens,
      status: 'connected'
    })

    await ctx.syncService.syncAccount(account)
    ctx.broadcastDataChanged()
    return account
  })

  // Settings
  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_UPDATE,
    (
      _e,
      partial: Partial<
        Omit<AppSettings, 'hasGoogleClientSecret' | 'hasGeminiApiKey' | 'hasOpenAiApiKey'>
      >
    ) => {
      const updated = ctx.settingsRepo.updateSettings(partial)
      if (partial.mascotEnabled !== undefined) {
        ctx.onMascotVisibilityChange(updated.mascotEnabled)
      }
      if (partial.mascotAlwaysOnTop !== undefined) {
        ctx.getMascotController()?.setAlwaysOnTop(updated.mascotAlwaysOnTop)
      }
      if (partial.syncIntervalMinutes !== undefined) {
        ctx.onSyncSettingsChanged()
      }
      if (partial.launchOnStartup !== undefined) {
        ctx.onLaunchOnStartupChange(updated.launchOnStartup)
      }
      ctx.broadcastDataChanged()
      return updated
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_SET_SECRET,
    (_e, input: { key: 'googleClientSecret' | 'geminiApiKey' | 'openAiApiKey'; value: string }) => {
      ctx.settingsRepo.setSecret(input.key, input.value)
      ctx.broadcastDataChanged()
      return ctx.settingsRepo.getSettings()
    }
  )

  // Mascot IPC
  ipcMain.handle(IPC_CHANNELS.MASCOT_ASK, async (_e, raw) => {
    const input = MascotAskSchema.parse(raw)
    const settings = ctx.settingsRepo.getSettings()
    const response = await processMascotPrompt({
      prompt: input.prompt,
      history: input.history,
      settings,
      getSecret: (k) => ctx.settingsRepo.getSecret(k),
      tools
    })
    if (response.actions.some((a) => a.type === 'event_created')) {
      void ctx.syncService.syncAll().then(() => ctx.broadcastDataChanged())
    }
    return response
  })

  ipcMain.handle(IPC_CHANNELS.MASCOT_INTERACT, (_e, type: MascotInteractionType) => {
    const result = ctx.settingsRepo.interactWithMascot(type)
    ctx.broadcastDataChanged()
    return result
  })

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_LOAD_SAMPLE, () => {
    seedSampleWorkspace(ctx.db)
    for (const ev of ctx.calendarRepo.listEvents(false)) {
      if (ev.provider === 'demo' && ev.externalId) {
        ctx.syncService.demoProvider.seedRemoteEvent(ev.accountId, {
          externalId: ev.externalId,
          title: ev.title,
          description: ev.description,
          location: ev.location,
          meetingUrl: ev.meetingUrl,
          startAt: ev.startAt,
          endAt: ev.endAt,
          allDay: ev.allDay,
          etag: ev.etag,
          updatedAt: ev.updatedAt
        })
      }
    }
    ctx.broadcastDataChanged()
  })

  ipcMain.on(IPC_CHANNELS.MASCOT_SET_IGNORE_MOUSE, (_e, ignore: boolean) => {
    ctx.getMascotController()?.setIgnoreMouse(ignore)
  })

  ipcMain.handle(IPC_CHANNELS.MASCOT_SET_EXPANDED, (_e, mode: MascotWindowMode) => {
    return ctx.getMascotController()?.setMode(mode) ?? { openLeft: true, openUp: true }
  })

  ipcMain.on(IPC_CHANNELS.MASCOT_MOVE_BY, (_e, delta: { dx: number; dy: number }) => {
    ctx.getMascotController()?.moveBy(delta.dx, delta.dy)
  })

  ipcMain.handle(IPC_CHANNELS.EXTERNAL_OPEN_URL, (_e, url: string) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      return shell.openExternal(url)
    }
    return Promise.resolve()
  })
}
