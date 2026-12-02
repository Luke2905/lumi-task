import { useState } from 'react'
import { format, isToday, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  AlertCircle,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Cookie,
  ExternalLink,
  GanttChart,
  Heart,
  Kanban,
  Plus,
  Sparkles
} from 'lucide-react'
import { useAppStore } from '../../stores/useAppStore'
import { PRIORITY_META, PROVIDER_META, formatShortDate, isTaskOverdue } from '../../utils/taskUi'
import { LumiAvatar } from '../mascot/LumiAvatar'

export function TodayView() {
  const {
    tasks,
    columns,
    events,
    selectedProjectId,
    settings,
    mascotStats,
    createTask,
    updateTask,
    setSelectedTaskId,
    setActiveView,
    openGuide,
    loadSampleWorkspace,
    interactMascot,
    showToast
  } = useAppStore()

  const [quickTitle, setQuickTitle] = useState('')
  const todayStr = format(new Date(), 'yyyy-MM-dd')

  const openTasks = tasks.filter((t) => t.status !== 'done')
  const overdue = openTasks.filter((t) => isTaskOverdue(t.dueDate, t.status))
  const todayTasks = openTasks.filter((t) => t.dueDate === todayStr)
  const completedCount = tasks.filter((t) => t.status === 'done').length

  const todayEvents = events
    .filter((ev) => {
      try {
        return isToday(parseISO(ev.startAt))
      } catch {
        return false
      }
    })
    .sort((a, b) => a.startAt.localeCompare(b.startAt))

  const handleQuickAdd = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!quickTitle.trim()) return
    const targetCol =
      columns.find((c) => c.projectId === selectedProjectId && c.statusMapping === 'todo') ??
      columns[0]
    if (!targetCol) return
    await createTask({
      projectId: targetCol.projectId,
      columnId: targetCol.id,
      title: quickTitle.trim(),
      startDate: todayStr,
      dueDate: todayStr,
      priority: 'medium'
    })
    setQuickTitle('')
    showToast('Tarefa adicionada para hoje!')
  }

  const toggleDone = async (taskId: string, isDone: boolean): Promise<void> => {
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return
    const projectCols = columns.filter((c) => c.projectId === task.projectId)
    const targetCol = isDone
      ? projectCols.find((c) => c.statusMapping === 'todo')
      : projectCols.find((c) => c.statusMapping === 'done')
    await updateTask({
      id: task.id,
      columnId: targetCol?.id ?? task.columnId,
      status: isDone ? 'todo' : 'done',
      progress: isDone ? 0 : 100
    })
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      {/* Banner amigável com Lumi */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-sky-500 text-white p-6 shadow-lg shadow-indigo-500/15 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="bg-white/15 backdrop-blur-md rounded-2xl p-2">
            <LumiAvatar
              mood="happy"
              skin={settings?.mascotSkin}
              face={settings?.mascotFace}
              size={74}
              followCursor={false}
              level={mascotStats?.level ?? 1}
            />
          </div>
          <div>
            <p className="text-indigo-100 text-xs font-medium uppercase tracking-wider">
              {format(new Date(), "EEEE, dd 'de' MMMM", { locale: ptBR })}
            </p>
            <h1 className="text-2xl font-bold mt-0.5">Seu dia organizado em um só lugar</h1>
            <p className="text-sm text-indigo-100 mt-1">
              {todayTasks.length} tarefas para hoje • {overdue.length} atrasadas • {todayEvents.length}{' '}
              compromissos na agenda
            </p>
            {mascotStats && (
              <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                <span className="px-2 py-0.5 rounded-full bg-white/15 font-semibold">
                  Lumi Nv.{mascotStats.level} ({mascotStats.xp}/{mascotStats.level * 100} XP)
                </span>
                <button
                  onClick={() => interactMascot('pet')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 transition"
                >
                  <Heart className="w-3 h-3 text-rose-300" /> Humor {mascotStats.happiness}%
                </button>
                <button
                  onClick={() => interactMascot('feed')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 transition"
                >
                  <Cookie className="w-3 h-3 text-amber-300" /> Energia {mascotStats.energy}%
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveView('kanban')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-medium transition"
          >
            <Kanban className="w-4 h-4" /> Kanban
          </button>
          <button
            onClick={() => setActiveView('gantt')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-medium transition"
          >
            <GanttChart className="w-4 h-4" /> Gantt
          </button>
          <button
            onClick={() => setActiveView('calendar')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-indigo-600 hover:bg-indigo-50 text-sm font-semibold transition"
          >
            <CalendarIcon className="w-4 h-4" /> Calendário
          </button>
        </div>
      </div>

      {/* Entrada rápida */}
      <form
        onSubmit={handleQuickAdd}
        className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 shadow-xs"
      >
        <Sparkles className="w-5 h-5 text-indigo-500 shrink-0" />
        <input
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Adicionar nova tarefa para hoje rapidamente... (Enter para salvar)"
          className="flex-1 bg-transparent text-sm outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition"
        >
          <Plus className="w-4 h-4" /> Adicionar
        </button>
      </form>

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500">Em aberto</div>
          <div className="text-2xl font-bold mt-1">{openTasks.length}</div>
          <div className="text-xs text-slate-400 mt-1">{overdue.length} precisam de atenção</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500">Concluídas</div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {completedCount}
          </div>
          <div className="text-xs text-slate-400 mt-1">Sincronizadas entre Kanban & Gantt</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500">Compromissos Hoje</div>
          <div className="text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1">
            {todayEvents.length}
          </div>
          <div className="text-xs text-slate-400 mt-1">Google, Outlook & Demo</div>
        </div>
      </div>

      {/* Duas colunas principais: Tarefas de Hoje/Atrasadas e Agenda do Dia */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lista de tarefas */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-indigo-500" />
              Foco de Hoje & Pendências
            </h2>
            <button
              onClick={() => setActiveView('kanban')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
            >
              Ver todas no Kanban →
            </button>
          </div>

          {overdue.length === 0 && todayTasks.length === 0 && openTasks.length === 0 ? (
            <div className="py-6 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-3">
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Workspace limpo e pronto para você! ✨
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Digite sua primeira tarefa na barra acima, peça ao mascote <strong>Lumi</strong>{' '}
                (<code>Ctrl+Shift+Space</code>) ou explore os guias rápidos.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  onClick={() => openGuide('start')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Ver Guias Rápidos
                </button>
                <button
                  onClick={() => openGuide('oauth')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-xs font-medium transition"
                >
                  Conectar Google / Outlook
                </button>
                <button
                  onClick={() => loadSampleWorkspace()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-xs font-medium text-slate-500 transition"
                >
                  Carregar exemplo opcional
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {[...overdue, ...todayTasks, ...openTasks.filter((t) => !overdue.includes(t) && !todayTasks.includes(t)).slice(0, 4)].map(
                (t) => {
                  const isLate = isTaskOverdue(t.dueDate, t.status)
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-500/40 bg-slate-50/60 dark:bg-slate-800/40 transition group"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <button
                          onClick={() => toggleDone(t.id, t.status === 'done')}
                          className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-600 hover:border-emerald-500 flex items-center justify-center shrink-0 transition"
                          title="Concluir tarefa"
                        />
                        <button
                          onClick={() => setSelectedTaskId(t.id)}
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="text-sm font-medium truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                            {t.title}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                            {t.dueDate && (
                              <span
                                className={`flex items-center gap-1 ${isLate ? 'text-rose-500 font-medium' : ''}`}
                              >
                                {isLate && <AlertCircle className="w-3 h-3" />}
                                {formatShortDate(t.dueDate)}
                              </span>
                            )}
                            {t.subtasks.length > 0 && (
                              <span>
                                {t.subtasks.filter((s) => s.completed).length}/{t.subtasks.length}{' '}
                                subtarefas
                              </span>
                            )}
                          </div>
                        </button>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${PRIORITY_META[t.priority].badgeClass}`}
                      >
                        {PRIORITY_META[t.priority].label}
                      </span>
                    </div>
                  )
                }
              )}
            </div>
          )}
        </section>

        {/* Agenda de Hoje */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Clock className="w-5 h-5 text-sky-500" />
              Agenda de Hoje
            </h2>
            <button
              onClick={() => setActiveView('calendar')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
            >
              Abrir calendário completo →
            </button>
          </div>

          {todayEvents.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Nenhum compromisso marcado para hoje.
            </div>
          ) : (
            <div className="space-y-2.5">
              {todayEvents.map((ev) => {
                const startTime = format(parseISO(ev.startAt), 'HH:mm')
                const endTime = format(parseISO(ev.endAt), 'HH:mm')
                const pMeta = PROVIDER_META[ev.provider]
                return (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-1.5 h-10 rounded-full shrink-0"
                        style={{ backgroundColor: ev.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{ev.title}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                          <span>
                            {startTime} – {endTime}
                          </span>
                          {ev.location && <span>• {ev.location}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full border ${pMeta.pillClass}`}>
                        {pMeta.label}
                      </span>
                      {ev.meetingUrl && (
                        <button
                          onClick={() => window.api.openExternalUrl(ev.meetingUrl!)}
                          className="p-1.5 rounded-lg bg-sky-50 text-sky-600 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-400"
                          title="Abrir reunião"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
