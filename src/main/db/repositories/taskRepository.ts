import crypto from 'node:crypto'
import type {
  CreateTaskInput,
  Subtask,
  Task,
  TaskDependency,
  TaskPriority,
  TaskStatus,
  UpdateTaskInput
} from '@shared/types'
import type { LumiDatabase } from '../database'

interface TaskRow {
  id: string
  project_id: string
  column_id: string
  title: string
  description: string
  status: string
  priority: string
  position: number
  start_date: string | null
  due_date: string | null
  estimated_minutes: number | null
  progress: number
  is_milestone: number
  tags_json: string
  created_at: string
  updated_at: string
}

interface SubtaskRow {
  id: string
  task_id: string
  title: string
  completed: number
  position: number
}

interface DependencyRow {
  id: string
  predecessor_id: string
  successor_id: string
  type: string
}

export class TaskRepository {
  constructor(private db: LumiDatabase) {}

  listTasks(projectId?: string): Task[] {
    const rows = projectId
      ? this.db.queryAll<TaskRow>(
          'SELECT * FROM tasks WHERE project_id = ? ORDER BY position ASC, created_at ASC',
          [projectId]
        )
      : this.db.queryAll<TaskRow>('SELECT * FROM tasks ORDER BY position ASC, created_at ASC')

    const subtaskRows = this.db.queryAll<SubtaskRow>(
      'SELECT * FROM subtasks ORDER BY position ASC'
    )
    const subtasksByTask = new Map<string, Subtask[]>()
    for (const s of subtaskRows) {
      const list = subtasksByTask.get(s.task_id) ?? []
      list.push({
        id: s.id,
        taskId: s.task_id,
        title: s.title,
        completed: Boolean(s.completed),
        position: s.position
      })
      subtasksByTask.set(s.task_id, list)
    }

    return rows.map((r) => this.mapTaskRow(r, subtasksByTask.get(r.id) ?? []))
  }

  getTaskById(id: string): Task | null {
    const row = this.db.queryOne<TaskRow>('SELECT * FROM tasks WHERE id = ?', [id])
    if (!row) return null
    const subtasks = this.db
      .queryAll<SubtaskRow>('SELECT * FROM subtasks WHERE task_id = ? ORDER BY position ASC', [id])
      .map((s) => ({
        id: s.id,
        taskId: s.task_id,
        title: s.title,
        completed: Boolean(s.completed),
        position: s.position
      }))
    return this.mapTaskRow(row, subtasks)
  }

  createTask(input: CreateTaskInput): Task {
    const id = `task-${crypto.randomUUID().slice(0, 8)}`
    const nowIso = new Date().toISOString()

    const col = this.db.queryOne<{ status_mapping: string }>(
      'SELECT status_mapping FROM columns WHERE id = ?',
      [input.columnId]
    )
    const status = input.status ?? ((col?.status_mapping as TaskStatus) || 'todo')
    const maxPos = this.db.queryOne<{ maxPos: number | null }>(
      'SELECT MAX(position) as maxPos FROM tasks WHERE column_id = ?',
      [input.columnId]
    )
    const position = (maxPos?.maxPos ?? 0) + 1000
    const progress = input.progress ?? (status === 'done' ? 100 : 0)

    this.db.run(
      `INSERT INTO tasks (
        id, project_id, column_id, title, description, status, priority, position,
        start_date, due_date, estimated_minutes, progress, is_milestone, tags_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.projectId,
        input.columnId,
        input.title.trim(),
        input.description ?? '',
        status,
        input.priority ?? 'medium',
        position,
        input.startDate ?? null,
        input.dueDate ?? null,
        input.estimatedMinutes ?? null,
        progress,
        input.isMilestone ? 1 : 0,
        JSON.stringify(input.tags ?? []),
        nowIso,
        nowIso
      ]
    )

    return this.getTaskById(id)!
  }

  updateTask(input: UpdateTaskInput): Task | null {
    const existing = this.getTaskById(input.id)
    if (!existing) return null

    const nowIso = new Date().toISOString()
    const fields: string[] = ['updated_at = ?']
    const params: unknown[] = [nowIso]

    let nextStatus = input.status
    if (input.columnId && input.columnId !== existing.columnId && !input.status) {
      const col = this.db.queryOne<{ status_mapping: string }>(
        'SELECT status_mapping FROM columns WHERE id = ?',
        [input.columnId]
      )
      if (col) nextStatus = col.status_mapping as TaskStatus
    }

    let nextProgress = input.progress
    if (nextStatus === 'done' && nextProgress === undefined) {
      nextProgress = 100
    } else if (nextStatus && nextStatus !== 'done' && existing.status === 'done' && nextProgress === undefined) {
      nextProgress = Math.min(existing.progress, 90)
    }

    const pushField = (colName: string, val: unknown): void => {
      if (val !== undefined) {
        fields.push(`${colName} = ?`)
        params.push(val)
      }
    }

    pushField('project_id', input.projectId)
    pushField('column_id', input.columnId)
    pushField('title', input.title !== undefined ? input.title.trim() : undefined)
    pushField('description', input.description)
    pushField('status', nextStatus)
    pushField('priority', input.priority)
    pushField('position', input.position)
    pushField('start_date', input.startDate)
    pushField('due_date', input.dueDate)
    pushField('estimated_minutes', input.estimatedMinutes)
    pushField('progress', nextProgress)
    pushField('is_milestone', input.isMilestone !== undefined ? (input.isMilestone ? 1 : 0) : undefined)
    pushField('tags_json', input.tags !== undefined ? JSON.stringify(input.tags) : undefined)

    params.push(input.id)
    this.db.run(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`, params)
    return this.getTaskById(input.id)
  }

