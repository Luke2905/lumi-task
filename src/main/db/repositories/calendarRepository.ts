import crypto from 'node:crypto'
import type {
  CalendarAccount,
  CalendarEvent,
  CalendarProviderType,
  CreateEventInput,
  SyncStatus,
  UpdateEventInput
} from '@shared/types'
import { decryptSecret, encryptSecret } from '../../utils/crypto'
import type { LumiDatabase } from '../database'

interface AccountRow {
  id: string
  provider: string
  email: string
  display_name: string
  color: string
  encrypted_tokens: string | null
  sync_token: string | null
  last_synced_at: string | null
  enabled: number
  status: string
}

interface EventRow {
  id: string
  account_id: string
  external_id: string | null
  title: string
  description: string
  location: string
  meeting_url: string | null
  start_at: string
  end_at: string
  all_day: number
  etag: string | null
  linked_task_id: string | null
  sync_status: string
  updated_at: string
  provider?: string
  account_color?: string
}

export interface StoredTokens {
  accessToken: string
  refreshToken?: string
  expiresAt: number
}

export class CalendarRepository {
  constructor(private db: LumiDatabase) {}

  listAccounts(): CalendarAccount[] {
    const rows = this.db.queryAll<AccountRow>('SELECT * FROM calendar_accounts ORDER BY provider, display_name')
    return rows.map((r) => ({
      id: r.id,
      provider: r.provider as CalendarProviderType,
      email: r.email,
      displayName: r.display_name,
      color: r.color,
      syncToken: r.sync_token,
      lastSyncedAt: r.last_synced_at,
      enabled: Boolean(r.enabled),
      status: r.status as CalendarAccount['status']
    }))
  }

  getAccountById(id: string): CalendarAccount | null {
    const r = this.db.queryOne<AccountRow>('SELECT * FROM calendar_accounts WHERE id = ?', [id])
    if (!r) return null
    return {
      id: r.id,
      provider: r.provider as CalendarProviderType,
      email: r.email,
      displayName: r.display_name,
      color: r.color,
      syncToken: r.sync_token,
      lastSyncedAt: r.last_synced_at,
      enabled: Boolean(r.enabled),
      status: r.status as CalendarAccount['status']
    }
  }

  upsertAccount(input: {
    id?: string
    provider: CalendarProviderType
    email: string
    displayName: string
    color: string
    tokens?: StoredTokens | null
    status?: CalendarAccount['status']
  }): CalendarAccount {
    const existing = input.id
      ? this.getAccountById(input.id)
      : this.db.queryOne<AccountRow>(
          'SELECT * FROM calendar_accounts WHERE provider = ? AND email = ?',
          [input.provider, input.email]
        )

    const id = existing?.id ?? input.id ?? `acc-${crypto.randomUUID().slice(0, 8)}`
    const encTokens = input.tokens ? encryptSecret(JSON.stringify(input.tokens)) : null

    if (existing) {
      this.db.run(
        `UPDATE calendar_accounts
         SET display_name = ?, color = ?, encrypted_tokens = COALESCE(?, encrypted_tokens), status = ?, enabled = 1
         WHERE id = ?`,
        [input.displayName, input.color, encTokens, input.status ?? 'connected', id]
      )
    } else {
      this.db.run(
        `INSERT INTO calendar_accounts (id, provider, email, display_name, color, encrypted_tokens, sync_token, last_synced_at, enabled, status)
         VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, 1, ?)`,
        [id, input.provider, input.email, input.displayName, input.color, encTokens, input.status ?? 'connected']
      )
    }
    return this.getAccountById(id)!
  }

  getAccountTokens(accountId: string): StoredTokens | null {
    const row = this.db.queryOne<{ encrypted_tokens: string | null }>(
      'SELECT encrypted_tokens FROM calendar_accounts WHERE id = ?',
      [accountId]
    )
    const decrypted = decryptSecret(row?.encrypted_tokens)
    if (!decrypted) return null
    try {
      return JSON.parse(decrypted) as StoredTokens
    } catch {
      return null
    }
  }

  saveAccountTokens(accountId: string, tokens: StoredTokens): void {
    this.db.run('UPDATE calendar_accounts SET encrypted_tokens = ?, status = ? WHERE id = ?', [
      encryptSecret(JSON.stringify(tokens)),
      'connected',
      accountId
    ])
  }

  updateAccountSyncState(accountId: string, syncToken: string | null, status: CalendarAccount['status'] = 'connected'): void {
    this.db.run(
      'UPDATE calendar_accounts SET sync_token = ?, last_synced_at = ?, status = ? WHERE id = ?',
      [syncToken, new Date().toISOString(), status, accountId]
    )
  }

  toggleAccount(accountId: string, enabled: boolean): void {
    this.db.run('UPDATE calendar_accounts SET enabled = ? WHERE id = ?', [enabled ? 1 : 0, accountId])
  }

  deleteAccount(accountId: string): void {
    this.db.run('DELETE FROM calendar_accounts WHERE id = ?', [accountId])
  }

  listEvents(includePendingDelete = false): CalendarEvent[] {
    const whereClause = includePendingDelete ? '' : `WHERE e.sync_status != 'pending_delete'`
    const rows = this.db.queryAll<EventRow>(`
      SELECT e.*, a.provider as provider, a.color as account_color
      FROM calendar_events e
      JOIN calendar_accounts a ON a.id = e.account_id
      ${whereClause}
      ORDER BY e.start_at ASC
    `)
    return rows.map((r) => this.mapEventRow(r))
  }

