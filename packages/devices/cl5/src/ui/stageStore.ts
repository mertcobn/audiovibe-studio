// The virtual stage and the view switch (model/stage.ts). Kept apart from the console store: the
// stage is not part of the CL5, so editing it never marks the scene as edited and scene recall
// never touches it.

import { create } from 'zustand'
import { produce } from 'immer'
import { createStage, inputAt, plug, unplug, type Hear, type SpeakerId, type StageState } from '../model/stage'

export type View = 'CONSOLE' | 'STAGE'

interface StageStore {
  stage: StageState
  /** CONSOLE or STAGE view at the top of the page (Mert, decision 35). */
  view: View
  /** The speaker input picked up to plug, waiting for a jack. */
  picked: string | null
  setView: (v: View) => void
  setHear: (h: Hear) => void
  setPhonesLevel: (pos: number) => void
  setTalkbackLevel: (pos: number) => void
  toggleListen: (id: SpeakerId) => void
  /** Press a speaker input: pick it up, or put it down when it is already picked. */
  pickInput: (input: string) => void
  /** Press a jack: plug the picked input into it, or pull out the cable that is in it. */
  pressJack: (jack: string) => void
  loadStage: (s: StageState) => void
}

export const useStage = create<StageStore>((set, get) => {
  const edit = (fn: (s: StageState) => void) => set((st) => ({ stage: produce(st.stage, fn) }))
  return {
    stage: createStage(),
    view: 'CONSOLE',
    picked: null,
    setView: (view) => set({ view, picked: null }),
    setHear: (h) => edit((s) => void (s.hear = h)),
    setPhonesLevel: (pos) => edit((s) => void (s.phonesLevel = pos)),
    setTalkbackLevel: (pos) => edit((s) => void (s.talkbackLevel = pos)),
    toggleListen: (id) => edit((s) => void (s.listen[id] = !s.listen[id])),
    pickInput: (input) => set((st) => ({ picked: st.picked === input ? null : input })),
    pressJack: (jack) => {
      const { picked, stage } = get()
      if (picked) {
        edit((s) => plug(s, picked, jack))
        set({ picked: null })
      } else if (inputAt(stage, jack)) edit((s) => unplug(s, jack))
    },
    loadStage: (stage) => set({ stage, picked: null }),
  }
})
