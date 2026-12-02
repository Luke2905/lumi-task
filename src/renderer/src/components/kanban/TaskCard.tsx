import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertCircle, Calendar, CheckSquare, Flag, GripVertical } from 'lucide-react'
import type { Task } from '@shared/types'
import { PRIORITY_META, formatShortDate, isTaskOverdue } from '../../utils/taskUi'

interface TaskCardProps {
  task: Task
  onClick: () => void
  isOverlay?: boolean
}

export function TaskCard({ task, onClick, isOverlay }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', task }
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  const overdue = isTaskOverdue(task.dueDate, task.status)
  const completedSubs = task.subtasks.filter((s) => s.completed).length

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onClick}
      className={`group rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-3 shadow-xs hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-500/50 transition cursor-pointer select-none ${
        isDragging ? 'opacity-40' : ''
      } ${isOverlay ? 'shadow-xl ring-2 ring-indigo-500/40 rotate-1' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${PRIORITY_META[task.priority].badgeClass}`}
        >
          {PRIORITY_META[task.priority].label}
        </span>
        <button
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="p-0.5 rounded text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing"
          title="Arrastar tarefa"
        >
          <GripVertical className="w-4 h-4" />
        </button>
      </div>

      <h3
        className={`mt-2 text-sm font-semibold leading-snug ${
          task.status === 'done' ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
        }`}
      >
        {task.title}
      </h3>

      {task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {task.progress > 0 && task.progress < 100 && (
        <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-indigo-500 transition-all"
            style={{ width: `${task.progress}%` }}
          />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2.5">
          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 ${
                overdue ? 'text-rose-500 font-medium' : ''
              }`}
            >
              {overdue ? <AlertCircle className="w-3.5 h-3.5" /> : <Calendar className="w-3.5 h-3.5" />}
              {formatShortDate(task.dueDate)}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="w-3.5 h-3.5" />
              {completedSubs}/{task.subtasks.length}
            </span>
          )}
        </div>
        {task.isMilestone && (
          <span title="Marco no Gantt" className="text-violet-500">
            <Flag className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
    </div>
  )
}
