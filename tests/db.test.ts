import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LumiDatabase } from '../src/main/db/database'
import { ProjectRepository } from '../src/main/db/repositories/projectRepository'
import { SettingsRepository } from '../src/main/db/repositories/settingsRepository'
import { TaskRepository } from '../src/main/db/repositories/taskRepository'

describe('SQLite Database & Repositories', () => {
  it('initializes clean workspace without clutter tasks and supports Tamagotchi stats & leveling', async () => {
    const db = await LumiDatabase.open(null, true)
    const taskRepo = new TaskRepository(db)
    const settingsRepo = new SettingsRepository(db)

    expect(taskRepo.listTasks()).toHaveLength(0)

    const initial = settingsRepo.getMascotStats()
    expect(initial.level).toBe(1)

    settingsRepo.interactWithMascot('feed')
    settingsRepo.interactWithMascot('pet')
    for (let i = 0; i < 4; i++) {
      settingsRepo.interactWithMascot('task_done')
    }
    const after = settingsRepo.getMascotStats()
    expect(after.level).toBeGreaterThanOrEqual(2)
    expect(after.tasksCompletedCount).toBe(4)

    const updatedSettings = settingsRepo.updateSettings({
      mascotSkin: 'cat',
      mascotFace: 'kawaii',
      mascotSleepMinutes: 5,
      mascotSleepMode: true,
      mascotPose: 'dance',
      launchOnStartup: true
    })
    expect(updatedSettings.mascotSkin).toBe('cat')
    expect(updatedSettings.mascotFace).toBe('kawaii')
    expect(updatedSettings.mascotSleepMinutes).toBe(5)
    expect(updatedSettings.mascotSleepMode).toBe(true)
    expect(updatedSettings.launchOnStartup).toBe(true)
    expect(updatedSettings.mascotPose).toBe('dance')
    expect(settingsRepo.getSettings().mascotPose).toBe('dance')

    db.close()
  })
  it('creates schema, seeds initial project, supports task/subtask/dependency CRUD and persists to disk', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumitask-db-'))
    const dbPath = path.join(tmpDir, 'test.sqlite')

    const db = await LumiDatabase.open(dbPath, true)
    const projectRepo = new ProjectRepository(db)
    const taskRepo = new TaskRepository(db)

    const projects = projectRepo.listProjects()
    expect(projects.length).toBeGreaterThanOrEqual(1)

    const project = projectRepo.createProject({ name: 'Sprint Teste', color: '#10b981' })
    const cols = projectRepo.listColumns(project.id)
    expect(cols).toHaveLength(4)

    const t1 = taskRepo.createTask({
      projectId: project.id,
      columnId: cols[0].id,
      title: 'Tarefa Base',
      priority: 'high',
      startDate: '2026-12-02',
      dueDate: '2026-12-04'
    })
    const t2 = taskRepo.createTask({
      projectId: project.id,
      columnId: cols[0].id,
      title: 'Tarefa Dependente',
      startDate: '2026-12-05',
      dueDate: '2026-12-06'
    })

    const sub = taskRepo.addSubtask(t1.id, 'Subtarefa 1')
    expect(sub.completed).toBe(false)
    taskRepo.toggleSubtask(sub.id)
    const reloadedT1 = taskRepo.getTaskById(t1.id)
    expect(reloadedT1?.subtasks[0].completed).toBe(true)

    const dep = taskRepo.addDependency(t1.id, t2.id)
    expect(dep?.predecessorId).toBe(t1.id)

    // Cycle protection
    expect(() => taskRepo.addDependency(t2.id, t1.id)).toThrow(/ciclo/)

    // Move task to Done column updates status & progress
    const doneCol = cols.find((c) => c.statusMapping === 'done')!
    const moved = taskRepo.moveTask(t1.id, doneCol.id, 500)
    expect(moved?.status).toBe('done')
    expect(moved?.progress).toBe(100)

    const settingsRepo = new SettingsRepository(db)
    settingsRepo.updateSettings({
      mascotName: 'Lumi do estúdio',
      mascotSkin: 'cat',
      mascotFace: 'kawaii',
      mascotPose: 'sit'
    })
    settingsRepo.updateSettings({ mascotFace: 'glasses' })
    db.close()

    // Reopen persisted file
    const reopened = await LumiDatabase.open(dbPath, false)
    const reopenedTasks = new TaskRepository(reopened).listTasks(project.id)
    expect(reopenedTasks.some((t) => t.id === t1.id && t.status === 'done')).toBe(true)
    expect(new SettingsRepository(reopened).getSettings()).toMatchObject({
      mascotName: 'Lumi do estúdio',
      mascotSkin: 'cat',
      mascotFace: 'glasses',
      mascotPose: 'sit'
    })
    reopened.close()

    fs.rmSync(tmpDir, { recursive: true, force: true })
  })
})
