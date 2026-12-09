import { readStored } from '../domain/stored'
import type { Workspace } from '../domain/workspace'

/** Projelerin ve çalışmaların saklandığı yer. Plan 2'de Supabase aynı arayüzü uygular. */
export interface WorkspaceRepo {
  /** updatedAt'e göre yeni → eski. */
  list(): Promise<Workspace[]>
  get(id: string): Promise<Workspace | null>
  save(ws: Workspace): Promise<void>
  remove(id: string): Promise<void>
}

export const WORKSPACES_KEY = 'av.workspaces.v1'
const KEY = WORKSPACES_KEY

export interface LocalRepo extends WorkspaceRepo {
  /** Tarayıcı depolaması kullanılabiliyor mu. false iken kayıtlar yalnızca bu oturumda (bellekte) yaşar. */
  readonly available: boolean
  /** Depolama dolu olduğu için yazılamadı (kapalı değil). */
  readonly full?: boolean
}

export function localRepo(given?: Storage): LocalRepo {
  let available = true
  let full = false
  let items: Workspace[] = []
  // Okunamayan kayıtlar listede görünmez ama silinmez: depoya olduğu gibi geri yazılır.
  let unreadable: unknown[] = []
  let storage: Storage | undefined

  // Her işlemden önce depodan yeniden okunur: aynı projeyi açan başka bir sekme ne kaydettiyse
  // ya da sildiyse kaybolmaz; her sekme yalnızca kendi kaydettiği projeyi yazar.
  const read = () => {
    if (!available || !storage) return
    try {
      const raw = storage.getItem(KEY)
      if (raw === null) return
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed)) return
      const good: Workspace[] = []
      const bad: unknown[] = []
      for (const raw of parsed) {
        const ws = readStored(raw)
        if (ws && !good.some((w) => w.id === ws.id)) good.push(ws)
        else bad.push(raw)
      }
      items = good
      unreadable = bad
    } catch {
      // bozuk kayıt: bellektekiyle devam
    }
  }

  try {
    // Site verisi engelliyse localStorage'a erişmek bile hata fırlatır.
    storage = given ?? globalThis.localStorage
    storage.getItem(KEY)
  } catch {
    available = false
  }
  read()

  const sorted = () => [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const persist = () => {
    if (!available || !storage) return
    try {
      storage.setItem(KEY, JSON.stringify([...unreadable, ...items]))
    } catch (e) {
      // Gizli mod ya da dolu depolama: bu oturumda bellekte devam et.
      full = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED')
      available = false
    }
  }

  return {
    get available() { return available },
    get full() { return full },
    async list() { read(); return sorted() },
    async get(id) { read(); return items.find((w) => w.id === id) ?? null },
    async save(ws) {
      read()
      items = [...items.filter((w) => w.id !== ws.id), ws]
      persist()
    },
    async remove(id) {
      read()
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
