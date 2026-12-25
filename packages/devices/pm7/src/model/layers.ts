// Recalling a fader layer to a bay (OM p.71, p.78) and selecting strips.

import type { Draft } from 'immer'
import type { Bank, Pm7State } from './state'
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
  // [FADER BANK] > [SEL] LINK, on for input and output from the factory (OM p.355)
  if (bank !== 'c1' && bank !== 'c2') {
    const ids = layerIds(d, bay, bank as Bank, layer)
    select(d, ids[b.last[lastIndex(bank, layer)]] ?? ids[0])
  }
}
export const exists = (d: D, bay: number, bank: string, layer: number) => bank === 'c1' || bank === 'c2' || layerIds(d, bay, bank as Bank, layer).length > 0
