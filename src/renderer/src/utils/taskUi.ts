import { format, isToday, isTomorrow, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { CalendarProviderType, TaskPriority, TaskStatus } from '@shared/types'

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; badgeClass: string; dotColor: string }
> = {
  urgent: {
    label: 'Urgente',
    badgeClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25',
    dotColor: '#f43f5e'
  },
  high: {
    label: 'Alta',
    badgeClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
    dotColor: '#f59e0b'
  },
  medium: {
    label: 'Média',
    badgeClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
    dotColor: '#0ea5e9'
  },
  low: {
    label: 'Baixa',
    badgeClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25',
    dotColor: '#94a3b8'
  }
}

export const STATUS_META: Record<TaskStatus, { label: string; color: string }> = {
  todo: { label: 'A Fazer', color: '#64748b' },
  in_progress: { label: 'Em Progresso', color: '#3b82f6' },
  review: { label: 'Revisão', color: '#f59e0b' },
  done: { label: 'Concluído', color: '#10b981' }
}

export const PROVIDER_META: Record<
  CalendarProviderType,
  { label: string; color: string; pillClass: string }
> = {
  google: {
    label: 'Google',
    color: '#4285F4',
    pillClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/25'
  },
  outlook: {
    label: 'Outlook',
    color: '#0078D4',
    pillClass: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-400 border-cyan-500/25'
  },
  demo: {
    label: 'Demo Sync',
    color: '#6366f1',
    pillClass: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/25'
  },
  local: {
    label: 'Local',
    color: '#64748b',
    pillClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25'
  }
}

export function formatShortDate(dateStr: string | null): string {
  if (!dateStr) return ''
  try {
    const d = parseISO(dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr)
    if (isToday(d)) return 'Hoje'
    if (isTomorrow(d)) return 'Amanhã'
    return format(d, 'dd MMM', { locale: ptBR })
  } catch {
    return dateStr
  }
}

export function isTaskOverdue(dueDate: string | null, status: TaskStatus): boolean {
  if (!dueDate || status === 'done') return false
  const todayStr = format(new Date(), 'yyyy-MM-dd')
  return dueDate < todayStr
}
