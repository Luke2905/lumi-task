import { differenceInMinutes, format, parseISO } from 'date-fns'
import type { MascotReminderPayload } from '@shared/types'
import type { CalendarRepository } from '../db/repositories/calendarRepository'
import type { SettingsRepository } from '../db/repositories/settingsRepository'

export class ReminderScheduler {
  private timer: NodeJS.Timeout | null = null
  private notifiedKeys = new Set<string>()

  constructor(
    private calendarRepo: CalendarRepository,
    private settingsRepo: SettingsRepository,
    private onReminder: (payload: MascotReminderPayload) => void
  ) {}

  start(): void {
    this.stop()
    this.checkNow()
    this.timer = setInterval(() => this.checkNow(), 60_000)
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  checkNow(): void {
    const settings = this.settingsRepo.getSettings()
    const leadMinutes = Math.max(1, settings.reminderMinutesBefore)
    const now = new Date()
    const events = this.calendarRepo.listEvents()

    for (const ev of events) {
      try {
        const start = parseISO(ev.startAt)
        const diff = differenceInMinutes(start, now)
        if (diff >= 0 && diff <= leadMinutes) {
          const key = `${ev.id}:${ev.startAt}`
          if (!this.notifiedKeys.has(key)) {
            this.notifiedKeys.add(key)
            this.onReminder({
              id: key,
              eventId: ev.id,
              title: ev.title,
              subtitle:
                diff === 0
                  ? `Começando agora (${format(start, 'HH:mm')})`
                  : `Começa em ${diff} min (${format(start, 'HH:mm')})`,
              startsAt: ev.startAt,
              meetingUrl: ev.meetingUrl
            })
          }
        }
      } catch {
        // Ignore malformed dates
      }
    }
  }
}
