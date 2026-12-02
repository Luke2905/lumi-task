import {
  addDays,
  format,
  nextDay,
  parseISO,
  setHours,
  setMinutes,
  startOfDay,
  type Day
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { AppView, MascotChatResponse, MascotExecutedAction, TaskPriority } from '@shared/types'
import { AssistantToolExecutor, normalizeText } from './assistantTools'

interface ParsedDateTime {
  date: Date
  dateStr: string
  hasTime: boolean
  hour: number
  minute: number
  matchedTokens: string[]
}

const WEEKDAY_MAP: Array<{ pattern: RegExp; day: Day }> = [
  { pattern: /\bdomingo\b/i, day: 0 },
  { pattern: /\bsegunda(?:-feira)?\b/i, day: 1 },
  { pattern: /\bterca(?:-feira)?\b/i, day: 2 },
  { pattern: /\bquarta(?:-feira)?\b/i, day: 3 },
  { pattern: /\bquinta(?:-feira)?\b/i, day: 4 },
  { pattern: /\bsexta(?:-feira)?\b/i, day: 5 },
  { pattern: /\bsabado\b/i, day: 6 }
]

export function parsePtBrDateTime(input: string, now = new Date()): ParsedDateTime {
  const norm = normalizeText(input)
  const matchedTokens: string[] = []
  let targetDate = startOfDay(now)

  // 1. Datas relativas
  if (/\bdepois de amanha\b/.test(norm)) {
    targetDate = addDays(targetDate, 2)
    matchedTokens.push('depois de amanhã')
  } else if (/\bamanha\b/.test(norm)) {
    targetDate = addDays(targetDate, 1)
    matchedTokens.push('amanhã')
  } else if (/\bhoje\b/.test(norm)) {
    matchedTokens.push('hoje')
  } else {
    const inDays = norm.match(/\bem\s+(\d+)\s+dias?\b/)
    if (inDays) {
      targetDate = addDays(targetDate, Number(inDays[1]))
      matchedTokens.push(inDays[0])
    } else {
      const ddmm = norm.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)
      if (ddmm) {
        const day = Number(ddmm[1])
        const month = Number(ddmm[2]) - 1
        const rawYear = ddmm[3] ? Number(ddmm[3]) : now.getFullYear()
        const year = rawYear < 100 ? 2000 + rawYear : rawYear
        targetDate = new Date(year, month, day)
        matchedTokens.push(ddmm[0])
      } else {
        for (const w of WEEKDAY_MAP) {
          const m = norm.match(w.pattern)
          if (m) {
            targetDate = nextDay(targetDate, w.day)
            matchedTokens.push(m[0])
            break
          }
        }
      }
    }
  }

  // 2. Horários: "as 14h30", "14:30", "às 9h", "15 horas"
  let hasTime = false
  let hour = 9
  let minute = 0

  const timeMatch = norm.match(/\b(?:as\s+)?(\d{1,2})(?::(\d{2})|h(\d{2})?|\s*horas?)\b/)
  if (timeMatch) {
    const parsedH = Number(timeMatch[1])
    const parsedM = Number(timeMatch[2] ?? timeMatch[3] ?? '0')
    if (parsedH >= 0 && parsedH <= 23 && parsedM >= 0 && parsedM <= 59) {
      hasTime = true
      hour = parsedH
      minute = parsedM
      matchedTokens.push(timeMatch[0])
    }
  }

  const finalDate = setMinutes(setHours(targetDate, hour), minute)
  return {
    date: finalDate,
    dateStr: format(targetDate, 'yyyy-MM-dd'),
    hasTime,
    hour,
    minute,
    matchedTokens
  }
}

export function extractPriority(input: string): TaskPriority | undefined {
  const norm = normalizeText(input)
  if (/\b(urgente|critica|critico|imediata)\b/.test(norm)) return 'urgent'
  if (/\b(prioridade\s+alta|alta\s+prioridade|importante)\b/.test(norm)) return 'high'
  if (/\b(prioridade\s+baixa|baixa\s+prioridade|sem\s+pressa)\b/.test(norm)) return 'low'
  if (/\b(prioridade\s+media|media\s+prioridade)\b/.test(norm)) return 'medium'
  return undefined
}

