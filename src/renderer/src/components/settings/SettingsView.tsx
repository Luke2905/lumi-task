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
import type { LlmProviderType, MascotFace, MascotPose, MascotSkin } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import {
  CYCLABLE_POSES,
  MASCOT_FACE_META,
  MASCOT_POSE_META,
  MASCOT_SKIN_META
} from '../../utils/mascotCosmetics'
import { LumiAvatar } from '../mascot/LumiAvatar'

export function SettingsView() {
  const {
    settings,
    accounts,
    mascotStats,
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

  const activeSkinPalette = MASCOT_SKIN_META[settings.mascotSkin] ?? MASCOT_SKIN_META.classic

  return (
    <div className="h-full overflow-y-auto px-6 py-6 max-w-4xl w-full mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações & Estúdio</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Personalize o modelo, acabamentos e poses do Lumi, conecte agendas e ajuste o sistema.
        </p>
      </div>

      {/* Estúdio Interativo do Lumi */}
      <section className="surface-card rounded-2xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base flex items-center gap-2">
            <Bot className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            Estúdio do Mascote Lumi
          </h2>
          <span className="text-xs text-slate-400">Atalho global: Ctrl + Shift + Espaço</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5 p-4 rounded-2xl bg-slate-50/90 dark:bg-[#10151E] border border-slate-200/80 dark:border-[#222C3C]">
          {/* Live Stage */}
          <div
            className="lumi-dot-stage rounded-xl bg-white dark:bg-[#151C28] border border-slate-200/80 dark:border-[#263244] p-4 flex flex-col items-center justify-center gap-2"
            style={{
              background: `radial-gradient(circle at 50% 45%, ${activeSkinPalette.glow}, transparent 75%)`
            }}
          >
            <LumiAvatar
              skin={settings.mascotSkin}
              face={settings.mascotFace}
              pose={settings.mascotPose}
              mood={settings.mascotSleepMode ? 'sleepy' : 'idle'}
              size={176}
              dimensional
              followCursor={true}
              level={mascotStats?.level ?? 1}
            />
            <div className="text-center">
              <div className="text-sm font-bold">{settings.mascotName}</div>
              <div className="text-xs text-sky-600 dark:text-sky-400 font-medium">
                {MASCOT_SKIN_META[settings.mascotSkin].label} ·{' '}
                {MASCOT_POSE_META[settings.mascotPose].label}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {MASCOT_POSE_META[settings.mascotPose].hint}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {/* Poses */}
            <div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Poses Animadas
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['auto', ...CYCLABLE_POSES] as MascotPose[]).map((pKey) => {
                  const active = settings.mascotPose === pKey
                  return (
                    <button
                      key={pKey}
                      onClick={() =>
                        updateSettings({ mascotPose: pKey, mascotSleepMode: false })
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition active:scale-95 ${
                        active
                          ? 'bg-sky-600 text-white border-sky-600 shadow-xs dark:bg-sky-500 dark:text-slate-950 dark:border-sky-400 font-semibold'
                          : 'bg-white dark:bg-[#19212E] border-slate-200 dark:border-[#2A3547] text-slate-700 dark:text-slate-300 hover:border-sky-400/70'
                      }`}
                    >
                      {MASCOT_POSE_META[pKey].label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Material swatches share one live preview of the actual desktop model. */}
            <div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Acabamentos & Skins
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {(Object.keys(MASCOT_SKIN_META) as MascotSkin[]).map((sKey) => {
                  const s = MASCOT_SKIN_META[sKey]
                  const active = settings.mascotSkin === sKey
                  return (
                    <button
                      key={sKey}
                      aria-pressed={active}
                      onClick={() => updateSettings({ mascotSkin: sKey })}
                      className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition ${
                        active
                          ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-500/15 ring-2 ring-sky-500/20'
                          : 'border-slate-200 dark:border-[#263244] bg-white dark:bg-[#18202D] hover:border-sky-400/60'
                      }`}
                    >
                      <span
                        className="relative block w-full h-12 rounded-lg overflow-hidden border border-black/10"
                        aria-hidden="true"
                        style={{ background: s.swatch }}
                      >
                        <span className="absolute inset-x-0 bottom-0 h-3" style={{ background: s.jointDark }} />
                        <span className="absolute right-1.5 top-1.5 w-2 h-2 rounded-full" style={{ background: s.eyeColor }} />
                      </span>
                      <span className="text-[11px] font-semibold">{s.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Face style */}
            <div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Expressão do Visor
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(MASCOT_FACE_META) as MascotFace[]).map((fKey) => (
                  <button
                    key={fKey}
                    onClick={() => updateSettings({ mascotFace: fKey })}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                      settings.mascotFace === fKey
                        ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 font-semibold'
                        : 'bg-white dark:bg-[#19212E] border-slate-200 dark:border-[#2A3547] text-slate-700 dark:text-slate-300 hover:border-sky-400/70'
                    }`}
                  >
                    {MASCOT_FACE_META[fKey].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Mascot Behavior Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#263244] cursor-pointer">
            <div>
              <div className="text-sm font-medium">Mostrar mascote no desktop</div>
              <div className="text-xs text-slate-400">Mantém o Lumi flutuando na tela</div>
            </div>
            <input
              type="checkbox"
              checked={settings.mascotEnabled}
              onChange={(e) => updateSettings({ mascotEnabled: e.target.checked })}
              className="w-4 h-4 accent-sky-600"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#263244] cursor-pointer">
            <div>
              <div className="text-sm font-medium">Sempre visível acima de outros apps</div>
              <div className="text-xs text-slate-400">Janela transparente always-on-top</div>
            </div>
            <input
              type="checkbox"
              checked={settings.mascotAlwaysOnTop}
              onChange={(e) => updateSettings({ mascotAlwaysOnTop: e.target.checked })}
              className="w-4 h-4 accent-sky-600"
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Soneca automática por inatividade (modo Automático)
            </label>
            <select
              value={settings.mascotSleepMinutes}
              onChange={(e) => updateSettings({ mascotSleepMinutes: Number(e.target.value) })}
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
            >
              <option value={0}>Desativada</option>
              <option value={1}>Após 1 minuto</option>
              <option value={3}>Após 3 minutos (Padrão)</option>
              <option value={5}>Após 5 minutos</option>
              <option value={10}>Após 10 minutos</option>
            </select>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#263244] cursor-pointer">
            <div>
              <div className="text-sm font-medium">Modo soneca manual (Zzz)</div>
              <div className="text-xs text-slate-400">Deixa o Lumi dormindo quietinho</div>
            </div>
            <input
              type="checkbox"
              checked={settings.mascotSleepMode}
              onChange={(e) => updateSettings({ mascotSleepMode: e.target.checked })}
              className="w-4 h-4 accent-sky-600"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Nome do Mascote</label>
            <input
              value={settings.mascotName}
              onChange={(e) => updateSettings({ mascotName: e.target.value })}
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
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
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none tabular-nums"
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
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none tabular-nums"
            />
          </div>
        </div>

        {/* Assistant Engine */}
        <div className="pt-4 border-t border-slate-200 dark:border-[#232C3B] space-y-3">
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
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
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
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
              />
            </div>
          </div>

          {settings.llmProvider === 'gemini' && (
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> Gemini API Key{' '}
                  {settings.hasGeminiApiKey && <span className="text-emerald-600">(Salva)</span>}
                </label>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
                />
              </div>
              <button
                onClick={async () => {
                  await setSecret('geminiApiKey', geminiKey)
                  setGeminiKey('')
                }}
                className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold"
              >
                Salvar Chave
              </button>
            </div>
          )}

          {settings.llmProvider === 'openai' && (
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> OpenAI API Key{' '}
                  {settings.hasOpenAiApiKey && <span className="text-emerald-600">(Salva)</span>}
                </label>
                <input
                  type="password"
                  value={openAiKey}
                  onChange={(e) => setOpenAiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
                />
              </div>
              <button
                onClick={async () => {
                  await setSecret('openAiApiKey', openAiKey)
                  setOpenAiKey('')
                }}
                className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold"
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
                className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
              />
            </div>
          )}
        </div>
      </section>

      {/* Integrações de Calendário */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-base flex items-center gap-2">
            <CalendarCheck2 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            Google Calendar & Microsoft Outlook
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openGuide('oauth')}
              className="text-xs px-3 py-1.5 rounded-xl border border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/15 font-medium"
            >
              Passo a passo OAuth
            </button>
            <button
              onClick={() => loadSampleWorkspace()}
              className="text-xs px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1E2838] hover:bg-slate-200 dark:hover:bg-slate-700 font-medium"
            >
              Carregar Demo
            </button>
            <button
              onClick={() => syncCalendars()}
              disabled={syncing}
              className="btn-primary text-xs px-3.5 py-1.5 rounded-xl font-semibold disabled:opacity-50"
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
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#263244] bg-slate-50/70 dark:bg-[#10151E] space-y-3">
            <div className="font-semibold text-sm text-blue-600 dark:text-blue-400">
              Google Calendar (OAuth 2.0 PKCE)
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Google OAuth Client ID
              </label>
              <input
                value={settings.googleClientId}
                onChange={(e) => updateSettings({ googleClientId: e.target.value })}
                placeholder="xxxx.apps.googleusercontent.com"
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-[#2A3547] bg-white dark:bg-[#18202D] px-3 py-2 outline-none"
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
                    ? '•••••••••••• (já salvo)'
                    : 'GOCSPX-...'
                }
                className="w-full text-xs rounded-lg border border-slate-200 dark:border-[#2A3547] bg-white dark:bg-[#18202D] px-3 py-2 outline-none"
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

          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#263244] bg-slate-50/70 dark:bg-[#10151E] space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="font-semibold text-sm text-sky-700 dark:text-sky-400">
                Microsoft Outlook (Microsoft Graph)
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Application (Client) ID
                </label>
                <input
                  value={settings.outlookClientId}
                  onChange={(e) => updateSettings({ outlookClientId: e.target.value })}
                  placeholder="00000000-0000-0000-0000-000000000000"
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-[#2A3547] bg-white dark:bg-[#18202D] px-3 py-2 outline-none"
                />
              </div>
            </div>
            <button
              onClick={() => connectOAuth('outlook')}
              disabled={syncing}
              className="btn-primary w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5" /> Conectar Conta Outlook
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <div className="text-xs font-semibold text-slate-500">Contas Ativas</div>
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#263244]"
            >
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: acc.color }} />
                <div>
                  <div className="text-sm font-medium">{acc.displayName}</div>
                  <div className="text-xs text-slate-400">
                    {acc.email} · {acc.status}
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

      {/* Aparência & Sistema */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <h2 className="font-semibold text-base flex items-center gap-2">
          <Monitor className="w-5 h-5 text-sky-600 dark:text-sky-400" />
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
              className="w-full text-sm rounded-xl border border-slate-200 dark:border-[#2A3547] bg-slate-50 dark:bg-[#19212E] px-3 py-2 outline-none"
            >
              <option value="light">Claro</option>
              <option value="dark">Escuro</option>
              <option value="system">Seguir Sistema</option>
            </select>
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#263244] cursor-pointer">
            <div>
              <div className="text-sm font-medium">Minimizar para a bandeja ao fechar</div>
              <div className="text-xs text-slate-400">Mantém o mascote e lembretes ativos</div>
            </div>
            <input
              type="checkbox"
              checked={settings.minimizeToTrayOnClose}
              onChange={(e) => updateSettings({ minimizeToTrayOnClose: e.target.checked })}
              className="w-4 h-4 accent-sky-600"
            />
          </label>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#263244] cursor-pointer md:col-span-2">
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
              className="w-4 h-4 accent-sky-600"
            />
          </label>
        </div>
      </section>
    </div>
  )
}
