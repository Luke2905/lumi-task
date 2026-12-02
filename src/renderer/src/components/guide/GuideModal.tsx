import { useEffect, useState } from 'react'
import {
  BookOpen,
  Bot,
  Calendar,
  GanttChart,
  Kanban,
  Keyboard,
  Link2,
  Sparkles,
  X
} from 'lucide-react'
import { useAppStore } from '../../stores/useAppStore'

export type GuideTab = 'start' | 'mascot' | 'oauth' | 'shortcuts'

interface GuideModalProps {
  open: boolean
  initialTab?: GuideTab
  onClose: () => void
}

export function GuideModal({ open, initialTab = 'start', onClose }: GuideModalProps) {
  const { setActiveView, loadSampleWorkspace } = useAppStore()
  const [tab, setTab] = useState<GuideTab>(initialTab)

  useEffect(() => {
    if (open) setTab(initialTab)
  }, [open, initialTab])

  if (!open) return null

  const tabs: Array<{ id: GuideTab; label: string; icon: typeof BookOpen }> = [
    { id: 'start', label: 'Primeiros Passos', icon: BookOpen },
    { id: 'mascot', label: 'Mascote Lumi', icon: Bot },
    { id: 'oauth', label: 'Google & Outlook', icon: Link2 },
    { id: 'shortcuts', label: 'Atalhos & Dicas', icon: Keyboard }
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-base">Guias & Tutoriais do LumiTask</h2>
              <p className="text-xs text-slate-400">
                Tudo o que você precisa para aproveitar Kanban, Gantt, Calendários e o Lumi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex gap-2 overflow-x-auto bg-slate-50/70 dark:bg-slate-950/30">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition shrink-0 ${
                tab === t.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-400'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm leading-relaxed">
          {tab === 'start' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
                  <Kanban className="w-5 h-5 text-indigo-500 mb-2" />
                  <h3 className="font-semibold text-sm">1. Kanban</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Crie tarefas nas colunas e arraste os cards. Mover para <strong>Concluído</strong> dá
                    +25 XP ao Lumi!
                  </p>
                </div>
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
                  <GanttChart className="w-5 h-5 text-sky-500 mb-2" />
                  <h3 className="font-semibold text-sm">2. Gantt</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Tarefas com data aparecem como barras. Arraste para mudar prazos ou ligue tarefas
                    com setas de dependência.
                  </p>
                </div>
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
                  <Calendar className="w-5 h-5 text-emerald-500 mb-2" />
                  <h3 className="font-semibold text-sm">3. Calendário</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Veja tarefas e reuniões juntos. Conecte Google e Outlook para sincronização
                    bidirecional.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-500/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm text-indigo-900 dark:text-indigo-200">
                    Quer ver um exemplo preenchido antes de começar?
                  </div>
                  <div className="text-xs text-indigo-700/80 dark:text-indigo-300/80">
                    Adiciona 2 tarefas de exemplo no Kanban/Gantt e contas Demo de Google/Outlook para
                    testar sem configurar chaves.
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await loadSampleWorkspace()
                    onClose()
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                >
                  Carregar Exemplo Guiado
                </button>
              </div>
            </>
          )}

          {tab === 'mascot' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-2">
                <h3 className="font-semibold text-sm">Modo Tamagotchi (Cuide do Lumi!)</h3>
                <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
                  <li>
                    <strong>Carinho (♥):</strong> passe o mouse ou clique com o botão direito no Lumi
                    flutuante para aumentar o Humor.
                  </li>
                  <li>
                    <strong>Lanche (🍪):</strong> recarrega a Energia do Lumi (se ficar abaixo de 35%,
                    ele fica sonolento <em>Zzz</em>!).
                  </li>
                  <li>
                    <strong>Brincar (🎮) & Foco 25m:</strong> aumenta a felicidade ou inicia um ciclo
                    Pomodoro que dá <strong>+35 XP</strong> ao terminar.
                  </li>
                  <li>
                    <strong>Evolução:</strong> conclua tarefas e cuide do Lumi para subir de nível e
                    desbloquear a coroa no Nível 2!
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                <h3 className="font-semibold text-sm">Exemplos do que você pode pedir ao Lumi</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {[
                    '“O que tenho hoje?”',
                    '“Organizar meu dia”',
                    '“Criar tarefa pagar internet amanhã prioridade alta”',
                    '“Agendar reunião com equipe sexta às 14h”',
                    '“Concluir tarefa pagar internet”',
                    '“Abrir o Kanban” / “Abrir o Gantt”'
                  ].map((ex) => (
                    <div
                      key={ex}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
                    >
                      {ex}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'oauth' && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/10 space-y-2">
                <h3 className="font-bold text-sm text-blue-700 dark:text-blue-300">
                  Como conectar Google Calendar
                </h3>
                <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                  <li>
                    Acesse o <strong>Google Cloud Console</strong> e crie um projeto (ou selecione um
                    existente).
                  </li>
                  <li>
                    Ative a API <strong>Google Calendar API</strong> em <em>APIs e Serviços</em>.
                  </li>
                  <li>
                    Configure a <em>Tela de permissão OAuth</em> (adicione seu e-mail em Usuários de
                    teste se estiver em modo teste).
                  </li>
                  <li>
                    Em <em>Credenciais → Criar Credenciais → ID do cliente OAuth</em>, escolha o tipo{' '}
                    <strong>App para computador (Desktop app)</strong>.
                  </li>
                  <li>
                    Copie o <strong>Client ID</strong> e o <strong>Client Secret</strong> (Chave
                    secreta do cliente — o Google exige ambos para apps Desktop), cole em{' '}
                    <strong>Configurações → Google Calendar</strong> e clique em{' '}
                    <strong>Conectar Conta Google</strong>.
                  </li>
                </ol>
              </div>

              <div className="p-4 rounded-2xl border border-cyan-200 dark:border-cyan-500/30 bg-cyan-50/50 dark:bg-cyan-500/10 space-y-2">
                <h3 className="font-bold text-sm text-cyan-800 dark:text-cyan-300">
                  Como conectar Microsoft Outlook
                </h3>
                <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                  <li>
                    Acesse o <strong>Microsoft Entra ID (Azure Portal)</strong> →{' '}
                    <em>Registros de aplicativo → Novo registro</em>.
                  </li>
                  <li>
                    Em tipos de conta suportados, escolha contas pessoais e corporativas (multi-tenant +
                    contas pessoais).
                  </li>
                  <li>
                    Em <em>URI de Redirecionamento</em>, selecione{' '}
                    <strong>Aplicativo móvel e desktop</strong> e informe{' '}
                    <code>http://127.0.0.1</code>.
                  </li>
                  <li>
                    Em <em>Permissões de API</em>, adicione{' '}
                    <code>Calendars.ReadWrite</code>, <code>User.Read</code> e{' '}
                    <code>offline_access</code>.
                  </li>
                  <li>
                    Copie o <strong>ID do aplicativo (cliente)</strong>, cole em{' '}
                    <strong>Configurações → Microsoft Outlook</strong> e clique em{' '}
                    <strong>Conectar Conta Outlook</strong>.
                  </li>
                </ol>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setActiveView('settings')
                    onClose()
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                >
                  Ir para Configurações →
                </button>
              </div>
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="space-y-2.5 text-xs">
              {[
                { key: 'Ctrl + K', desc: 'Abrir busca rápida e criação instantânea de tarefa' },
                { key: 'Ctrl + Shift + Espaço', desc: 'Chamar o mascote Lumi de qualquer lugar no Windows' },
                { key: 'Clique no Lumi', desc: 'Abrir o painel de chat, tarefas, agenda e cuidados' },
                { key: 'Clique direito no Lumi', desc: 'Fazer carinho rápido no Lumi sem abrir o painel' },
                { key: 'Arrastar barra no Gantt', desc: 'Mover data de início e prazo da tarefa automaticamente' },
                { key: 'Arrastar borda no Gantt', desc: 'Estender ou encurtar a duração da tarefa' }
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <span className="text-slate-600 dark:text-slate-300">{item.desc}</span>
                  <kbd className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold shrink-0">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