export function extractTags(input: string): string[] {
  const matches = input.match(/#([a-zA-Z0-9_-]+)/g) ?? []
  return matches.map((m) => m.slice(1).toLowerCase())
}

function cleanEntityTitle(raw: string): string {
  return raw
    .replace(/#[a-zA-Z0-9_-]+/g, '')
    .replace(/\b(?:oi\s+)?lumi\b[,:\s]*/gi, '')
    .replace(/\b(por favor|pfv)\b/gi, '')
    .replace(
      /\b(?:na|para\s+a|no|para\s+o)\s+(?:minha\s+|meu\s+)?(?:agenda|calendario|calendário)\b/gi,
      ''
    )
    .replace(/\b(?:a|uma|o)\s+tarefa\b/gi, '')
    .replace(/\b(?:para\s+o\s+dia|para|pro|pra)\s+(?:hoje|amanha|amanhã|depois de amanha|depois de amanhã)\b/gi, '')
    .replace(
      /\b(?:para\s+as|para\s+às|pras|às|as|para)\s+\d{1,2}(?::\d{2}|h\d{0,2}|\s*horas?)\b/gi,
      ''
    )
    .replace(/\b(hoje|amanha|amanhã|depois de amanha|depois de amanhã)\b/gi, '')
    .replace(/\b(segunda|terca|terça|quarta|quinta|sexta|sabado|sábado|domingo)(?:-feira)?\b/gi, '')
    .replace(/\bem\s+\d+\s+dias?\b/gi, '')
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, '')
    .replace(/\b\d{1,2}(?::\d{2}|h\d{0,2})\b/g, '')
    .replace(/\b(com\s+)?prioridade\s+(urgente|alta|média|media|baixa)\b/gi, '')
    .replace(/\b(urgente|no\s+google|no\s+outlook|google\s+calendar|outlook)\b/gi, '')
    .replace(/\b(para|pro|pra|às|as)\s*$/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s:,-]+|[\s:,-]+$/g, '')
    .trim()
}

