// The console's analog knob, MONITOR LEVEL (model/frontPanel.ts). Kept apart from the console store:
// it is hardware, so turning it never marks the scene as edited and scene recall never touches it.

import { create } from 'zustand'
import { createFrontPanel, type FrontPanelState } from '../model/frontPanel'

interface FrontPanelStore {
  panel: FrontPanelState
  setMonitorLevel: (pos: number) => void
  loadPanel: (p: FrontPanelState) => void
}

export const useFrontPanel = create<FrontPanelStore>((set) => ({
  panel: createFrontPanel(),
  setMonitorLevel: (monitorLevel) => set((s) => ({ panel: { ...s.panel, monitorLevel } })),
  loadPanel: (panel) => set({ panel }),
}))
