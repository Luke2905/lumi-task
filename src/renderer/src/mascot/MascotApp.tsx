import { useEffect, useRef, useState } from 'react'
import { format, isToday, parseISO } from 'date-fns'
import {
  BatteryCharging,
  Calendar,
  CheckCircle2,
  Cookie,
  ExternalLink,
  Gamepad2,
  Heart,
  ListTodo,
  Maximize2,
  MessageSquare,
  Moon,
  Palette,
  PersonStanding,
  Plus,
  Send,
  Sun,
  Timer,
  X
} from 'lucide-react'
import type {
  MascotExecutedAction,
  MascotFace,
  MascotInteractionType,
  MascotMood,
  MascotPose,
  MascotReminderPayload,
  MascotSkin,
  WorkspaceSnapshot
} from '@shared/types'
import { LumiAvatar } from '../components/mascot/LumiAvatar'
import {
  CYCLABLE_POSES,
  MASCOT_FACE_META,
  MASCOT_POSE_META,
  MASCOT_SKIN_META
} from '../utils/mascotCosmetics'

type PanelTab = 'today' | 'agenda' | 'chat'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  actions?: MascotExecutedAction[]
}

const SUGGESTION_CHIPS = [
  'O que tenho hoje?',
  'Organizar meu dia',
  'Criar tarefa revisar relatório amanhã prioridade alta',
  'Agendar reunião amanhã às 15h'
]

const REACTION_LINES: Record<MascotInteractionType, string[]> = {
  pet: [
    'Hehe! Gostei do carinho!',
    'Bip-bop contente por aqui!',
    'Energia boa recarregada!'
  ],
  feed: [
    'Nham! Biscoito crocante!',
    'Bateria recarregada para mais tarefas!',
    'Combustível reposto!'
  ],
  play: [
    'Pausa rápida faz bem para o foco!',
    'Soltando o esqueleto metálico!',
    'Bora voltar com ritmo total!'
  ],
  focus_complete: ['Ciclo de foco concluído! +35 XP!']
}

