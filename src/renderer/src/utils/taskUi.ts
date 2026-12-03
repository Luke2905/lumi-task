import { format, isToday, isTomorrow, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { CalendarProviderType, TaskPriority, TaskStatus } from '@shared/types'

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; badgeClass: string; dotColor: string }
> = {
  urgent: {
    label: 'Urgente',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    dotColor: '#f43f5e'
  },
  high: {
    label: 'Alta',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    dotColor: '#f59e0b'
  },
  medium: {
    label: 'Média',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    dotColor: '#0ea5e9'
  },
  low: {
    label: 'Baixa',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotColor: '#94a3b8'
  }
}

export const STATUS_META: Record<TaskStatus, { label: string; color: string }> = {
  todo: { label: 'A Fazer', color: '#64748b' },
  in_progress: { label: 'Em Progresso', color: '#0ea5e9' },
  review: { label: 'Revisão', color: '#f59e0b' },
  done: { label: 'Concluído', color: '#10b981' }
}

export const PROVIDER_META: Record<
  CalendarProviderType,
  { label: string; color: string; pillClass: string }
> = {
  google: {
    label: 'Google',
    color: '#2563eb',
    pillClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
  },
  outlook: {
    label: 'Outlook',
    color: '#0284c7',
    pillClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30'
  },
  demo: {
    label: 'Demo',
    color: '#14b8a6',
    pillClass:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30'
  },
  local: {
    label: 'Local',
    color: '#64748b',
    pillClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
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
