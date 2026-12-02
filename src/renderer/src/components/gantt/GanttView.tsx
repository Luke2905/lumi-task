import { useMemo, useRef, useState } from 'react'
import { addDays, differenceInCalendarDays, format, isWeekend, startOfDay } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { CalendarPlus, Diamond, Link2, Sparkles, X } from 'lucide-react'
import type { Task } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import {
  ZOOM_DAY_WIDTH,
  computeTimelineRange,
  getTaskBarGeometry,
  isDependencyViolated,
  shiftTaskDatesByDays,
  type GanttZoom
} from '../../utils/ganttMath'
import { PRIORITY_META, STATUS_META } from '../../utils/taskUi'

const ROW_HEIGHT = 46

interface DragState {
  taskId: string
  mode: 'move' | 'resize-start' | 'resize-end'
  startX: number
  deltaDays: number
  origStart: string | null
  origDue: string | null
}

export function GanttView() {
  const {
    tasks,
    dependencies,
    selectedProjectId,
    setSelectedTaskId,
    updateTask,
    addDependency,
    deleteDependency,
    showToast
  } = useAppStore()

  const [zoom, setZoom] = useState<GanttZoom>('day')
  const [drag, setDrag] = useState<DragState | null>(null)
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null)
  const timelineRef = useRef<HTMLDivElement | null>(null)

  const projectTasks = useMemo(
    () => tasks.filter((t) => t.projectId === selectedProjectId),
    [tasks, selectedProjectId]
  )

  const scheduledTasks = useMemo(
    () => projectTasks.filter((t) => t.startDate || t.dueDate),
    [projectTasks]
  )
  const unscheduledTasks = useMemo(
    () => projectTasks.filter((t) => !t.startDate && !t.dueDate),
    [projectTasks]
  )

  const range = useMemo(() => computeTimelineRange(scheduledTasks), [scheduledTasks])
  const dayWidth = ZOOM_DAY_WIDTH[zoom]
  const totalWidth = range.totalDays * dayWidth
  const todayOffsetDays = differenceInCalendarDays(startOfDay(new Date()), range.start)

  const tasksById = useMemo(() => new Map(projectTasks.map((t) => [t.id, t])), [projectTasks])

  const daysList = useMemo(
    () => Array.from({ length: range.totalDays }, (_, i) => addDays(range.start, i)),
    [range.start, range.totalDays]
  )

  const startBarDrag = (
    e: React.MouseEvent,
    task: Task,
    mode: DragState['mode']
  ): void => {
    if (linkSourceId) return
    e.stopPropagation()
    const startX = e.clientX
    const state: DragState = {
      taskId: task.id,
      mode,
      startX,
      deltaDays: 0,
      origStart: task.startDate,
      origDue: task.dueDate
    }
    setDrag(state)

    const onMove = (moveEvent: MouseEvent): void => {
      const dx = moveEvent.clientX - startX
      const deltaDays = Math.round(dx / dayWidth)
      setDrag((prev) => (prev ? { ...prev, deltaDays } : null))
    }

    const onUp = async (upEvent: MouseEvent): Promise<void> => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      const dx = upEvent.clientX - startX
      const deltaDays = Math.round(dx / dayWidth)
      setDrag(null)
      if (deltaDays !== 0) {
        const next = shiftTaskDatesByDays(task.startDate, task.dueDate, deltaDays, mode)
        await updateTask({ id: task.id, startDate: next.startDate, dueDate: next.dueDate })
      }
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const handleBarClick = async (task: Task): Promise<void> => {
    if (linkSourceId) {
      if (linkSourceId === task.id) {
        setLinkSourceId(null)
        return
      }
      await addDependency(linkSourceId, task.id)
      setLinkSourceId(null)
      showToast('Dependência vinculada!')
      return
    }
    setSelectedTaskId(task.id)
  }

  const scrollToToday = (): void => {
    if (!timelineRef.current) return
    const targetLeft = Math.max(0, todayOffsetDays * dayWidth - 180)
    timelineRef.current.scrollTo({ left: targetLeft, behavior: 'smooth' })
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(['day', 'week', 'month'] as const).map((z) => (
              <button
                key={z}
                onClick={() => setZoom(z)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                  zoom === z
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {z === 'day' ? 'Dia' : z === 'week' ? 'Semana' : 'Mês'}
              </button>
            ))}
          </div>
          <button
            onClick={scrollToToday}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Hoje
          </button>
        </div>

        <div className="flex items-center gap-2">
          {linkSourceId ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Clique na tarefa sucessora para criar dependência
              <button onClick={() => setLinkSourceId(null)} className="hover:text-rose-500">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400">
              Arraste as barras para mover prazos ou use as bordas para redimensionar
            </span>
          )}
        </div>
      </div>

      {/* Main Split View */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Task List */}
        <div className="w-72 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          <div className="h-12 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Tarefa ({scheduledTasks.length})</span>
            <span>Progresso</span>
          </div>

          <div className="flex-1 overflow-y-auto">
            {scheduledTasks.map((t) => (
              <div
                key={t.id}
                style={{ height: ROW_HEIGHT }}
                className="px-3 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition group"
              >
                <button
                  onClick={() => setSelectedTaskId(t.id)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: PRIORITY_META[t.priority].dotColor }}
                  />
                  <span className="text-xs font-medium truncate">{t.title}</span>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setLinkSourceId(t.id)}
                    title="Vincular dependência a partir desta tarefa"
                    className={`p-1 rounded opacity-0 group-hover:opacity-100 transition ${
                      linkSourceId === t.id
                        ? 'opacity-100 bg-indigo-100 text-indigo-600'
                        : 'text-slate-400 hover:text-indigo-600'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-semibold text-slate-500 w-8 text-right">
                    {t.progress}%
                  </span>
                </div>
              </div>
            ))}

            {unscheduledTasks.length > 0 && (
              <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400 uppercase">
                  Sem datas ({unscheduledTasks.length})
                </div>
                {unscheduledTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 text-xs py-1"
                  >
                    <span className="truncate text-slate-600 dark:text-slate-300">{t.title}</span>
                    <button
                      onClick={() => {
                        const todayStr = format(new Date(), 'yyyy-MM-dd')
                        void updateTask({ id: t.id, startDate: todayStr, dueDate: todayStr })
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 shrink-0"
                    >
                      <CalendarPlus className="w-3 h-3" /> Hoje
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Timeline */}
        <div ref={timelineRef} className="flex-1 overflow-auto relative bg-slate-50/60 dark:bg-slate-950/40">
          <div style={{ width: totalWidth, minWidth: '100%' }} className="relative">
            {/* Timeline Header */}
            <div className="h-12 sticky top-0 z-20 flex border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
              {daysList.map((d, idx) => {
                const isTodayCell = idx === todayOffsetDays
                const showLabel =
                  zoom === 'day' ||
                  (zoom === 'week' && (d.getDay() === 1 || d.getDate() === 1)) ||
                  (zoom === 'month' && d.getDate() === 1)

                return (
                  <div
                    key={idx}
                    style={{ width: dayWidth }}
                    className={`shrink-0 border-r border-slate-100 dark:border-slate-800/70 flex flex-col items-center justify-center text-[10px] ${
                      isTodayCell
                        ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-bold'
                        : isWeekend(d)
                          ? 'bg-slate-50/80 dark:bg-slate-900/50 text-slate-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {showLabel && (
                      <>
                        <span className="uppercase">
                          {format(d, zoom === 'month' ? 'MMM' : 'EEE', { locale: ptBR })}
                        </span>
                        <span className="text-[11px] font-semibold">{format(d, 'dd')}</span>
                      </>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Grid & Bars Container */}
            <div
              className="relative"
              style={{ height: Math.max(scheduledTasks.length * ROW_HEIGHT, 300) }}
            >
              {/* Weekend columns */}
              <div className="absolute inset-0 flex pointer-events-none">
                {daysList.map((d, idx) => (
                  <div
                    key={idx}
                    style={{ width: dayWidth }}
                    className={`h-full shrink-0 border-r border-slate-100 dark:border-slate-800/50 ${
                      isWeekend(d) ? 'bg-slate-100/45 dark:bg-slate-900/35' : ''
                    }`}
                  />
                ))}
              </div>

              {/* Today Line */}
              {todayOffsetDays >= 0 && todayOffsetDays < range.totalDays && (
                <div
                  style={{ left: todayOffsetDays * dayWidth + dayWidth / 2 }}
                  className="absolute top-0 bottom-0 w-0.5 bg-indigo-500/80 z-10 pointer-events-none"
                />
              )}

              {/* Dependency Arrows SVG */}
              <svg
                className="absolute inset-0 pointer-events-none z-10"
                width={totalWidth}
                height={Math.max(scheduledTasks.length * ROW_HEIGHT, 300)}
              >
                <defs>
                  <marker
                    id="arrow-normal"
                    markerWidth="7"
                    markerHeight="7"
                    refX="6"
                    refY="3.5"
                    orient="auto"
                  >
                    <polygon points="0 0, 7 3.5, 0 7" fill="#6366f1" />
                  </marker>
                  <marker
                    id="arrow-conflict"
                    markerWidth="7"
                    markerHeight="7"
                    refX="6"
                    refY="3.5"
                    orient="auto"
                  >
                    <polygon points="0 0, 7 3.5, 0 7" fill="#f43f5e" />
                  </marker>
                </defs>
                {dependencies.map((dep) => {
                  const predIdx = scheduledTasks.findIndex((t) => t.id === dep.predecessorId)
                  const succIdx = scheduledTasks.findIndex((t) => t.id === dep.successorId)
                  if (predIdx === -1 || succIdx === -1) return null

                  const predGeom = getTaskBarGeometry(scheduledTasks[predIdx], range.start, dayWidth)
                  const succGeom = getTaskBarGeometry(scheduledTasks[succIdx], range.start, dayWidth)
                  if (!predGeom || !succGeom) return null

                  const x1 = predGeom.leftPx + predGeom.widthPx
                  const y1 = predIdx * ROW_HEIGHT + ROW_HEIGHT / 2
                  const x2 = succGeom.leftPx
                  const y2 = succIdx * ROW_HEIGHT + ROW_HEIGHT / 2
                  const curve = Math.max(24, Math.abs(x2 - x1) * 0.45)
                  const d = `M ${x1} ${y1} C ${x1 + curve} ${y1}, ${x2 - curve} ${y2}, ${x2} ${y2}`
                  const violated = isDependencyViolated(dep, tasksById)

                  return (
                    <g key={dep.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={violated ? '#f43f5e' : '#6366f1'}
                        strokeWidth={2}
                        strokeDasharray={violated ? '4 3' : undefined}
                        markerEnd={violated ? 'url(#arrow-conflict)' : 'url(#arrow-normal)'}
                        className="pointer-events-auto cursor-pointer opacity-75 hover:opacity-100"
                        onClick={() => {
                          if (window.confirm('Remover esta dependência entre tarefas?')) {
                            void deleteDependency(dep.id)
                          }
                        }}
                      />
                    </g>
                  )
                })}
              </svg>

              {/* Task Rows & Bars */}
              {scheduledTasks.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
                  <div className="max-w-sm rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4 text-center shadow-sm">
                    <div className="text-sm font-semibold">Nenhuma tarefa com datas no cronograma</div>
                    <p className="text-xs text-slate-500 mt-1">
                      Crie uma tarefa no Kanban (ou peça ao Lumi) com data de início/prazo para
                      visualizar barras, marcos e dependências aqui.
                    </p>
                  </div>
                </div>
              )}
              {scheduledTasks.map((task, idx) => {
                const isDragging = drag?.taskId === task.id
                const displayTask = isDragging
                  ? (() => {
                      const shifted = shiftTaskDatesByDays(
                        drag.origStart,
                        drag.origDue,
                        drag.deltaDays,
                        drag.mode
                      )
                      return { ...task, startDate: shifted.startDate, dueDate: shifted.dueDate }
                    })()
                  : task

                const geom = getTaskBarGeometry(displayTask, range.start, dayWidth)
                const barColor = STATUS_META[task.status].color

                return (
                  <div
                    key={task.id}
                    style={{ height: ROW_HEIGHT }}
                    className="relative border-b border-slate-100/80 dark:border-slate-800/60"
                  >
                    {geom &&
                      (task.isMilestone ? (
                        <div
                          onMouseDown={(e) => startBarDrag(e, task, 'move')}
                          onClick={() => void handleBarClick(task)}
                          style={{
                            left: geom.leftPx + dayWidth / 2 - 14,
                            top: ROW_HEIGHT / 2 - 14
                          }}
                          title={`${task.title} (Marco)`}
                          className="absolute z-20 w-7 h-7 flex items-center justify-center cursor-pointer hover:scale-110 transition"
                        >
                          <Diamond className="w-6 h-6 fill-violet-500 text-violet-700 dark:text-violet-300 drop-shadow-xs" />
                        </div>
                      ) : (
                        <div
                          onMouseDown={(e) => startBarDrag(e, task, 'move')}
                          onClick={() => void handleBarClick(task)}
                          style={{
                            left: geom.leftPx,
                            width: Math.max(geom.widthPx, 24),
                            top: 8,
                            height: ROW_HEIGHT - 16,
                            backgroundColor: `${barColor}24`,
                            borderColor: barColor
                          }}
                          className={`group/bar absolute z-20 rounded-lg border flex items-center px-2 cursor-grab active:cursor-grabbing select-none overflow-hidden shadow-xs transition-shadow ${
                            isDragging ? 'ring-2 ring-indigo-500 shadow-lg' : 'hover:shadow-md'
                          } ${linkSourceId && linkSourceId !== task.id ? 'ring-2 ring-indigo-400/60' : ''}`}
                        >
                          {/* Progress fill */}
                          <div
                            style={{ width: `${task.progress}%`, backgroundColor: barColor }}
                            className="absolute inset-y-0 left-0 opacity-30 pointer-events-none"
                          />

                          {/* Left resize handle */}
                          <div
                            onMouseDown={(e) => startBarDrag(e, task, 'resize-start')}
                            className="absolute inset-y-0 left-0 w-2 cursor-ew-resize opacity-0 group-hover/bar:opacity-100 bg-black/15"
                          />

                          <span className="relative text-[11px] font-semibold truncate text-slate-800 dark:text-slate-100">
                            {task.title}
                          </span>

                          {/* Right resize handle */}
                          <div
                            onMouseDown={(e) => startBarDrag(e, task, 'resize-end')}
                            className="absolute inset-y-0 right-0 w-2 cursor-ew-resize opacity-0 group-hover/bar:opacity-100 bg-black/15"
                          />
                        </div>
                      ))}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
