import { addMinutes, format, isSameDay, parseISO, startOfDay } from 'date-fns'
import type {
  AppView,
  CalendarEvent,
  MascotExecutedAction,
  Task,
  TaskPriority
} from '@shared/types'
import type { CalendarRepository } from '../db/repositories/calendarRepository'
import type { ProjectRepository } from '../db/repositories/projectRepository'
import type { TaskRepository } from '../db/repositories/taskRepository'

export interface AssistantDependencies {
  projectRepo: ProjectRepository
  taskRepo: TaskRepository
  calendarRepo: CalendarRepository
  onDataChanged: () => void
  onNavigate?: (view: AppView) => void
}

export class AssistantToolExecutor {
  constructor(private deps: AssistantDependencies) {}

  listTasks(filter?: { status?: string; priority?: TaskPriority; onlyTodayOrOverdue?: boolean }): Task[] {
    let tasks = this.deps.taskRepo.listTasks()
    if (filter?.status) {
      tasks = tasks.filter((t) => t.status === filter.status)
    }
    if (filter?.priority) {
      tasks = tasks.filter((t) => t.priority === filter.priority)
    }
    if (filter?.onlyTodayOrOverdue) {
      const todayStr = format(new Date(), 'yyyy-MM-dd')
      tasks = tasks.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate <= todayStr)
    }
    return tasks
  }

  createTask(input: {
    title: string
    priority?: TaskPriority
    startDate?: string | null
    dueDate?: string | null
    description?: string
    tags?: string[]
  }): { task: Task; action: MascotExecutedAction } {
    const projects = this.deps.projectRepo.listProjects()
    const project = projects[0]
    if (!project) {
      throw new Error('Nenhum projeto disponível para criar a tarefa.')
    }
    const columns = this.deps.projectRepo.listColumns(project.id)
    const todoCol = columns.find((c) => c.statusMapping === 'todo') ?? columns[0]
    if (!todoCol) {
      throw new Error('Nenhuma coluna encontrada no projeto.')
    }

    const todayStr = format(new Date(), 'yyyy-MM-dd')
    const task = this.deps.taskRepo.createTask({
      projectId: project.id,
      columnId: todoCol.id,
      title: input.title,
      description: input.description ?? '',
      priority: input.priority ?? 'medium',
      startDate: input.startDate ?? todayStr,
      dueDate: input.dueDate ?? todayStr,
      tags: input.tags ?? []
    })

    this.deps.onDataChanged()
    return {
      task,
      action: {
        type: 'task_created',
        label: `Tarefa criada: ${task.title}`,
        entityId: task.id
      }
    }
  }

  completeTaskByQuery(query: string): { task: Task; action: MascotExecutedAction } | null {
    const target = this.findTaskFuzzy(query, true)
    if (!target) return null
    const updated = this.deps.taskRepo.completeTask(target.id)
    if (!updated) return null
    this.deps.onDataChanged()
    return {
      task: updated,
      action: {
        type: 'task_completed',
        label: `Concluída: ${updated.title}`,
        entityId: updated.id
      }
    }
  }

  rescheduleTaskByQuery(query: string, newDueDate: string): { task: Task; action: MascotExecutedAction } | null {
    const target = this.findTaskFuzzy(query, true)
    if (!target) return null
    const updated = this.deps.taskRepo.updateTask({
      id: target.id,
      dueDate: newDueDate,
      startDate: target.startDate && target.startDate <= newDueDate ? target.startDate : newDueDate
    })
    if (!updated) return null
    this.deps.onDataChanged()
    return {
      task: updated,
      action: {
        type: 'task_updated',
        label: `Reagendada para ${newDueDate}: ${updated.title}`,
        entityId: updated.id
      }
    }
  }

  listEventsForDate(date: Date): CalendarEvent[] {
    return this.deps.calendarRepo
      .listEvents()
      .filter((ev) => {
        try {
          return isSameDay(parseISO(ev.startAt), date)
        } catch {
          return false
        }
      })
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
  }

  listUpcomingEvents(limit = 5): CalendarEvent[] {
    const nowIso = new Date().toISOString()
    return this.deps.calendarRepo
      .listEvents()
      .filter((ev) => ev.endAt >= nowIso)
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
      .slice(0, limit)
  }

  createEvent(input: {
    title: string
    startAt: string
    endAt?: string
    providerHint?: 'google' | 'outlook'
    location?: string
    linkedTaskId?: string | null
  }): { event: CalendarEvent; action: MascotExecutedAction } {
    const accounts = this.deps.calendarRepo.listAccounts().filter((a) => a.enabled)
    let targetAccount = accounts[0]
    if (input.providerHint) {
      const matched = accounts.find(
        (a) =>
          a.provider === input.providerHint ||
          a.displayName.toLowerCase().includes(input.providerHint!) ||
          a.email.toLowerCase().includes(input.providerHint!)
      )
      if (matched) targetAccount = matched
    }
    if (!targetAccount) {
      throw new Error('Nenhuma conta de calendário ativa encontrada.')
    }

    const startDate = new Date(input.startAt)
    const endAt = input.endAt ?? addMinutes(startDate, 60).toISOString()

    const event = this.deps.calendarRepo.createEvent(
      {
        accountId: targetAccount.id,
        title: input.title,
        startAt: startDate.toISOString(),
        endAt,
        location: input.location ?? '',
        linkedTaskId: input.linkedTaskId ?? null
      },
      'pending_push'
    )

    this.deps.onDataChanged()
    return {
      event,
      action: {
        type: 'event_created',
        label: `Evento agendado (${targetAccount.displayName}): ${event.title}`,
        entityId: event.id
      }
    }
  }

  navigate(view: AppView): MascotExecutedAction {
    this.deps.onNavigate?.(view)
    return {
      type: 'navigate',
      label: `Abrindo ${view}`,
      view
    }
  }

  getDailySummary(): {
    todayTasks: Task[]
    overdueTasks: Task[]
    todayEvents: CalendarEvent[]
  } {
    const today = startOfDay(new Date())
    const todayStr = format(today, 'yyyy-MM-dd')
    const allTasks = this.deps.taskRepo.listTasks().filter((t) => t.status !== 'done')

    const overdueTasks = allTasks.filter((t) => t.dueDate && t.dueDate < todayStr)
    const todayTasks = allTasks.filter(
      (t) => t.dueDate === todayStr || (!t.dueDate && t.priority === 'urgent')
    )
    const todayEvents = this.listEventsForDate(today)

    return { todayTasks, overdueTasks, todayEvents }
  }

  private findTaskFuzzy(query: string, onlyOpen: boolean): Task | null {
    const clean = normalizeText(query)
    if (!clean) return null
    const candidates = this.deps.taskRepo
      .listTasks()
      .filter((t) => (!onlyOpen ? true : t.status !== 'done'))

    let best: { task: Task; score: number } | null = null
    for (const t of candidates) {
      const titleNorm = normalizeText(t.title)
      if (titleNorm === clean) return t
      let score = 0
      if (titleNorm.includes(clean)) {
        score = 80 + clean.length / Math.max(titleNorm.length, 1)
      } else {
        const words = clean.split(/\s+/).filter((w) => w.length > 2)
        const hits = words.filter((w) => titleNorm.includes(w)).length
        if (hits > 0) score = (hits / Math.max(words.length, 1)) * 60
      }
      if (score > 20 && (!best || score > best.score)) {
        best = { task: t, score }
      }
    }
    return best?.task ?? null
  }
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}
