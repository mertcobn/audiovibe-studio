// The questions of PREFERENCE › Store/Recall, Patch and Global Paste Confirmation (RM p.100): `request` does the job at once, or
// leaves it in `ui.ask` until OK or Cancel (ui/screen/AskWindow.tsx).

import type { Draft } from 'immer'
import { outputLabel, patchInputs } from './patch'
import { globalPaste, recallScene, sceneAt, storeScene, updateScene } from './scenes'
import { SUB_BUSES, type Dm7State, type Pref } from './state'

/** `row`: a channel (Input A, or B with `b`), or by `to` an output port, a channel's Playback In or Recording Out (`src` a port's number), or a Sub In bus. */
export interface PatchJob { b: boolean; row: number; src: string; seq: number; to?: 'out' | 'play' | 'rec' | 'sub' }
export interface PasteJob { ch: number; params: number[]; nos: number[] }
interface Jobs { store: string; update: undefined; recall: undefined; patch: PatchJob; paste: PasteJob; solo: undefined }
type Kind = keyof Jobs
/** The PREFERENCE switch of each question; SOLO ON always asks (RM Using the Solo Function, steps 4-5). */
const SWITCH = { store: 'storeAsk', update: 'updateAsk', recall: 'recallAsk', patch: 'patchAsk', paste: 'pasteAsk' } as const satisfies Record<Exclude<Kind, 'solo'>, keyof Pref>

/** Patches `src` to Input A or B of CH `ch` (Sequential Patch `seq`); on B, 'NONE' leaves it blank. */
export function patchTo(d: Draft<Dm7State>, b: boolean, ch: number, src: string, seq: number): void {
  if (!b) return patchInputs(d.patch.inputs, ch, src, seq)
  patchInputs(d.patch.inputsB, ch, src, seq)
  for (let k = 0; k < seq && ch + k < d.patch.inputsB.length; k++) if (d.patch.inputsB[ch + k] === 'NONE') d.patch.inputsB[ch + k] = ''
}

/** Recording Out (RM p.167): the channel's Direct Out, on, at output port `port` alone (-1 none). */
function recordTo(d: Draft<Dm7State>, ch: number, port: number): void {
  const id = `ch${ch + 1}`
  d.patch.outputs.forEach((src, k) => { if (src === id) d.patch.outputs[k] = 'off' })
  if (port >= 0) d.patch.outputs[port] = id
  d.channels[ch].direct.on = port >= 0
}

function run(d: Draft<Dm7State>, kind: Kind, arg: unknown): void {
  const no = Math.max(1, d.ui.scene)
  if (kind === 'solo') d.monitor.solo = true
  else if (kind === 'store') storeScene(d, no, arg as string)
  else if (kind === 'update') updateScene(d)
  else if (kind === 'recall') recallScene(d, no)
  else if (kind === 'paste') { const p = arg as PasteJob; globalPaste(d, p.ch, p.params, p.nos) } else {
    const p = arg as PatchJob
    if (p.to === 'out') d.patch.outputs[p.row] = p.src
    else if (p.to === 'play') patchInputs(d.patch.rec.playIn, p.row, p.src, p.seq)
    else if (p.to === 'sub') d.patch.sub[SUB_BUSES[p.row]].src = p.src === 'NONE' ? '' : p.src
    else if (p.to === 'rec') recordTo(d, p.row, p.src === 'NONE' ? -1 : Number(p.src))
    else patchTo(d, p.b, p.row, p.src, p.seq)
  }
}

/** The job at once, whatever PREFERENCE says (the DM7 Control in Remote: no question on the DM7, RM p.158). */
export const runNow = (d: Draft<Dm7State>, kind: 'store' | 'update' | 'recall', title = ''): void => run(d, kind, title)

export function request<K extends Kind>(d: Draft<Dm7State>, kind: K, ...arg: Jobs[K] extends undefined ? [] : [Jobs[K]]): void {
  if (kind === 'recall' && !sceneAt(d as Dm7State, d.ui.scene)) return
  if (kind === 'update' && !sceneAt(d as Dm7State, d.ui.sceneCur)) return
  if (kind === 'solo' || d.pref[SWITCH[kind as Exclude<Kind, 'solo'>]]) d.ui.ask = JSON.stringify([kind, arg[0] ?? null])
  else run(d, kind, arg[0])
}

export function answer(d: Draft<Dm7State>, ok: boolean): void {
  const ask = d.ui.ask
  d.ui.ask = ''
  if (!ok || !ask) return
  const [kind, arg] = JSON.parse(ask) as [Kind, unknown]
  run(d, kind, arg)
}

/** The question, '' none. */
export function askText(s: Dm7State): string {
  if (!s.ui.ask) return ''
  const [kind, arg] = JSON.parse(s.ui.ask) as [Kind, unknown]
  const scene = (no: number) => `Scene ${no}.00`
  switch (kind) {
    case 'solo': return 'SOLO ON?' // TODO(verify): the RM shows no wording
    case 'store': return `Store ${scene(Math.max(1, s.ui.scene))}?`
    case 'update': return `Update ${scene(s.ui.sceneCur)}?`
    case 'recall': return `Recall ${scene(s.ui.scene)}?`
    case 'paste': return `Paste to ${(arg as PasteJob).nos.length} scenes?`
    case 'patch': { const p = arg as PatchJob; return `Patch ${p.to === 'out' ? outputLabel(p.src) : p.to === 'rec' ? `CH ${p.row + 1}` : p.src}?` }
  }
}
