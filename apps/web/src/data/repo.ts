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
}

export function localRepo(given?: Storage): LocalRepo {
  let available = true
  let items: Workspace[] = []
  let storage: Storage | undefined

  try {
    // Site verisi engelliyse localStorage'a erişmek bile hata fırlatır.
    storage = given ?? globalThis.localStorage
    const raw = storage.getItem(KEY)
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
    if (!available || !storage) return
    try {
      storage.setItem(KEY, JSON.stringify(items))
    } catch {
      // Gizli mod ya da dolu depolama: bu oturumda bellekte devam et.
      available = false
    }
  }

  return {
    get available() { return available },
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
