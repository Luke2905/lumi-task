import { useEffect, useState } from 'react'
import { Calendar, CheckCircle2, GanttChart, Kanban, Plus, Search, Settings, Sun } from 'lucide-react'
import { useAppStore } from '../../stores/useAppStore'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const {
    tasks,
    columns,
    selectedProjectId,
    setActiveView,
    setSelectedTaskId,
    createTask,
    showToast
  } = useAppStore()

  const [query, setQuery] = useState('')

  useEffect(() => {
    if (open) setQuery('')
  }, [open])

  if (!open) return null

  const q = query.trim().toLowerCase()
  const matchedTasks = tasks
    .filter((t) => t.title.toLowerCase().includes(q) || t.tags.some((tag) => tag.includes(q)))
    .slice(0, 6)

  const handleQuickCreate = async (): Promise<void> => {
    if (!query.trim()) return
    const col =
      columns.find((c) => c.projectId === selectedProjectId && c.statusMapping === 'todo') ??
      columns[0]
    if (!col) return
    const created = await createTask({
      projectId: col.projectId,
      columnId: col.id,
      title: query.trim(),
      dueDate: new Date().toISOString().slice(0, 10),
      startDate: new Date().toISOString().slice(0, 10)
    })
    showToast(`Tarefa "${created.title}" criada!`)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-slate-950/45 backdrop-blur-xs px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#151B24] border border-slate-200 dark:border-[#242F40] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#222C3C]">
          <Search className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'Enter' && matchedTasks.length === 0 && query.trim()) {
                void handleQuickCreate()
              }
            }}
            placeholder="Buscar tarefas, ir para uma tela ou digitar para criar..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1E2838] text-slate-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {query.trim() && (
            <button
              onClick={handleQuickCreate}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm bg-sky-50 hover:bg-sky-100/80 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 font-medium"
            >
              <Plus className="w-4 h-4" />
              Criar tarefa rápida: “{query.trim()}”
            </button>
          )}

          <div className="px-2 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Navegação
          </div>
          <div className="grid grid-cols-5 gap-1.5 px-1 pb-2">
            {[
              { id: 'today' as const, label: 'Hoje', icon: Sun },
              { id: 'kanban' as const, label: 'Kanban', icon: Kanban },
              { id: 'gantt' as const, label: 'Cronograma', icon: GanttChart },
              { id: 'calendar' as const, label: 'Agenda', icon: Calendar },
              { id: 'settings' as const, label: 'Config', icon: Settings }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActiveView(item.id)
                  onClose()
                }}
                className="flex flex-col items-center gap-1 py-2 px-2 rounded-xl text-xs hover:bg-slate-100 dark:hover:bg-[#1E2838] transition"
              >
                <item.icon className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {matchedTasks.length > 0 && (
            <>
              <div className="px-2 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tarefas
              </div>
              {matchedTasks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setSelectedTaskId(t.id)
                    onClose()
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-sm hover:bg-slate-100 dark:hover:bg-[#1E2838] transition"
                >
                  <span className="flex items-center gap-2 truncate">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        t.status === 'done' ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{t.title}</span>
                  </span>
                  {t.dueDate && (
                    <span className="text-xs text-slate-400 shrink-0 tabular-nums">{t.dueDate}</span>
                  )}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
