import { useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { Plus, Search } from 'lucide-react'
import type { Task } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import { KanbanColumn } from './KanbanColumn'
import { TaskCard } from './TaskCard'

export function KanbanBoard() {
  const {
    columns,
    tasks,
    selectedProjectId,
    searchQuery,
    setSearchQuery,
    priorityFilter,
    setPriorityFilter,
    setSelectedTaskId,
    createTask,
    moveTask
  } = useAppStore()

  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [newColTitle, setNewColTitle] = useState('')
  const [addingCol, setAddingCol] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 }
    })
  )

  const projectColumns = useMemo(
    () =>
      columns
        .filter((c) => c.projectId === selectedProjectId)
        .sort((a, b) => a.position - b.position),
    [columns, selectedProjectId]
  )

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tasks.filter((t) => {
      if (t.projectId !== selectedProjectId) return false
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (q && !t.title.toLowerCase().includes(q) && !t.tags.some((tag) => tag.includes(q))) {
        return false
      }
      return true
    })
  }, [tasks, selectedProjectId, searchQuery, priorityFilter])

  const handleDragStart = (event: DragStartEvent): void => {
    const found = tasks.find((t) => t.id === event.active.id)
    if (found) setActiveTask(found)
  }

  const handleDragEnd = async (event: DragEndEvent): Promise<void> => {
    setActiveTask(null)
    const { active, over } = event
    if (!over) return

    const draggedId = String(active.id)
    const overId = String(over.id)
    if (draggedId === overId) return

    const draggedTask = tasks.find((t) => t.id === draggedId)
    if (!draggedTask) return

    const overColumn = projectColumns.find((c) => c.id === overId)
    const overTask = tasks.find((t) => t.id === overId)

    const targetColumnId = overColumn?.id ?? overTask?.columnId
    if (!targetColumnId) return

    const colTasks = tasks
      .filter((t) => t.columnId === targetColumnId && t.id !== draggedId)
      .sort((a, b) => a.position - b.position)

    let targetPosition: number
    if (overTask) {
      const idx = colTasks.findIndex((t) => t.id === overTask.id)
      const prev = idx > 0 ? colTasks[idx - 1].position : null
      const curr = colTasks[idx]?.position ?? 1000
      targetPosition = prev !== null ? (prev + curr) / 2 : curr - 500
    } else {
      const last = colTasks[colTasks.length - 1]
      targetPosition = last ? last.position + 1000 : 1000
    }

    await moveTask(draggedId, targetColumnId, targetPosition)
  }

  const handleQuickCreate = async (columnId: string, title: string): Promise<void> => {
    if (!selectedProjectId) return
    const todayStr = new Date().toISOString().slice(0, 10)
    await createTask({
      projectId: selectedProjectId,
      columnId,
      title,
      startDate: todayStr,
      dueDate: todayStr
    })
  }

  const handleCreateColumn = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!newColTitle.trim() || !selectedProjectId) return
    await window.api.createColumn({ projectId: selectedProjectId, title: newColTitle.trim() })
    await useAppStore.getState().refresh()
    setNewColTitle('')
    setAddingCol(false)
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="px-6 py-3.5 border-b border-slate-200/85 dark:border-[#212A38] bg-white/80 dark:bg-[#11161F]/85 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar tarefas ou #tags..."
              className="pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-[#283344] bg-white dark:bg-[#18202D] outline-none focus:border-sky-500 w-60 shadow-2xs"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-[#283344] bg-white dark:bg-[#18202D] px-3 py-1.5 outline-none shadow-2xs"
          >
            <option value="all">Todas prioridades</option>
            <option value="urgent">Urgente</option>
            <option value="high">Alta</option>
            <option value="medium">Média</option>
            <option value="low">Baixa</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {filteredTasks.length} tarefas exibidas · Arraste cards entre colunas
        </div>
      </div>

      {/* Columns */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-5">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex items-start gap-4 h-full">
            {projectColumns.map((col) => {
              const colTasks = filteredTasks
                .filter((t) => t.columnId === col.id)
                .sort((a, b) => a.position - b.position)

              return (
                <KanbanColumn
                  key={col.id}
                  column={col}
                  tasks={colTasks}
                  onSelectTask={setSelectedTaskId}
                  onQuickCreate={handleQuickCreate}
                />
              )
            })}

            {/* Add column */}
            <div className="w-72 shrink-0">
              {addingCol ? (
                <form
                  onSubmit={handleCreateColumn}
                  className="surface-card p-3 rounded-2xl border-sky-400 space-y-2"
                >
                  <input
                    autoFocus
                    value={newColTitle}
                    onChange={(e) => setNewColTitle(e.target.value)}
                    placeholder="Nome da coluna..."
                    className="w-full text-sm bg-transparent outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingCol(false)}
                      className="text-xs px-2.5 py-1 rounded-lg text-slate-500"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="btn-primary text-xs px-3 py-1 rounded-lg font-semibold"
                    >
                      Adicionar
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  onClick={() => setAddingCol(true)}
                  className="w-full py-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-500 hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-400 bg-white/40 dark:bg-white/[0.02] flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" /> Nova coluna
                </button>
              )}
            </div>
          </div>

          <DragOverlay>
            {activeTask ? <TaskCard task={activeTask} onClick={() => {}} isOverlay /> : null}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  )
}
