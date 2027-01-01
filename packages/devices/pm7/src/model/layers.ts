// Recalling a fader layer to a bay (OM p.71, p.78) and selecting strips.

import type { Draft } from 'immer'
import type { Bank, Pm7State } from './state'
import { selectByKey } from './selLink'
import { lastIndex, layerIds, SELECTABLE } from './strips'

type D = Draft<Pm7State>

export function select(d: D, id: string): void {
  if (SELECTABLE.includes(id)) d.selected = id
}
export function setLayer(d: D, bay: number, bank: string, layer: number): void {
  const b = d.ui.bays[bay]
  b.bank = bank
  b.layer = layer
  if (d.ui.rollout.dca >= 0) d.ui.rollout.dca = -1
  // [FADER BANK] > [SEL] LINK (OM p.355)
  if (bank[0] === 'c' ? d.prefs.bankSelCustom : bank.startsWith('in') ? d.prefs.bankSelIn : d.prefs.bankSelOut) {
    const ids = layerIds(d, bay, bank as Bank, layer)
    selectByKey(d, bay, ids[b.last[lastIndex(bank, layer)]] ?? ids[0])
  }
}
export const exists = (d: D, bay: number, bank: string, layer: number) => bank === 'c1' || bank === 'c2' || layerIds(d, bay, bank as Bank, layer).length > 0
