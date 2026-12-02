import { addDays, subDays } from 'date-fns'
import type { CalendarAccount, CalendarEvent } from '@shared/types'
import type { StoredTokens } from '../db/repositories/calendarRepository'
import type { CalendarProvider, PullEventsResult, RemoteCalendarEvent } from '../types'

interface GoogleEventItem {
  id: string
  status?: string
  summary?: string
  description?: string
  location?: string
  hangoutLink?: string
  etag?: string
  updated?: string
  start?: { dateTime?: string; date?: string }
  end?: { dateTime?: string; date?: string }
}

export class GoogleCalendarProvider implements CalendarProvider {
  constructor(
    private getClientId: () => string,
    private getClientSecret: () => string | null,
    private saveTokens: (accountId: string, tokens: StoredTokens) => void
  ) {}

  private async ensureAccessToken(accountId: string, tokens: StoredTokens | null): Promise<string> {
    if (!tokens) throw new Error('Conta Google sem tokens de acesso. Reconecte a conta.')
    if (Date.now() < tokens.expiresAt) return tokens.accessToken
    if (!tokens.refreshToken) throw new Error('Token Google expirado. Reconecte a conta.')

    const params: Record<string, string> = {
      client_id: this.getClientId(),
      refresh_token: tokens.refreshToken,
      grant_type: 'refresh_token'
    }
    const secret = this.getClientSecret()
    if (secret) {
      params.client_secret = secret
    }
    const body = new URLSearchParams(params)
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    })
    if (!res.ok) throw new Error(`Falha ao renovar token Google (${res.status}).`)
    const data = (await res.json()) as { access_token: string; expires_in: number }
    const updated: StoredTokens = {
      accessToken: data.access_token,
      refreshToken: tokens.refreshToken,
      expiresAt: Date.now() + (data.expires_in - 60) * 1000
    }
    this.saveTokens(accountId, updated)
    return updated.accessToken
  }

  async pullEvents(account: CalendarAccount, tokens: StoredTokens | null): Promise<PullEventsResult> {
    const accessToken = await this.ensureAccessToken(account.id, tokens)
    const events: RemoteCalendarEvent[] = []
    let pageToken: string | undefined
    let nextSyncToken: string | null = account.syncToken
    let useSyncToken = Boolean(account.syncToken)

    const fetchPage = async (): Promise<Response> => {
      const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events')
      url.searchParams.set('singleEvents', 'true')
      url.searchParams.set('maxResults', '250')
      if (useSyncToken && account.syncToken) {
        url.searchParams.set('syncToken', account.syncToken)
      } else {
        url.searchParams.set('timeMin', subDays(new Date(), 30).toISOString())
        url.searchParams.set('timeMax', addDays(new Date(), 90).toISOString())
      }
      if (pageToken) url.searchParams.set('pageToken', pageToken)

      return fetch(url.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` }
      })
    }

    do {
      let res = await fetchPage()
      if (res.status === 410 && useSyncToken) {
        // Sync token invalidated -> fallback to full window sync
        useSyncToken = false
        pageToken = undefined
        res = await fetchPage()
      }
      if (!res.ok) {
        throw new Error(`Erro Google Calendar API (${res.status})`)
      }
      const data = (await res.json()) as {
        items?: GoogleEventItem[]
        nextPageToken?: string
        nextSyncToken?: string
      }

      for (const item of data.items ?? []) {
        const allDay = Boolean(item.start?.date && !item.start?.dateTime)
        const startAt = item.start?.dateTime ?? (item.start?.date ? `${item.start.date}T00:00:00.000Z` : new Date().toISOString())
        const endAt = item.end?.dateTime ?? (item.end?.date ? `${item.end.date}T23:59:59.000Z` : startAt)
        events.push({
          externalId: item.id,
          title: item.summary ?? '(Sem título)',
          description: item.description ?? '',
          location: item.location ?? '',
          meetingUrl: item.hangoutLink ?? null,
          startAt,
          endAt,
          allDay,
          etag: item.etag ?? null,
          updatedAt: item.updated ?? new Date().toISOString(),
          cancelled: item.status === 'cancelled'
        })
      }
      pageToken = data.nextPageToken
      if (data.nextSyncToken) nextSyncToken = data.nextSyncToken
    } while (pageToken)

    return { events, nextSyncToken }
  }

  async pushEvent(
    account: CalendarAccount,
    event: CalendarEvent,
    tokens: StoredTokens | null
  ): Promise<{ externalId: string; etag: string | null }> {
    const accessToken = await this.ensureAccessToken(account.id, tokens)
    const payload = {
      summary: event.title,
      description: event.description,
      location: event.location,
      start: event.allDay
        ? { date: event.startAt.slice(0, 10) }
        : { dateTime: event.startAt },
      end: event.allDay
        ? { date: event.endAt.slice(0, 10) }
        : { dateTime: event.endAt }
    }

    const isUpdate = Boolean(event.externalId)
    const endpoint = isUpdate
      ? `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(event.externalId!)}`
      : 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

    const res = await fetch(endpoint, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })

    if (!res.ok) {
      throw new Error(`Falha ao enviar evento ao Google (${res.status})`)
    }
    const created = (await res.json()) as GoogleEventItem
    return { externalId: created.id, etag: created.etag ?? null }
  }

  async deleteRemoteEvent(
    account: CalendarAccount,
    externalId: string,
    tokens: StoredTokens | null
  ): Promise<void> {
    const accessToken = await this.ensureAccessToken(account.id, tokens)
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(externalId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` }
      }
    )
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      throw new Error(`Falha ao excluir evento no Google (${res.status})`)
    }
  }
}
