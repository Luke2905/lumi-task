import { useEffect, useState } from 'react'
import {
  BookOpen,
  Bot,
  Calendar,
  GanttChart,
  Kanban,
  Keyboard,
  Link2,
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
    { id: 'shortcuts', label: 'Atalhos', icon: Keyboard }
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-white dark:bg-[#151B24] border border-slate-200 dark:border-[#242F40] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#222C3C] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-base">Guias & Atalhos do LumiTask</h2>
              <p className="text-xs text-slate-400">
                Kanban, cronograma, sincronização de agendas e poses do Lumi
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

        <div className="px-6 pt-3 pb-2 border-b border-slate-200 dark:border-[#222C3C] flex gap-2 overflow-x-auto bg-slate-50/70 dark:bg-[#10151E]">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 ${
                tab === t.id
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white dark:bg-[#19212E] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#2A3547] hover:border-sky-400'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm leading-relaxed">
          {tab === 'start' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#263244] bg-slate-50/60 dark:bg-[#10151E]">
                  <Kanban className="w-5 h-5 text-sky-600 mb-2" />
                  <h3 className="font-semibold text-sm">1. Kanban</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Crie tarefas nas colunas e arraste os cards. Concluir tarefas soma +25 XP ao Lumi!
                  </p>
                </div>
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#263244] bg-slate-50/60 dark:bg-[#10151E]">
                  <GanttChart className="w-5 h-5 text-amber-500 mb-2" />
                  <h3 className="font-semibold text-sm">2. Cronograma</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Arraste barras para mover prazos, defina marcos ou conecte dependências.
                  </p>
                </div>
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#263244] bg-slate-50/60 dark:bg-[#10151E]">
                  <Calendar className="w-5 h-5 text-emerald-500 mb-2" />
                  <h3 className="font-semibold text-sm">3. Calendário</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Veja tarefas e reuniões juntos com sincronização Google e Outlook.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/60 dark:bg-sky-500/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm text-sky-950 dark:text-sky-200">
                    Quer explorar com dados de demonstração?
                  </div>
                  <div className="text-xs text-sky-800/80 dark:text-sky-300/80">
                    Adiciona tarefas de exemplo e agendas Demo sem precisar configurar chaves.
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await loadSampleWorkspace()
                    onClose()
                  }}
                  className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Carregar Exemplo
                </button>
              </div>
            </>
          )}

          {tab === 'mascot' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#263244] bg-slate-50/60 dark:bg-[#10151E] space-y-2">
                <h3 className="font-semibold text-sm">Poses dinâmicas e cuidados</h3>
                <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
                  <li>
                    <strong>Poses com física em tempo real:</strong> alterne entre Prontidão, Acenar,
                    Sentado, Foco Zen, Pensativo, Comemorar, Continência, Alongar e Dançar — ou use{' '}
                    <strong>Automático</strong>.
                  </li>
                  <li>
                    <strong>Carinho, Lanche e Brincar:</strong> recarregam humor e energia com
                    animações próprias.
                  </li>
                  <li>
                    <strong>Foco 25m:</strong> ativa a pose de meditação Foco Zen e rende +35 XP.
                  </li>
                  <li>
                    <strong>Evolução:</strong> conclua tarefas para subir de nível e desbloquear a
                    coroa no Nível 2!
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#263244] space-y-2">
                <h3 className="font-semibold text-sm">Comandos rápidos</h3>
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
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#19212E] font-medium text-slate-700 dark:text-slate-200"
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
                  <li>Acesse o <strong>Google Cloud Console</strong> e selecione/crie um projeto.</li>
                  <li>Ative a <strong>Google Calendar API</strong> em <em>APIs e Serviços</em>.</li>
                  <li>Configure a <em>Tela de permissão OAuth</em>.</li>
                  <li>
                    Crie um <strong>ID do cliente OAuth</strong> do tipo{' '}
                    <strong>App para computador (Desktop app)</strong>.
                  </li>
                  <li>
                    Cole o <strong>Client ID</strong> e o <strong>Client Secret</strong> em{' '}
                    <strong>Configurações</strong> e clique em <strong>Conectar Conta Google</strong>.
                  </li>
                </ol>
              </div>

              <div className="p-4 rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/50 dark:bg-sky-500/10 space-y-2">
                <h3 className="font-bold text-sm text-sky-800 dark:text-sky-300">
                  Como conectar Microsoft Outlook
                </h3>
                <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                  <li>Acesse o <strong>Microsoft Entra ID</strong> → <em>Registros de aplicativo</em>.</li>
                  <li>Escolha contas pessoais e corporativas.</li>
                  <li>
                    Adicione URI de redirecionamento Mobile/Desktop com <code>http://127.0.0.1</code>.
                  </li>
                  <li>
                    Adicione as permissões <code>Calendars.ReadWrite</code>, <code>User.Read</code> e{' '}
                    <code>offline_access</code>.
                  </li>
                  <li>Cole o <strong>ID do aplicativo</strong> em <strong>Configurações</strong>.</li>
                </ol>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setActiveView('settings')
                    onClose()
                  }}
                  className="btn-primary px-4 py-2 rounded-xl font-semibold"
                >
                  Ir para Configurações →
                </button>
              </div>
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="space-y-2.5 text-xs">
              {[
                { key: 'Ctrl + K', desc: 'Busca rápida e criação instantânea de tarefa' },
                { key: 'Ctrl + Shift + Espaço', desc: 'Chamar o mascote Lumi em qualquer tela' },
                { key: 'Clique no Lumi', desc: 'Abrir painel de conversa, tarefas e poses' },
                { key: 'Clique direito no Lumi', desc: 'Fazer carinho rápido sem abrir o painel' },
                { key: 'Arrastar barra no Cronograma', desc: 'Mover início e prazo da tarefa' },
                { key: 'Arrastar borda no Cronograma', desc: 'Alterar duração da tarefa' }
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-[#263244]"
                >
                  <span className="text-slate-600 dark:text-slate-300">{item.desc}</span>
                  <kbd className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#19212E] border border-slate-200 dark:border-[#2A3547] font-mono font-semibold shrink-0">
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
