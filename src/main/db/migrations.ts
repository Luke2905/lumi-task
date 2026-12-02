import { addDays, format, setHours, setMinutes, startOfDay } from 'date-fns'
import type { LumiDatabase } from './database'

const LATEST_VERSION = 1

export function applyMigrations(db: LumiDatabase): boolean {
  const versionRow = db.queryOne<{ user_version: number }>('PRAGMA user_version')
  const currentVersion = versionRow?.user_version ?? 0

  if (currentVersion >= LATEST_VERSION) {
    return false
  }

  if (currentVersion < 1) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#6366f1',
        icon TEXT NOT NULL DEFAULT 'rocket',
        archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS columns (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        title TEXT NOT NULL,
        position INTEGER NOT NULL,
        wip_limit INTEGER,
        color TEXT NOT NULL DEFAULT '#64748b',
        status_mapping TEXT NOT NULL DEFAULT 'todo',
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        column_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'todo',
        priority TEXT NOT NULL DEFAULT 'medium',
        position REAL NOT NULL DEFAULT 0,
        start_date TEXT,
        due_date TEXT,
        estimated_minutes INTEGER,
        progress INTEGER NOT NULL DEFAULT 0,
        is_milestone INTEGER NOT NULL DEFAULT 0,
        tags_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (column_id) REFERENCES columns(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS subtasks (
        id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        title TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        position INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS task_dependencies (
        id TEXT PRIMARY KEY,
        predecessor_id TEXT NOT NULL,
        successor_id TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'FS',
        UNIQUE(predecessor_id, successor_id),
        FOREIGN KEY (predecessor_id) REFERENCES tasks(id) ON DELETE CASCADE,
        FOREIGN KEY (successor_id) REFERENCES tasks(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS calendar_accounts (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        email TEXT NOT NULL,
        display_name TEXT NOT NULL,
        color TEXT NOT NULL,
        encrypted_tokens TEXT,
        sync_token TEXT,
        last_synced_at TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'connected'
      );

      CREATE TABLE IF NOT EXISTS calendar_events (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        external_id TEXT,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        location TEXT NOT NULL DEFAULT '',
        meeting_url TEXT,
        start_at TEXT NOT NULL,
        end_at TEXT NOT NULL,
        all_day INTEGER NOT NULL DEFAULT 0,
        etag TEXT,
        linked_task_id TEXT,
        sync_status TEXT NOT NULL DEFAULT 'synced',
        updated_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES calendar_accounts(id) ON DELETE CASCADE,
        FOREIGN KEY (linked_task_id) REFERENCES tasks(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
      CREATE INDEX IF NOT EXISTS idx_tasks_column ON tasks(column_id);
      CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date);
      CREATE INDEX IF NOT EXISTS idx_events_start ON calendar_events(start_at);
      CREATE INDEX IF NOT EXISTS idx_events_account ON calendar_events(account_id);
    `)
    db.run(`PRAGMA user_version = 1`)
  }

  return true
}

/**
 * Inicialização limpa: cria apenas 1 workspace, 4 colunas Kanban e 1 agenda local,
 * sem tarefas fictícias ou eventos falsos preenchendo a tela.
 */
export function seedInitialData(db: LumiDatabase): void {
  const nowIso = new Date().toISOString()

  db.transaction(() => {
    const projectId = 'proj-workspace'
    db.run(
      `INSERT INTO projects (id, name, color, icon, archived, created_at)
       VALUES (?, ?, ?, ?, 0, ?)`,
      [projectId, 'Meu Workspace', '#6366f1', 'rocket', nowIso]
    )

    const columns = [
      { id: 'col-todo', title: 'A Fazer', position: 0, wip: null, color: '#64748b', status: 'todo' },
      { id: 'col-doing', title: 'Em Progresso', position: 1, wip: 5, color: '#3b82f6', status: 'in_progress' },
      { id: 'col-review', title: 'Revisão', position: 2, wip: 3, color: '#f59e0b', status: 'review' },
      { id: 'col-done', title: 'Concluído', position: 3, wip: null, color: '#10b981', status: 'done' }
    ]

    for (const col of columns) {
      db.run(
        `INSERT INTO columns (id, project_id, title, position, wip_limit, color, status_mapping)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [col.id, projectId, col.title, col.position, col.wip, col.color, col.status]
      )
    }

    db.run(
      `INSERT INTO calendar_accounts (id, provider, email, display_name, color, encrypted_tokens, sync_token, last_synced_at, enabled, status)
       VALUES ('acc-local', 'local', 'agenda@local', 'Minha Agenda Local', '#6366f1', NULL, NULL, ?, 1, 'connected')`,
      [nowIso]
    )
  })
}

function isoDate(d: Date): string {
  return format(d, 'yyyy-MM-dd')
}

function isoDateTime(base: Date, hour: number, minute: number): string {
  return setMinutes(setHours(startOfDay(base), hour), minute).toISOString()
}

/**
 * Opcional: carrega um conjunto de exemplos (tarefas + contas demo) apenas se o usuário pedir.
 */
export function seedSampleWorkspace(db: LumiDatabase): void {
  const now = new Date()
  const nowIso = now.toISOString()

  db.transaction(() => {
    const existingProj = db.queryOne<{ id: string }>('SELECT id FROM projects ORDER BY created_at ASC LIMIT 1')
    const projectId = existingProj?.id ?? 'proj-workspace'
    const cols = db.queryAll<{ id: string; status_mapping: string }>(
      'SELECT id, status_mapping FROM columns WHERE project_id = ? ORDER BY position ASC',
      [projectId]
    )
    const todoCol = cols.find((c) => c.status_mapping === 'todo')?.id ?? cols[0]?.id
    const doingCol = cols.find((c) => c.status_mapping === 'in_progress')?.id ?? todoCol
    const doneCol = cols.find((c) => c.status_mapping === 'done')?.id ?? todoCol

    if (todoCol && doingCol && doneCol) {
      const samples = [
        {
          id: `task-sample-${Date.now()}-1`,
          col: doingCol,
          title: 'Organizar prioridades da semana',
          desc: 'Revisar prazos no Gantt e bloquear foco no Calendário.',
          status: 'in_progress',
          priority: 'high',
          pos: 1000,
          start: isoDate(now),
          due: isoDate(addDays(now, 1)),
          progress: 50,
          milestone: 0
        },
        {
          id: `task-sample-${Date.now()}-2`,
          col: todoCol,
          title: 'Marco: Entrega da etapa 1',
          desc: 'Ponto de checagem no cronograma.',
          status: 'todo',
          priority: 'medium',
          pos: 2000,
          start: isoDate(addDays(now, 3)),
          due: isoDate(addDays(now, 3)),
          progress: 0,
          milestone: 1
        }
      ]

      for (const s of samples) {
        db.run(
          `INSERT INTO tasks (
            id, project_id, column_id, title, description, status, priority, position,
            start_date, due_date, estimated_minutes, progress, is_milestone, tags_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 60, ?, ?, '["exemplo"]', ?, ?)`,
          [
            s.id,
            projectId,
            s.col,
            s.title,
            s.desc,
            s.status,
            s.priority,
            s.pos,
            s.start,
            s.due,
            s.progress,
            s.milestone,
            nowIso,
            nowIso
          ]
        )
      }

      db.run(
        `INSERT OR IGNORE INTO task_dependencies (id, predecessor_id, successor_id, type) VALUES (?, ?, ?, 'FS')`,
        [`dep-sample-${Date.now()}`, samples[0].id, samples[1].id]
      )
    }

    db.run(
      `INSERT OR IGNORE INTO calendar_accounts (id, provider, email, display_name, color, encrypted_tokens, sync_token, last_synced_at, enabled, status)
       VALUES
       ('acc-demo-google', 'demo', 'demo@gmail.com', 'Google Calendar (Demo)', '#4285F4', NULL, 'demo-v1', ?, 1, 'demo'),
       ('acc-demo-outlook', 'demo', 'demo@outlook.com', 'Outlook Calendar (Demo)', '#0078D4', NULL, 'demo-v1', ?, 1, 'demo')`,
      [nowIso, nowIso]
    )

    db.run(
      `INSERT OR IGNORE INTO calendar_events (
        id, account_id, external_id, title, description, location, meeting_url,
        start_at, end_at, all_day, etag, linked_task_id, sync_status, updated_at
      ) VALUES (?, 'acc-demo-google', 'g-demo-sample', 'Reunião de Exemplo', 'Evento demonstrativo', 'Google Meet', 'https://meet.google.com', ?, ?, 0, 'demo-1', NULL, 'synced', ?)`,
      [`evt-sample-${Date.now()}`, isoDateTime(now, 15, 0), isoDateTime(now, 16, 0), nowIso]
    )
  })
}