  getEventById(id: string): CalendarEvent | null {
    const r = this.db.queryOne<EventRow>(
      `SELECT e.*, a.provider as provider, a.color as account_color
       FROM calendar_events e
       JOIN calendar_accounts a ON a.id = e.account_id
       WHERE e.id = ?`,
      [id]
    )
    return r ? this.mapEventRow(r) : null
  }

  createEvent(input: CreateEventInput, syncStatus: SyncStatus = 'pending_push'): CalendarEvent {
    const id = `evt-${crypto.randomUUID().slice(0, 8)}`
    const nowIso = new Date().toISOString()
    this.db.run(
      `INSERT INTO calendar_events (
        id, account_id, external_id, title, description, location, meeting_url,
        start_at, end_at, all_day, etag, linked_task_id, sync_status, updated_at
      ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
      [
        id,
        input.accountId,
        input.title.trim(),
        input.description ?? '',
        input.location ?? '',
        input.meetingUrl ?? null,
        input.startAt,
        input.endAt,
        input.allDay ? 1 : 0,
        input.linkedTaskId ?? null,
        syncStatus,
        nowIso
      ]
    )
    return this.getEventById(id)!
  }

  updateEvent(input: UpdateEventInput, markPendingPush = true): CalendarEvent | null {
    const existing = this.getEventById(input.id)
    if (!existing) return null
    const nowIso = new Date().toISOString()
    const fields: string[] = ['updated_at = ?']
    const params: unknown[] = [nowIso]

    if (markPendingPush) {
      fields.push('sync_status = ?')
      params.push('pending_push')
    }

    const pushField = (col: string, val: unknown): void => {
      if (val !== undefined) {
        fields.push(`${col} = ?`)
        params.push(val)
      }
    }

    pushField('account_id', input.accountId)
    pushField('title', input.title !== undefined ? input.title.trim() : undefined)
    pushField('description', input.description)
    pushField('location', input.location)
    pushField('meeting_url', input.meetingUrl)
    pushField('start_at', input.startAt)
    pushField('end_at', input.endAt)
    pushField('all_day', input.allDay !== undefined ? (input.allDay ? 1 : 0) : undefined)
    pushField('linked_task_id', input.linkedTaskId)

    params.push(input.id)
    this.db.run(`UPDATE calendar_events SET ${fields.join(', ')} WHERE id = ?`, params)
    return this.getEventById(input.id)
  }

  markEventDeleted(id: string): void {
    const existing = this.getEventById(id)
    if (!existing) return
    if (!existing.externalId) {
      this.db.run('DELETE FROM calendar_events WHERE id = ?', [id])
      return
    }
    this.db.run(
      `UPDATE calendar_events SET sync_status = 'pending_delete', updated_at = ? WHERE id = ?`,
      [new Date().toISOString(), id]
    )
  }

  hardDeleteEvent(id: string): void {
    this.db.run('DELETE FROM calendar_events WHERE id = ?', [id])
  }

  markEventSynced(id: string, externalId: string, etag: string | null): void {
    this.db.run(
      `UPDATE calendar_events SET external_id = ?, etag = ?, sync_status = 'synced' WHERE id = ?`,
      [externalId, etag, id]
    )
  }

  upsertRemoteEvent(accountId: string, remote: {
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
  }): void {
    const existing = this.db.queryOne<EventRow>(
      'SELECT * FROM calendar_events WHERE account_id = ? AND external_id = ?',
      [accountId, remote.externalId]
    )
    if (remote.cancelled) {
      if (existing) {
        this.db.run('DELETE FROM calendar_events WHERE id = ?', [existing.id])
      }
      return
    }

    if (existing) {
      // Last-write-wins: if local has pending edits newer than remote, keep local for push
      if (existing.sync_status === 'pending_push' && existing.updated_at > remote.updatedAt) {
        return
      }
      if (existing.sync_status === 'pending_delete') {
        return
      }
      this.db.run(
        `UPDATE calendar_events
         SET title = ?, description = ?, location = ?, meeting_url = ?, start_at = ?, end_at = ?,
             all_day = ?, etag = ?, sync_status = 'synced', updated_at = ?
         WHERE id = ?`,
        [
          remote.title,
          remote.description,
          remote.location,
          remote.meetingUrl,
          remote.startAt,
          remote.endAt,
          remote.allDay ? 1 : 0,
          remote.etag,
          remote.updatedAt,
          existing.id
        ]
      )
    } else {
      const id = `evt-${crypto.randomUUID().slice(0, 8)}`
      this.db.run(
        `INSERT INTO calendar_events (
          id, account_id, external_id, title, description, location, meeting_url,
          start_at, end_at, all_day, etag, linked_task_id, sync_status, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'synced', ?)`,
        [
          id,
          accountId,
          remote.externalId,
          remote.title,
          remote.description,
          remote.location,
          remote.meetingUrl,
          remote.startAt,
          remote.endAt,
          remote.allDay ? 1 : 0,
          remote.etag,
          remote.updatedAt
        ]
      )
    }
  }

  private mapEventRow(r: EventRow): CalendarEvent {
    return {
      id: r.id,
      accountId: r.account_id,
      provider: (r.provider as CalendarProviderType) ?? 'local',
      externalId: r.external_id,
      title: r.title,
      description: r.description,
      location: r.location,
      meetingUrl: r.meeting_url,
      startAt: r.start_at,
      endAt: r.end_at,
      allDay: Boolean(r.all_day),
      etag: r.etag,
      linkedTaskId: r.linked_task_id,
      syncStatus: r.sync_status as SyncStatus,
      color: r.account_color ?? '#6366f1',
      updatedAt: r.updated_at
    }
  }
}
