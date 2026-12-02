import { addDays, subDays } from 'date-fns'
import type { CalendarAccount, CalendarEvent } from '@shared/types'
import type { StoredTokens } from '../db/repositories/calendarRepository'
import type { CalendarProvider, PullEventsResult, RemoteCalendarEvent } from '../types'

interface GraphEventItem {
  id: string
  subject?: string
  bodyPreview?: string
  location?: { displayName?: string }
  onlineMeeting?: { joinUrl?: string } | null
  isAllDay?: boolean
  changeKey?: string
  lastModifiedDateTime?: string
  start?: { dateTime?: string; timeZone?: string }
  end?: { dateTime?: string; timeZone?: string }
  '@removed'?: { reason?: string }
}

export class OutlookCalendarProvider implements CalendarProvider {
  constructor(
    private getClientId: () => string,
    private saveTokens: (accountId: string, tokens: StoredTokens) => void
  ) {}

  private async ensureAccessToken(accountId: string, tokens: StoredTokens | null): Promise<string> {
    if (!tokens) throw new Error('Conta Outlook sem tokens de acesso. Reconecte a conta.')
    if (Date.now() < tokens.expiresAt) return tokens.accessToken
    if (!tokens.refreshToken) throw new Error('Token Outlook expirado. Reconecte a conta.')

    const body = new URLSearchParams({
      client_id: this.getClientId(),
      refresh_token: tokens.refreshToken,
      grant_type: 'refresh_token',
      scope: 'offline_access Calendars.ReadWrite User.Read'
    })
    const res = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    })
    if (!res.ok) throw new Error(`Falha ao renovar token Outlook (${res.status}).`)
    const data = (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number }
    const updated: StoredTokens = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? tokens.refreshToken,
      expiresAt: Date.now() + (data.expires_in - 60) * 1000
    }
    this.saveTokens(accountId, updated)
    return updated.accessToken
  }

  async pullEvents(account: CalendarAccount, tokens: StoredTokens | null): Promise<PullEventsResult> {
    const accessToken = await this.ensureAccessToken(account.id, tokens)
    const events: RemoteCalendarEvent[] = []

    const initialUrl = new URL('https://graph.microsoft.com/v1.0/me/calendarView/delta')
    initialUrl.searchParams.set('startDateTime', subDays(new Date(), 30).toISOString())
    initialUrl.searchParams.set('endDateTime', addDays(new Date(), 90).toISOString())

    let nextUrl: string | undefined = account.syncToken || initialUrl.toString()
    let nextSyncToken: string | null = account.syncToken

    while (nextUrl) {
      let res = await fetch(nextUrl, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Prefer: 'outlook.timezone="UTC"'
        }
      })

      if (res.status === 410 && nextUrl === account.syncToken) {
        nextUrl = initialUrl.toString()
        res = await fetch(nextUrl, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Prefer: 'outlook.timezone="UTC"'
          }
        })
      }

      if (!res.ok) {
        throw new Error(`Erro Microsoft Graph API (${res.status})`)
      }

      const data = (await res.json()) as {
        value?: GraphEventItem[]
        '@odata.nextLink'?: string
        '@odata.deltaLink'?: string
      }

      for (const item of data.value ?? []) {
        if (item['@removed']) {
          events.push({
            externalId: item.id,
            title: '',
            description: '',
            location: '',
            meetingUrl: null,
            startAt: new Date().toISOString(),
            endAt: new Date().toISOString(),
            allDay: false,
            etag: null,
            updatedAt: new Date().toISOString(),
            cancelled: true
          })
          continue
        }

        const startAt = item.start?.dateTime
          ? item.start.dateTime.endsWith('Z')
            ? item.start.dateTime
            : `${item.start.dateTime}Z`
          : new Date().toISOString()
        const endAt = item.end?.dateTime
          ? item.end.dateTime.endsWith('Z')
            ? item.end.dateTime
            : `${item.end.dateTime}Z`
          : startAt

        events.push({
          externalId: item.id,
          title: item.subject ?? '(Sem título)',
          description: item.bodyPreview ?? '',
          location: item.location?.displayName ?? '',
          meetingUrl: item.onlineMeeting?.joinUrl ?? null,
          startAt,
          endAt,
          allDay: Boolean(item.isAllDay),
          etag: item.changeKey ?? null,
          updatedAt: item.lastModifiedDateTime ?? new Date().toISOString()
        })
      }

      nextUrl = data['@odata.nextLink']
      if (data['@odata.deltaLink']) {
        nextSyncToken = data['@odata.deltaLink']
      }
    }

    return { events, nextSyncToken }
  }

  async pushEvent(
    account: CalendarAccount,
    event: CalendarEvent,
    tokens: StoredTokens | null
  ): Promise<{ externalId: string; etag: string | null }> {
    const accessToken = await this.ensureAccessToken(account.id, tokens)
    const payload = {
      subject: event.title,
      body: { contentType: 'text', content: event.description },
      location: { displayName: event.location },
      isAllDay: event.allDay,
      start: { dateTime: event.startAt.replace('Z', ''), timeZone: 'UTC' },
      end: { dateTime: event.endAt.replace('Z', ''), timeZone: 'UTC' }
    }

    const isUpdate = Boolean(event.externalId)
    const endpoint = isUpdate
      ? `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(event.externalId!)}`
      : 'https://graph.microsoft.com/v1.0/me/events'

    const res = await fetch(endpoint, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })

    if (!res.ok) {
      throw new Error(`Falha ao enviar evento ao Outlook (${res.status})`)
    }
    const created = (await res.json()) as GraphEventItem
    return { externalId: created.id, etag: created.changeKey ?? null }
  }

  async deleteRemoteEvent(
    account: CalendarAccount,
    externalId: string,
    tokens: StoredTokens | null
  ): Promise<void> {
    const accessToken = await this.ensureAccessToken(account.id, tokens)
    const res = await fetch(
      `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(externalId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` }
      }
    )
    if (!res.ok && res.status !== 404) {
      throw new Error(`Falha ao excluir evento no Outlook (${res.status})`)
    }
  }
}
