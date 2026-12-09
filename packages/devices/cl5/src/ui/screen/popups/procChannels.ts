// Channels shown and edited by the HPF/EQ and DYNAMICS windows (RM p58-64, OM p24-27).

import { stripChannels } from '../../../model/banks'
import { INPUT_IDS, isInput, MATRIX_IDS, MIX_IDS, MONO_BUS_ID, MONO_INPUT_IDS, OUTPUT_IDS, stereoPartner } from '../../../model/ids'
import { centralogicStrips, type ProcTab } from '../../../model/surface'
import { useStore } from '../../store'
import { eightChannels, newEightMemory } from '../eightGroup'

/** A channel with the other side of its stereo pair: ST IN and STEREO L/R share one EQ and dynamics. */
export function withPartner(id: string): string[] {
  const p = stereoPartner(id)
  return p ? [id, p] : [id]
}

/** The channel a window shows for a pair: its L side. */
export function displayId(id: string): string {
  return id.endsWith('R') && stereoPartner(id) ? stereoPartner(id)! : id
}

/**
 * The eight channels of the 8ch tab: the OVERVIEW bank when it holds channels of the selected
 * channel's kind (input/output), otherwise the block of eight around the selected channel.
 */
const eight = newEightMemory()
export function proc8(): string[] {
  const { surface } = useStore.getState()
  const input = isInput(surface.selected)
  const bank = centralogicStrips(surface.centralogic.overviewBank).map((t) => stripChannels(t)[0])
  const same = bank.length && bank.every((id) => id !== undefined && isInput(id) === input) ? (bank as string[]) : []
  // the block of the selected channel, or the Centralogic bank when that was chosen last (as GAIN/PATCH 8ch)
  return eightChannels(eight, input ? INPUT_IDS : OUTPUT_IDS, displayId(surface.selected), JSON.stringify(surface.centralogic.overviewBank), same)
}

/** Channel cells of a grid tab (RM p60, p64). ST IN and STEREO show one cell per pair. TODO(verify) */
export function procGrid(tab: ProcTab): string[] {
  if (tab === '1-48') return MONO_INPUT_IDS.slice(0, 48)
  if (tab === '49-72') return [...MONO_INPUT_IDS.slice(48), ...Array.from({ length: 8 }, (_, i) => `STIN${i + 1}L`)]
  return [...MIX_IDS, ...MATRIX_IDS, 'STL', MONO_BUS_ID]
}

/** The tab that holds a channel. */
export function gridTabOf(id: string): ProcTab {
  if (!isInput(id)) return 'output'
  const n = /^CH(\d+)$/.exec(id)
  return n && Number(n[1]) <= 48 ? '1-48' : '49-72'
}

/**
 * Channels the tool buttons work on: a range picked with the channel select buttons (OM p24),
 * or the selected channel. Both sides of stereo pairs.
 */
export function procTargets(range: string[], selected: string): string[] {
  const ids = range.length > 1 && range.includes(displayId(selected)) ? range : [displayId(selected)]
  return ids.flatMap(withPartner)
}

/** Channel select buttons: press picks one channel, dragging across buttons picks a range (OM p18, p24). */
export function pressProcChannel(id: string): void {
  useStore.getState().editSurface((s) => {
    s.selected = id
    if (s.popup?.kind === 'EQ' || s.popup?.kind === 'DYNAMICS') s.popup.range = [id]
  })
}

export function dragProcChannel(list: string[], id: string): void {
  useStore.getState().editSurface((s) => {
    if (s.popup?.kind !== 'EQ' && s.popup?.kind !== 'DYNAMICS') return
    const start = s.popup.range[0] ?? id
    const a = list.indexOf(start)
    const b = list.indexOf(id)
    if (a < 0 || b < 0) return
    s.popup.range = a <= b ? list.slice(a, b + 1) : list.slice(b, a + 1).reverse()
  })
}

export function openEqWindow(tab: ProcTab): void {
  useStore.getState().openPopup({ kind: 'EQ', tab, range: [], confirm: false, lib: null })
}

export function openDynWindow(d: 0 | 1, tab: ProcTab): void {
  useStore.getState().openPopup({ kind: 'DYNAMICS', d, tab, range: [], confirm: false, keySource: false, lib: null })
}

/** Bottom tabs of both windows (RM p58-64). */
export function procTabs(tab: ProcTab, setTab: (t: ProcTab) => void) {
  const t = (label: string, v: ProcTab) => ({ label, on: tab === v, onPress: () => setTab(v) })
  return [t('1ch', '1ch'), t('8ch', '8ch'), t('CH 1-48', '1-48'), t('CH 49-72\nST IN', '49-72'), t('OUTPUT', 'output')]
}
