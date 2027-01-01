import i18n from '../i18n'
import { deleteTracks } from '../data/audioStore'
import { dropSticks } from '@audiovibe/device-kit/stick'
import { createStore } from 'zustand'
import { isWorkspaceKey, localRepo, type LocalRepo } from '../data/repo'
import { IMPORT_ERRORS, importWorkspace } from '../domain/fileFormat'
import type { Msg } from '../domain/message'
import { addDevice, emptyWorkspace, sticksOf, type Workspace, normalizeWorkspace } from '../domain/workspace'

export const AUTOSAVE_MS = 800
/** Durmadan gelen değişiklikler (çalarken cihaz ayarları) kaydı bundan uzun bekletemez. */
export const AUTOSAVE_MAX_MS = 2000

export interface PanelState {
  workspaces: Workspace[]
  loaded: boolean
  /** Tarayıcı depolaması çalışıyor mu; false iken arayüz uyarı gösterir. */
  storageOk: boolean
  /** Kayıt yapılamıyorsa sebebi: depolama dolu. */
  storageFull: boolean
  /** Yazılmayı bekleyen ya da yazılmakta olan değişiklik var: sayfa kapanırsa kaybolabilir. */
  pending: boolean
  /** Kaydedilmemiş boş sayfa. */
  draft: Workspace | null
  draftDirty: boolean
  load(): Promise<void>
  createProject(name: string): Promise<Workspace>
  openBlank(): Workspace
  /** Ana ekrandaki cihazdan: boş sayfa o cihazla açılır (kablo takılmaz); kaydedilmemiş boş sayfa varsa ona eklenir. */
  openBlankWith(type: string): Workspace
  /** Kaydedilmiş bir çalışmayı düzenlemek için taslak olarak açar; "Kaydet"e kadar kayda geçmez. */
  editWork(id: string): Workspace
  discardDraft(): void
  /** Taslağı kaydeder. Yeni taslakta ad gerekir; kaydedilmiş çalışmada ad verilmezse eskisi kalır. */
  saveDraft(name?: string): Promise<Workspace>
  /** Proje: hemen ekranda, 800 ms sonra kayıtta. Taslak: yalnızca bellekte. */
  update(id: string, fn: (ws: Workspace) => Workspace): void
  duplicate(id: string): Promise<Workspace>
  remove(id: string): Promise<void>
  importFile(text: string): Promise<{ ok: true; ws: Workspace } | { ok: false; error: Msg }>
  /** Bekleyen otomatik kayıtları hemen yazar (sayfa kapanırken). */
  flush(): Promise<void>
}

/** İlk sürümün eklediği örnek projeler (Mert istemedi). Yalnızca ad + "Örnek" notu birebir tutanlar silinir. */
const LEGACY_SAMPLES: Record<string, string> = {
  '13 Aralık 2026 · XX grubu konseri': 'Örnek proje: silebilirsin.',
  'Cumartesi provası': 'Örnek proje.',
  'Festival B sahnesi': 'Örnek proje.',
  'Matrix denemesi': 'Örnek çalışma.',
}
function isLegacySample(ws: Workspace): boolean {
  const mark = LEGACY_SAMPLES[ws.name]
  return mark !== undefined && ws.notes.startsWith(mark)
}

/** "Prova" → "Prova (kopya)", sonra "Prova (kopya 2)"…; kopyanın kopyası da aynı köke bağlanır. */
export function copyName(name: string, taken: string[]): string {
  const root = name.replace(/ \(kopya(?: \d+)?\)$/, '')
  for (let n = 1; ; n++) {
    const next = `${root} (kopya${n > 1 ? ` ${n}` : ''})`.slice(-120)
    if (!taken.includes(next)) return next
  }
}

