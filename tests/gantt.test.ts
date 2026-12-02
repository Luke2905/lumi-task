import { describe, expect, it } from 'vitest'
import type { Task, TaskDependency } from '@shared/types'
import {
  ZOOM_DAY_WIDTH,
  computeTimelineRange,
  getTaskBarGeometry,
  isDependencyViolated,
  shiftTaskDatesByDays
} from '../src/renderer/src/utils/ganttMath'

function makeTask(partial: Partial<Task> & { id: string }): Task {
  return {
    projectId: 'p1',
    columnId: 'c1',
    title: 'T',
    description: '',
    status: 'todo',
    priority: 'medium',
    position: 0,
    startDate: '2026-12-01',
    dueDate: '2026-12-03',
    estimatedMinutes: null,
    progress: 0,
    isMilestone: false,
    tags: [],
    subtasks: [],
    createdAt: '',
    updatedAt: '',
    ...partial
  }
}

describe('Gantt Math Helpers', () => {
  it('computes bar geometry and shifts dates accurately on move and resize', () => {
    const t = makeTask({ id: 't1', startDate: '2026-12-02', dueDate: '2026-12-04' })
    const range = computeTimelineRange([t], new Date('2026-12-02T12:00:00'))
    const geom = getTaskBarGeometry(t, range.start, ZOOM_DAY_WIDTH.day)
    expect(geom).not.toBeNull()
    expect(geom!.widthPx).toBe(3 * ZOOM_DAY_WIDTH.day)

    const moved = shiftTaskDatesByDays(t.startDate, t.dueDate, 2, 'move')
    expect(moved).toEqual({ startDate: '2026-12-04', dueDate: '2026-12-06' })

    const resizedEnd = shiftTaskDatesByDays(t.startDate, t.dueDate, 3, 'resize-end')
    expect(resizedEnd).toEqual({ startDate: '2026-12-02', dueDate: '2026-12-07' })

    const clampedStart = shiftTaskDatesByDays(t.startDate, t.dueDate, 10, 'resize-start')
    expect(clampedStart).toEqual({ startDate: '2026-12-04', dueDate: '2026-12-04' })
  })

  it('detects dependency violations when successor starts before predecessor finishes', () => {
    const pred = makeTask({ id: 'a', startDate: '2026-12-01', dueDate: '2026-12-05' })
    const succBad = makeTask({ id: 'b', startDate: '2026-12-03', dueDate: '2026-12-07' })
    const succOk = makeTask({ id: 'c', startDate: '2026-12-05', dueDate: '2026-12-08' })
    const map = new Map([pred, succBad, succOk].map((t) => [t.id, t]))

    const depBad: TaskDependency = { id: 'd1', predecessorId: 'a', successorId: 'b', type: 'FS' }
    const depOk: TaskDependency = { id: 'd2', predecessorId: 'a', successorId: 'c', type: 'FS' }

    expect(isDependencyViolated(depBad, map)).toBe(true)
    expect(isDependencyViolated(depOk, map)).toBe(false)
  })
})
