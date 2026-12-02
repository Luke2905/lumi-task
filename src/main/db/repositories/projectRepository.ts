import crypto from 'node:crypto'
import type { KanbanColumn, Project, TaskStatus } from '@shared/types'
import type { LumiDatabase } from '../database'

interface ProjectRow {
  id: string
  name: string
  color: string
  icon: string
  archived: number
  created_at: string
}

interface ColumnRow {
  id: string
  project_id: string
  title: string
  position: number
  wip_limit: number | null
  color: string
  status_mapping: string
}

export class ProjectRepository {
  constructor(private db: LumiDatabase) {}

  listProjects(): Project[] {
    const rows = this.db.queryAll<ProjectRow>(
      'SELECT * FROM projects WHERE archived = 0 ORDER BY created_at ASC'
    )
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      color: r.color,
      icon: r.icon,
      archived: Boolean(r.archived),
      createdAt: r.created_at
    }))
  }

  listColumns(projectId?: string): KanbanColumn[] {
    const rows = projectId
      ? this.db.queryAll<ColumnRow>(
          'SELECT * FROM columns WHERE project_id = ? ORDER BY position ASC',
          [projectId]
        )
      : this.db.queryAll<ColumnRow>('SELECT * FROM columns ORDER BY project_id, position ASC')

    return rows.map((r) => ({
      id: r.id,
      projectId: r.project_id,
      title: r.title,
      position: r.position,
      wipLimit: r.wip_limit,
      color: r.color,
      statusMapping: r.status_mapping as TaskStatus
    }))
  }

  createProject(input: { name: string; color?: string; icon?: string }): Project {
    const id = `proj-${crypto.randomUUID().slice(0, 8)}`
    const nowIso = new Date().toISOString()
    const color = input.color ?? '#6366f1'
    const icon = input.icon ?? 'folder'

    this.db.transaction(() => {
      this.db.run(
        `INSERT INTO projects (id, name, color, icon, archived, created_at) VALUES (?, ?, ?, ?, 0, ?)`,
        [id, input.name.trim(), color, icon, nowIso]
      )
      const defaults: Array<{ title: string; color: string; status: TaskStatus; wip: number | null }> = [
        { title: 'A Fazer', color: '#64748b', status: 'todo', wip: null },
        { title: 'Em Progresso', color: '#3b82f6', status: 'in_progress', wip: 5 },
        { title: 'Revisão', color: '#f59e0b', status: 'review', wip: 3 },
        { title: 'Concluído', color: '#10b981', status: 'done', wip: null }
      ]
      defaults.forEach((col, idx) => {
        this.db.run(
          `INSERT INTO columns (id, project_id, title, position, wip_limit, color, status_mapping)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`col-${crypto.randomUUID().slice(0, 8)}`, id, col.title, idx, col.wip, col.color, col.status]
        )
      })
    })

    return { id, name: input.name.trim(), color, icon, archived: false, createdAt: nowIso }
  }

  updateProject(input: { id: string; name?: string; color?: string; icon?: string }): void {
    const fields: string[] = []
    const params: unknown[] = []
    if (input.name !== undefined) {
      fields.push('name = ?')
      params.push(input.name.trim())
    }
    if (input.color !== undefined) {
      fields.push('color = ?')
      params.push(input.color)
    }
    if (input.icon !== undefined) {
      fields.push('icon = ?')
      params.push(input.icon)
    }
    if (fields.length === 0) return
    params.push(input.id)
    this.db.run(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`, params)
  }

  deleteProject(id: string): void {
    this.db.run('DELETE FROM projects WHERE id = ?', [id])
  }

  createColumn(input: {
    projectId: string
    title: string
    color?: string
    wipLimit?: number | null
    statusMapping?: TaskStatus
  }): KanbanColumn {
    const maxRow = this.db.queryOne<{ maxPos: number | null }>(
      'SELECT MAX(position) as maxPos FROM columns WHERE project_id = ?',
      [input.projectId]
    )
    const position = (maxRow?.maxPos ?? -1) + 1
    const id = `col-${crypto.randomUUID().slice(0, 8)}`
    const color = input.color ?? '#64748b'
    const wipLimit = input.wipLimit ?? null
    const statusMapping = input.statusMapping ?? 'todo'

    this.db.run(
      `INSERT INTO columns (id, project_id, title, position, wip_limit, color, status_mapping)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, input.projectId, input.title.trim(), position, wipLimit, color, statusMapping]
    )

    return { id, projectId: input.projectId, title: input.title.trim(), position, wipLimit, color, statusMapping }
  }

  updateColumn(input: {
    id: string
    title?: string
    wipLimit?: number | null
    color?: string
    statusMapping?: TaskStatus
  }): void {
    const fields: string[] = []
    const params: unknown[] = []
    if (input.title !== undefined) {
      fields.push('title = ?')
      params.push(input.title.trim())
    }
    if (input.wipLimit !== undefined) {
      fields.push('wip_limit = ?')
      params.push(input.wipLimit)
    }
    if (input.color !== undefined) {
      fields.push('color = ?')
      params.push(input.color)
    }
    if (input.statusMapping !== undefined) {
      fields.push('status_mapping = ?')
      params.push(input.statusMapping)
    }
    if (fields.length === 0) return
    params.push(input.id)
    this.db.run(`UPDATE columns SET ${fields.join(', ')} WHERE id = ?`, params)
  }

  deleteColumn(id: string): void {
    this.db.run('DELETE FROM columns WHERE id = ?', [id])
  }
}