  moveTask(taskId: string, targetColumnId: string, targetPosition: number): Task | null {
    const col = this.db.queryOne<{ status_mapping: string; project_id: string }>(
      'SELECT status_mapping, project_id FROM columns WHERE id = ?',
      [targetColumnId]
    )
    if (!col) return null
    const nextStatus = col.status_mapping as TaskStatus
    const existing = this.getTaskById(taskId)
    if (!existing) return null

    let nextProgress = existing.progress
    if (nextStatus === 'done') nextProgress = 100
    else if (existing.status === 'done' && nextProgress === 100) nextProgress = 80

    this.db.run(
      `UPDATE tasks
       SET column_id = ?, project_id = ?, position = ?, status = ?, progress = ?, updated_at = ?
       WHERE id = ?`,
      [targetColumnId, col.project_id, targetPosition, nextStatus, nextProgress, new Date().toISOString(), taskId]
    )
    return this.getTaskById(taskId)
  }

  completeTask(taskId: string): Task | null {
    const existing = this.getTaskById(taskId)
    if (!existing) return null
    const doneCol = this.db.queryOne<{ id: string }>(
      `SELECT id FROM columns WHERE project_id = ? AND status_mapping = 'done' ORDER BY position DESC LIMIT 1`,
      [existing.projectId]
    )
    return this.updateTask({
      id: taskId,
      columnId: doneCol?.id ?? existing.columnId,
      status: 'done',
      progress: 100
    })
  }

  deleteTask(id: string): void {
    this.db.run('DELETE FROM tasks WHERE id = ?', [id])
  }

  addSubtask(taskId: string, title: string): Subtask {
    const id = `sub-${crypto.randomUUID().slice(0, 8)}`
    const maxRow = this.db.queryOne<{ maxPos: number | null }>(
      'SELECT MAX(position) as maxPos FROM subtasks WHERE task_id = ?',
      [taskId]
    )
    const position = (maxRow?.maxPos ?? -1) + 1
    this.db.run(
      'INSERT INTO subtasks (id, task_id, title, completed, position) VALUES (?, ?, ?, 0, ?)',
      [id, taskId, title.trim(), position]
    )
    return { id, taskId, title: title.trim(), completed: false, position }
  }

  toggleSubtask(subtaskId: string): void {
    this.db.run(
      'UPDATE subtasks SET completed = CASE WHEN completed = 1 THEN 0 ELSE 1 END WHERE id = ?',
      [subtaskId]
    )
  }

  deleteSubtask(subtaskId: string): void {
    this.db.run('DELETE FROM subtasks WHERE id = ?', [subtaskId])
  }

  listDependencies(): TaskDependency[] {
    const rows = this.db.queryAll<DependencyRow>('SELECT * FROM task_dependencies')
    return rows.map((r) => ({
      id: r.id,
      predecessorId: r.predecessor_id,
      successorId: r.successor_id,
      type: 'FS'
    }))
  }

  addDependency(predecessorId: string, successorId: string): TaskDependency | null {
    if (predecessorId === successorId) return null
    if (this.createsCycle(predecessorId, successorId)) {
      throw new Error('Dependência inválida: geraria ciclo no cronograma.')
    }
    const existing = this.db.queryOne<DependencyRow>(
      'SELECT * FROM task_dependencies WHERE predecessor_id = ? AND successor_id = ?',
      [predecessorId, successorId]
    )
    if (existing) {
      return {
        id: existing.id,
        predecessorId: existing.predecessor_id,
        successorId: existing.successor_id,
        type: 'FS'
      }
    }
    const id = `dep-${crypto.randomUUID().slice(0, 8)}`
    this.db.run(
      `INSERT INTO task_dependencies (id, predecessor_id, successor_id, type) VALUES (?, ?, ?, 'FS')`,
      [id, predecessorId, successorId]
    )
    return { id, predecessorId, successorId, type: 'FS' }
  }

  deleteDependency(id: string): void {
    this.db.run('DELETE FROM task_dependencies WHERE id = ?', [id])
  }

  private createsCycle(predecessorId: string, successorId: string): boolean {
    const deps = this.listDependencies()
    const adj = new Map<string, string[]>()
    for (const d of deps) {
      const list = adj.get(d.predecessorId) ?? []
      list.push(d.successorId)
      adj.set(d.predecessorId, list)
    }
    // Check if predecessorId is reachable starting from successorId
    const visited = new Set<string>()
    const stack = [successorId]
    while (stack.length > 0) {
      const curr = stack.pop()!
      if (curr === predecessorId) return true
      if (visited.has(curr)) continue
      visited.add(curr)
      for (const next of adj.get(curr) ?? []) {
        stack.push(next)
      }
    }
    return false
  }

  private mapTaskRow(r: TaskRow, subtasks: Subtask[]): Task {
    let tags: string[] = []
    try {
      tags = JSON.parse(r.tags_json)
      if (!Array.isArray(tags)) tags = []
    } catch {
      tags = []
    }
    return {
      id: r.id,
      projectId: r.project_id,
      columnId: r.column_id,
      title: r.title,
      description: r.description,
      status: r.status as TaskStatus,
      priority: r.priority as TaskPriority,
      position: r.position,
      startDate: r.start_date,
      dueDate: r.due_date,
      estimatedMinutes: r.estimated_minutes,
      progress: r.progress,
      isMilestone: Boolean(r.is_milestone),
      tags,
      subtasks,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }
  }
}
