import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { AlertTriangle, Plus } from 'lucide-react'
import type { KanbanColumn as KanbanColumnType, Task } from '@shared/types'
import { TaskCard } from './TaskCard'

interface KanbanColumnProps {
  column: KanbanColumnType
  tasks: Task[]
  onSelectTask: (id: string) => void
  onQuickCreate: (columnId: string, title: string) => Promise<void>
}

export function KanbanColumn({
  column,
  tasks,
  onSelectTask,
  onQuickCreate
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: 'column', column }
  })

  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')

  const overWip = column.wipLimit !== null && tasks.length > column.wipLimit

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!title.trim()) return
    await onQuickCreate(column.id, title.trim())
    setTitle('')
    setAdding(false)
  }

  return (
    <div
      className={`w-80 shrink-0 flex flex-col max-h-full rounded-2xl bg-slate-100/85 dark:bg-[#131923] border overflow-hidden transition ${
        isOver
          ? 'border-sky-400 ring-2 ring-sky-500/20'
          : 'border-slate-200/85 dark:border-[#222B3A]'
      }`}
    >
      {/* Colored Top Accent */}
      <div className="h-1 w-full" style={{ backgroundColor: column.color }} />

      {/* Header */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: column.color }}
          />
          <h3 className="font-semibold text-sm truncate">{column.title}</h3>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-[#1B2433] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-[#2A3547] tabular-nums">
            {tasks.length}
            {column.wipLimit !== null ? `/${column.wipLimit}` : ''}
          </span>
          {overWip && (
            <span title="Limite WIP excedido" className="text-amber-500">
              <AlertTriangle className="w-4 h-4" />
            </span>
          )}
        </div>
        <button
          onClick={() => setAdding(true)}
          className="p-1 rounded-lg text-slate-500 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-white dark:hover:bg-[#1B2433] transition"
          title="Nova tarefa nesta coluna"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Cards */}
      <div ref={setNodeRef} className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-2.5 min-h-[120px]">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} onClick={() => onSelectTask(task.id)} />
          ))}
        </SortableContext>

        {adding ? (
          <form
            onSubmit={handleSubmit}
            className="surface-card rounded-xl border-sky-400 p-2.5 space-y-2"
          >
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setAdding(false)
                  setTitle('')
                }
              }}
              placeholder="Título da tarefa..."
              className="w-full text-sm bg-transparent outline-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAdding(false)
                  setTitle('')
                }}
                className="px-2.5 py-1 text-xs rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-primary px-3 py-1 text-xs font-semibold rounded-lg"
              >
                Criar
              </button>
            </div>
          </form>
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="w-full py-2 rounded-xl border border-dashed border-slate-300/90 dark:border-slate-700 text-xs font-medium text-slate-500 hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-400 flex items-center justify-center gap-1 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar tarefa
          </button>
        )}
      </div>
    </div>
  )
}
