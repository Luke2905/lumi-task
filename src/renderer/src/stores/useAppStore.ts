import { create } from 'zustand'
import type {
  AppSettings,
  AppView,
  CalendarAccount,
  CalendarEvent,
  CreateEventInput,
  CreateTaskInput,
  KanbanColumn,
  MascotInteractionType,
  MascotStats,
  Project,
  SyncReport,
  Task,
  TaskDependency,
  UpdateEventInput,
  UpdateTaskInput
} from '@shared/types'

interface AppState {
  loaded: boolean
  activeView: AppView
  selectedProjectId: string | null
  selectedTaskId: string | null
  searchQuery: string
  priorityFilter: string
  syncing: boolean
  lastSyncReport: SyncReport | null
  oauthError: string | null
  toastMessage: string | null
  guideOpen: boolean
  guideTab: 'start' | 'mascot' | 'oauth' | 'shortcuts'

  projects: Project[]
  columns: KanbanColumn[]
  tasks: Task[]
  dependencies: TaskDependency[]
  accounts: CalendarAccount[]
  events: CalendarEvent[]
  settings: AppSettings | null
  mascotStats: MascotStats | null

  init: () => Promise<void>
  refresh: () => Promise<void>
  loadSampleWorkspace: () => Promise<void>
  interactMascot: (type: MascotInteractionType) => Promise<void>
  setActiveView: (view: AppView) => void
  setSelectedProjectId: (id: string | null) => void
  setSelectedTaskId: (id: string | null) => void
  setSearchQuery: (q: string) => void
  setPriorityFilter: (p: string) => void
  showToast: (msg: string) => void
  openGuide: (tab?: 'start' | 'mascot' | 'oauth' | 'shortcuts') => void
  closeGuide: () => void

  createProject: (name: string, color?: string) => Promise<void>
  createTask: (input: CreateTaskInput) => Promise<Task>
  updateTask: (input: UpdateTaskInput) => Promise<void>
  moveTask: (taskId: string, targetColumnId: string, targetPosition: number) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  addSubtask: (taskId: string, title: string) => Promise<void>
  toggleSubtask: (subtaskId: string) => Promise<void>
  deleteSubtask: (subtaskId: string) => Promise<void>
  addDependency: (predecessorId: string, successorId: string) => Promise<void>
  deleteDependency: (id: string) => Promise<void>

  createEvent: (input: CreateEventInput) => Promise<void>
  updateEvent: (input: UpdateEventInput) => Promise<void>
  deleteEvent: (id: string) => Promise<void>
  syncCalendars: () => Promise<void>
  toggleAccount: (accountId: string, enabled: boolean) => Promise<void>
  disconnectAccount: (accountId: string) => Promise<void>
  connectOAuth: (provider: 'google' | 'outlook') => Promise<void>

  updateSettings: (
    partial: Partial<
      Omit<AppSettings, 'hasGoogleClientSecret' | 'hasGeminiApiKey' | 'hasOpenAiApiKey'>
    >
  ) => Promise<void>
  setSecret: (
    key: 'googleClientSecret' | 'geminiApiKey' | 'openAiApiKey',
    value: string
  ) => Promise<void>
  clearOAuthError: () => void
}

