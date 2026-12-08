import type { Workspace } from '../domain/workspace'

/** Projelerin ve çalışmaların saklandığı yer. Plan 2'de Supabase aynı arayüzü uygular. */
export interface WorkspaceRepo {
  /** updatedAt'e göre yeni → eski. */
  list(): Promise<Workspace[]>
  get(id: string): Promise<Workspace | null>
  save(ws: Workspace): Promise<void>
  remove(id: string): Promise<void>
}

const KEY = 'av.workspaces.v1'

export interface LocalRepo extends WorkspaceRepo {
  /** Tarayıcı depolaması kullanılabiliyor mu. false iken kayıtlar yalnızca bu oturumda (bellekte) yaşar. */
  readonly available: boolean
  /** Bu tarayıcıda daha önce hiç kayıt yapılmamış (örnek projeler yalnızca o zaman eklenir). */
  readonly fresh: boolean
}

export function localRepo(storage: Storage = globalThis.localStorage): LocalRepo {
  let available = true
  let fresh = true
  let items: Workspace[] = []

  try {
    const raw = storage.getItem(KEY)
    fresh = raw === null
    if (raw !== null) {
      try {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed)) items = parsed as Workspace[]
      } catch {
        items = []
      }
    }
  } catch {
    available = false
  }

  const sorted = () => [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const persist = () => {
    if (!available) return
    try {
      storage.setItem(KEY, JSON.stringify(items))
      fresh = false
    } catch {
      // Gizli mod ya da dolu depolama: bu oturumda bellekte devam et.
      available = false
    }
  }

  return {
    get available() { return available },
    get fresh() { return fresh },
    async list() { return sorted() },
    async get(id) { return items.find((w) => w.id === id) ?? null },
    async save(ws) {
      items = [...items.filter((w) => w.id !== ws.id), ws]
      persist()
    },
    async remove(id) {
      items = items.filter((w) => w.id !== id)
      persist()
    },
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
