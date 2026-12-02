import type { CalendarAccount, CalendarProviderType, SyncReport } from '@shared/types'
import type { CalendarRepository } from '../db/repositories/calendarRepository'
import type { SettingsRepository } from '../db/repositories/settingsRepository'
import { DemoCalendarProvider } from './providers/demoProvider'
import { GoogleCalendarProvider } from './providers/googleProvider'
import { OutlookCalendarProvider } from './providers/outlookProvider'
import type { CalendarProvider } from './types'

export class CalendarSyncService {
  private providers: Record<CalendarProviderType, CalendarProvider | null>
  public readonly demoProvider: DemoCalendarProvider

  constructor(
    private calendarRepo: CalendarRepository,
    private settingsRepo: SettingsRepository
  ) {
    this.demoProvider = new DemoCalendarProvider()
    this.providers = {
      demo: this.demoProvider,
      local: null,
      google: new GoogleCalendarProvider(
        () => this.settingsRepo.getSettings().googleClientId,
        () => this.settingsRepo.getSecret('googleClientSecret'),
        (accId, tokens) => this.calendarRepo.saveAccountTokens(accId, tokens)
      ),
      outlook: new OutlookCalendarProvider(
        () => this.settingsRepo.getSettings().outlookClientId,
        (accId, tokens) => this.calendarRepo.saveAccountTokens(accId, tokens)
      )
    }

    // Seed demo provider store with existing synced demo events
    for (const ev of this.calendarRepo.listEvents(false)) {
      if (ev.provider === 'demo' && ev.externalId) {
        this.demoProvider.seedRemoteEvent(ev.accountId, {
          externalId: ev.externalId,
          title: ev.title,
          description: ev.description,
          location: ev.location,
          meetingUrl: ev.meetingUrl,
          startAt: ev.startAt,
          endAt: ev.endAt,
          allDay: ev.allDay,
          etag: ev.etag,
          updatedAt: ev.updatedAt
        })
      }
    }
  }

  setProvider(type: CalendarProviderType, provider: CalendarProvider | null): void {
    this.providers[type] = provider
  }

  async syncAccount(account: CalendarAccount): Promise<{ pushed: number; pulled: number }> {
    const provider = this.providers[account.provider]
    if (!provider || !account.enabled) {
      return { pushed: 0, pulled: 0 }
    }

    const tokens = this.calendarRepo.getAccountTokens(account.id)
    const allEvents = this.calendarRepo
      .listEvents(true)
      .filter((ev) => ev.accountId === account.id)

    let pushed = 0
    // 1. Push local deletions & creations/updates
    for (const ev of allEvents) {
      if (ev.syncStatus === 'pending_delete') {
        if (ev.externalId) {
          await provider.deleteRemoteEvent(account, ev.externalId, tokens)
        }
        this.calendarRepo.hardDeleteEvent(ev.id)
        pushed++
      } else if (ev.syncStatus === 'pending_push') {
        const res = await provider.pushEvent(account, ev, tokens)
        this.calendarRepo.markEventSynced(ev.id, res.externalId, res.etag)
        pushed++
      }
    }

    // 2. Pull remote changes
    const pullResult = await provider.pullEvents(account, tokens)
    for (const remote of pullResult.events) {
      this.calendarRepo.upsertRemoteEvent(account.id, remote)
    }
    this.calendarRepo.updateAccountSyncState(
      account.id,
      pullResult.nextSyncToken,
      account.provider === 'demo' ? 'demo' : 'connected'
    )

    return { pushed, pulled: pullResult.events.length }
  }

  async syncAll(): Promise<SyncReport> {
    const accounts = this.calendarRepo.listAccounts().filter((a) => a.enabled)
    let syncedAccounts = 0
    let pushed = 0
    let pulled = 0
    const errors: string[] = []

    for (const acc of accounts) {
      try {
        const res = await this.syncAccount(acc)
        syncedAccounts++
        pushed += res.pushed
        pulled += res.pulled
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        errors.push(`${acc.displayName}: ${msg}`)
        this.calendarRepo.updateAccountSyncState(
          acc.id,
          acc.syncToken,
          acc.provider === 'demo' ? 'demo' : 'error'
        )
      }
    }

    return {
      syncedAccounts,
      pushed,
      pulled,
      errors,
      timestamp: new Date().toISOString()
    }
  }
}
