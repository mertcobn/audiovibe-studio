import { createContext, useContext, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { panelStore, type PanelState, type PanelStore } from './store'

const Ctx = createContext<PanelStore>(panelStore)

/** Testler kendi mağazasını verir; uygulama varsayılanı (tarayıcı depolaması) kullanır. */
export function PanelProvider({ store, children }: { store: PanelStore; children: ReactNode }) {
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function usePanel<T>(selector: (s: PanelState) => T): T {
  return useStore(useContext(Ctx), selector)
}

export function usePanelStore(): PanelStore {
  return useContext(Ctx)
}