export const useAppStore = create<AppState>((set, get) => ({
  loaded: false,
  activeView: 'today',
  selectedProjectId: null,
  selectedTaskId: null,
  searchQuery: '',
  priorityFilter: 'all',
  syncing: false,
  lastSyncReport: null,
  oauthError: null,
  toastMessage: null,
  guideOpen: false,
  guideTab: 'start',

  projects: [],
  columns: [],
  tasks: [],
  dependencies: [],
  accounts: [],
  events: [],
  settings: null,
  mascotStats: null,

  init: async () => {
    await get().refresh()
    set({ loaded: true })
  },

  refresh: async () => {
    const snap = await window.api.getWorkspace()
    const currentProj = get().selectedProjectId
    const validProj =
      currentProj && snap.projects.some((p) => p.id === currentProj)
        ? currentProj
        : snap.projects[0]?.id ?? null

    set({
      projects: snap.projects,
      columns: snap.columns,
      tasks: snap.tasks,
      dependencies: snap.dependencies,
      accounts: snap.accounts,
      events: snap.events,
      settings: snap.settings,
      mascotStats: snap.mascotStats,
      selectedProjectId: validProj
    })
  },

  loadSampleWorkspace: async () => {
    await window.api.loadSampleWorkspace()
    await get().refresh()
    get().showToast('Exemplos e calendários Demo carregados!')
  },

  interactMascot: async (type) => {
    const res = await window.api.interactMascot(type)
    set({ mascotStats: res.stats })
    if (res.leveledUp) {
      get().showToast(`🎉 Lumi subiu para o Nível ${res.stats.level}!`)
    }
  },

  setActiveView: (activeView) => set({ activeView }),
  setSelectedProjectId: (selectedProjectId) => set({ selectedProjectId }),
  setSelectedTaskId: (selectedTaskId) => set({ selectedTaskId }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setPriorityFilter: (priorityFilter) => set({ priorityFilter }),
  openGuide: (tab = 'start') => set({ guideOpen: true, guideTab: tab }),
  closeGuide: () => set({ guideOpen: false }),

  showToast: (msg) => {
    set({ toastMessage: msg })
    setTimeout(() => {
      if (get().toastMessage === msg) {
        set({ toastMessage: null })
      }
    }, 3200)
  },

  createProject: async (name, color) => {
    const proj = await window.api.createProject({ name, color })
    await get().refresh()
    set({ selectedProjectId: proj.id })
    get().showToast(`Projeto "${proj.name}" criado!`)
  },

  createTask: async (input) => {
    const task = await window.api.createTask(input)
    await get().refresh()
    return task
  },

  updateTask: async (input) => {
    await window.api.updateTask(input)
    await get().refresh()
  },

  moveTask: async (taskId, targetColumnId, targetPosition) => {
    await window.api.moveTask({ taskId, targetColumnId, targetPosition })
    await get().refresh()
  },

  deleteTask: async (id) => {
    if (get().selectedTaskId === id) set({ selectedTaskId: null })
    await window.api.deleteTask(id)
    await get().refresh()
    get().showToast('Tarefa removida.')
  },

  addSubtask: async (taskId, title) => {
    await window.api.addSubtask({ taskId, title })
    await get().refresh()
  },

  toggleSubtask: async (subtaskId) => {
    await window.api.toggleSubtask(subtaskId)
    await get().refresh()
  },

  deleteSubtask: async (subtaskId) => {
    await window.api.deleteSubtask(subtaskId)
    await get().refresh()
  },

  addDependency: async (predecessorId, successorId) => {
    try {
      await window.api.addDependency({ predecessorId, successorId })
      await get().refresh()
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : 'Erro ao criar dependência.')
    }
  },

  deleteDependency: async (id) => {
    await window.api.deleteDependency(id)
    await get().refresh()
  },

  createEvent: async (input) => {
    await window.api.createEvent(input)
    await get().refresh()
    get().showToast('Evento criado e agendado para sincronização!')
  },

  updateEvent: async (input) => {
    await window.api.updateEvent(input)
    await get().refresh()
  },

  deleteEvent: async (id) => {
    await window.api.deleteEvent(id)
    await get().refresh()
    get().showToast('Evento excluído.')
  },

  syncCalendars: async () => {
    set({ syncing: true })
    try {
      const report = await window.api.syncCalendars()
      await get().refresh()
      set({ lastSyncReport: report })
      if (report.errors.length > 0) {
        get().showToast(`Sincronização com avisos: ${report.errors[0]}`)
      } else {
        get().showToast(
          `Calendários sincronizados (${report.pushed} enviados, ${report.pulled} atualizados).`
        )
      }
    } finally {
      set({ syncing: false })
    }
  },

  toggleAccount: async (accountId, enabled) => {
    await window.api.toggleAccount({ accountId, enabled })
    await get().refresh()
  },

  disconnectAccount: async (accountId) => {
    await window.api.disconnectAccount(accountId)
    await get().refresh()
    get().showToast('Conta desconectada.')
  },

  connectOAuth: async (provider) => {
    set({ syncing: true, oauthError: null })
    try {
      const acc = await window.api.connectOAuth(provider)
      await get().refresh()
      get().showToast(`Conta ${acc.displayName} conectada!`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro na conexão OAuth.'
      set({ oauthError: msg })
      get().showToast(msg)
    } finally {
      set({ syncing: false })
    }
  },

  clearOAuthError: () => set({ oauthError: null }),

  updateSettings: async (partial) => {
    const prev = get().settings
    if (prev) {
      set({ settings: { ...prev, ...partial } })
    }
    const updated = await window.api.updateSettings(partial)
    set({ settings: updated })
  },

  setSecret: async (key, value) => {
    const updated = await window.api.setSecret({ key, value })
    set({ settings: updated })
    get().showToast('Chave salva com criptografia local.')
  }
}))
