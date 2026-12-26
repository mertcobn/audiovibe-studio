// Scene memory actions shared by the SCENE LIST screen, its windows and the SCENE MEMORY keys.

import { canInsert, canStore, clearScenes, copyScene, cutScene, insertScenes, listStep, pasteScenes, SCENE_MAX, sceneListRows } from '../../model/scene'
import { sceneTargets, type SceneAction } from '../../model/surface'
import { heldUnits, useStore } from '../store'
import { activeUser } from '../../model/userSetup'

export const pad3 = (n: number) => String(n).padStart(3, '0')

/** Confirmation text per action. TODO(verify): the console's wording */
export function confirmText(action: SceneAction, numbers: number[]): string {
  const nums = numbers.length > 1 ? `#${pad3(numbers[0])}-#${pad3(numbers[numbers.length - 1])}` : `#${pad3(numbers[0])}`
  const verb = { recall: 'Recall', copy: 'Copy', paste: 'Paste to', clear: 'Clear', cut: 'Cut', insert: 'Insert to' }[action]
  return `${verb} Scene ${nums}?`
}

/** Ask for confirmation of a scene operation (RM p89-92 steps: OK in the CONFIRMATION dialog). */
export function askScene(action: SceneAction, numbers = sceneTargets(useStore.getState().surface)): void {
  // RECALL CONFIRMATION off: recall at once (RM p196 PREFERENCE)
  if (action === 'recall' && !activeUser(useStore.getState().console.users).preference.recallConfirm) return runScene(action, numbers)
  useStore.getState().openPopup({ kind: 'SCENE_CONFIRM', action, numbers, held: heldUnits() })
}

/** STORE in the SCENE STORE window: asks STORE CONFIRMATION when the PREFERENCE says so (RM p87 NOTE, p196). */
export function confirmStore(): void {
  const { surface, editPopup, storeScene, closePopup, console: c } = useStore.getState()
  const p = surface.popup
  if (p?.kind !== 'SCENE_STORE') return
  if (activeUser(c.users).preference.storeConfirm) return editPopup((x) => x.kind === 'SCENE_STORE' && void (x.confirm = true))
  storeScene(p.numbers, p.title, p.comment)
  closePopup()
}

/** Run a confirmed scene operation. */
export function runScene(action: SceneAction, numbers: number[], held = heldUnits()): void {
  const { recallScene, editScenes } = useStore.getState()
  if (action === 'recall') return recallScene(numbers[0], held)
  editScenes((c) => {
    const m = c.scenes
    if (action === 'copy') copyScene(m, numbers[0])
    else if (action === 'paste') pasteScenes(m, numbers)
    else if (action === 'clear') clearScenes(m, numbers)
    else if (action === 'cut') cutScene(m, numbers[0])
    else insertScenes(m, numbers[0], numbers.length)
  })
}

/** Which SCENE LIST buttons are available for the selection (RM p91-92 NOTEs). */
export function sceneAvailability() {
  const { console: c, surface } = useStore.getState()
  const m = c.scenes
  const t = sceneTargets(surface)
  const one = t.length === 1
  return {
    store: t.some((n) => canStore(m, n)),
    recall: one && !!m.scenes[t[0]],
    copy: one && !!m.scenes[t[0]],
    paste: !!m.buffer && t.some((n) => canStore(m, n)),
    clear: t.some((n) => !!m.scenes[n] && canStore(m, n)),
    cut: one && !!m.scenes[t[0]] && canStore(m, t[0]),
    insert: canInsert(m, t[0], t.length) && t[t.length - 1] <= SCENE_MAX,
  }
}

/** SCENE STORE window for the selected number(s): title and comment of the loaded scene (RM p87 screenshot). */
export function openSceneStore(): void {
  const { console: c, surface, openPopup } = useStore.getState()
  const m = c.scenes
  const numbers = sceneTargets(surface).filter((n) => canStore(m, n))
  if (!numbers.length) return
  const cur = m.scenes[m.current]
  openPopup({ kind: 'SCENE_STORE', numbers, title: cur?.title ?? '', comment: m.currentSetting.comment, field: 'title', confirm: false })
}

/** SCENE MEMORY [STORE] key (RM p86 steps 3-6): opens SCENE STORE; pressed in the window, asks to store. */
export function pressStoreKey(): void {
  const { surface } = useStore.getState()
  if (surface.popup?.kind === 'SCENE_STORE') {
    if (surface.popup.confirm) {
      // pressing [STORE] in the STORE CONFIRMATION dialog: OK
      const p = surface.popup
      useStore.getState().storeScene(p.numbers, p.title, p.comment)
      return useStore.getState().closePopup()
    }
    confirmStore()
  } else openSceneStore()
}

/** SCENE MEMORY [RECALL] key (RM p89). */
export function pressRecallKey(): void {
  const { console: c, surface } = useStore.getState()
  if (c.scenes.scenes[surface.scene.selectNumber]) askScene('recall', [surface.scene.selectNumber])
}

/** SCENE MEMORY [UNDO] key: cancels the scene recall; its LED lights while that is possible (OM p14). */
export function pressUndoKey(): void {
  useStore.getState().recallUndo()
}

/** SCENE MEMORY [INC] and [DEC] pressed together: back to the current scene's number (OM p14, RM p87). */
export function backToCurrentScene(): void {
  useStore.getState().editSurface((s) => void ((s.scene.selectNumber = useStore.getState().console.scenes.current), (s.scene.anchor = null)))
}

/**
 * SCENE MEMORY [INC]/[DEC] (OM p14, RM p86): the scene number +1/-1, or, with SCENE UP/DOWN set to
 * LIST UP/DOWN, one row of the list while the SCENE window is shown (RM p196).
 */
export function pressIncDec(dir: 1 | -1): void {
  const { console: c, surface, sceneSelect } = useStore.getState()
  const pref = activeUser(c.users).preference
  if (pref.sceneUpDown === 'LIST' && surface.screen === 'SCENE') {
    const rows = sceneListRows(c.scenes, surface.scene.sort, pref.listOrder === 'REVERSE')
    return sceneSelect(listStep(rows, surface.scene.selectNumber, dir) - surface.scene.selectNumber)
  }
  sceneSelect(dir)
}
