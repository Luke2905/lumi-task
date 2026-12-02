import { useEffect, useState } from 'react'
import {
  Bot,
  Calendar,
  Command,
  FolderPlus,
  GanttChart,
  HelpCircle,
  Kanban,
  Moon,
  Settings,
  Sun
} from 'lucide-react'
import type { AppView } from '@shared/types'
import { CalendarView } from './components/calendar/CalendarView'
import { GanttView } from './components/gantt/GanttView'
import { GuideModal } from './components/guide/GuideModal'
import { KanbanBoard } from './components/kanban/KanbanBoard'
import { CommandPalette } from './components/layout/CommandPalette'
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
    selectedProjectId,
    setSelectedProjectId,
    settings,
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
      <div className="h-full flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 text-sm">
        Carregando LumiTask...
      </div>
    )
  }

  const navItems: Array<{ id: AppView; label: string; icon: typeof Sun }> = [
    { id: 'today', label: 'Hoje', icon: Sun },
    { id: 'kanban', label: 'Kanban', icon: Kanban },
    { id: 'gantt', label: 'Gantt', icon: GanttChart },
    { id: 'calendar', label: 'Calendário', icon: Calendar },
    { id: 'settings', label: 'Configurações', icon: Settings }
  ]

  const isDark = document.documentElement.classList.contains('dark')

  return (
    <div className="h-full flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between p-3.5">
        <div className="space-y-5">
          {/* Logo */}
          <div className="flex items-center justify-between px-1.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 flex items-center justify-center text-white font-bold text-sm shadow-sm">
                L
              </div>
              <div>
                <div className="font-bold text-sm leading-none">LumiTask</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Workspace Pessoal</div>
              </div>
            </div>
            <button
              onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Alternar tema"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {/* Search trigger */}
          <button
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-400 hover:border-indigo-400 transition"
          >
            <span className="flex items-center gap-2">
              <Command className="w-3.5 h-3.5" /> Busca rápida...
            </span>
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              Ctrl+K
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
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition ${
                    active
                      ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Projects */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between px-2 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Projetos
              </span>
              <button
                onClick={() => setCreatingProj((v) => !v)}
                className="p-1 rounded text-slate-400 hover:text-indigo-600"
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
                  className="w-full text-xs rounded-lg border border-indigo-400 bg-white dark:bg-slate-800 px-2.5 py-1.5 outline-none"
                />
              </form>
            )}

            <div className="space-y-1">
              {projects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedProjectId(p.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
                    selectedProjectId === p.id
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mascot Status & Help Footer */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            onClick={() => openGuide('start')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <HelpCircle className="w-4 h-4 text-indigo-500" />
            Guias & Tutoriais
          </button>
          <button
            onClick={() => updateSettings({ mascotEnabled: !settings?.mascotEnabled })}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-500/10 to-sky-500/10 hover:from-indigo-500/20 hover:to-sky-500/20 border border-indigo-500/20 text-xs transition"
          >
            <span className="flex items-center gap-2 font-medium text-indigo-700 dark:text-indigo-300">
              <Bot className="w-4 h-4" />
              {settings?.mascotName ?? 'Lumi'} Flutuante
            </span>
            <span
              className={`w-2 h-2 rounded-full ${
                settings?.mascotEnabled ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
          </button>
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
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-medium shadow-xl">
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
