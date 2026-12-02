import crypto from 'node:crypto'
import type { CalendarAccount, CalendarEvent } from '@shared/types'
import type { StoredTokens } from '../db/repositories/calendarRepository'
import type { CalendarProvider, PullEventsResult, RemoteCalendarEvent } from '../types'

/**
 * Provedor Demo local que simula uma nuvem bidirecional para Google Demo e Outlook Demo.
 */
export class DemoCalendarProvider implements CalendarProvider {
  private remoteStore = new Map<string, Map<string, RemoteCalendarEvent>>()

  private getAccountStore(accountId: string): Map<string, RemoteCalendarEvent> {
    let map = this.remoteStore.get(accountId)
    if (!map) {
      map = new Map()
      this.remoteStore.set(accountId, map)
    }
    return map
  }

  seedRemoteEvent(accountId: string, ev: RemoteCalendarEvent): void {
    this.getAccountStore(accountId).set(ev.externalId, ev)
  }

  async pullEvents(account: CalendarAccount, _tokens: StoredTokens | null): Promise<PullEventsResult> {
    const map = this.getAccountStore(account.id)
    return {
      events: Array.from(map.values()),
      nextSyncToken: `demo-sync-${Date.now()}`
    }
  }

  async pushEvent(
    account: CalendarAccount,
    event: CalendarEvent,
    _tokens: StoredTokens | null
  ): Promise<{ externalId: string; etag: string | null }> {
    const map = this.getAccountStore(account.id)
    const externalId = event.externalId ?? `demo-${crypto.randomUUID().slice(0, 8)}`
    const etag = `demo-etag-${Date.now()}`

    map.set(externalId, {
      externalId,
      title: event.title,
      description: event.description,
      location: event.location,
      meetingUrl: event.meetingUrl,
      startAt: event.startAt,
      endAt: event.endAt,
      allDay: event.allDay,
      etag,
      updatedAt: event.updatedAt
    })

    return { externalId, etag }
  }

  async deleteRemoteEvent(
    account: CalendarAccount,
    externalId: string,
    _tokens: StoredTokens | null
  ): Promise<void> {
    this.getAccountStore(account.id).delete(externalId)
  }
}