export function runLocalNlp(
  prompt: string,
  tools: AssistantToolExecutor,
  now = new Date()
): MascotChatResponse {
  const cleanPrompt = prompt.replace(/^\s*(?:oi\s+)?lumi[,:\s]+/i, '').trim()
  const norm = normalizeText(cleanPrompt)
  const actions: MascotExecutedAction[] = []

  // 1. Navegação direta
  const navMap: Array<{ regex: RegExp; view: AppView; label: string }> = [
    { regex: /\b(abrir|abre|abra|ir para|vai para|mostrar|mostra|ver|veja)\s+(o\s+)?kanban\b/, view: 'kanban', label: 'Quadro Kanban' },
    { regex: /\b(abrir|abre|abra|ir para|vai para|mostrar|mostra|ver|veja)\s+(o\s+)?gantt\b/, view: 'gantt', label: 'Gráfico de Gantt' },
    { regex: /\b(abrir|abre|abra|ir para|vai para|mostrar|mostra|ver|veja)\s+(o\s+)?calendario\b/, view: 'calendar', label: 'Calendário' },
    { regex: /\b(abrir|abre|abra|ir para|vai para|mostrar|mostra|ver|veja)\s+(a\s+tela\s+)?hoje\b/, view: 'today', label: 'Visão Hoje' },
    { regex: /\b(abrir|abre|abra|ir para|vai para)\s+(as\s+)?configuracoes\b/, view: 'settings', label: 'Configurações' }
  ]
  for (const nav of navMap) {
    if (nav.regex.test(norm)) {
      actions.push(tools.navigate(nav.view))
      return {
        reply: `Prontinho! Abri a aba **${nav.label}** na janela principal para você.`,
        mood: 'happy',
        actions
      }
    }
  }

  // 2. Saudações e ajuda
  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|ajuda|help|o que voce faz)\b/.test(norm)) {
    return {
      reply:
        'Oi! Eu sou o **Lumi**, seu assistente de produtividade. Posso ajudar você a:\n' +
        '• Ver seu resumo: *"O que tenho hoje?"* ou *"Organizar meu dia"*\n' +
        '• Criar tarefas: *"Criar tarefa revisar proposta amanhã prioridade alta"*\n' +
        '• Agendar eventos: *"Agendar reunião com cliente amanhã às 15h no Outlook"*\n' +
        '• Concluir ou reagendar: *"Concluir tarefa revisar proposta"*',
      mood: 'happy',
      actions
    }
  }

  // 3. Concluir tarefa
  const completeMatch = cleanPrompt.match(
    /(?:concluir|conclui|conclua|finalizar|finaliza|finalize|terminei|terminar|marcar\s+como\s+feita?|marca\s+como\s+feita?|fechar|fecha)\s+(?:a\s+tarefa\s+)?(.+)/i
  )
  if (completeMatch) {
    const query = cleanEntityTitle(completeMatch[1])
    const res = tools.completeTaskByQuery(query)
    if (res) {
      actions.push(res.action)
      return {
        reply: `Boa! Marquei **${res.task.title}** como concluída no Kanban e no Gantt. 🎉`,
        mood: 'happy',
        actions
      }
    }
    return {
      reply: `Não encontrei nenhuma tarefa aberta parecida com "${query}". Quer tentar com outro trecho do título?`,
      mood: 'idle',
      actions
    }
  }

  // 4. Reagendar tarefa
  const rescheduleMatch = cleanPrompt.match(
    /(?:adiar|adia|adie|reagendar|reagenda|reagende|mudar\s+prazo\s+de|muda\s+prazo\s+de)\s+(?:a\s+tarefa\s+)?(.+)/i
  )
  if (rescheduleMatch) {
    const parsed = parsePtBrDateTime(cleanPrompt, now)
    const query = cleanEntityTitle(rescheduleMatch[1]).replace(/\bpara\b/gi, '').trim()
    const res = tools.rescheduleTaskByQuery(query, parsed.dateStr)
    if (res) {
      actions.push(res.action)
      return {
        reply: `Reagendei **${res.task.title}** para **${format(parsed.date, "dd 'de' MMMM", { locale: ptBR })}**.`,
        mood: 'happy',
        actions
      }
    }
  }

  // 5. Agendar evento no calendário (inclui "crie na minha agenda...", "marque reunião...", "agende...")
  const hasActionVerb =
    /\b(agendar|agenda|agende|marcar|marca|marque|criar|cria|crie|adicionar|adiciona|adicione|colocar|coloca|coloque|botar|bota|inserir|insira)\b/.test(
      norm
    )
  const hasCalendarIntent =
    /\b(reuniao|reunioes|evento|compromisso|call|meeting)\b/.test(norm) ||
    /\b(?:na|no|para)\s+(?:minha\s+|meu\s+)?(?:agenda|calendario)\b/.test(norm) ||
    /\b(?:no\s+google|no\s+outlook)\b/.test(norm)

  if (hasActionVerb && hasCalendarIntent) {
    const parsed = parsePtBrDateTime(cleanPrompt, now)
    const providerHint = /\boutlook\b/.test(norm)
      ? 'outlook'
      : /\bgoogle\b/.test(norm)
        ? 'google'
        : undefined

    const strippedVerb = cleanPrompt.replace(
      /^(?:agendar|agenda|agende|marcar|marca|marque|criar|cria|crie|adicionar|adiciona|adicione|colocar|coloca|coloque|botar|bota|inserir|insira)\s+(?:uma?\s+(?:reuniao|reunião|evento|compromisso))?\s*/i,
      ''
    )
    const title = cleanEntityTitle(strippedVerb) || 'Compromisso'

    let linkedTaskId: string | null = null
    if (/\btarefa\b/.test(norm)) {
      const priority = extractPriority(cleanPrompt) ?? 'medium'
      const tags = extractTags(cleanPrompt)
      const taskRes = tools.createTask({
        title,
        priority,
        dueDate: parsed.dateStr,
        startDate: format(now, 'yyyy-MM-dd') <= parsed.dateStr ? format(now, 'yyyy-MM-dd') : parsed.dateStr,
        tags
      })
      actions.push(taskRes.action)
      linkedTaskId = taskRes.task.id
    }

    const evRes = tools.createEvent({
      title,
      startAt: parsed.date.toISOString(),
      providerHint,
      linkedTaskId
    })
    actions.push(evRes.action)

    return {
      reply: linkedTaskId
        ? `Pronto! Criei a tarefa **${evRes.event.title}** e agendei na sua agenda para **${format(parsed.date, "dd/MM 'às' HH:mm")}**!`
        : `Evento **${evRes.event.title}** agendado para **${format(parsed.date, "dd/MM 'às' HH:mm")}**! Ele será sincronizado na próxima rodada.`,
      mood: 'happy',
      actions
    }
  }

  // 6. Criar tarefa (infinitivo ou imperativo: criar, cria, crie, adicionar, adiciona, etc.)
  const taskMatch = cleanPrompt.match(
    /(?:criar|cria|crie|nova|novo|adicionar|adiciona|adicione|anotar|anota|anote|lembrar\s+de|lembra\s+de|lembre\s+de)\s+(?:uma?\s+tarefa\s*:?\s*)?(.+)/i
  )
  if (taskMatch || /^tarefa\s*:/i.test(norm)) {
    const rawBody = taskMatch ? taskMatch[1] : cleanPrompt.replace(/^tarefa\s*:/i, '')
    const parsed = parsePtBrDateTime(cleanPrompt, now)
    const priority = extractPriority(cleanPrompt) ?? 'medium'
    const tags = extractTags(cleanPrompt)
    const title = cleanEntityTitle(rawBody)

    if (title.length >= 2) {
      const res = tools.createTask({
        title,
        priority,
        dueDate: parsed.dateStr,
        startDate: format(now, 'yyyy-MM-dd') <= parsed.dateStr ? format(now, 'yyyy-MM-dd') : parsed.dateStr,
        tags
      })
      actions.push(res.action)
      const dateLabel = format(parsed.date, 'dd/MM', { locale: ptBR })
      return {
        reply: `Tarefa **${res.task.title}** criada (prazo **${dateLabel}**, prioridade **${priority}**)! Já está no Kanban e no Gantt.`,
        mood: 'happy',
        actions
      }
    }
  }

  // 7. Consultar agenda
  if (/\b(agenda|reuniao|reunioes|compromisso|compromissos|evento|eventos)\b/.test(norm)) {
    const parsed = parsePtBrDateTime(prompt, now)
    const isSpecificDay = /\b(hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(
      norm
    )
    const events = isSpecificDay
      ? tools.listEventsForDate(parsed.date)
      : tools.listUpcomingEvents(5)

    if (events.length === 0) {
      return {
        reply: isSpecificDay
          ? `Sua agenda está livre em ${format(parsed.date, 'dd/MM')}!`
          : 'Você não tem próximos eventos agendados no momento.',
        mood: 'idle',
        actions
      }
    }

    const lines = events.map((ev) => {
      const time = format(parseISO(ev.startAt), 'dd/MM HH:mm')
      return `• **${time}** — ${ev.title}${ev.location ? ` (${ev.location})` : ''}`
    })
    return {
      reply: `Aqui estão seus compromissos:\n${lines.join('\n')}`,
      mood: 'idle',
      actions
    }
  }

  // 8. Resumo do dia / O que tenho hoje / Organizar meu dia
  if (
    /\b(hoje|resumo|meu dia|organizar|prioridades|atrasad|pendente|tarefas)\b/.test(norm)
  ) {
    const summary = tools.getDailySummary()
    const parts: string[] = []

    if (summary.overdueTasks.length > 0) {
      parts.push(
        `**Atrasadas (${summary.overdueTasks.length}):**\n` +
          summary.overdueTasks
            .slice(0, 4)
            .map((t) => `• ${t.title} (venceu ${t.dueDate})`)
            .join('\n')
      )
    }

    if (summary.todayTasks.length > 0) {
      parts.push(
        `**Para Hoje (${summary.todayTasks.length}):**\n` +
          summary.todayTasks
            .slice(0, 5)
            .map((t) => `• [${t.priority}] ${t.title}`)
            .join('\n')
      )
    } else {
      parts.push('**Tarefas de Hoje:** Nenhuma tarefa vencendo hoje.')
    }

    if (summary.todayEvents.length > 0) {
      parts.push(
        `**Agenda de Hoje (${summary.todayEvents.length}):**\n` +
          summary.todayEvents
            .map((e) => `• ${format(parseISO(e.startAt), 'HH:mm')} — ${e.title}`)
            .join('\n')
      )
    } else {
      parts.push('**Agenda de Hoje:** Sem reuniões hoje.')
    }

    if (/\borganizar\b/.test(norm) && (summary.overdueTasks.length > 0 || summary.todayTasks.length > 0)) {
      const top = summary.overdueTasks[0] ?? summary.todayTasks[0]
      parts.push(`\n💡 **Sugestão do Lumi:** Comece por **"${top.title}"** antes do próximo compromisso!`)
    }

    return {
      reply: parts.join('\n\n'),
      mood: 'idle',
      actions
    }
  }

  return {
    reply:
      'Entendi seu pedido, mas ainda não tenho certeza de qual ação executar offline. ' +
      'Você pode tentar algo como *"criar tarefa pagar boletos amanhã"*, *"agendar reunião sexta às 10h"*, *"o que tenho hoje?"* — ou ativar uma IA (Gemini/OpenAI/Ollama) em **Configurações → Mascote & IA**!',
    mood: 'idle',
    actions
  }
}
