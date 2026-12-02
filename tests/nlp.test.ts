import { describe, expect, it } from 'vitest'
import { AssistantToolExecutor } from '../src/main/assistant/assistantTools'
import { extractPriority, parsePtBrDateTime, runLocalNlp } from '../src/main/assistant/localNlp'
import { LumiDatabase } from '../src/main/db/database'
import { CalendarRepository } from '../src/main/db/repositories/calendarRepository'
import { ProjectRepository } from '../src/main/db/repositories/projectRepository'
import { TaskRepository } from '../src/main/db/repositories/taskRepository'

describe('Mascot Local PT-BR NLP Assistant', () => {
  it('parses PT-BR relative dates, times and priorities', () => {
    const fixedNow = new Date('2026-12-02T10:00:00')
    const parsed = parsePtBrDateTime('amanhã às 15h30', fixedNow)
    expect(parsed.dateStr).toBe('2026-12-03')
    expect(parsed.hasTime).toBe(true)
    expect(parsed.hour).toBe(15)
    expect(parsed.minute).toBe(30)

    expect(extractPriority('com prioridade alta')).toBe('high')
    expect(extractPriority('tarefa urgente')).toBe('urgent')
  })

  it('creates tasks, schedules events, lists summary and completes tasks via natural commands', async () => {
    const db = await LumiDatabase.open(null, true)
    const projectRepo = new ProjectRepository(db)
    const taskRepo = new TaskRepository(db)
    const calendarRepo = new CalendarRepository(db)
    let notifications = 0

    const tools = new AssistantToolExecutor({
      projectRepo,
      taskRepo,
      calendarRepo,
      onDataChanged: () => {
        notifications++
      }
    })

    const createRes = runLocalNlp(
      'criar tarefa enviar relatório financeiro amanhã prioridade alta #financas',
      tools,
      new Date('2026-12-02T10:00:00')
    )
    expect(createRes.mood).toBe('happy')
    expect(createRes.actions[0]?.type).toBe('task_created')
    expect(taskRepo.listTasks().some((t) => t.title.includes('enviar relatório financeiro') && t.priority === 'high')).toBe(
      true
    )

    const eventRes = runLocalNlp(
      'agendar reunião de alinhamento amanhã às 14h no Outlook',
      tools,
      new Date('2026-12-02T10:00:00')
    )
    expect(eventRes.actions[0]?.type).toBe('event_created')
    expect(calendarRepo.listEvents().some((e) => e.title.includes('alinhamento'))).toBe(true)

    const completeRes = runLocalNlp('concluir tarefa relatório financeiro', tools)
    expect(completeRes.actions[0]?.type).toBe('task_completed')
    const completedTask = taskRepo
      .listTasks()
      .find((t) => t.title.includes('enviar relatório financeiro'))
    expect(completedTask?.status).toBe('done')

    const summaryRes = runLocalNlp('o que tenho hoje?', tools)
    expect(summaryRes.reply).toContain('Agenda de Hoje')
    expect(notifications).toBeGreaterThanOrEqual(3)

    // Imperative PT-BR: "Lumi, Crie na minha agenda a tarefa N2 Gestão financeira para as 19h"
    const combinedRes = runLocalNlp(
      'Lumi, Crie na minha agenda a tarefa N2 Gestão financeira para as 19h',
      tools,
      new Date('2026-12-02T17:00:00')
    )
    expect(combinedRes.mood).toBe('happy')
    expect(combinedRes.actions.some((a) => a.type === 'task_created')).toBe(true)
    expect(combinedRes.actions.some((a) => a.type === 'event_created')).toBe(true)
    const createdTask = taskRepo.listTasks().find((t) => t.title === 'N2 Gestão financeira')
    expect(createdTask).toBeDefined()
    const createdEv = calendarRepo
      .listEvents()
      .find((e) => e.title === 'N2 Gestão financeira' && e.linkedTaskId === createdTask?.id)
    expect(createdEv).toBeDefined()

    db.close()
  })
})
