export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done'
export type CalendarProviderType = 'google' | 'outlook' | 'demo' | 'local'
export type SyncStatus = 'synced' | 'pending_push' | 'pending_delete'
export type LlmProviderType = 'none' | 'gemini' | 'openai' | 'ollama'
export type AppView = 'today' | 'kanban' | 'gantt' | 'calendar' | 'settings'
export type MascotMood =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'happy'
  | 'alert'
  | 'dragging'
  | 'petted'
  | 'eating'
  | 'playing'
  | 'sleepy'

export type MascotInteractionType = 'pet' | 'feed' | 'play' | 'focus_complete'
export type MascotSkin = 'classic' | 'cat' | 'cyber' | 'sakura' | 'stealth' | 'gold'
export type MascotFace = 'cute' | 'kawaii' | 'pixel' | 'minimal' | 'glasses'
export type MascotPose =
  | 'auto'
  | 'stand'
  | 'wave'
  | 'sit'
  | 'focus'
  | 'think'
  | 'celebrate'
  | 'salute'
  | 'stretch'
  | 'dance'

export interface MascotStats {
  energy: number
  happiness: number
  xp: number
  level: number
  tasksCompletedCount: number
  lastInteractionAt: string
}

export interface Project {
  id: string
  name: string
  color: string
  icon: string
  archived: boolean
  createdAt: string
}

export interface KanbanColumn {
  id: string
  projectId: string
  title: string
  position: number
  wipLimit: number | null
  color: string
  statusMapping: TaskStatus
}

export interface Subtask {
  id: string
  taskId: string
  title: string
  completed: boolean
  position: number
}

export interface Task {
  id: string
  projectId: string
  columnId: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  position: number
  startDate: string | null
  dueDate: string | null
  estimatedMinutes: number | null
  progress: number
  isMilestone: boolean
  tags: string[]
  subtasks: Subtask[]
  createdAt: string
  updatedAt: string
}

export interface TaskDependency {
  id: string
  predecessorId: string
  successorId: string
  type: 'FS'
}

export interface CalendarAccount {
  id: string
  provider: CalendarProviderType
  email: string
  displayName: string
  color: string
  syncToken: string | null
  lastSyncedAt: string | null
  enabled: boolean
  status: 'connected' | 'error' | 'demo'
}

export interface CalendarEvent {
  id: string
  accountId: string
  provider: CalendarProviderType
  externalId: string | null
  title: string
  description: string
  location: string
  meetingUrl: string | null
  startAt: string
  endAt: string
  allDay: boolean
  etag: string | null
  linkedTaskId: string | null
  syncStatus: SyncStatus
  color: string
  updatedAt: string
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  mascotEnabled: boolean
  mascotAlwaysOnTop: boolean
  mascotPosition: { x: number; y: number } | null
  mascotName: string
  mascotSkin: MascotSkin
  mascotFace: MascotFace
  mascotPose: MascotPose
  mascotSleepMinutes: number
  mascotSleepMode: boolean
  reminderMinutesBefore: number
  syncIntervalMinutes: number
  minimizeToTrayOnClose: boolean
  launchOnStartup: boolean
  googleClientId: string
  outlookClientId: string
  llmProvider: LlmProviderType
  llmModel: string
  ollamaBaseUrl: string
  hasGoogleClientSecret: boolean
  hasGeminiApiKey: boolean
  hasOpenAiApiKey: boolean
}

export interface MascotExecutedAction {
  type: 'task_created' | 'task_completed' | 'task_updated' | 'event_created' | 'navigate'
  label: string
  entityId?: string
  view?: AppView
}

export interface MascotChatResponse {
  reply: string
  mood: MascotMood
  actions: MascotExecutedAction[]
}

export interface MascotReminderPayload {
  id: string
  eventId?: string
  taskId?: string
  title: string
  subtitle: string
  startsAt: string
  meetingUrl?: string | null
}

export interface WorkspaceSnapshot {
  projects: Project[]
  columns: KanbanColumn[]
  tasks: Task[]
  dependencies: TaskDependency[]
  accounts: CalendarAccount[]
  events: CalendarEvent[]
  settings: AppSettings
  mascotStats: MascotStats
}

export interface SyncReport {
  syncedAccounts: number
  pushed: number
  pulled: number
  errors: string[]
  timestamp: string
}

export interface CreateTaskInput {
  projectId: string
  columnId: string
  title: string
  description?: string
  status?: TaskStatus
  priority?: TaskPriority
  startDate?: string | null
  dueDate?: string | null
  estimatedMinutes?: number | null
  progress?: number
  isMilestone?: boolean
  tags?: string[]
}

export interface UpdateTaskInput {
  id: string
  projectId?: string
  columnId?: string
  title?: string
  description?: string
  status?: TaskStatus
  priority?: TaskPriority
  position?: number
  startDate?: string | null
  dueDate?: string | null
  estimatedMinutes?: number | null
  progress?: number
  isMilestone?: boolean
  tags?: string[]
}

export interface CreateEventInput {
  accountId: string
  title: string
  description?: string
  location?: string
  meetingUrl?: string | null
  startAt: string
  endAt: string
  allDay?: boolean
  linkedTaskId?: string | null
}

export interface UpdateEventInput {
  id: string
  accountId?: string
  title?: string
  description?: string
  location?: string
  meetingUrl?: string | null
  startAt?: string
  endAt?: string
  allDay?: boolean
  linkedTaskId?: string | null
}
