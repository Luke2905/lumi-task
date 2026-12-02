import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import type {
  AppSettings,
  AppView,
  CalendarAccount,
  CalendarEvent,
  CreateEventInput,
  CreateTaskInput,
  KanbanColumn,
  MascotChatResponse,
  MascotInteractionType,
  MascotReminderPayload,
  MascotStats,
  Project,
  Subtask,
  SyncReport,
  Task,
  TaskDependency,
  TaskStatus,
  UpdateEventInput,
  UpdateTaskInput,
  WorkspaceSnapshot
} from '@shared/types'

const api = {
  getWorkspace: (): Promise<WorkspaceSnapshot> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_GET),
  openMainWindow: (view?: AppView): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.OPEN_MAIN_WINDOW, view),

  createProject: (input: { name: string; color?: string; icon?: string }): Promise<Project> =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CREATE, input),
  updateProject: (input: { id: string; name?: string; color?: string; icon?: string }): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_UPDATE, input),
  deleteProject: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_DELETE, id),

  createColumn: (input: {
    projectId: string
    title: string
    color?: string
    wipLimit?: number | null
    statusMapping?: TaskStatus
  }): Promise<KanbanColumn> => ipcRenderer.invoke(IPC_CHANNELS.COLUMN_CREATE, input),
  updateColumn: (input: {
    id: string
    title?: string
    wipLimit?: number | null
    color?: string
    statusMapping?: TaskStatus
  }): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.COLUMN_UPDATE, input),
  deleteColumn: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.COLUMN_DELETE, id),

  createTask: (input: CreateTaskInput): Promise<Task> =>
    ipcRenderer.invoke(IPC_CHANNELS.TASK_CREATE, input),
  updateTask: (input: UpdateTaskInput): Promise<Task | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.TASK_UPDATE, input),
  moveTask: (input: { taskId: string; targetColumnId: string; targetPosition: number }): Promise<Task | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.TASK_MOVE, input),
  deleteTask: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.TASK_DELETE, id),

  addSubtask: (input: { taskId: string; title: string }): Promise<Subtask> =>
    ipcRenderer.invoke(IPC_CHANNELS.SUBTASK_ADD, input),
  toggleSubtask: (subtaskId: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.SUBTASK_TOGGLE, subtaskId),
  deleteSubtask: (subtaskId: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.SUBTASK_DELETE, subtaskId),

  addDependency: (input: { predecessorId: string; successorId: string }): Promise<TaskDependency | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.DEPENDENCY_ADD, input),
  deleteDependency: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.DEPENDENCY_DELETE, id),

  createEvent: (input: CreateEventInput): Promise<CalendarEvent> =>
    ipcRenderer.invoke(IPC_CHANNELS.CALENDAR_CREATE_EVENT, input),
  updateEvent: (input: UpdateEventInput): Promise<CalendarEvent | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.CALENDAR_UPDATE_EVENT, input),
  deleteEvent: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.CALENDAR_DELETE_EVENT, id),
  syncCalendars: (): Promise<SyncReport> =>
    ipcRenderer.invoke(IPC_CHANNELS.CALENDAR_SYNC_ALL),
  toggleAccount: (input: { accountId: string; enabled: boolean }): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.CALENDAR_TOGGLE_ACCOUNT, input),
  disconnectAccount: (accountId: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.CALENDAR_DISCONNECT_ACCOUNT, accountId),
  connectOAuth: (provider: 'google' | 'outlook'): Promise<CalendarAccount> =>
    ipcRenderer.invoke(IPC_CHANNELS.CALENDAR_CONNECT_OAUTH, provider),

  updateSettings: (
    partial: Partial<
      Omit<AppSettings, 'hasGoogleClientSecret' | 'hasGeminiApiKey' | 'hasOpenAiApiKey'>
    >
  ): Promise<AppSettings> => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, partial),
  setSecret: (input: {
    key: 'googleClientSecret' | 'geminiApiKey' | 'openAiApiKey'
    value: string
  }): Promise<AppSettings> => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET_SECRET, input),

  askMascot: (input: {
    prompt: string
    history?: Array<{ role: 'user' | 'assistant'; content: string }>
  }): Promise<MascotChatResponse> => ipcRenderer.invoke(IPC_CHANNELS.MASCOT_ASK, input),
  interactMascot: (
    type: MascotInteractionType
  ): Promise<{ stats: MascotStats; leveledUp: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.MASCOT_INTERACT, type),
  loadSampleWorkspace: (): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_LOAD_SAMPLE),
  setMascotIgnoreMouse: (ignore: boolean): void =>
    ipcRenderer.send(IPC_CHANNELS.MASCOT_SET_IGNORE_MOUSE, ignore),
  setMascotExpanded: (
    mode: 'compact' | 'bubble' | 'panel'
  ): Promise<{ openLeft: boolean; openUp: boolean }> =>
    ipcRenderer.invoke(IPC_CHANNELS.MASCOT_SET_EXPANDED, mode),
  moveMascotBy: (dx: number, dy: number): void =>
    ipcRenderer.send(IPC_CHANNELS.MASCOT_MOVE_BY, { dx, dy }),
  openExternalUrl: (url: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.EXTERNAL_OPEN_URL, url),

  onDataChanged: (cb: () => void): (() => void) => {
    const handler = (): void => cb()
    ipcRenderer.on(IPC_CHANNELS.DATA_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.DATA_CHANGED, handler)
  },
  onNavigateView: (cb: (view: string) => void): (() => void) => {
    const handler = (_e: unknown, view: string): void => cb(view)
    ipcRenderer.on(IPC_CHANNELS.NAVIGATE_VIEW, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.NAVIGATE_VIEW, handler)
  },
  onMascotReminder: (cb: (payload: MascotReminderPayload) => void): (() => void) => {
    const handler = (_e: unknown, payload: MascotReminderPayload): void => cb(payload)
    ipcRenderer.on(IPC_CHANNELS.MASCOT_REMINDER, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.MASCOT_REMINDER, handler)
  },
  onMascotCelebrate: (cb: (taskTitle: string) => void): (() => void) => {
    const handler = (_e: unknown, title: string): void => cb(title)
    ipcRenderer.on(IPC_CHANNELS.MASCOT_CELEBRATE, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.MASCOT_CELEBRATE, handler)
  }
}

export type LumiApi = typeof api

contextBridge.exposeInMainWorld('api', api)
