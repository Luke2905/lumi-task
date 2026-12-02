import { format } from 'date-fns'
import type { AppSettings, MascotChatResponse, MascotExecutedAction, TaskPriority } from '@shared/types'
import { AssistantToolExecutor } from './assistantTools'
import { runLocalNlp } from './localNlp'

interface ChatHistoryItem {
  role: 'user' | 'assistant'
  content: string
}

interface StructuredLlmPlan {
  reply: string
  action?:
    | { type: 'none' }
    | {
        type: 'create_task'
        title: string
        priority?: TaskPriority
        dueDate?: string
        description?: string
      }
    | { type: 'complete_task'; query: string }
    | { type: 'reschedule_task'; query: string; dueDate: string }
    | {
        type: 'create_event'
        title: string
        startAt: string
        endAt?: string
        providerHint?: 'google' | 'outlook'
      }
    | { type: 'navigate'; view: 'today' | 'kanban' | 'gantt' | 'calendar' | 'settings' }
}

export async function processMascotPrompt(params: {
  prompt: string
  history?: ChatHistoryItem[]
  settings: AppSettings
  getSecret: (key: 'geminiApiKey' | 'openAiApiKey') => string | null
  tools: AssistantToolExecutor
}): Promise<MascotChatResponse> {
  const { prompt, settings, getSecret, tools } = params

  if (settings.llmProvider === 'none') {
    return runLocalNlp(prompt, tools)
  }

  // First check if it's an obvious fast local command? No, when LLM is enabled, let LLM handle rich natural language with full context, and fallback to localNlp on error!
  try {
    const summary = tools.getDailySummary()
    const openTasks = tools.listTasks().filter((t) => t.status !== 'done').slice(0, 15)
    const upcomingEvents = tools.listUpcomingEvents(8)

    const systemPrompt = [
      `Você é ${settings.mascotName}, um mascote assistente amigável e objetivo do app LumiTask (gerenciador de tarefas com Kanban, Gantt e Calendário Google/Outlook).`,
      `Data/hora atual: ${format(new Date(), "yyyy-MM-dd'T'HH:mm:ss")} (ISO).`,
      `Tarefas abertas (${openTasks.length}): ${JSON.stringify(
        openTasks.map((t) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority, dueDate: t.dueDate }))
      )}`,
      `Próximos eventos: ${JSON.stringify(
        upcomingEvents.map((e) => ({ title: e.title, startAt: e.startAt, provider: e.provider }))
      )}`,
      `Resumo hoje: ${summary.overdueTasks.length} atrasadas, ${summary.todayTasks.length} para hoje, ${summary.todayEvents.length} eventos hoje.`,
      `Responda SEMPRE em JSON válido seguindo exatamente o formato:`,
      `{"reply": "texto curto e amigável em PT-BR", "action": {"type": "none" | "create_task" | "complete_task" | "reschedule_task" | "create_event" | "navigate", ...}}`,
      `Campos por action:`,
      `- create_task: { type: "create_task", title, priority?: "low"|"medium"|"high"|"urgent", dueDate?: "YYYY-MM-DD", description?: string }`,
      `- complete_task: { type: "complete_task", query: "trecho do título" }`,
      `- reschedule_task: { type: "reschedule_task", query: "trecho do título", dueDate: "YYYY-MM-DD" }`,
      `- create_event: { type: "create_event", title, startAt: "ISO datetime", endAt?: "ISO datetime", providerHint?: "google"|"outlook" }`,
      `- navigate: { type: "navigate", view: "today"|"kanban"|"gantt"|"calendar"|"settings" }`
    ].join('\n')

    let rawJsonText = ''

    if (settings.llmProvider === 'gemini') {
      const apiKey = getSecret('geminiApiKey')
      if (!apiKey) return runLocalNlp(prompt, tools)
      rawJsonText = await callGemini(apiKey, settings.llmModel || 'gemini-2.5-flash', systemPrompt, prompt)
    } else if (settings.llmProvider === 'openai') {
      const apiKey = getSecret('openAiApiKey')
      if (!apiKey) return runLocalNlp(prompt, tools)
      rawJsonText = await callOpenAi(apiKey, settings.llmModel || 'gpt-4o-mini', systemPrompt, prompt)
    } else if (settings.llmProvider === 'ollama') {
      rawJsonText = await callOllama(
        settings.ollamaBaseUrl || 'http://localhost:11434',
        settings.llmModel || 'llama3.1',
        systemPrompt,
        prompt
      )
    }

    const plan = parseJsonPlan(rawJsonText)
    if (!plan) return runLocalNlp(prompt, tools)

    const actions: MascotExecutedAction[] = []
    let mood: MascotChatResponse['mood'] = 'idle'

    if (plan.action && plan.action.type !== 'none') {
      switch (plan.action.type) {
        case 'create_task': {
          const res = tools.createTask(plan.action)
          actions.push(res.action)
          mood = 'happy'
          break
        }
        case 'complete_task': {
          const res = tools.completeTaskByQuery(plan.action.query)
          if (res) {
            actions.push(res.action)
            mood = 'happy'
          }
          break
        }
        case 'reschedule_task': {
          const res = tools.rescheduleTaskByQuery(plan.action.query, plan.action.dueDate)
          if (res) {
            actions.push(res.action)
            mood = 'happy'
          }
          break
        }
        case 'create_event': {
          const res = tools.createEvent(plan.action)
          actions.push(res.action)
          mood = 'happy'
          break
        }
        case 'navigate': {
          actions.push(tools.navigate(plan.action.view))
          mood = 'happy'
          break
        }
      }
    }

    return {
      reply: plan.reply,
      mood,
      actions
    }
  } catch {
    return runLocalNlp(prompt, tools)
  }
}

function parseJsonPlan(raw: string): StructuredLlmPlan | null {
  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
    const parsed = JSON.parse(cleaned) as StructuredLlmPlan
    if (parsed && typeof parsed.reply === 'string') return parsed
    return null
  } catch {
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) return null
    try {
      const parsed = JSON.parse(match[0]) as StructuredLlmPlan
      return typeof parsed.reply === 'string' ? parsed : null
    } catch {
      return null
    }
  }
}

async function callGemini(apiKey: string, model: string, system: string, prompt: string): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.3 }
      })
    }
  )
  if (!res.ok) throw new Error(`Gemini error ${res.status}`)
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  }
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
}

async function callOpenAi(apiKey: string, model: string, system: string, prompt: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      temperature: 0.3,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt }
      ]
    })
  })
  if (!res.ok) throw new Error(`OpenAI error ${res.status}`)
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  return data.choices?.[0]?.message?.content ?? ''
}

async function callOllama(baseUrl: string, model: string, system: string, prompt: string): Promise<string> {
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      format: 'json',
      stream: false,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt }
      ]
    })
  })
  if (!res.ok) throw new Error(`Ollama error ${res.status}`)
  const data = (await res.json()) as { message?: { content?: string } }
  return data.message?.content ?? ''
}
