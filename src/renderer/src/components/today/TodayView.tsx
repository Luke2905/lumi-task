import { useRef, useState } from 'react'
import { format, isToday, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  AlertCircle,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Clock,
  Cookie,
  ExternalLink,
  Gamepad2,
  GanttChart,
  Heart,
  Kanban,
  ListTodo,
  Plus
} from 'lucide-react'
import type { MascotMood, MascotPose } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import {
  CYCLABLE_POSES,
  MASCOT_POSE_META,
  MASCOT_SKIN_META
} from '../../utils/mascotCosmetics'
import { PRIORITY_META, PROVIDER_META, formatShortDate, isTaskOverdue } from '../../utils/taskUi'
import { LumiAvatar } from '../mascot/LumiAvatar'

const POSE_REACTIONS: Record<MascotPose, string> = {
  auto: 'Modo automático: mudo de pose conforme o ritmo!',
  stand: 'Pronto e atento ao que vier hoje.',
  wave: 'Oi! Vamos fazer um ótimo dia?',
  sit: 'Sentadinho acompanhando você trabalhar.',
  focus: 'Modo Foco Zen ativado. Respiração calma...',
  think: 'Hmm... analisando as prioridades do dia.',
  celebrate: 'Uhuul! Energia lá em cima!',
  salute: 'Missão aceita! Pode contar comigo.',
  stretch: 'Hora de alongar os ombros e respirar!',
  dance: 'Solta o som que hoje o dia rende!'
}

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
    updateSettings,
    setSelectedTaskId,
    setActiveView,
    openGuide,
    loadSampleWorkspace,
    interactMascot,
    showToast
  } = useAppStore()

  const [quickTitle, setQuickTitle] = useState('')
  const [previewMood, setPreviewMood] = useState<MascotMood>('idle')
  const [speechText, setSpeechText] = useState<string | null>(null)
  const speechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const todayStr = format(new Date(), 'yyyy-MM-dd')

  const openTasks = tasks.filter((t) => t.status !== 'done')
  const overdue = openTasks.filter((t) => isTaskOverdue(t.dueDate, t.status))
  const todayTasks = openTasks.filter((t) => t.dueDate === todayStr)
  const completedCount = tasks.filter((t) => t.status === 'done').length
  const totalTasksCount = tasks.length
  const completionPct =
    totalTasksCount > 0 ? Math.round((completedCount / totalTasksCount) * 100) : 0

  const todayEvents = events
    .filter((ev) => {
      try {
        return isToday(parseISO(ev.startAt))
      } catch {
        return false
      }
    })
    .sort((a, b) => a.startAt.localeCompare(b.startAt))

  const prioritizedTasks = [
    ...overdue,
    ...todayTasks,
    ...openTasks.filter((t) => !overdue.includes(t) && !todayTasks.includes(t)).slice(0, 5)
  ]

  const sayTemporary = (msg: string, ms = 2600): void => {
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current)
    setSpeechText(msg)
    speechTimerRef.current = setTimeout(() => setSpeechText(null), ms)
  }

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
    setPreviewMood('happy')
    sayTemporary('Boa! Tarefa anotada para hoje.')
    setTimeout(() => setPreviewMood('idle'), 1800)
    showToast('Tarefa adicionada para hoje.')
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
    if (!isDone) {
      setPreviewMood('happy')
      sayTemporary(`Mandou bem em "${task.title}"! +25 XP`)
      setTimeout(() => setPreviewMood('idle'), 2000)
    }
  }

  const triggerCare = async (type: 'pet' | 'feed' | 'play'): Promise<void> => {
    const moodMap = { pet: 'petted', feed: 'eating', play: 'playing' } as const
    const textMap = {
      pet: 'Hehe! Obrigado pelo carinho!',
      feed: 'Nham! Energia recarregada!',
      play: 'Bora dançar e espantar o cansaço!'
    }
    if (settings?.mascotSleepMode) {
      await updateSettings({ mascotSleepMode: false })
    }
    setPreviewMood(moodMap[type])
    sayTemporary(textMap[type])
    await interactMascot(type)
    setTimeout(() => setPreviewMood('idle'), 2200)
  }

  const handleSelectPose = async (nextPose: MascotPose): Promise<void> => {
    setPreviewMood('idle')
    sayTemporary(POSE_REACTIONS[nextPose])
    await updateSettings({ mascotPose: nextPose, mascotSleepMode: false })
  }

  const activePose: MascotPose = settings?.mascotPose ?? 'auto'
  const activeSkin = settings?.mascotSkin ?? 'classic'
  const skinPalette = MASCOT_SKIN_META[activeSkin] ?? MASCOT_SKIN_META.classic
  const xpRequired = (mascotStats?.level ?? 1) * 100

  return (
    <div className="h-full overflow-y-auto px-6 py-5 max-w-6xl w-full mx-auto space-y-5">
      {/* Top Interactive Companion Studio + Header */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr]">
          {/* Left: Lively Lumi Stage */}
          <div
            className="lumi-dot-stage relative p-4 flex flex-col items-center justify-between border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-[#232C3B]"
            style={{
              background: `radial-gradient(circle at 50% 48%, ${skinPalette.glow}, transparent 72%)`
            }}
          >
            {/* Dynamic Speech Pill */}
            <div className="min-h-[28px] flex items-center justify-center w-full">
              <div className="px-3 py-1 rounded-full bg-white/95 dark:bg-[#0F141D]/95 border border-slate-200/90 dark:border-slate-700/80 text-[11px] font-medium text-slate-700 dark:text-slate-200 shadow-xs text-center truncate max-w-[235px]">
                {speechText ??
                  (settings?.mascotSleepMode
                    ? 'Tirando uma soneca... Zzz'
                    : `${MASCOT_POSE_META[activePose].label} · ${MASCOT_POSE_META[activePose].hint}`)}
              </div>
            </div>

            {/* Interactive Lumi Figure */}
            <button
              onClick={() => void triggerCare('pet')}
              title="Clique no Lumi para fazer carinho!"
              className="my-1 transition-transform active:scale-95 focus:outline-none"
            >
              <LumiAvatar
                dimensional
                mood={settings?.mascotSleepMode ? 'sleepy' : previewMood}
                pose={activePose}
                skin={activeSkin}
                face={settings?.mascotFace}
                size={124}
                followCursor={true}
                level={mascotStats?.level ?? 1}
              />
            </button>

            {/* Tactile Care Actions */}
            <div className="flex items-center gap-1.5 w-full justify-center">
              <button
                onClick={() => void triggerCare('pet')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#1A2230] border border-slate-200 dark:border-slate-700/80 hover:border-rose-300 dark:hover:border-rose-500/50 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-2xs transition"
              >
                <Heart className="w-3.5 h-3.5 text-rose-500" /> Carinho
              </button>
              <button
                onClick={() => void triggerCare('feed')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#1A2230] border border-slate-200 dark:border-slate-700/80 hover:border-amber-300 dark:hover:border-amber-500/50 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-2xs transition"
              >
                <Cookie className="w-3.5 h-3.5 text-amber-500" /> Lanche
              </button>
              <button
                onClick={() => void triggerCare('play')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#1A2230] border border-slate-200 dark:border-slate-700/80 hover:border-sky-300 dark:hover:border-sky-500/50 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-2xs transition"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-sky-500" /> Brincar
              </button>
            </div>
          </div>

          {/* Right: Day Header + Mascot Vital Bars + Instant Pose Switcher */}
          <div className="p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  {format(new Date(), "EEEE, dd 'de' MMMM", { locale: ptBR })}
                </p>
                <h1 className="text-2xl font-bold tracking-tight mt-0.5">Painel de Hoje</h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveView('kanban')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50/80 dark:bg-[#1A2230] hover:border-sky-400/60 text-xs font-semibold transition"
                >
                  <Kanban className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" /> Kanban
                </button>
                <button
                  onClick={() => setActiveView('gantt')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50/80 dark:bg-[#1A2230] hover:border-sky-400/60 text-xs font-semibold transition"
                >
                  <GanttChart className="w-3.5 h-3.5 text-amber-500" /> Cronograma
                </button>
                <button
                  onClick={() => setActiveView('calendar')}
                  className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold"
                >
                  <CalendarIcon className="w-3.5 h-3.5" /> Calendário
                </button>
              </div>
            </div>

            {/* Companion Stats Strip */}
            {mascotStats && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50/90 dark:bg-[#10151E] border border-slate-200/70 dark:border-[#222B3A] text-xs tabular-nums">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-medium text-slate-500 dark:text-slate-400">Energia</span>
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      {mascotStats.energy}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-300"
                      style={{ width: `${mascotStats.energy}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-medium text-slate-500 dark:text-slate-400">Humor</span>
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      {mascotStats.happiness}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-400 to-pink-500 transition-all duration-300"
                      style={{ width: `${mascotStats.happiness}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-medium text-slate-500 dark:text-slate-400">
                      Nível {mascotStats.level}
                    </span>
                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                      {mascotStats.xp}/{xpRequired} XP
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, (mascotStats.xp / xpRequired) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Instant Interactive Pose Bar */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Poses do {settings?.mascotName ?? 'Lumi'} (clique para testar)
                </span>
                <button
                  onClick={() => setActiveView('settings')}
                  className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Skins & Visor →
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['auto', ...CYCLABLE_POSES] as MascotPose[]).map((pKey) => {
                  const isSelected = activePose === pKey
                  return (
                    <button
                      key={pKey}
                      onClick={() => void handleSelectPose(pKey)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition active:scale-95 ${
                        isSelected
                          ? 'bg-sky-600 text-white border-sky-600 shadow-xs dark:bg-sky-500 dark:border-sky-400 dark:text-slate-950 font-semibold'
                          : 'bg-white dark:bg-[#1A2230] border-slate-200 dark:border-[#2A3547] text-slate-600 dark:text-slate-300 hover:border-sky-400/70'
                      }`}
                    >
                      {MASCOT_POSE_META[pKey].label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Crisp Summary Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
        <div className="surface-card rounded-xl p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <ListTodo className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Em aberto</div>
            <div className="text-xl font-bold leading-tight">{openTasks.length}</div>
          </div>
        </div>

        <div className="surface-card rounded-xl p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Concluídas</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {completionPct}%
              </span>
            </div>
            <div className="text-xl font-bold leading-tight">{completedCount}</div>
          </div>
        </div>

        <div className="surface-card rounded-xl p-3.5 flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              overdue.length > 0
                ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                : 'bg-slate-500/10 text-slate-400'
            }`}
          >
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Atrasadas</div>
            <div
              className={`text-xl font-bold leading-tight ${
                overdue.length > 0 ? 'text-rose-600 dark:text-rose-400' : ''
              }`}
            >
              {overdue.length}
            </div>
          </div>
        </div>

        <div className="surface-card rounded-xl p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Eventos hoje</div>
            <div className="text-xl font-bold leading-tight">{todayEvents.length}</div>
          </div>
        </div>
      </div>

      {/* Quick Task Input */}
      <form
        onSubmit={handleQuickAdd}
        className="surface-card rounded-xl px-3.5 py-2.5 flex items-center gap-3 focus-within:border-sky-500 dark:focus-within:border-sky-400 transition"
      >
        <div className="w-7 h-7 rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
          <Plus className="w-4 h-4" />
        </div>
        <input
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Adicionar nova tarefa para hoje... (pressione Enter)"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={!quickTitle.trim()}
          className="btn-primary px-4 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-40"
        >
          Adicionar
        </button>
      </form>

      {/* Two Main Columns: Tasks & Today Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5 items-start">
        {/* Tasks List */}
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-[#232C3B] flex items-center justify-between">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              Foco & Pendências
            </h2>
            <button
              onClick={() => setActiveView('kanban')}
              className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              Ver quadro completo →
            </button>
          </div>

          {prioritizedTasks.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="text-sm font-semibold">Tudo em dia por aqui!</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Adicione uma tarefa no campo acima, chame o Lumi com{' '}
                <kbd className="font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  Ctrl+Shift+Espaço
                </kbd>{' '}
                ou carregue um workspace de demonstração.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  onClick={() => openGuide('start')}
                  className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Primeiros passos
                </button>
                <button
                  onClick={() => loadSampleWorkspace()}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition"
                >
                  Carregar exemplo
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#1F2735]">
              {prioritizedTasks.map((t) => {
                const isLate = isTaskOverdue(t.dueDate, t.status)
                const pMeta = PRIORITY_META[t.priority]
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/80 dark:hover:bg-[#1A2230]/70 transition group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        onClick={() => void toggleDone(t.id, t.status === 'done')}
                        className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-600 hover:border-emerald-500 hover:bg-emerald-500/10 flex items-center justify-center shrink-0 transition group/chk"
                        title="Concluir tarefa"
                      >
                        <Check className="w-3 h-3 text-emerald-500 opacity-0 group-hover/chk:opacity-100 transition" />
                      </button>
                      <button
                        onClick={() => setSelectedTaskId(t.id)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-sm font-medium truncate group-hover:text-sky-600 dark:group-hover:text-sky-400 transition">
                          {t.title}
                        </div>
                        {(t.dueDate || t.subtasks.length > 0) && (
                          <div className="flex items-center gap-2.5 mt-0.5 text-xs text-slate-400 tabular-nums">
                            {t.dueDate && (
                              <span
                                className={`inline-flex items-center gap-1 ${
                                  isLate ? 'text-rose-500 font-medium' : ''
                                }`}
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
                        )}
                      </button>
                    </div>
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${pMeta.badgeClass}`}
                    >
                      {pMeta.label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Today Schedule */}
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-[#232C3B] flex items-center justify-between">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              Agenda de Hoje
            </h2>
            <button
              onClick={() => setActiveView('calendar')}
              className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              Abrir calendário →
            </button>
          </div>

          {todayEvents.length === 0 ? (
            <div className="py-10 px-5 text-center space-y-2">
              <div className="text-xs text-slate-400">Nenhum compromisso agendado para hoje.</div>
              <button
                onClick={() => openGuide('oauth')}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                Conectar Google Calendar ou Outlook
              </button>
            </div>
          ) : (
            <div className="p-3 space-y-2">
              {todayEvents.map((ev) => {
                const startTime = format(parseISO(ev.startAt), 'HH:mm')
                const endTime = format(parseISO(ev.endAt), 'HH:mm')
                const pMeta = PROVIDER_META[ev.provider]
                return (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-[#10151E] border border-slate-200/70 dark:border-[#222B3A]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-1 h-9 rounded-full shrink-0"
                        style={{ backgroundColor: ev.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{ev.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          {startTime} – {endTime}
                          {ev.location ? ` · ${ev.location}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${pMeta.pillClass}`}
                      >
                        {pMeta.label}
                      </span>
                      {ev.meetingUrl && (
                        <button
                          onClick={() => window.api.openExternalUrl(ev.meetingUrl!)}
                          className="p-1.5 rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400 hover:bg-sky-500/20 transition"
                          title="Entrar na reunião"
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
