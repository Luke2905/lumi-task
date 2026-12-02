import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns'
import type { Task, TaskDependency } from '@shared/types'

export type GanttZoom = 'day' | 'week' | 'month'

export const ZOOM_DAY_WIDTH: Record<GanttZoom, number> = {
  day: 48,
  week: 26,
  month: 12
}

export interface TimelineRange {
  start: Date
  end: Date
  totalDays: number
}

export function parseDateOnly(dateStr: string | null): Date | null {
  if (!dateStr) return null
  try {
    return startOfDay(parseISO(dateStr.slice(0, 10)))
  } catch {
    return null
  }
}

export function computeTimelineRange(tasks: Task[], now = new Date()): TimelineRange {
  const today = startOfDay(now)
  let minDate = addDays(today, -5)
  let maxDate = addDays(today, 18)

  for (const t of tasks) {
    const s = parseDateOnly(t.startDate)
    const e = parseDateOnly(t.dueDate)
    if (s && s < minDate) minDate = addDays(s, -3)
    if (e && e > maxDate) maxDate = addDays(e, 5)
    if (s && !e && s > maxDate) maxDate = addDays(s, 5)
    if (e && !s && e < minDate) minDate = addDays(e, -3)
  }

  const totalDays = Math.max(14, differenceInCalendarDays(maxDate, minDate) + 1)
  return { start: minDate, end: maxDate, totalDays }
}

export interface BarGeometry {
  leftPx: number
  widthPx: number
  startDate: Date
  endDate: Date
}

export function getTaskBarGeometry(
  task: Task,
  rangeStart: Date,
  dayWidth: number
): BarGeometry | null {
  const rawStart = parseDateOnly(task.startDate)
  const rawEnd = parseDateOnly(task.dueDate)
  if (!rawStart && !rawEnd) return null

  const startDate = rawStart ?? rawEnd!
  const endDate = rawEnd && rawEnd >= startDate ? rawEnd : startDate

  const offsetDays = differenceInCalendarDays(startDate, rangeStart)
  const durationDays = Math.max(1, differenceInCalendarDays(endDate, startDate) + 1)

  return {
    leftPx: offsetDays * dayWidth,
    widthPx: task.isMilestone ? Math.max(24, dayWidth) : durationDays * dayWidth,
    startDate,
    endDate
  }
}

export function shiftTaskDatesByDays(
  startDateStr: string | null,
  dueDateStr: string | null,
  deltaDays: number,
  mode: 'move' | 'resize-start' | 'resize-end'
): { startDate: string; dueDate: string } {
  const baseStart = parseDateOnly(startDateStr) ?? parseDateOnly(dueDateStr) ?? startOfDay(new Date())
  const baseEnd = parseDateOnly(dueDateStr) ?? baseStart

  let nextStart = baseStart
  let nextEnd = baseEnd

  if (mode === 'move') {
    nextStart = addDays(baseStart, deltaDays)
    nextEnd = addDays(baseEnd, deltaDays)
  } else if (mode === 'resize-start') {
    const candidate = addDays(baseStart, deltaDays)
    nextStart = candidate <= baseEnd ? candidate : baseEnd
  } else if (mode === 'resize-end') {
    const candidate = addDays(baseEnd, deltaDays)
    nextEnd = candidate >= baseStart ? candidate : baseStart
  }

  return {
    startDate: format(nextStart, 'yyyy-MM-dd'),
    dueDate: format(nextEnd, 'yyyy-MM-dd')
  }
}

export function isDependencyViolated(
  dep: TaskDependency,
  tasksById: Map<string, Task>
): boolean {
  const pred = tasksById.get(dep.predecessorId)
  const succ = tasksById.get(dep.successorId)
  if (!pred || !succ) return false

  const predEnd = parseDateOnly(pred.dueDate ?? pred.startDate)
  const succStart = parseDateOnly(succ.startDate ?? succ.dueDate)
  if (!predEnd || !succStart) return false

  return succStart < predEnd
}
