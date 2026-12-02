import type { CalendarAccount, CalendarEvent } from '@shared/types'
import type { StoredTokens } from '../db/repositories/calendarRepository'

export interface RemoteCalendarEvent {
  externalId: string
  title: string
  description: string
  location: string
  meetingUrl: string | null
  startAt: string
  endAt: string
  allDay: boolean
  etag: string | null
  updatedAt: string
  cancelled?: boolean
}

export interface PullEventsResult {
  events: RemoteCalendarEvent[]
  nextSyncToken: string | null
}

export interface CalendarProvider {
  pullEvents(account: CalendarAccount, tokens: StoredTokens | null): Promise<PullEventsResult>
  pushEvent(
    account: CalendarAccount,
    event: CalendarEvent,
    tokens: StoredTokens | null
  ): Promise<{ externalId: string; etag: string | null }>
  deleteRemoteEvent(
    account: CalendarAccount,
    externalId: string,
    tokens: StoredTokens | null
  ): Promise<void>
}
