import { useState } from 'react'
import {
  AlertCircle,
  Bot,
  CalendarCheck2,
  KeyRound,
  Link2,
  Monitor,
  ShieldCheck,
  Trash2
} from 'lucide-react'
import type { LlmProviderType, MascotFace, MascotSkin } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import { MASCOT_FACE_META, MASCOT_SKIN_META } from '../../utils/mascotCosmetics'
import { LumiAvatar } from '../mascot/LumiAvatar'

export function SettingsView() {
  const {
    settings,
    accounts,
    oauthError,
    clearOAuthError,
    updateSettings,
    setSecret,
    connectOAuth,
    disconnectAccount,
    syncCalendars,
    loadSampleWorkspace,
    openGuide,
    syncing
  } = useAppStore()

  const [googleSecret, setGoogleSecret] = useState('')
  const [geminiKey, setGeminiKey] = useState('')
  const [openAiKey, setOpenAiKey] = useState('')

  if (!settings) return null

  const handleConnectGoogle = async (): Promise<void> => {
    if (googleSecret.trim()) {
      await setSecret('googleClientSecret', googleSecret.trim())
      setGoogleSecret('')
    }
    await connectOAuth('google')
  }

  return (
    <div className="h-full overflow-y-auto p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold">Configurações & Integrações</h1>
        <p className="text-sm text-slate-500">
          Conecte Google Calendar e Outlook, personalize o mascote Lumi e configure IA opcional.
        </p>
      </div>

      {/* Integrações de Calendário */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base flex items-center gap-2">
            <CalendarCheck2 className="w-5 h-5 text-indigo-500" />
            Google Calendar & Microsoft Outlook (Sincronização Bidirecional)
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openGuide('oauth')}
              className="text-xs px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 font-medium"
            >
              Passo a passo Client ID
            </button>
            <button
              onClick={() => loadSampleWorkspace()}
              className="text-xs px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium"
            >
              Carregar Demo
            </button>
            <button
              onClick={() => syncCalendars()}
              disabled={syncing}
              className="text-xs px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium"
            >
              {syncing ? 'Sincronizando...' : 'Sincronizar Tudo'}
            </button>
          </div>
        </div>

        {oauthError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{oauthError}</span>
            </div>
            <button onClick={clearOAuthError} className="font-semibold hover:underline shrink-0">
              Fechar
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Google */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
            <div className="font-semibold text-sm text-blue-600 dark:text-blue-400">
              Google Calendar (OAuth 2.0 PKCE)
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Google OAuth Client ID (Desktop App)
              </label>
              <input
                value={settings.googleClientId}
                onChange={(e) => updateSettings({ googleClientId: e.target.value })}
                placeholder="xxxx.apps.googleusercontent.com"
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Google Client Secret{' '}
                {settings.hasGoogleClientSecret && (
                  <span className="text-emerald-600 dark:text-emerald-400">(Salvo)</span>
                )}
              </label>
              <input
                type="password"
                value={googleSecret}
                onChange={(e) => setGoogleSecret(e.target.value)}
                onBlur={() => {
                  if (googleSecret.trim()) {
                    void setSecret('googleClientSecret', googleSecret.trim()).then(() =>
                      setGoogleSecret('')
                    )
                  }
                }}
                placeholder={
                  settings.hasGoogleClientSecret
                    ? '•••••••••••• (já salvo — digite para substituir)'
                    : 'GOCSPX-...'
                }
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 outline-none"
              />
            </div>
            <button
              onClick={handleConnectGoogle}
              disabled={syncing}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5" /> Conectar Conta Google
            </button>
          </div>

          {/* Outlook */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
            <div className="font-semibold text-sm text-cyan-700 dark:text-cyan-400">
              Microsoft Outlook (Microsoft Graph)
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Microsoft Entra Application (Client) ID
              </label>
              <input
                value={settings.outlookClientId}
                onChange={(e) => updateSettings({ outlookClientId: e.target.value })}
                placeholder="00000000-0000-0000-0000-000000000000"
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 outline-none"
              />
            </div>
            <button
              onClick={() => connectOAuth('outlook')}
              disabled={syncing}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold transition disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5" /> Conectar Conta Outlook
            </button>
          </div>
        </div>

        {/* Contas conectadas */}
        <div className="space-y-2 pt-2">
          <div className="text-xs font-semibold text-slate-500">Contas Ativas</div>
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800"
            >
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: acc.color }} />
                <div>
                  <div className="text-sm font-medium">{acc.displayName}</div>
                  <div className="text-xs text-slate-400">
                    {acc.email} • Status: {acc.status}
                  </div>
                </div>
              </div>
              <button
                onClick={() => disconnectAccount(acc.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                title="Remover conta"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Mascote Lumi & IA Híbrida */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h2 className="font-semibold text-base flex items-center gap-2">
          <Bot className="w-5 h-5 text-indigo-500" />
          Mascote Flutuante & Assistente Híbrido
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="text-sm font-medium">Mostrar mascote no desktop</div>
              <div className="text-xs text-slate-400">Atalho global: Ctrl+Shift+Space</div>
            </div>
            <input
              type="checkbox"
              checked={settings.mascotEnabled}
              onChange={(e) => updateSettings({ mascotEnabled: e.target.checked })}
              className="w-4 h-4 accent-indigo-600"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="text-sm font-medium">Sempre visível acima de outros apps</div>
              <div className="text-xs text-slate-400">Always-on-top com transparência</div>
            </div>
            <input
              type="checkbox"
              checked={settings.mascotAlwaysOnTop}
              onChange={(e) => updateSettings({ mascotAlwaysOnTop: e.target.checked })}
              className="w-4 h-4 accent-indigo-600"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Nome do Mascote</label>
            <input
              value={settings.mascotName}
              onChange={(e) => updateSettings({ mascotName: e.target.value })}
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Lembrar reuniões antes (min)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={settings.reminderMinutesBefore}
              onChange={(e) =>
                updateSettings({ reminderMinutesBefore: Math.max(1, Number(e.target.value)) })
              }
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Intervalo de Sync (min)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={settings.syncIntervalMinutes}
              onChange={(e) =>
                updateSettings({ syncIntervalMinutes: Math.max(1, Number(e.target.value)) })
              }
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
            />
          </div>
        </div>

        {/* Skins, Carinhas & Modo Soneca */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Soneca automática por inatividade
              </label>
              <select
                value={settings.mascotSleepMinutes}
                onChange={(e) => updateSettings({ mascotSleepMinutes: Number(e.target.value) })}
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
              >
                <option value={0}>Desativada</option>
                <option value={1}>Após 1 minuto sem uso</option>
                <option value={3}>Após 3 minutos sem uso (Padrão)</option>
                <option value={5}>Após 5 minutos sem uso</option>
                <option value={10}>Após 10 minutos sem uso</option>
              </select>
            </div>
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
              <div>
                <div className="text-sm font-medium">Modo Soneca manual (Zzz)</div>
                <div className="text-xs text-slate-400">Deixa o Lumi dormindo quietinho</div>
              </div>
              <input
                type="checkbox"
                checked={settings.mascotSleepMode}
                onChange={(e) => updateSettings({ mascotSleepMode: e.target.checked })}
                className="w-4 h-4 accent-indigo-600"
              />
            </label>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Skin do Lumi</div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {(Object.keys(MASCOT_SKIN_META) as MascotSkin[]).map((sKey) => {
                const active = settings.mascotSkin === sKey
                return (
                  <button
                    key={sKey}
                    onClick={() => updateSettings({ mascotSkin: sKey })}
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 ring-2 ring-indigo-500/25'
                        : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                    }`}
                  >
                    <LumiAvatar
                      skin={sKey}
                      face={settings.mascotFace}
                      mood={settings.mascotSleepMode ? 'sleepy' : 'idle'}
                      size={64}
                      followCursor={false}
                    />
                    <span className="text-[11px] font-semibold">
                      {MASCOT_SKIN_META[sKey].label}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Estilo de Carinha</div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(MASCOT_FACE_META) as MascotFace[]).map((fKey) => (
                <button
                  key={fKey}
                  onClick={() => updateSettings({ mascotFace: fKey })}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    settings.mascotFace === fKey
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  {MASCOT_FACE_META[fKey].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Motor de IA */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Motor de Processamento de Pedidos
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Provedor</label>
              <select
                value={settings.llmProvider}
                onChange={(e) =>
                  updateSettings({ llmProvider: e.target.value as LlmProviderType })
                }
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
              >
                <option value="none">Somente Parser Local Offline (PT-BR)</option>
                <option value="gemini">Híbrido: Local + Google Gemini</option>
                <option value="openai">Híbrido: Local + OpenAI</option>
                <option value="ollama">Híbrido: Local + Ollama (100% Local)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Modelo</label>
              <input
                value={settings.llmModel}
                onChange={(e) => updateSettings({ llmModel: e.target.value })}
                placeholder="gemini-2.5-flash / gpt-4o-mini / llama3.1"
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
              />
            </div>
          </div>

          {settings.llmProvider === 'gemini' && (
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> Gemini API Key{' '}
                  {settings.hasGeminiApiKey && (
                    <span className="text-emerald-600">(Salva com criptografia)</span>
                  )}
                </label>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
                />
              </div>
              <button
                onClick={async () => {
                  await setSecret('geminiApiKey', geminiKey)
                  setGeminiKey('')
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
              >
                Salvar Chave
              </button>
            </div>
          )}

          {settings.llmProvider === 'openai' && (
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> OpenAI API Key{' '}
                  {settings.hasOpenAiApiKey && (
                    <span className="text-emerald-600">(Salva com criptografia)</span>
                  )}
                </label>
                <input
                  type="password"
                  value={openAiKey}
                  onChange={(e) => setOpenAiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
                />
              </div>
              <button
                onClick={async () => {
                  await setSecret('openAiApiKey', openAiKey)
                  setOpenAiKey('')
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
              >
                Salvar Chave
              </button>
            </div>
          )}

          {settings.llmProvider === 'ollama' && (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Ollama URL</label>
              <input
                value={settings.ollamaBaseUrl}
                onChange={(e) => updateSettings({ ollamaBaseUrl: e.target.value })}
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
              />
            </div>
          )}
        </div>
      </section>

      {/* Aparência & Sistema */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h2 className="font-semibold text-base flex items-center gap-2">
          <Monitor className="w-5 h-5 text-indigo-500" />
          Aparência & Sistema
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Tema</label>
            <select
              value={settings.theme}
              onChange={(e) =>
                updateSettings({ theme: e.target.value as 'light' | 'dark' | 'system' })
              }
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none"
            >
              <option value="light">Claro</option>
              <option value="dark">Escuro</option>
              <option value="system">Seguir Sistema</option>
            </select>
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="text-sm font-medium">Minimizar para a bandeja ao fechar</div>
              <div className="text-xs text-slate-400">Mantém o mascote e lembretes ativos</div>
            </div>
            <input
              type="checkbox"
              checked={settings.minimizeToTrayOnClose}
              onChange={(e) => updateSettings({ minimizeToTrayOnClose: e.target.checked })}
              className="w-4 h-4 accent-indigo-600"
            />
          </label>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer md:col-span-2">
            <div>
              <div className="text-sm font-medium">Iniciar com o Windows</div>
              <div className="text-xs text-slate-400">
                Abre o LumiTask e o mascote automaticamente ao ligar o computador
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.launchOnStartup}
              onChange={(e) => updateSettings({ launchOnStartup: e.target.checked })}
              className="w-4 h-4 accent-indigo-600"
            />
          </label>
        </div>
      </section>
    </div>
  )
}
