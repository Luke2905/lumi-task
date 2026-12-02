import { useMemo, useState } from 'react'
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  RefreshCw,
  Settings2
} from 'lucide-react'
import type { CalendarEvent } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import { PROVIDER_META } from '../../utils/taskUi'
import { EventModal } from './EventModal'

type CalendarMode = 'month' | 'week' | 'agenda'

export function CalendarView() {
  const {
    accounts,
    events,
    tasks,
    syncing,
    syncCalendars,
    toggleAccount,
    setSelectedTaskId,
    setActiveView
  } = useAppStore()

  const [mode, setMode] = useState<CalendarMode>('month')
  const [cursorDate, setCursorDate] = useState(new Date())
  const [modalState, setModalState] = useState<{
    open: boolean
    event?: CalendarEvent | null
    date?: Date
    taskId?: string | null
  }>({ open: false })

  const enabledAccountIds = useMemo(
    () => new Set(accounts.filter((a) => a.enabled).map((a) => a.id)),
    [accounts]
  )

  const visibleEvents = useMemo(
    () => events.filter((ev) => enabledAccountIds.has(ev.accountId)),
    [events, enabledAccountIds]
  )

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 0 })
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 0 })
    const list: Date[] = []
    let d = start
    while (d <= end) {
      list.push(d)
      d = addDays(d, 1)
    }
    return list
  }, [cursorDate])

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate, { weekStartsOn: 0 })
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [cursorDate])

  const upcomingEvents = useMemo(() => {
    const fromIso = startOfMonth(cursorDate).toISOString()
    return visibleEvents
      .filter((e) => e.endAt >= fromIso)
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
  }, [visibleEvents, cursorDate])

  const unscheduledForTimeBlock = useMemo(
    () => tasks.filter((t) => t.status !== 'done').slice(0, 6),
    [tasks]
  )

  const navigatePeriod = (dir: -1 | 1): void => {
    if (mode === 'week') {
      setCursorDate((d) => addDays(d, dir * 7))
    } else {
      setCursorDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)))
    }
  }

  return (
    <div className="h-full flex overflow-hidden">
      {/* Left Sidebar: Accounts & Tasks to Schedule */}
      <aside className="w-72 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-5 overflow-y-auto">
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Calendários
            </h3>
            <button
              onClick={() => setActiveView('settings')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <Settings2 className="w-3.5 h-3.5" /> Conectar
            </button>
          </div>
          <div className="space-y-2">
            {accounts.map((acc) => (
              <label
                key={acc.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={acc.enabled}
                    onChange={(e) => toggleAccount(acc.id, e.target.checked)}
                    className="rounded"
                    style={{ accentColor: acc.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{acc.displayName}</div>
                    <div className="text-[11px] text-slate-400 truncate">{acc.email}</div>
                  </div>
                </div>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: acc.color }}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
            Agendar Tarefa (Time-Block)
          </h3>
          <div className="space-y-1.5">
            {unscheduledForTimeBlock.map((t) => (
              <button
                key={t.id}
                onClick={() =>
                  setModalState({
                    open: true,
                    date: cursorDate,
                    taskId: t.id,
                    event: null
                  })
                }
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition group"
              >
                <span className="truncate font-medium">{t.title}</span>
                <CalendarPlus className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Calendar Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <button
                onClick={() => navigatePeriod(-1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCursorDate(new Date())}
                className="px-3 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Hoje
              </button>
              <button
                onClick={() => navigatePeriod(1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h2 className="text-base font-bold capitalize">
              {format(cursorDate, 'MMMM yyyy', { locale: ptBR })}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {(
                [
                  { id: 'month', label: 'Mês' },
                  { id: 'week', label: 'Semana' },
                  { id: 'agenda', label: 'Agenda' }
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                    mode === m.id
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => syncCalendars()}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sincronizar
            </button>

            <button
              onClick={() => setModalState({ open: true, date: cursorDate, event: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" /> Novo Evento
            </button>
          </div>
        </div>

        {/* Grid Views */}
        {mode === 'month' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
              {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => (
                <div key={d} className="py-2 text-center text-xs font-semibold text-slate-400">
                  {d}
                </div>
              ))}
            </div>
            <div className="flex-1 grid grid-cols-7 auto-rows-fr overflow-y-auto">
              {monthDays.map((day) => {
                const dayStr = format(day, 'yyyy-MM-dd')
                const dayEvents = visibleEvents.filter((ev) => {
                  try {
                    return isSameDay(parseISO(ev.startAt), day)
                  } catch {
                    return false
                  }
                })
                const dayTasks = tasks.filter((t) => t.dueDate === dayStr && t.status !== 'done')
                const inMonth = isSameMonth(day, cursorDate)
                const todayCell = isToday(day)

                return (
                  <div
                    key={dayStr}
                    onClick={() => setModalState({ open: true, date: day, event: null })}
                    className={`border-r border-b border-slate-200/80 dark:border-slate-800/80 p-1.5 min-h-[105px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/60 transition flex flex-col gap-1 ${
                      !inMonth ? 'bg-slate-50/50 dark:bg-slate-950/30 opacity-55' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between px-1">
                      <span
                        className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full ${
                          todayCell
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                    </div>

                    <div className="space-y-1 overflow-y-auto max-h-24">
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation()
                            setModalState({ open: true, event: ev })
                          }}
                          style={{
                            borderLeftColor: ev.color,
                            backgroundColor: `${ev.color}18`
                          }}
                          className="w-full text-left text-[11px] px-1.5 py-0.5 rounded border-l-2 truncate font-medium hover:brightness-95"
                        >
                          {!ev.allDay && (
                            <span className="opacity-70 mr-1">
                              {format(parseISO(ev.startAt), 'HH:mm')}
                            </span>
                          )}
                          {ev.title}
                        </button>
                      ))}

                      {dayTasks.map((t) => (
                        <button
                          key={t.id}
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedTaskId(t.id)
                          }}
                          className="w-full text-left text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-l-2 border-emerald-500 truncate"
                        >
                          ✓ {t.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {mode === 'week' && (
          <div className="flex-1 grid grid-cols-7 overflow-y-auto divide-x divide-slate-200 dark:divide-slate-800">
            {weekDays.map((day) => {
              const dayStr = format(day, 'yyyy-MM-dd')
              const dayEvents = visibleEvents
                .filter((ev) => isSameDay(parseISO(ev.startAt), day))
                .sort((a, b) => a.startAt.localeCompare(b.startAt))
              const dayTasks = tasks.filter((t) => t.dueDate === dayStr)

              return (
                <div key={dayStr} className="flex flex-col p-2.5 gap-2">
                  <div
                    className={`text-center pb-2 border-b border-slate-200 dark:border-slate-800 ${
                      isToday(day) ? 'text-indigo-600 dark:text-indigo-400 font-bold' : ''
                    }`}
                  >
                    <div className="text-[11px] uppercase text-slate-400">
                      {format(day, 'EEE', { locale: ptBR })}
                    </div>
                    <div className="text-lg font-bold">{format(day, 'dd')}</div>
                  </div>

                  <button
                    onClick={() => setModalState({ open: true, date: day, event: null })}
                    className="py-1 text-[11px] rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:text-indigo-500"
                  >
                    + Evento
                  </button>

                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => setModalState({ open: true, event: ev })}
                      style={{ borderLeftColor: ev.color, backgroundColor: `${ev.color}16` }}
                      className="p-2 rounded-xl border-l-3 cursor-pointer hover:shadow-xs space-y-1"
                    >
                      <div className="text-[10px] font-semibold opacity-75">
                        {format(parseISO(ev.startAt), 'HH:mm')} –{' '}
                        {format(parseISO(ev.endAt), 'HH:mm')}
                      </div>
                      <div className="text-xs font-semibold leading-tight">{ev.title}</div>
                    </div>
                  ))}

                  {dayTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTaskId(t.id)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800/70 text-xs cursor-pointer hover:ring-1 hover:ring-indigo-400"
                    >
                      <span className="font-medium">{t.title}</span>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        )}

        {mode === 'agenda' && (
          <div className="flex-1 overflow-y-auto p-6 space-y-3">
            {upcomingEvents.length === 0 ? (
              <div className="text-center py-12 text-sm text-slate-400">
                Nenhum evento encontrado para o período.
              </div>
            ) : (
              upcomingEvents.map((ev) => {
                const pMeta = PROVIDER_META[ev.provider]
                return (
                  <div
                    key={ev.id}
                    onClick={() => setModalState({ open: true, event: ev })}
                    className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 cursor-pointer transition"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className="w-1.5 h-11 rounded-full shrink-0"
                        style={{ backgroundColor: ev.color }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{ev.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {format(parseISO(ev.startAt), "dd 'de' MMM, HH:mm", { locale: ptBR })} –{' '}
                          {format(parseISO(ev.endAt), 'HH:mm')}
                          {ev.location ? ` • ${ev.location}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[11px] px-2.5 py-0.5 rounded-full border ${pMeta.pillClass}`}>
                        {pMeta.label}
                      </span>
                      {ev.meetingUrl && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            void window.api.openExternalUrl(ev.meetingUrl!)
                          }}
                          className="p-2 rounded-xl bg-sky-50 text-sky-600 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-400"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>

      {modalState.open && (
        <EventModal
          event={modalState.event}
          initialDate={modalState.date}
          initialTaskId={modalState.taskId}
          onClose={() => setModalState({ open: false })}
        />
      )}
    </div>
  )
}
