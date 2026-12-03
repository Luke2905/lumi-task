import { useEffect, useState } from 'react'
import { CalendarPlus, CheckSquare, Flag, Link2, Plus, Trash2, X } from 'lucide-react'
import type { TaskPriority } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import { PRIORITY_META } from '../../utils/taskUi'

export function TaskDrawer() {
  const {
    selectedTaskId,
    setSelectedTaskId,
    tasks,
    columns,
    dependencies,
    accounts,
    updateTask,
    deleteTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    addDependency,
    deleteDependency,
    createEvent,
    showToast
  } = useAppStore()

  const task = tasks.find((t) => t.id === selectedTaskId) ?? null

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [newSubtask, setNewSubtask] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [depSelect, setDepSelect] = useState('')

  useEffect(() => {
    if (task) {
      setTitle(task.title)
      setDescription(task.description)
    }
  }, [task?.id, task?.title, task?.description])

  if (!task) return null

  const projectColumns = columns.filter((c) => c.projectId === task.projectId)
  const taskPredDeps = dependencies.filter((d) => d.successorId === task.id)
  const candidatePredecessors = tasks.filter(
    (t) =>
      t.projectId === task.projectId &&
      t.id !== task.id &&
      !taskPredDeps.some((d) => d.predecessorId === t.id)
  )

  const handleSaveBasic = async (): Promise<void> => {
    if (!title.trim()) return
    await updateTask({ id: task.id, title: title.trim(), description })
  }

  const handleAddTag = async (): Promise<void> => {
    const clean = tagInput.trim().toLowerCase().replace(/^#/, '')
    if (!clean || task.tags.includes(clean)) {
      setTagInput('')
      return
    }
    await updateTask({ id: task.id, tags: [...task.tags, clean] })
    setTagInput('')
  }

  const handleScheduleToCalendar = async (): Promise<void> => {
    const targetAcc = accounts.find((a) => a.enabled) ?? accounts[0]
    if (!targetAcc) {
      showToast('Nenhuma conta de calendário conectada.')
      return
    }
    const baseDate = task.dueDate ?? task.startDate ?? new Date().toISOString().slice(0, 10)
    const startAt = new Date(`${baseDate}T10:00:00`).toISOString()
    const endAt = new Date(`${baseDate}T11:00:00`).toISOString()
    await createEvent({
      accountId: targetAcc.id,
      title: `Foco: ${task.title}`,
      description: task.description,
      startAt,
      endAt,
      linkedTaskId: task.id
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]"
      onClick={() => setSelectedTaskId(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-white dark:bg-[#151B24] border-l border-slate-200 dark:border-[#242F40] shadow-2xl flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222C3C] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-medium px-2.5 py-1 rounded-full border ${PRIORITY_META[task.priority].badgeClass}`}
            >
              {PRIORITY_META[task.priority].label}
            </span>
            {task.isMilestone && (
              <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 flex items-center gap-1">
                <Flag className="w-3 h-3" /> Marco
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleScheduleToCalendar}
              title="Bloquear horário no calendário"
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25 transition"
            >
              <CalendarPlus className="w-3.5 h-3.5" /> Agendar
            </button>
            <button
              onClick={() => deleteTask(task.id)}
              title="Excluir tarefa"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setSelectedTaskId(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleSaveBasic}
              className="w-full text-lg font-semibold bg-transparent border-b border-transparent focus:border-sky-500 outline-none pb-1"
              placeholder="Título da tarefa"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Coluna / Status</label>
              <select
                value={task.columnId}
                onChange={(e) => updateTask({ id: task.id, columnId: e.target.value })}
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
              >
                {projectColumns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Prioridade</label>
              <select
                value={task.priority}
                onChange={(e) => updateTask({ id: task.id, priority: e.target.value as TaskPriority })}
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
              >
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Data de Início</label>
              <input
                type="date"
                value={task.startDate ?? ''}
                onChange={(e) => updateTask({ id: task.id, startDate: e.target.value || null })}
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Prazo / Fim</label>
              <input
                type="date"
                value={task.dueDate ?? ''}
                onChange={(e) => updateTask({ id: task.id, dueDate: e.target.value || null })}
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#19212E] border border-slate-200/80 dark:border-[#263244] space-y-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-600 dark:text-slate-300">Progresso</span>
              <span className="text-sky-600 dark:text-sky-400 font-semibold tabular-nums">
                {task.progress}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={task.progress}
              onChange={(e) => updateTask({ id: task.id, progress: Number(e.target.value) })}
              className="w-full accent-sky-600 cursor-pointer"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={task.isMilestone}
                onChange={(e) => updateTask({ id: task.id, isMilestone: e.target.checked })}
                className="rounded accent-sky-600"
              />
              Marcar como Marco no cronograma
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Descrição</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={handleSaveBasic}
              placeholder="Adicione contexto, links ou critérios..."
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] p-3 outline-none focus:border-sky-500 resize-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5 tabular-nums">
                <CheckSquare className="w-3.5 h-3.5" /> Subtarefas (
                {task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length})
              </span>
            </div>
            <div className="space-y-1.5 mb-2">
              {task.subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#19212E] group"
                >
                  <label className="flex items-center gap-2 text-sm cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={sub.completed}
                      onChange={() => toggleSubtask(sub.id)}
                      className="rounded accent-sky-600"
                    />
                    <span className={`truncate ${sub.completed ? 'line-through text-slate-400' : ''}`}>
                      {sub.title}
                    </span>
                  </label>
                  <button
                    onClick={() => deleteSubtask(sub.id)}
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newSubtask.trim()) return
                await addSubtask(task.id, newSubtask.trim())
                setNewSubtask('')
              }}
              className="flex gap-2"
            >
              <input
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Nova subtarefa..."
                className="flex-1 text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-white dark:bg-[#19212E] px-3 py-1.5 outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#1E2838] dark:hover:bg-slate-700 text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div>
            <span className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" /> Depende de (Predecessoras)
            </span>
            <div className="space-y-1.5 mb-2">
              {taskPredDeps.map((dep) => {
                const pred = tasks.find((t) => t.id === dep.predecessorId)
                if (!pred) return null
                return (
                  <div
                    key={dep.id}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/20"
                  >
                    <span className="truncate font-medium text-sky-700 dark:text-sky-300">
                      {pred.title}
                    </span>
                    <button
                      onClick={() => deleteDependency(dep.id)}
                      className="text-slate-400 hover:text-rose-500 ml-2"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>
            {candidatePredecessors.length > 0 && (
              <div className="flex gap-2">
                <select
                  value={depSelect}
                  onChange={(e) => setDepSelect(e.target.value)}
                  className="flex-1 text-xs rounded-xl border border-slate-200 dark:border-[#2A3547] bg-white dark:bg-[#19212E] px-2.5 py-1.5 outline-none"
                >
                  <option value="">Selecionar tarefa predecessora...</option>
                  {candidatePredecessors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <button
                  onClick={async () => {
                    if (!depSelect) return
                    await addDependency(depSelect, task.id)
                    setDepSelect('')
                  }}
                  className="btn-primary px-3 py-1.5 rounded-xl text-xs font-semibold"
                >
                  Vincular
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-2">Tags</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {task.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#1E2838] text-slate-700 dark:text-slate-300"
                >
                  #{tag}
                  <button
                    onClick={() =>
                      updateTask({ id: task.id, tags: task.tags.filter((t) => t !== tag) })
                    }
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void handleAddTag()
                  }
                }}
                placeholder="Adicionar tag..."
                className="flex-1 text-xs rounded-xl border border-slate-200 dark:border-[#2A3547] bg-white dark:bg-[#19212E] px-3 py-1.5 outline-none"
              />
              <button
                onClick={handleAddTag}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1E2838] text-xs font-medium"
              >
                + Tag
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
