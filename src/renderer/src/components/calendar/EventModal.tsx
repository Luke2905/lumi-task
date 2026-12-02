import { useState } from 'react'
import { format } from 'date-fns'
import { Trash2, Video, X } from 'lucide-react'
import type { CalendarEvent } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'

interface EventModalProps {
  event?: CalendarEvent | null
  initialDate?: Date
  initialTaskId?: string | null
  onClose: () => void
}

export function EventModal({ event, initialDate, initialTaskId, onClose }: EventModalProps) {
  const { accounts, tasks, createEvent, updateEvent, deleteEvent } = useAppStore()

  const defaultDate = initialDate ?? new Date()
  const [accountId, setAccountId] = useState(
    event?.accountId ?? accounts.find((a) => a.enabled)?.id ?? accounts[0]?.id ?? ''
  )
  const [title, setTitle] = useState(event?.title ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [location, setLocation] = useState(event?.location ?? '')
  const [meetingUrl, setMeetingUrl] = useState(event?.meetingUrl ?? '')
  const [allDay, setAllDay] = useState(event?.allDay ?? false)
  const [linkedTaskId, setLinkedTaskId] = useState(event?.linkedTaskId ?? initialTaskId ?? '')

  const [startLocal, setStartLocal] = useState(() =>
    event
      ? format(new Date(event.startAt), "yyyy-MM-dd'T'HH:mm")
      : format(defaultDate, "yyyy-MM-dd'T'09:00")
  )
  const [endLocal, setEndLocal] = useState(() =>
    event
      ? format(new Date(event.endAt), "yyyy-MM-dd'T'HH:mm")
      : format(defaultDate, "yyyy-MM-dd'T'10:00")
  )

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!title.trim() || !accountId) return

    const startIso = new Date(startLocal).toISOString()
    const endIso = new Date(endLocal).toISOString()

    if (event) {
      await updateEvent({
        id: event.id,
        accountId,
        title: title.trim(),
        description,
        location,
        meetingUrl: meetingUrl.trim() || null,
        startAt: startIso,
        endAt: endIso >= startIso ? endIso : startIso,
        allDay,
        linkedTaskId: linkedTaskId || null
      })
    } else {
      await createEvent({
        accountId,
        title: title.trim(),
        description,
        location,
        meetingUrl: meetingUrl.trim() || null,
        startAt: startIso,
        endAt: endIso >= startIso ? endIso : startIso,
        allDay,
        linkedTaskId: linkedTaskId || null
      })
    }
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-semibold text-base">
            {event ? 'Editar Compromisso' : 'Novo Compromisso'}
          </h3>
          <div className="flex items-center gap-1">
            {event && (
              <button
                type="button"
                onClick={async () => {
                  await deleteEvent(event.id)
                  onClose()
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Título</label>
            <input
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Reunião de alinhamento"
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Calendário / Conta de Destino
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.displayName} ({acc.email})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Início</label>
              <input
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Fim</label>
              <input
                type="datetime-local"
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="rounded accent-indigo-600"
            />
            Dia inteiro
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Local</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Sala, Google Meet..."
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                <Video className="w-3 h-3" /> Link da Reunião
              </label>
              <input
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://meet.google.com/..."
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Vincular Tarefa (opcional)
            </label>
            <select
              value={linkedTaskId}
              onChange={(e) => setLinkedTaskId(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
            >
              <option value="">Nenhuma tarefa vinculada</option>
              {tasks
                .filter((t) => t.status !== 'done')
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Descrição</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 outline-none resize-none"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            Salvar & Sincronizar
          </button>
        </div>
      </form>
    </div>
  )
}
