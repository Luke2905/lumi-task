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
  const pMeta = PRIORITY_META[task.priority]

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onClick}
      className={`surface-card group rounded-xl p-3 hover:border-sky-400/70 dark:hover:border-sky-500/50 hover:-translate-y-[1px] transition cursor-pointer select-none ${
        isDragging ? 'opacity-40' : ''
      } ${isOverlay ? 'shadow-2xl ring-2 ring-sky-500/40 rotate-1' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${pMeta.badgeClass}`}
        >
          {pMeta.label}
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
          task.status === 'done'
            ? 'line-through text-slate-400'
            : 'text-slate-800 dark:text-slate-100'
        }`}
      >
        {task.title}
      </h3>

      {task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#1E2838] text-slate-600 dark:text-slate-300"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {task.progress > 0 && task.progress < 100 && (
        <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-sky-600 transition-all"
            style={{ width: `${task.progress}%` }}
          />
        </div>
      )}

      {(task.dueDate || task.subtasks.length > 0 || task.isMilestone) && (
        <div className="mt-2.5 flex items-center justify-between text-xs text-slate-400 tabular-nums">
          <div className="flex items-center gap-2.5">
            {task.dueDate && (
              <span
                className={`inline-flex items-center gap-1 ${
                  overdue ? 'text-rose-500 font-medium' : ''
                }`}
              >
                {overdue ? (
                  <AlertCircle className="w-3.5 h-3.5" />
                ) : (
                  <Calendar className="w-3.5 h-3.5" />
                )}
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
            <span title="Marco no cronograma" className="text-amber-500">
              <Flag className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      )}
    </div>
  )
}
