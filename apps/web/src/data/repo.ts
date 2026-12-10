import { readStored } from '../domain/stored'
import type { Workspace } from '../domain/workspace'
import { isPacked, packJson, unpackJson } from './pack'
import { keyedQueue } from './queue'

/** Projelerin ve çalışmaların saklandığı yer. Plan 2'de Supabase aynı arayüzü uygular. */
export interface WorkspaceRepo {
  /** updatedAt'e göre yeni → eski. */
  list(): Promise<Workspace[]>
  get(id: string): Promise<Workspace | null>
  save(ws: Workspace): Promise<void>
  remove(id: string): Promise<void>
}

/** Eski düzen: bütün projeler tek anahtarda. Okunurken proje başına anahtarlara taşınır. */
export const WORKSPACES_KEY = 'av.workspaces.v1'
/** Her proje kendi anahtarında: `av.ws.<id>`. Bir kayıt yalnızca kendi anahtarını yazar. */
export const WS_PREFIX = 'av.ws.'

/** Bu anahtar değişince projelerin listesi değişmiş olabilir (null: depo temizlendi). */
export const isWorkspaceKey = (key: string | null) => key === null || key === WORKSPACES_KEY || key.startsWith(WS_PREFIX)

export interface LocalRepo extends WorkspaceRepo {
  /** Tarayıcı depolaması kullanılabiliyor mu. false iken kayıtlar yalnızca bu oturumda (bellekte) yaşar. */
  readonly available: boolean
  /** Depolama dolu olduğu için yazılamadı (kapalı değil). */
  readonly full?: boolean
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Saklanan metin: proje JSON'u, cihaz ayarları sıkıştırılmış (CL5 ~800 KB → ~30 KB). */
async function encode(ws: unknown): Promise<string> {
  if (isObj(ws) && isObj(ws.deviceState)) return JSON.stringify({ ...ws, deviceState: await packJson(ws.deviceState) })
  return JSON.stringify(ws)
}

async function decode(raw: string): Promise<Workspace | null> {
  try {
    const o: unknown = JSON.parse(raw)
    if (!isObj(o)) return null
    return readStored(isPacked(o.deviceState) ? { ...o, deviceState: await unpackJson(o.deviceState) } : o)
  } catch {
    return null
  }
}

export function localRepo(given?: Storage): LocalRepo {
  let available = true
  let full = false
  let storage: Storage | undefined
  // Depo kullanılamazken (kapalı ya da dolu) kayıtlar bu oturumda burada yaşar.
  const memory = new Map<string, Workspace>()
  // Aynı metni her listede yeniden açmamak için.
  const cache = new Map<string, { raw: string; ws: Workspace | null }>()
  const inOrder = keyedQueue()

  try {
    // Site verisi engelliyse localStorage'a erişmek bile hata fırlatır.
    storage = given ?? globalThis.localStorage
    storage.getItem(WORKSPACES_KEY)
  } catch {
    available = false
  }

  const readKey = async (key: string): Promise<Workspace | null> => {
    const raw = storage!.getItem(key)
    if (raw === null) return null
    const hit = cache.get(key)
    if (hit?.raw === raw) return hit.ws
    const ws = await decode(raw)
    cache.set(key, { raw, ws: ws && ws.id === key.slice(WS_PREFIX.length) ? ws : null })
    return cache.get(key)!.ws
  }

  /** Eski tek anahtarlı kaydı projelere böler. Okunamayanlar eski anahtarda kalır, silinmez. */
  const migrate = async (s: Storage) => {
    const legacy = s.getItem(WORKSPACES_KEY)
    if (legacy === null) return
    let parsed: unknown
    try {
      parsed = JSON.parse(legacy)
    } catch {
      return
    }
    if (!Array.isArray(parsed)) return
    const bad: unknown[] = []
    const seen = new Set<string>()
    const moves: [string, string][] = []
    for (const raw of parsed) {
      const ws = readStored(raw)
      if (!ws || seen.has(ws.id)) { bad.push(raw); continue }
      seen.add(ws.id)
      if (s.getItem(WS_PREFIX + ws.id) === null) moves.push([WS_PREFIX + ws.id, await encode(raw)])
    }
    try {
      for (const [k, v] of moves) s.setItem(k, v)
      if (bad.length) s.setItem(WORKSPACES_KEY, JSON.stringify(bad))
      else s.removeItem(WORKSPACES_KEY)
    } catch {
      // Dolu depo: eski kayıt yerinde kalır, okunmaya devam eder.
    }
  }

  /** Taşınamamış eski kayıtlar (dolu depo) da listede görünür; projenin kendi anahtarı önce gelir. */
  const legacyItems = (s: Storage): Workspace[] => {
    try {
      const parsed: unknown = JSON.parse(s.getItem(WORKSPACES_KEY) ?? '[]')
      return Array.isArray(parsed) ? parsed.map(readStored).filter((w): w is Workspace => w !== null) : []
    } catch {
      return []
    }
  }

  const readAll = async (): Promise<Workspace[]> => {
    const s = storage
    if (!available || !s) return [...memory.values()]
    await migrate(s)
    const keys: string[] = []
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i)
      if (k?.startsWith(WS_PREFIX)) keys.push(k)
    }
    for (const k of cache.keys()) if (!keys.includes(k)) cache.delete(k)
    const out = (await Promise.all(keys.map(readKey))).filter((w): w is Workspace => w !== null)
    for (const ws of legacyItems(s)) if (!out.some((w) => w.id === ws.id)) out.push(ws)
    return out
  }

  /** Yazılamadı: buradan sonra bu oturumda bellekte devam. */
  const fallBack = async (e: unknown) => {
    full = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED')
    const known = await readAll()
    available = false
    for (const ws of known) memory.set(ws.id, ws)
  }

  const byNewest = (list: Workspace[]) => [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  return {
    get available() { return available },
    get full() { return full },
    async list() { return byNewest(await readAll()) },
    async get(id) {
      if (!available || !storage) return memory.get(id) ?? null
      await migrate(storage)
      return (await readKey(WS_PREFIX + id)) ?? legacyItems(storage).find((w) => w.id === id) ?? null
    },
    save: (ws) => inOrder(ws.id, async () => {
      if (available && storage) {
        try {
          await migrate(storage)
          storage.setItem(WS_PREFIX + ws.id, await encode(ws))
          return
        } catch (e) {
          await fallBack(e)
        }
      }
      memory.set(ws.id, ws)
    }),
    remove: (id) => inOrder(id, async () => {
      memory.delete(id)
      if (!available || !storage) return
      try {
        storage.removeItem(WS_PREFIX + id)
        const rest = legacyItems(storage)
        if (rest.some((w) => w.id === id)) {
          const parsed = JSON.parse(storage.getItem(WORKSPACES_KEY)!) as unknown[]
          storage.setItem(WORKSPACES_KEY, JSON.stringify(parsed.filter((r) => !(isObj(r) && r.id === id))))
        }
      } catch {
        // Silinemedi: bir sonraki açılışta yine görünür.
      }
    }),
  }
}

/** Testler ve depolamasız ortamlar için basit bellek içi Storage. */
export function memoryStorage(): Storage {
  const m = new Map<string, string>()
  return {
    get length() { return m.size },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k) },
    setItem: (k, v) => { m.set(k, String(v)) },
  }
}
