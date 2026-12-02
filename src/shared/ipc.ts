import { z } from 'zod'

export const IPC_CHANNELS = {
  WORKSPACE_GET: 'workspace:get',
  DATA_CHANGED: 'data:changed',
  NAVIGATE_VIEW: 'app:navigate',
  OPEN_MAIN_WINDOW: 'app:open-main',

  PROJECT_CREATE: 'projects:create',
  PROJECT_UPDATE: 'projects:update',
  PROJECT_DELETE: 'projects:delete',
  COLUMN_CREATE: 'columns:create',
  COLUMN_UPDATE: 'columns:update',
  COLUMN_DELETE: 'columns:delete',

  TASK_CREATE: 'tasks:create',
  TASK_UPDATE: 'tasks:update',
  TASK_MOVE: 'tasks:move',
  TASK_DELETE: 'tasks:delete',
  SUBTASK_ADD: 'subtasks:add',
  SUBTASK_TOGGLE: 'subtasks:toggle',
  SUBTASK_DELETE: 'subtasks:delete',
  DEPENDENCY_ADD: 'dependencies:add',
  DEPENDENCY_DELETE: 'dependencies:delete',

  CALENDAR_CREATE_EVENT: 'calendar:create-event',
  CALENDAR_UPDATE_EVENT: 'calendar:update-event',
  CALENDAR_DELETE_EVENT: 'calendar:delete-event',
  CALENDAR_SYNC_ALL: 'calendar:sync-all',
  CALENDAR_TOGGLE_ACCOUNT: 'calendar:toggle-account',
  CALENDAR_DISCONNECT_ACCOUNT: 'calendar:disconnect-account',
  CALENDAR_CONNECT_OAUTH: 'calendar:connect-oauth',
  CALENDAR_RESET_DEMO: 'calendar:reset-demo',

  SETTINGS_UPDATE: 'settings:update',
  SETTINGS_SET_SECRET: 'settings:set-secret',

  MASCOT_ASK: 'mascot:ask',
  MASCOT_INTERACT: 'mascot:interact',
  MASCOT_SET_IGNORE_MOUSE: 'mascot:set-ignore-mouse',
  MASCOT_SET_EXPANDED: 'mascot:set-expanded',
  MASCOT_MOVE_BY: 'mascot:move-by',
  MASCOT_GET_POSITION: 'mascot:get-position',
  MASCOT_REMINDER: 'mascot:reminder',
  MASCOT_CELEBRATE: 'mascot:celebrate',
  WORKSPACE_LOAD_SAMPLE: 'workspace:load-sample',
  EXTERNAL_OPEN_URL: 'external:open-url'
} as const

export const CreateTaskSchema = z.object({
  projectId: z.string().min(1),
  columnId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).optional(),
  status: z.enum(['todo', 'in_progress', 'review', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  startDate: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  estimatedMinutes: z.number().int().positive().nullable().optional(),
  progress: z.number().int().min(0).max(100).optional(),
  isMilestone: z.boolean().optional(),
  tags: z.array(z.string()).optional()
})

export const UpdateTaskSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1).optional(),
  columnId: z.string().min(1).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(['todo', 'in_progress', 'review', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  position: z.number().optional(),
  startDate: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  estimatedMinutes: z.number().int().positive().nullable().optional(),
  progress: z.number().int().min(0).max(100).optional(),
  isMilestone: z.boolean().optional(),
  tags: z.array(z.string()).optional()
})

export const MoveTaskSchema = z.object({
  taskId: z.string().min(1),
  targetColumnId: z.string().min(1),
  targetPosition: z.number()
})

export const CreateEventSchema = z.object({
  accountId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).optional(),
  location: z.string().max(500).optional(),
  meetingUrl: z.string().nullable().optional(),
  startAt: z.string().min(1),
  endAt: z.string().min(1),
  allDay: z.boolean().optional(),
  linkedTaskId: z.string().nullable().optional()
})

export const UpdateEventSchema = CreateEventSchema.partial().extend({
  id: z.string().min(1)
})

export const MascotAskSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string()
      })
    )
    .optional()
})