export function MascotApp() {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null)
  const [mode, setMode] = useState<'compact' | 'bubble' | 'panel'>('compact')
  const [activeTab, setActiveTab] = useState<PanelTab>('chat')
  const [mood, setMood] = useState<MascotMood>('idle')
  const [hovered, setHovered] = useState(false)
  const [reminder, setReminder] = useState<MascotReminderPayload | null>(null)
  const [reactionText, setReactionText] = useState<string | null>(null)
  const [isAutoSleeping, setIsAutoSleeping] = useState(false)
  const [showCosmetics, setShowCosmetics] = useState(false)

  const [focusSecondsLeft, setFocusSecondsLeft] = useState<number | null>(null)
  const [quickTaskTitle, setQuickTaskTitle] = useState('')
  const [prompt, setPrompt] = useState('')
  const [thinking, setThinking] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Oi! Sou o Lumi. Pode pedir tarefas, checar sua agenda, cuidar de mim ou escolher uma pose acima!'
    }
  ])

  const dragRef = useRef<{ active: boolean; moved: boolean; lastX: number; lastY: number }>({
    active: false,
    moved: false,
    lastX: 0,
    lastY: 0
  })
  const chatEndRef = useRef<HTMLDivElement | null>(null)
  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastActivityRef = useRef<number>(Date.now())

  const registerActivity = (wakeGreeting = false): void => {
    lastActivityRef.current = Date.now()
    if (isAutoSleeping) {
      setIsAutoSleeping(false)
      if (wakeGreeting) {
        triggerTempMood('happy', 'Opa, acordei!')
      }
    }
  }

  const refreshData = async (): Promise<void> => {
    const data = await window.api.getWorkspace()
    setSnapshot(data)
  }

  useEffect(() => {
    void refreshData()
    const unsubData = window.api.onDataChanged(() => void refreshData())
    const unsubNav = window.api.onNavigateView((target) => {
      if (target === 'chat' || target === 'today' || target === 'agenda') {
        setMode('panel')
        setActiveTab(target)
      }
    })
    const unsubReminder = window.api.onMascotReminder((payload) => {
      setReminder(payload)
      setMood('alert')
      setMode((curr) => {
        if (curr === 'compact') {
          void window.api.setMascotExpanded('bubble')
          return 'bubble'
        }
        return curr
      })
    })
    const unsubCelebrate = window.api.onMascotCelebrate((taskTitle) => {
      triggerTempMood('happy', `Mandou bem em "${taskTitle}"! +25 XP`)
    })

    return () => {
      unsubData()
      unsubNav()
      unsubReminder()
      unsubCelebrate()
    }
  }, [])

  // Sync light/dark theme in mascot window
  useEffect(() => {
    const theme = snapshot?.settings.theme
    if (!theme) return
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const isDark = theme === 'dark' || (theme === 'system' && prefersDark)
    document.documentElement.classList.toggle('dark', isDark)
  }, [snapshot?.settings.theme])

  // Focus timer countdown
  useEffect(() => {
    if (focusSecondsLeft === null) return
    if (focusSecondsLeft <= 0) {
      setFocusSecondsLeft(null)
      void handleInteract('focus_complete')
      return
    }
    const timer = setTimeout(() => setFocusSecondsLeft((s) => (s !== null ? s - 1 : null)), 1000)
    return () => clearTimeout(timer)
  }, [focusSecondsLeft])

  // Auto-sleep when idle in compact mode (only when pose === 'auto')
  useEffect(() => {
    const sleepMins = snapshot?.settings.mascotSleepMinutes ?? 3
    if (sleepMins <= 0 || (snapshot?.settings.mascotPose ?? 'auto') !== 'auto') {
      setIsAutoSleeping(false)
      return
    }
    const interval = setInterval(() => {
      if (mode === 'compact' && !hovered && !thinking && focusSecondsLeft === null) {
        if (Date.now() - lastActivityRef.current >= sleepMins * 60_000) {
          setIsAutoSleeping(true)
        }
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [
    mode,
    hovered,
    thinking,
    focusSecondsLeft,
    snapshot?.settings.mascotSleepMinutes,
    snapshot?.settings.mascotPose
  ])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, activeTab])

  const triggerTempMood = (nextMood: MascotMood, text?: string): void => {
    if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current)
    setMood(nextMood)
    if (text) setReactionText(text)
    reactionTimerRef.current = setTimeout(() => {
      setMood('idle')
      setReactionText(null)
    }, 2200)
  }

  const handleInteract = async (type: MascotInteractionType): Promise<void> => {
    registerActivity()
    if (snapshot?.settings.mascotSleepMode) {
      await window.api.updateSettings({ mascotSleepMode: false })
    }
    const res = await window.api.interactMascot(type)
    setSnapshot((prev) => (prev ? { ...prev, mascotStats: res.stats } : prev))
    const lines = REACTION_LINES[type]
    const line = res.leveledUp
      ? `Subi para o Nível ${res.stats.level}!`
      : lines[Math.floor(Math.random() * lines.length)]

    const nextMood: MascotMood =
      type === 'pet'
        ? 'petted'
        : type === 'feed'
          ? 'eating'
          : type === 'play'
            ? 'playing'
            : 'happy'

    triggerTempMood(nextMood, line)
  }

  const setPoseSetting = async (nextPose: MascotPose, announce = true): Promise<void> => {
    registerActivity()
    setIsAutoSleeping(false)
    setMood('idle')
    // Instant optimistic update so Lumi changes pose in 0ms
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            settings: { ...prev.settings, mascotPose: nextPose, mascotSleepMode: false }
          }
        : prev
    )
    if (announce) {
      setReactionText(`Pose: ${MASCOT_POSE_META[nextPose].label}`)
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current)
      reactionTimerRef.current = setTimeout(() => setReactionText(null), 1600)
    }
    const updated = await window.api.updateSettings({
      mascotPose: nextPose,
      mascotSleepMode: false
    })
    setSnapshot((prev) => (prev ? { ...prev, settings: updated } : prev))
  }

  const cyclePoseQuick = async (): Promise<void> => {
    const current = snapshot?.settings.mascotPose ?? 'auto'
    const currentIdx = CYCLABLE_POSES.indexOf(current as Exclude<MascotPose, 'auto'>)
    const nextPose = CYCLABLE_POSES[(currentIdx + 1) % CYCLABLE_POSES.length]
    await setPoseSetting(nextPose, true)
  }

  const openPanel = async (tab: PanelTab = activeTab): Promise<void> => {
    registerActivity()
    setReminder(null)
    setActiveTab(tab)
    setMode('panel')
    await window.api.setMascotExpanded('panel')
  }

  const closeToCompact = async (): Promise<void> => {
    registerActivity()
    setReminder(null)
    setHovered(false)
    setShowCosmetics(false)
    setMood('idle')
    setMode('compact')
    await window.api.setMascotExpanded('compact')
    window.api.setMascotIgnoreMouse(true)
  }

  const toggleManualSleep = async (): Promise<void> => {
    const next = !(snapshot?.settings.mascotSleepMode ?? false)
    setSnapshot((prev) =>
      prev ? { ...prev, settings: { ...prev.settings, mascotSleepMode: next } } : prev
    )
    const updated = await window.api.updateSettings({ mascotSleepMode: next })
    setSnapshot((prev) => (prev ? { ...prev, settings: updated } : prev))
    if (next) {
      setIsAutoSleeping(false)
      setReactionText('Modo soneca ativado... Zzz')
      setTimeout(() => setReactionText(null), 1600)
    } else {
      registerActivity(true)
    }
  }

  const handlePointerDown = (e: React.PointerEvent): void => {
    if (mode !== 'compact' || e.button !== 0) return
    const targetEl = e.currentTarget as HTMLElement
    try {
      targetEl.setPointerCapture(e.pointerId)
    } catch {
      // Ignore if pointer capture is unavailable
    }

    dragRef.current = {
      active: true,
      moved: false,
      lastX: e.screenX,
      lastY: e.screenY
    }
    setMood('dragging')

    const onMove = (ev: PointerEvent): void => {
      if (!dragRef.current.active) return
      const dx = ev.screenX - dragRef.current.lastX
      const dy = ev.screenY - dragRef.current.lastY
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        dragRef.current.moved = true
      }
      dragRef.current.lastX = ev.screenX
      dragRef.current.lastY = ev.screenY
      if (dx !== 0 || dy !== 0) {
        window.api.moveMascotBy(dx, dy)
      }
    }

    const onUp = (ev: PointerEvent): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      try {
        if (targetEl.hasPointerCapture(ev.pointerId)) {
          targetEl.releasePointerCapture(ev.pointerId)
        }
      } catch {
        // Ignore
      }
      const wasMoved = dragRef.current.moved
      dragRef.current.active = false
      setMood('idle')
      if (!wasMoved) {
        void openPanel('chat')
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const sendPrompt = async (text: string): Promise<void> => {
    const clean = text.trim()
    if (!clean || thinking) return

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', content: clean }
    setMessages((prev) => [...prev, userMsg])
    setPrompt('')
    setThinking(true)
    setMood('thinking')

    try {
      const res = await window.api.askMascot({
        prompt: clean,
        history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content }))
      })
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          actions: res.actions
        }
      ])
      if (res.mood === 'happy') {
        triggerTempMood('happy')
      } else {
        setMood(res.mood)
      }
      await refreshData()
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'Não consegui processar esse pedido agora. Tente novamente!'
        }
      ])
      setMood('idle')
    } finally {
      setThinking(false)
    }
  }

  const openTasks = (snapshot?.tasks ?? []).filter((t) => t.status !== 'done')
  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const todayTasks = openTasks.filter((t) => !t.dueDate || t.dueDate <= todayStr)
  const upcomingEvents = (snapshot?.events ?? [])
    .filter((ev) => ev.endAt >= new Date().toISOString())
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
    .slice(0, 8)

  const stats = snapshot?.mascotStats ?? {
    energy: 80,
    happiness: 85,
    xp: 0,
    level: 1,
    tasksCompletedCount: 0,
    lastInteractionAt: ''
  }

  const skin: MascotSkin = snapshot?.settings.mascotSkin ?? 'classic'
  const face: MascotFace = snapshot?.settings.mascotFace ?? 'cute'
  const pose: MascotPose = snapshot?.settings.mascotPose ?? 'auto'
  const skinPalette = MASCOT_SKIN_META[skin] ?? MASCOT_SKIN_META.classic
  const manualSleep = snapshot?.settings.mascotSleepMode ?? false
  const autoTired = pose === 'auto' && (isAutoSleeping || stats.energy < 35)
  const isSleeping = manualSleep || autoTired

  const effectiveMood: MascotMood = mood === 'idle' && isSleeping ? 'sleepy' : mood

  const completeTaskFromMascot = async (taskId: string): Promise<void> => {
    const task = snapshot?.tasks.find((t) => t.id === taskId)
    if (!task || !snapshot) return
    const doneCol = snapshot.columns.find(
      (c) => c.projectId === task.projectId && c.statusMapping === 'done'
    )
    await window.api.updateTask({
      id: task.id,
      columnId: doneCol?.id ?? task.columnId,
      status: 'done',
      progress: 100
    })
    triggerTempMood('happy', '+25 XP! Tarefa concluída!')
    await refreshData()
  }

  const handleQuickAddTask = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!quickTaskTitle.trim() || !snapshot) return
    const col = snapshot.columns.find((c) => c.statusMapping === 'todo') ?? snapshot.columns[0]
    if (!col) return
    await window.api.createTask({
      projectId: col.projectId,
      columnId: col.id,
      title: quickTaskTitle.trim(),
      startDate: todayStr,
      dueDate: todayStr
    })
    setQuickTaskTitle('')
    triggerTempMood('happy', 'Anotado para hoje!')
    await refreshData()
  }

  const formatTimer = (secs: number): string => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  // COMPACT FLOATING MODE
  if (mode === 'compact') {
    return (
      <div className="w-full h-full flex flex-col items-center justify-end pb-1.5 select-none bg-transparent">
        <div
          onMouseEnter={() => {
            setHovered(true)
            registerActivity(false)
            window.api.setMascotIgnoreMouse(false)
          }}
          onMouseLeave={() => {
            if (!dragRef.current.active) {
              setHovered(false)
              lastActivityRef.current = Date.now()
              window.api.setMascotIgnoreMouse(true)
            }
          }}
          className="flex flex-col items-center gap-1"
        >
          {/* Speech bubble */}
          {reactionText && (
            <div className="px-2.5 py-1 rounded-xl bg-slate-900/95 text-white border border-white/15 text-[10px] font-medium shadow-lg max-w-[162px] text-center leading-tight">
              {reactionText}
            </div>
          )}

          {/* Hover Quick Dock */}
          {hovered && !reactionText && (
            <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-slate-900/92 text-white shadow-lg border border-white/15 backdrop-blur-md">
              <button
                onClick={() => void handleInteract('pet')}
                title="Fazer carinho"
                className="p-1.5 rounded-full hover:bg-white/15 transition"
              >
                <Heart className="w-3.5 h-3.5 text-rose-400" />
              </button>
              <button
                onClick={() => void handleInteract('feed')}
                title="Dar lanche"
                className="p-1.5 rounded-full hover:bg-white/15 transition"
              >
                <Cookie className="w-3.5 h-3.5 text-amber-400" />
              </button>
              <button
                onClick={() => void cyclePoseQuick()}
                title={`Mudar pose (atual: ${MASCOT_POSE_META[pose].label})`}
                className="p-1.5 rounded-full hover:bg-white/15 transition"
              >
                <PersonStanding className="w-3.5 h-3.5 text-sky-300" />
              </button>
              <button
                onClick={() => void toggleManualSleep()}
                title={manualSleep ? 'Acordar' : 'Modo soneca'}
                className="p-1.5 rounded-full hover:bg-white/15 transition"
              >
                {manualSleep ? (
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-slate-300" />
                )}
              </button>
              <button
                onClick={() => void openPanel('today')}
                title="Tarefas de hoje"
                className="p-1.5 rounded-full hover:bg-white/15 transition"
              >
                <ListTodo className="w-3.5 h-3.5 text-emerald-400" />
              </button>
            </div>
          )}

          {/* Mascot Figure */}
          <div
            onPointerDown={handlePointerDown}
            onContextMenu={(e) => {
              e.preventDefault()
              void handleInteract('pet')
            }}
            className="relative cursor-pointer"
            title="Clique: abrir painel • Clique direito: carinho • Arraste: mover"
          >
            <LumiAvatar
              mood={effectiveMood}
              pose={pose}
              skin={skin}
              face={face}
              size={144}
              dimensional
              followCursor={!isSleeping}
              level={stats.level}
              focusActive={focusSecondsLeft !== null}
            />
            {todayTasks.length > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-5 h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-md border-2 border-white tabular-nums">
                {todayTasks.length}
              </span>
            )}
            {focusSecondsLeft !== null && (
              <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-sky-600 text-white text-[9px] font-mono font-bold shadow tabular-nums">
                {formatTimer(focusSecondsLeft)}
              </span>
            )}
          </div>
        </div>
      </div>
    )
  }

  // PROACTIVE REMINDER BUBBLE MODE
  if (mode === 'bubble' && reminder) {
    return (
      <div
        onMouseEnter={() => window.api.setMascotIgnoreMouse(false)}
        onMouseLeave={() => window.api.setMascotIgnoreMouse(true)}
        className="w-full h-full flex flex-col items-end justify-end p-2 bg-transparent"
      >
        <div className="w-full rounded-2xl bg-slate-900/95 text-white border border-amber-400/40 shadow-2xl p-3.5 space-y-2 backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                Lembrete · {snapshot?.settings.mascotName ?? 'Lumi'}
              </div>
              <div className="text-sm font-bold leading-snug mt-0.5">{reminder.title}</div>
              <div className="text-xs text-slate-300">{reminder.subtitle}</div>
            </div>
            <button
              onClick={() => void closeToCompact()}
              className="p-1 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              onClick={() => void openPanel('agenda')}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs"
            >
              Ver Agenda
            </button>
            {reminder.meetingUrl && (
              <button
                onClick={() => void window.api.openExternalUrl(reminder.meetingUrl!)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-xs font-semibold"
              >
                <ExternalLink className="w-3 h-3" /> Entrar
              </button>
            )}
          </div>
        </div>
        <div onClick={() => void openPanel('chat')} className="cursor-pointer mt-1">
          <LumiAvatar
            dimensional
            mood="alert"
            pose={pose}
            skin={skin}
            face={face}
            size={84}
            followCursor={false}
            level={stats.level}
          />
        </div>
      </div>
    )
  }

  // EXPANDED PANEL MODE
  const xpRequired = stats.level * 100

  return (
    <div className="w-full h-full p-2 bg-transparent">
      <div className="w-full h-full rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200/90 dark:border-[#242F40] shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Stage Header */}
        <div
          className="lumi-dot-stage px-3.5 py-2.5 border-b border-slate-200/80 dark:border-[#222C3C] flex items-center justify-between gap-2"
          style={{
            background: `radial-gradient(circle at 18% 50%, ${skinPalette.glow}, transparent 68%)`
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => void handleInteract('pet')}
              title="Clique no Lumi para fazer carinho"
              className="w-15 h-15 rounded-xl bg-white/90 dark:bg-[#0E131B] border border-slate-200/90 dark:border-[#253042] flex items-center justify-center shrink-0 shadow-2xs hover:border-sky-400/60 transition"
            >
              <LumiAvatar
                dimensional
                mood={effectiveMood}
                pose={pose}
                skin={skin}
                face={face}
                size={58}
                followCursor={true}
                level={stats.level}
                focusActive={focusSecondsLeft !== null}
              />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm leading-tight truncate">
                  {snapshot?.settings.mascotName ?? 'Lumi'}
                </span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-sky-500/12 text-sky-700 dark:text-sky-300 tabular-nums">
                  Nv.{stats.level}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[175px] mt-0.5">
                {reactionText ??
                  (thinking
                    ? 'Pensando...'
                    : manualSleep
                      ? 'Soneca ativa (Zzz)'
                      : `${MASCOT_POSE_META[pose].label} · ${MASCOT_POSE_META[pose].hint}`)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setShowCosmetics((v) => !v)}
              title="Skins e expressões"
              className={`p-1.5 rounded-lg border transition ${
                showCosmetics
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white/80 dark:bg-[#1B2331] border-slate-200 dark:border-[#2A3547] text-slate-600 dark:text-slate-300 hover:border-sky-400'
              }`}
            >
              <Palette className="w-4 h-4" />
            </button>
            <button
              onClick={() => void toggleManualSleep()}
              title={manualSleep ? 'Acordar Lumi' : 'Modo Soneca'}
              className={`p-1.5 rounded-lg border transition ${
                manualSleep
                  ? 'bg-amber-500 text-white border-amber-500'
                  : 'bg-white/80 dark:bg-[#1B2331] border-slate-200 dark:border-[#2A3547] text-slate-600 dark:text-slate-300 hover:border-amber-400'
              }`}
            >
              <Moon className="w-4 h-4" />
            </button>
            <button
              onClick={() => void window.api.openMainWindow('today')}
              title="Abrir painel principal"
              className="p-1.5 rounded-lg bg-white/80 dark:bg-[#1B2331] border border-slate-200 dark:border-[#2A3547] text-slate-600 dark:text-slate-300 hover:border-sky-400 transition"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => void closeToCompact()}
              title="Recolher mascote"
              className="p-1.5 rounded-lg bg-white/80 dark:bg-[#1B2331] border border-slate-200 dark:border-[#2A3547] text-slate-600 dark:text-slate-300 hover:border-rose-400 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cosmetics Drawer */}
        {showCosmetics && (
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#10151E] border-b border-slate-200 dark:border-[#222C3C] space-y-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Acabamento
              </div>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(MASCOT_SKIN_META) as MascotSkin[]).map((sKey) => {
                  const s = MASCOT_SKIN_META[sKey]
                  const active = skin === sKey
                  return (
                    <button
                      key={sKey}
                      onClick={async () => {
                        setSnapshot((prev) =>
                          prev
                            ? { ...prev, settings: { ...prev.settings, mascotSkin: sKey } }
                            : prev
                        )
                        const updated = await window.api.updateSettings({ mascotSkin: sKey })
                        setSnapshot((prev) => (prev ? { ...prev, settings: updated } : prev))
                      }}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10.5px] font-medium border transition ${
                        active
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white dark:bg-[#18202D] border-slate-200 dark:border-[#2A3547] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15"
                        style={{ background: s.swatch }}
                      />
                      {s.label}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Expressão do visor
              </div>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(MASCOT_FACE_META) as MascotFace[]).map((fKey) => (
                  <button
                    key={fKey}
                    onClick={async () => {
                      setSnapshot((prev) =>
                        prev ? { ...prev, settings: { ...prev.settings, mascotFace: fKey } } : prev
                      )
                      const updated = await window.api.updateSettings({ mascotFace: fKey })
                      setSnapshot((prev) => (prev ? { ...prev, settings: updated } : prev))
                    }}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-medium border transition ${
                      face === fKey
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white dark:bg-[#18202D] border-slate-200 dark:border-[#2A3547] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {MASCOT_FACE_META[fKey].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Always-Accessible Pose Strip + Care Bar */}
        <div className="px-3.5 py-2.5 bg-slate-50/70 dark:bg-[#10151E]/80 border-b border-slate-200/80 dark:border-[#222C3C] space-y-2">
          {/* Quick Horizontal Pose Strip */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {(['auto', ...CYCLABLE_POSES] as MascotPose[]).map((pKey) => {
              const active = pose === pKey
              return (
                <button
                  key={pKey}
                  onClick={() => void setPoseSetting(pKey, true)}
                  className={`shrink-0 px-2 py-1 rounded-md text-[10.5px] font-medium border transition active:scale-95 ${
                    active
                      ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-400 font-semibold'
                      : 'bg-white dark:bg-[#19212E] border-slate-200 dark:border-[#2A3547] text-slate-600 dark:text-slate-300 hover:border-sky-400/60'
                  }`}
                >
                  {MASCOT_POSE_META[pKey].label}
                </button>
              )
            })}
          </div>

          {/* Vital Bars */}
          <div className="grid grid-cols-3 gap-2.5 text-[10px] tabular-nums">
            <div>
              <div className="flex justify-between text-slate-500 mb-0.5">
                <span className="flex items-center gap-0.5">
                  <BatteryCharging className="w-3 h-3 text-amber-500" /> Energia
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {stats.energy}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all"
                  style={{ width: `${stats.energy}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-slate-500 mb-0.5">
                <span className="flex items-center gap-0.5">
                  <Heart className="w-3 h-3 text-rose-500" /> Humor
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {stats.happiness}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{ width: `${stats.happiness}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-slate-500 mb-0.5">
                <span>XP</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {stats.xp}/{xpRequired}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all"
                  style={{ width: `${Math.min(100, (stats.xp / xpRequired) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Care Buttons */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              onClick={() => void handleInteract('pet')}
              className="flex items-center justify-center gap-1 py-1 rounded-lg bg-white dark:bg-[#19212E] border border-slate-200 dark:border-[#2A3547] hover:border-rose-300 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition"
            >
              <Heart className="w-3 h-3 text-rose-500" /> Carinho
            </button>
            <button
              onClick={() => void handleInteract('feed')}
              className="flex items-center justify-center gap-1 py-1 rounded-lg bg-white dark:bg-[#19212E] border border-slate-200 dark:border-[#2A3547] hover:border-amber-300 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition"
            >
              <Cookie className="w-3 h-3 text-amber-500" /> Lanche
            </button>
            <button
              onClick={() => void handleInteract('play')}
              className="flex items-center justify-center gap-1 py-1 rounded-lg bg-white dark:bg-[#19212E] border border-slate-200 dark:border-[#2A3547] hover:border-sky-300 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition"
            >
              <Gamepad2 className="w-3 h-3 text-sky-500" /> Brincar
            </button>
            <button
              onClick={() => setFocusSecondsLeft((curr) => (curr === null ? 25 * 60 : null))}
              className={`flex items-center justify-center gap-1 py-1 rounded-lg border text-[11px] font-medium tabular-nums transition ${
                focusSecondsLeft !== null
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white dark:bg-[#19212E] border-slate-200 dark:border-[#2A3547] hover:border-sky-300 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Timer className="w-3 h-3" />
              {focusSecondsLeft !== null ? formatTimer(focusSecondsLeft) : 'Foco 25m'}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-200 dark:border-[#222C3C] bg-white dark:bg-[#141A23]">
          {[
            { id: 'chat' as const, label: 'Conversa', icon: MessageSquare },
            { id: 'today' as const, label: `Hoje (${todayTasks.length})`, icon: ListTodo },
            { id: 'agenda' as const, label: `Agenda (${upcomingEvents.length})`, icon: Calendar }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border-b-2 transition ${
                activeTab === t.id
                  ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab: Hoje */}
        {activeTab === 'today' && (
          <div className="flex-1 flex flex-col overflow-hidden p-3 gap-2.5">
            <form onSubmit={handleQuickAddTask} className="flex gap-1.5">
              <input
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="Nova tarefa rápida..."
                className="flex-1 text-xs rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none focus:border-sky-500"
              />
              <button type="submit" className="btn-primary px-3 rounded-xl">
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {todayTasks.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  Nenhuma pendência para hoje!
                </div>
              ) : (
                todayTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#19212E] border border-slate-200/80 dark:border-[#263143]"
                  >
                    <button
                      onClick={() => void completeTaskFromMascot(t.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 group"
                    >
                      <CheckCircle2 className="w-4 h-4 text-slate-300 group-hover:text-emerald-500 shrink-0 transition" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{t.title}</div>
                        {t.dueDate && (
                          <div className="text-[10px] text-slate-400 tabular-nums">{t.dueDate}</div>
                        )}
                      </div>
                    </button>
                    <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {t.priority}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab: Agenda */}
        {activeTab === 'agenda' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {upcomingEvents.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                Agenda livre nos próximos dias.
              </div>
            ) : (
              upcomingEvents.map((ev) => {
                const start = parseISO(ev.startAt)
                return (
                  <div
                    key={ev.id}
                    style={{ borderLeftColor: ev.color }}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#19212E] border border-slate-200/80 dark:border-[#263143] border-l-4 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{ev.title}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {isToday(start) ? 'Hoje' : format(start, 'dd/MM')} às{' '}
                        {format(start, 'HH:mm')}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </div>
                    </div>
                    {ev.meetingUrl && (
                      <button
                        onClick={() => void window.api.openExternalUrl(ev.meetingUrl!)}
                        className="p-1.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500/25 shrink-0"
                        title="Abrir link da reunião"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )}

        {/* Tab: Conversa */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                      m.role === 'user'
                        ? 'bg-sky-600 text-white rounded-br-xs shadow-2xs'
                        : 'bg-slate-100 dark:bg-[#1A2332] text-slate-800 dark:text-slate-100 rounded-bl-xs'
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.actions && m.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {m.actions.map((act, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-medium"
                        >
                          ✓ {act.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Prompt Chips */}
            <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto">
              {SUGGESTION_CHIPS.map((chip) => (
                <button
                  key={chip}
                  onClick={() => void sendPrompt(chip)}
                  className="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/25 hover:bg-sky-100 dark:hover:bg-sky-500/20 transition"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void sendPrompt(prompt)
              }}
              className="p-2.5 border-t border-slate-200 dark:border-[#222C3C] flex items-center gap-2 bg-slate-50/70 dark:bg-[#10151E]"
            >
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Peça ao Lumi (criar, agendar, resumir)..."
                className="flex-1 text-xs rounded-xl border border-slate-200 dark:border-[#2A3547] bg-white dark:bg-[#19212E] px-3 py-2 outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={thinking || !prompt.trim()}
                className="btn-primary p-2 rounded-xl disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
