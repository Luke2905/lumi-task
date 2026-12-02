import crypto from 'node:crypto'
import http from 'node:http'
import { URL } from 'node:url'
import type { StoredTokens } from '../db/repositories/calendarRepository'

export interface OAuthConnectParams {
  provider: 'google' | 'outlook'
  clientId: string
  clientSecret?: string | null
  openExternal: (url: string) => Promise<void>
}

export interface OAuthConnectResult {
  tokens: StoredTokens
  email: string
  displayName: string
}

function base64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function generatePkce(): { verifier: string; challenge: string } {
  const verifier = base64Url(crypto.randomBytes(32))
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest())
  return { verifier, challenge }
}

const SUCCESS_HTML = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>LumiTask - Conectado</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
  .card { background: #1e293b; border: 1px solid #334155; padding: 32px; border-radius: 16px; text-align: center; max-width: 400px; }
  h1 { font-size: 20px; margin: 0 0 8px; color: #38bdf8; }
  p { color: #cbd5e1; margin: 0; font-size: 14px; }
</style>
</head>
<body>
  <div class="card">
    <h1>Conta conectada ao LumiTask!</h1>
    <p>Você já pode fechar esta aba e voltar para o aplicativo.</p>
  </div>
</body>
</html>`

export async function runOAuthPkceFlow(params: OAuthConnectParams): Promise<OAuthConnectResult> {
  if (!params.clientId.trim()) {
    throw new Error(
      params.provider === 'google'
        ? 'Informe o Google Client ID em Configurações → Integrações antes de conectar.'
        : 'Informe o Outlook (Microsoft Entra) Client ID em Configurações → Integrações antes de conectar.'
    )
  }

  const { verifier, challenge } = generatePkce()
  const state = base64Url(crypto.randomBytes(16))

  let server: http.Server | null = null
  try {
    const { code, redirectUri } = await new Promise<{ code: string; redirectUri: string }>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Tempo limite excedido aguardando autorização no navegador.'))
      }, 180_000)

      server = http.createServer((req, res) => {
        if (!req.url) return
        const url = new URL(req.url, 'http://127.0.0.1')
        if (url.pathname !== '/oauth/callback') {
          res.writeHead(404)
          res.end('Not Found')
          return
        }

        const err = url.searchParams.get('error')
        const returnedState = url.searchParams.get('state')
        const codeParam = url.searchParams.get('code')

        if (err) {
          clearTimeout(timeout)
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(`<h3>Erro na autenticação: ${err}</h3>`)
          reject(new Error(`Autorização recusada: ${err}`))
          return
        }

        if (returnedState !== state || !codeParam) {
          clearTimeout(timeout)
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end('<h3>Estado OAuth inválido.</h3>')
          reject(new Error('Estado OAuth inválido (CSRF check).'))
          return
        }

        clearTimeout(timeout)
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(SUCCESS_HTML)
        const address = server!.address()
        const port = typeof address === 'object' && address ? address.port : 0
        resolve({ code: codeParam, redirectUri: `http://127.0.0.1:${port}/oauth/callback` })
      })

      server.listen(0, '127.0.0.1', () => {
        const address = server!.address()
        const port = typeof address === 'object' && address ? address.port : 0
        const redirectUri = `http://127.0.0.1:${port}/oauth/callback`

        const authUrl =
          params.provider === 'google'
            ? buildGoogleAuthUrl(params.clientId, redirectUri, state, challenge)
            : buildOutlookAuthUrl(params.clientId, redirectUri, state, challenge)

        void params.openExternal(authUrl)
      })

      server.on('error', (err) => {
        clearTimeout(timeout)
        reject(err)
      })
    })

    if (params.provider === 'google') {
      return await exchangeGoogleCode(
        params.clientId.trim(),
        params.clientSecret?.trim() || undefined,
        code,
        verifier,
        redirectUri
      )
    }
    return await exchangeOutlookCode(params.clientId.trim(), code, verifier, redirectUri)
  } finally {
    if (server) {
      ;(server as http.Server).close()
    }
  }
}

function buildGoogleAuthUrl(clientId: string, redirectUri: string, state: string, challenge: string): string {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set(
    'scope',
    'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile'
  )
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('prompt', 'consent')
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  return url.toString()
}

function buildOutlookAuthUrl(clientId: string, redirectUri: string, state: string, challenge: string): string {
  const url = new URL('https://login.microsoftonline.com/common/oauth2/v2.0/authorize')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', 'offline_access Calendars.ReadWrite User.Read')
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  return url.toString()
}

async function parseOAuthError(res: Response, providerLabel: string): Promise<string> {
  try {
    const text = await res.text()
    const parsed = JSON.parse(text) as { error?: string; error_description?: string }
    const detail = parsed.error_description || parsed.error || text
    if (providerLabel === 'Google' && /client_secret/i.test(detail)) {
      return 'O Google exige o Client Secret para apps Desktop. Cole o "Google Client Secret" em Configurações → Google Calendar e tente novamente.'
    }
    return `Falha ao obter token do ${providerLabel} (${res.status}): ${detail}`
  } catch {
    return `Falha ao obter token do ${providerLabel} (${res.status}).`
  }
}

async function exchangeGoogleCode(
  clientId: string,
  clientSecret: string | undefined,
  code: string,
  verifier: string,
  redirectUri: string
): Promise<OAuthConnectResult> {
  const params: Record<string, string> = {
    client_id: clientId,
    code,
    code_verifier: verifier,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code'
  }
  if (clientSecret) {
    params.client_secret = clientSecret
  }
  const body = new URLSearchParams(params)

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  })
  if (!tokenRes.ok) {
    throw new Error(await parseOAuthError(tokenRes, 'Google'))
  }
  const tokenData = (await tokenRes.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
  }

  const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  })
  const profile = profileRes.ok
    ? ((await profileRes.json()) as { email?: string; name?: string })
    : {}

  return {
    tokens: {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt: Date.now() + (tokenData.expires_in - 60) * 1000
    },
    email: profile.email ?? 'google@calendar',
    displayName: profile.name ? `${profile.name} (Google)` : 'Google Calendar'
  }
}

async function exchangeOutlookCode(
  clientId: string,
  code: string,
  verifier: string,
  redirectUri: string
): Promise<OAuthConnectResult> {
  const body = new URLSearchParams({
    client_id: clientId,
    code,
    code_verifier: verifier,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    scope: 'offline_access Calendars.ReadWrite User.Read'
  })

  const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  })
  if (!tokenRes.ok) {
    throw new Error(await parseOAuthError(tokenRes, 'Outlook'))
  }
  const tokenData = (await tokenRes.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
  }

  const profileRes = await fetch('https://graph.microsoft.com/v1.0/me', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  })
  const profile = profileRes.ok
    ? ((await profileRes.json()) as { mail?: string; userPrincipalName?: string; displayName?: string })
    : {}

  const email = profile.mail ?? profile.userPrincipalName ?? 'outlook@calendar'
  return {
    tokens: {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt: Date.now() + (tokenData.expires_in - 60) * 1000
    },
    email,
    displayName: profile.displayName ? `${profile.displayName} (Outlook)` : 'Outlook Calendar'
  }
}