const byNewest = (list: Workspace[]) => [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

export function createPanelStore(deps: { repo: LocalRepo; newId?: () => string; now?: () => Date }) {
  const { repo } = deps
  const newId = deps.newId ?? (() => crypto.randomUUID())
  const now = deps.now ?? (() => new Date())
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const firstPending = new Map<string, number>()
  let writing = 0
  /** Per project: the taken-out mixers whose USB recordings were deleted. */
  const swept = new Map<string, string>()

  return createStore<PanelState>()((set, get) => {
    const isPending = () => timers.size > 0 || writing > 0
    const persist = async (ws: Workspace) => {
      writing++
      try {
        await repo.save(ws)
        // A mixer taken out of the saved project: its USB recordings leave this browser.
        const key = JSON.stringify(ws.sticks ?? null)
        if (ws.sticks && repo.available && swept.get(ws.id) !== key) {
          swept.set(ws.id, key)
          void dropSticks(ws.id, sticksOf(ws))
        }
      } finally {
        writing--
        set({ storageOk: repo.available, storageFull: !!repo.full, pending: isPending() })
      }
    }
    const add = (ws: Workspace) => set({ workspaces: byNewest([ws, ...get().workspaces.filter((w) => w.id !== ws.id)]) })
    /** A blank page thrown away unsaved takes its USB recordings with it. */
    const dropDraft = () => {
      const d = get().draft
      if (d && !get().workspaces.some((w) => w.id === d.id)) void dropSticks(d.id)
    }
    const find = (id: string) => {
      const ws = get().workspaces.find((w) => w.id === id)
      if (!ws) throw new Error(`Workspace not found: ${id}`)
      return ws
    }

    return {
      workspaces: [],
      loaded: false,
      storageOk: repo.available,
      storageFull: !!repo.full,
      pending: false,
      draft: null,
      draftDirty: false,

      async load() {
        for (const ws of await repo.list()) {
          if (isLegacySample(ws)) await repo.remove(ws.id)
          else if (normalizeWorkspace(ws) !== ws) await repo.save(normalizeWorkspace(ws))
        }
        set({ workspaces: await repo.list(), loaded: true, storageOk: repo.available, storageFull: !!repo.full })
      },

      async createProject(name) {
        const ws = emptyWorkspace({ id: newId(), kind: 'project', name: name.trim() || i18n.t('defaults.project'), now: now().toISOString() })
        add(ws)
        await persist(ws)
        return ws
      },

      openBlank() {
        dropDraft()
        const ws = emptyWorkspace({ id: newId(), kind: 'work', name: i18n.t('defaults.work'), now: now().toISOString() })
        set({ draft: ws, draftDirty: false })
        return ws
      },

      openBlankWith(type) {
        const draft = get().draft
        const base = draft && !get().workspaces.some((w) => w.id === draft.id) ? draft : get().openBlank()
        const r = addDevice(base, type)
        const ws = r.ok ? r.ws : base
        set({ draft: ws, draftDirty: r.ok || get().draftDirty })
        return ws
      },

      editWork(id) {
        const ws = structuredClone(find(id))
        set({ draft: ws, draftDirty: false })
        return ws
      },

      discardDraft() {
        dropDraft()
        set({ draft: null, draftDirty: false })
      },

      async saveDraft(name) {
        const draft = get().draft
        if (!draft) throw new Error('No draft')
        const iso = now().toISOString()
        const existing = get().workspaces.find((w) => w.id === draft.id)
        const ws: Workspace = existing
          ? { ...draft, kind: 'work', name: name?.trim() || existing.name, createdAt: existing.createdAt, updatedAt: iso }
          : { ...draft, kind: 'work', name: name?.trim() || i18n.t('defaults.work'), createdAt: iso, updatedAt: iso }
        set({ draft: null, draftDirty: false })
        add(ws)
        await persist(ws)
        return ws
      },

      update(id, fn) {
        const draft = get().draft
        if (draft && draft.id === id) {
          set({ draft: fn(draft), draftDirty: true })
          return
        }
        const ws = { ...fn(find(id)), updatedAt: now().toISOString() }
        add(ws)
        const t = Date.now()
        const first = firstPending.get(id) ?? t
        firstPending.set(id, first)
        clearTimeout(timers.get(id))
        set({ pending: true })
        timers.set(id, setTimeout(() => {
          timers.delete(id)
          firstPending.delete(id)
          const latest = get().workspaces.find((w) => w.id === id)
          if (latest) void persist(latest)
          else set({ pending: isPending() })
        }, Math.max(0, Math.min(AUTOSAVE_MS, first + AUTOSAVE_MAX_MS - t))))
      },

      async duplicate(id) {
        const src = find(id)
        const iso = now().toISOString()
        const ws = { ...structuredClone(src), id: newId(), name: copyName(src.name, get().workspaces.map((w) => w.name)), createdAt: iso, updatedAt: iso }
        add(ws)
        await persist(ws)
        return ws
      },

      async remove(id) {
        clearTimeout(timers.get(id))
        timers.delete(id)
        firstPending.delete(id)
        set({ pending: isPending() })
        const gone = get().workspaces.find((w) => w.id === id)
        set({ workspaces: get().workspaces.filter((w) => w.id !== id) })
        // Its uploaded sounds leave this browser too, unless a copy of the project still uses them.
        const left = get().workspaces
        const unused = (gone?.uploads ?? []).map((c) => c.id).filter((u) => !left.some((w) => w.uploads?.some((c) => c.id === u)))
        void deleteTracks(unused).catch(() => {})
        void dropSticks(id)
        await repo.remove(id)
      },

      async importFile(text) {
        const r = importWorkspace(text, now(), newId())
        if (!r.ok) return r
        if (!repo.available) return { ok: false, error: IMPORT_ERRORS.notSaved }
        await persist(r.ws)
        // Yazılamadı (depo dolu, bağlantı yok): yalnız bellekte kalırdı, yenileyince kaybolurdu.
        if (!repo.available) {
          await repo.remove(r.ws.id)
          return { ok: false, error: IMPORT_ERRORS.notSaved }
        }
        add(r.ws)
        return r
      },

      async flush() {
        const ids = [...timers.keys()]
        for (const id of ids) {
          clearTimeout(timers.get(id))
          timers.delete(id)
          firstPending.delete(id)
          const ws = get().workspaces.find((w) => w.id === id)
          if (ws) await persist(ws)
        }
        set({ pending: isPending() })
      },
    }
  })
}

export type PanelStore = ReturnType<typeof createPanelStore>

/** Uygulamanın mağazası (tarayıcı depolamasıyla). Bileşenler `usePanel` ile okur (PanelProvider.tsx). */
export const panelStore = createPanelStore({ repo: localRepo() })

// Başka bir sekme projeleri değiştirince bu sekmenin listesi de güncellenir.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (isWorkspaceKey(e.key) && panelStore.getState().loaded) void panelStore.getState().load()
  })
