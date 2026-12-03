import { useEffect, useState } from 'react'
import {
  Calendar,
  FolderPlus,
  GanttChart,
  HelpCircle,
  Kanban,
  Moon,
  Search,
  Settings,
  Sun
} from 'lucide-react'
import type { AppView } from '@shared/types'
import { CalendarView } from './components/calendar/CalendarView'
import { GanttView } from './components/gantt/GanttView'
import { GuideModal } from './components/guide/GuideModal'
import { KanbanBoard } from './components/kanban/KanbanBoard'
import { CommandPalette } from './components/layout/CommandPalette'
import { LumiAvatar } from './components/mascot/LumiAvatar'
import { SettingsView } from './components/settings/SettingsView'
import { TaskDrawer } from './components/tasks/TaskDrawer'
import { TodayView } from './components/today/TodayView'
import { useAppStore } from './stores/useAppStore'

export function App() {
  const {
    loaded,
    activeView,
    setActiveView,
    projects,
    tasks,
    selectedProjectId,
    setSelectedProjectId,
    settings,
    mascotStats,
    toastMessage,
    guideOpen,
    guideTab,
    openGuide,
    closeGuide,
    init,
    refresh,
    createProject,
    updateSettings
  } = useAppStore()

  const [paletteOpen, setPaletteOpen] = useState(false)
  const [creatingProj, setCreatingProj] = useState(false)
  const [newProjName, setNewProjName] = useState('')

  useEffect(() => {
    void init()
    const unsubData = window.api.onDataChanged(() => {
      void refresh()
    })
    const unsubNav = window.api.onNavigateView((view) => {
      if (['today', 'kanban', 'gantt', 'calendar', 'settings'].includes(view)) {
        setActiveView(view as AppView)
      }
    })
    return () => {
      unsubData()
      unsubNav()
    }
  }, [init, refresh, setActiveView])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!settings) return
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const isDark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark)
    document.documentElement.classList.toggle('dark', isDark)
  }, [settings?.theme])

  if (!loaded) {
    return (
      <div className="h-full flex items-center justify-center app-canvas text-slate-500 text-sm">
        Carregando LumiTask...
      </div>
    )
  }

  const navItems: Array<{ id: AppView; label: string; icon: typeof Sun }> = [
    { id: 'today', label: 'Hoje', icon: Sun },
    { id: 'kanban', label: 'Kanban', icon: Kanban },
    { id: 'gantt', label: 'Cronograma', icon: GanttChart },
    { id: 'calendar', label: 'Calendário', icon: Calendar },
    { id: 'settings', label: 'Configurações', icon: Settings }
  ]

  const isDark = document.documentElement.classList.contains('dark')

  return (
    <div className="h-full flex app-canvas text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-slate-200/90 dark:border-[#212A38] bg-white/90 dark:bg-[#11161F]/95 backdrop-blur-md flex flex-col justify-between p-3.5">
        <div className="space-y-4">
          {/* Header / Brand */}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-sky-500/15 border border-slate-800 dark:border-sky-400/30 flex items-center justify-center shadow-xs">
                <svg viewBox="0 0 24 24" className="w-5 h-5">
                  <rect
                    x="3.5"
                    y="5"
                    width="17"
                    height="13"
                    rx="5"
                    fill="#0f172a"
                    stroke="#38bdf8"
                    strokeWidth="1.6"
                  />
                  <circle cx="9.3" cy="11.5" r="1.8" fill="#38bdf8" />
                  <circle cx="14.7" cy="11.5" r="1.8" fill="#38bdf8" />
                  <line x1="12" y1="5" x2="12" y2="2.5" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>
              <div>
                <div className="font-bold text-sm tracking-tight leading-none">LumiTask</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Tarefas & Agenda</div>
              </div>
            </div>
            <button
              onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition"
              title="Alternar tema"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {/* Search trigger */}
          <button
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-[#253042] bg-slate-50/80 dark:bg-[#171E2B] text-xs text-slate-500 dark:text-slate-400 hover:border-sky-400/70 dark:hover:border-sky-500/40 transition shadow-2xs"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" /> Busca rápida...
            </span>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white dark:bg-[#0F141D] border border-slate-200 dark:border-slate-700 text-slate-500">
              Ctrl K
            </kbd>
          </button>

          {/* Navigation */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = activeView === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition ${
                    active
                      ? 'bg-sky-500/10 dark:bg-sky-400/12 text-sky-700 dark:text-sky-300 font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-sky-500 dark:bg-sky-400" />
                  )}
                  <item.icon
                    className={`w-4 h-4 ${
                      active ? 'text-sky-600 dark:text-sky-400' : 'opacity-75'
                    }`}
                  />
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Projects */}
          <div className="pt-3 border-t border-slate-200/80 dark:border-[#212A38]">
            <div className="flex items-center justify-between px-2 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Projetos
              </span>
              <button
                onClick={() => setCreatingProj((v) => !v)}
                className="p-1 rounded-md text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="Novo projeto"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {creatingProj && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!newProjName.trim()) return
                  await createProject(newProjName.trim())
                  setNewProjName('')
                  setCreatingProj(false)
                }}
                className="mb-2 px-1"
              >
                <input
                  autoFocus
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="Nome do projeto..."
                  className="w-full text-xs rounded-lg border border-sky-400 bg-white dark:bg-[#171E2B] px-2.5 py-1.5 outline-none"
                />
              </form>
            )}

            <div className="space-y-0.5">
              {projects.map((p) => {
                const openCount = tasks.filter(
                  (t) => t.projectId === p.id && t.status !== 'done'
                ).length
                const selected = selectedProjectId === p.id
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedProjectId(p.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                      selected
                        ? 'bg-slate-100 dark:bg-[#1B2433] text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="truncate">{p.name}</span>
                    </span>
                    {openCount > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                        {openCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Footer Companion Dock & Help */}
        <div className="pt-3 border-t border-slate-200/80 dark:border-[#212A38] space-y-2">
          <button
            onClick={() => openGuide('start')}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition"
          >
            <HelpCircle className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Guias e atalhos
          </button>

          {/* Mini Live Lumi Dock */}
          <div className="p-2 rounded-xl border border-slate-200/90 dark:border-[#253042] bg-slate-50/90 dark:bg-[#161D29] flex items-center justify-between gap-2">
            <button
              onClick={() => setActiveView('settings')}
              className="flex items-center gap-2 min-w-0 text-left"
              title="Personalizar mascote"
            >
              <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#0F141D] border border-slate-200/70 dark:border-slate-800 flex items-center justify-center shrink-0">
                <LumiAvatar
                  dimensional
                  skin={settings?.mascotSkin}
                  face={settings?.mascotFace}
                  pose={settings?.mascotPose}
                  mood={settings?.mascotSleepMode ? 'sleepy' : 'idle'}
                  size={36}
                  followCursor={false}
                  level={mascotStats?.level ?? 1}
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate leading-tight">
                  {settings?.mascotName ?? 'Lumi'}{' '}
                  <span className="text-[10px] font-medium text-sky-600 dark:text-sky-400">
                    Nv.{mascotStats?.level ?? 1}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {settings?.mascotEnabled ? 'Ativo no desktop' : 'Oculto no desktop'}
                </div>
              </div>
            </button>

            <button
              onClick={() => updateSettings({ mascotEnabled: !settings?.mascotEnabled })}
              title={settings?.mascotEnabled ? 'Ocultar do desktop' : 'Mostrar no desktop'}
              className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                settings?.mascotEnabled
                  ? 'bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  settings?.mascotEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {activeView === 'today' && <TodayView />}
        {activeView === 'kanban' && <KanbanBoard />}
        {activeView === 'gantt' && <GanttView />}
        {activeView === 'calendar' && <CalendarView />}
        {activeView === 'settings' && <SettingsView />}

        {toastMessage && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 text-xs font-semibold shadow-xl">
            {toastMessage}
          </div>
        )}
      </main>

      <TaskDrawer />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <GuideModal open={guideOpen} initialTab={guideTab} onClose={closeGuide} />
    </div>
  )
}
