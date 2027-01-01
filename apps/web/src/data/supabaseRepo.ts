import { readStored } from '../domain/stored'
import { NOTES_MAX } from '../domain/limits'
import { normalizeWorkspace, type Workspace } from '../domain/workspace'
import { isPacked, packJson, unpackJson } from './pack'
import { keyedQueue } from './queue'
import type { LocalRepo, WorkspaceRepo } from './repo'

/** supabase-js istemcisinden kullandığımız kadarı (testler sahtesini verir). */
export interface SupabaseLike {
  from(table: 'workspaces'): {
    select(columns: string): {
      order(column: string, o: { ascending: boolean }): PromiseLike<{ data: unknown[] | null; error: unknown }>
      eq(column: string, value: string): { maybeSingle(): PromiseLike<{ data: unknown; error: unknown }> }
    }
    upsert(row: Row): PromiseLike<{ error: unknown }>
    delete(): { eq(column: string, value: string): PromiseLike<{ error: unknown }> }
  }
}

/** `workspaces` tablosunun satırı. Sahibi (user_id) veritabanında auth.uid() ile dolar; RLS yalnızca kendi satırlarını açar. */
interface Row {
  id: string
  kind: Workspace['kind']
  name: string
  notes: string
  /** deviceState: 2. sürümden beri gzip'li metin (packJson); 1. sürümde düz nesne. */
  data: Pick<Workspace, 'devices' | 'cables' | 'sources' | 'listen' | 'uploads' | 'rackSource' | 'sticks'> & { deviceState?: Workspace['deviceState'] | string }
  format_version: number
  created_at: string
  updated_at: string
}

const FORMAT_VERSION = 2

// Cihaz ayarları (CL5 kaydı ~800 KB) sıkıştırılarak yazılır; geri kalanı okunur hâlde kalır.
const toRow = async (ws: Workspace): Promise<Row> => ({
  id: ws.id, kind: ws.kind, name: ws.name.slice(0, 200), notes: ws.notes.slice(0, NOTES_MAX),
  data: { devices: ws.devices, cables: ws.cables, sources: ws.sources, ...(ws.deviceState && { deviceState: await packJson(ws.deviceState) }), ...(ws.listen && { listen: ws.listen }), ...(ws.uploads?.length && { uploads: ws.uploads }), ...(ws.rackSource && { rackSource: true }), ...(ws.sticks && { sticks: ws.sticks }) },
  format_version: FORMAT_VERSION, created_at: ws.createdAt, updated_at: ws.updatedAt,
})

// Bozuk satır listede görünmez; bilinmeyen cihaz ve geçersiz kablo düşer (domain/stored.ts).
const fromRow = async (r: Row): Promise<Workspace | null> => {
  const ds = r.data?.deviceState
  const ws = readStored({
    id: r.id, kind: r.kind, name: r.name, notes: r.notes ?? '',
    devices: r.data?.devices ?? [], cables: r.data?.cables ?? [], sources: r.data?.sources,
    deviceState: isPacked(ds) ? await unpackJson(ds) : ds, listen: r.data?.listen, uploads: r.data?.uploads, rackSource: r.data?.rackSource, sticks: r.data?.sticks,
    createdAt: r.created_at, updatedAt: r.updated_at,
  })
  return ws && normalizeWorkspace(ws)
}

/** Projeler ve çalışmalar kullanıcının hesabında. Ağ hatasında panel çalışmaya devam eder, `available` false olur. */
export function supabaseRepo(client: SupabaseLike): LocalRepo {
  let available = true
  const ok = (error: unknown) => {
    // Sebebi tarayıcı konsolunda görünsün (ör. tablo yok, izin yok).
    if (error) console.warn('[audiovibe] hesaba kayıt hatası:', error)
    available = !error
    return !error
  }
  const table = () => client.from('workspaces')
  const inOrder = keyedQueue()

  return {
    get available() { return available },
    async list() {
      try {
        const { data, error } = await table().select('*').order('updated_at', { ascending: false })
        return ok(error) && data ? (await Promise.all((data as Row[]).map(fromRow))).filter((w): w is Workspace => w !== null) : []
      } catch (e) {
        console.warn('[audiovibe] hesaba bağlanılamadı:', e)
        available = false
        return []
      }
    },
    async get(id) {
      try {
        const { data, error } = await table().select('*').eq('id', id).maybeSingle()
        return ok(error) && data ? await fromRow(data as Row) : null
      } catch (e) {
        console.warn('[audiovibe] hesaba bağlanılamadı:', e)
        available = false
        return null
      }
    },
    save(ws) {
      return inOrder(ws.id, async () => {
        try {
          const { error } = await table().upsert(await toRow(ws))
          ok(error)
        } catch (e) {
          console.warn('[audiovibe] hesaba bağlanılamadı:', e)
          available = false
        }
      })
    },
    remove: (id) => inOrder(id, async () => {
      try {
        const { error } = await table().delete().eq('id', id)
        ok(error)
      } catch (e) {
        console.warn('[audiovibe] hesaba bağlanılamadı:', e)
        available = false
      }
    }),
  }
}

/** Önizlemede bu tarayıcıda yapılmış kayıtları hesaba taşır. Hesaba yazılamayan yerelde kalır. Taşınan sayısını döner. */
export async function moveLocalToAccount(local: WorkspaceRepo, remote: LocalRepo): Promise<number> {
  let moved = 0
  for (const ws of await local.list()) {
    await remote.save(normalizeWorkspace(ws))
    if (!remote.available) continue
    await local.remove(ws.id)
    moved++
  }
  return moved
}
