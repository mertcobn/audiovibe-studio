// The two knobs on the console's front edge (model/frontPanel.ts). Kept apart from the console store:
// they are hardware, so turning them never marks the scene as edited and scene recall never touches them.

import { create } from 'zustand'
import { createFrontPanel, type FrontPanelState } from '../model/frontPanel'

interface FrontPanelStore {
  panel: FrontPanelState
  setPhonesLevel: (pos: number) => void
  setTalkbackLevel: (pos: number) => void
  loadPanel: (p: FrontPanelState) => void
}

export const useFrontPanel = create<FrontPanelStore>((set) => ({
  panel: createFrontPanel(),
  setPhonesLevel: (phonesLevel) => set((s) => ({ panel: { ...s.panel, phonesLevel } })),
  setTalkbackLevel: (talkbackLevel) => set((s) => ({ panel: { ...s.panel, talkbackLevel } })),
  loadPanel: (panel) => set({ panel }),
}))
