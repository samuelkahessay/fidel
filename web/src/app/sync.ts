import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, SavedEvent } from './db'

export interface RemoteHistory {
  after(uid: string, seq: number): Promise<SavedEvent[]>
  append(uid: string, rows: SavedEvent[]): Promise<boolean>
}

export function remoteHistory(client: SupabaseClient): RemoteHistory {
  return {
    async after(uid, seq) {
      const { data, error } = await client.from('fidel_events')
        .select('seq,event_id,happened_at,activity').eq('user_id', uid).gt('seq', seq)
        .order('seq').limit(250)
      if (error) throw error
      return data as SavedEvent[]
    },
    async append(uid, rows) {
      const { error } = await client.from('fidel_events').insert(rows.map((row) => ({ user_id: uid, ...row })))
      if (error?.code === '23505') return false
      if (error) throw error
      return true
    },
  }
}

// A lost response is safe: the next pull acknowledges the same UUID. Competing
// writers cannot overwrite one another because (user_id, seq) is unique.
export async function syncHistory(db: Database, uid: string, remote: RemoteHistory) {
  let conflicts = 0
  let cursor = (await db.history(uid)).saved.length
  while (conflicts < 5) {
    const rows = await remote.after(uid, cursor)
    if (rows.some((r, i) => r.seq !== cursor + i + 1)) throw new Error('Non-contiguous history')
    if (rows.length) {
      await db.acknowledge(uid, rows)
      cursor += rows.length
      if (rows.length === 250) continue
    }
    const { pending } = await db.history(uid)
    if (!pending.length) return
    const batch = pending.slice(0, 100).map((e, i) => ({ ...e, seq: cursor + i + 1 }))
    if (await remote.append(uid, batch)) {
      await db.acknowledge(uid, batch)
      cursor += batch.length
    } else conflicts++
  }
  throw new Error('Sync busy')
}
