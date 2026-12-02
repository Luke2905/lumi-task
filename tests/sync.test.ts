import { describe, expect, it } from 'vitest'
import { CalendarSyncService } from '../src/main/calendar/syncService'
import { LumiDatabase } from '../src/main/db/database'
import { seedSampleWorkspace } from '../src/main/db/migrations'
import { CalendarRepository } from '../src/main/db/repositories/calendarRepository'
import { SettingsRepository } from '../src/main/db/repositories/settingsRepository'

describe('Bidirectional Calendar Sync Service', () => {
  it('pushes local creations/edits/deletions and pulls remote changes with DemoProvider', async () => {
    const db = await LumiDatabase.open(null, true)
    seedSampleWorkspace(db)
    const calRepo = new CalendarRepository(db)
    const settingsRepo = new SettingsRepository(db)
    const syncService = new CalendarSyncService(calRepo, settingsRepo)

    const demoGoogle = calRepo.listAccounts().find((a) => a.id === 'acc-demo-google')!

    // 1. Local creation -> pending_push -> synced with externalId
    const localEv = calRepo.createEvent(
      {
        accountId: demoGoogle.id,
        title: 'Reunião Local Criada',
        startAt: '2026-12-10T14:00:00.000Z',
        endAt: '2026-12-10T15:00:00.000Z'
      },
      'pending_push'
    )

    const report1 = await syncService.syncAll()
    expect(report1.errors).toEqual([])
    expect(report1.pushed).toBeGreaterThanOrEqual(1)

    const syncedEv = calRepo.getEventById(localEv.id)!
    expect(syncedEv.syncStatus).toBe('synced')
    expect(syncedEv.externalId).toBeTruthy()

    // 2. Simulate remote event created in cloud -> pulled locally
    syncService.demoProvider.seedRemoteEvent(demoGoogle.id, {
      externalId: 'remote-cloud-99',
      title: 'Evento vindo do Google Cloud',
      description: 'Pull test',
      location: 'Meet',
      meetingUrl: 'https://meet.google.com/abc',
      startAt: '2026-12-11T10:00:00.000Z',
      endAt: '2026-12-11T11:00:00.000Z',
      allDay: false,
      etag: 'etag-99',
      updatedAt: new Date().toISOString()
    })

    const report2 = await syncService.syncAll()
    expect(report2.pulled).toBeGreaterThanOrEqual(1)
    const allEvents = calRepo.listEvents()
    expect(allEvents.some((e) => e.externalId === 'remote-cloud-99')).toBe(true)

    // 3. Delete locally -> pushed deletion & hard deleted
    calRepo.markEventDeleted(localEv.id)
    expect(calRepo.getEventById(localEv.id)?.syncStatus).toBe('pending_delete')

    await syncService.syncAll()
    expect(calRepo.getEventById(localEv.id)).toBeNull()

    db.close()
  })
})
