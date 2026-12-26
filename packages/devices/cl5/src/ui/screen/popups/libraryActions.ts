// Library window actions on the open popup (EQ, DYNAMICS or CH_LIBRARY).

import { LIB_RANGE, chLib, eqLib, libOrder, premiumLib, type LibKind } from '../../../model/library'
import { clamp } from '../../../model/fader'
import { createLibUi, type LibUi, type Popup } from '../../../model/surface'
import { activeUser } from '../../../model/userSetup'
import { useStore } from '../../store'

/** Library kind and window state of a popup, if its library window is open. */
export function libOf(p: Popup | null, selected: string): { kind: LibKind; ui: LibUi } | undefined {
  if (p?.kind === 'CH_LIBRARY') return { kind: chLib(selected), ui: p.lib }
  if (p?.kind === 'EQ' && p.lib) return { kind: eqLib(selected), ui: p.lib }
  if (p?.kind === 'DYNAMICS' && p.lib) return { kind: 'dynamics', ui: p.lib }
  if (p?.kind === 'GEQ_EDIT' && p.lib) return { kind: 'geq', ui: p.lib }
  if (p?.kind === 'EFFECT_EDIT' && p.lib) return { kind: 'effect', ui: p.lib }
  if (p?.kind === 'PEQ_EDIT' && p.lib) return { kind: 'peq', ui: p.lib }
  if (p?.kind === 'PREMIUM_EDIT' && p.lib) {
    const m = useStore.getState().console.racks.premium[p.ref.n - 1].module
    return m === 'BLANK' ? undefined : { kind: premiumLib(m), ui: p.lib }
  }
  if (p?.kind === 'DANTE_INPUT_PATCH' && p.lib) return { kind: 'danteIn', ui: p.lib }
  return undefined
}

/** LIST ORDER of the PREFERENCE page (RM p196). */
export const listReversed = () => activeUser(useStore.getState().console.users).preference.listOrder === 'REVERSE'

export function editLib(fn: (l: LibUi) => void): void {
  useStore.getState().editPopup((p) => {
    if (p.kind === 'CH_LIBRARY') fn(p.lib)
    else if ((p.kind === 'EQ' || p.kind === 'DYNAMICS' || p.kind === 'GEQ_EDIT' || p.kind === 'EFFECT_EDIT' || p.kind === 'PEQ_EDIT' || p.kind === 'PREMIUM_EDIT' || p.kind === 'DANTE_INPUT_PATCH') && p.lib) fn(p.lib)
  })
}

/** Any multifunction knob moves the highlighted item (OM p25 step 4). */
export function moveLibSel(detents: number): void {
  const { surface } = useStore.getState()
  const l = libOf(surface.popup, surface.selected)
  if (!l) return
  const order = libOrder(l.kind, listReversed())
  editLib((ui) => void (ui.sel = order[clamp(order.indexOf(ui.sel) + detents, 0, order.length - 1)]))
}

/** LIBRARY tool button of the EQ and DYNAMICS windows (OM p24 step 3). */
export function openProcLibrary(kind: LibKind): void {
  useStore.getState().editPopup((p) => {
    if (p.kind === 'EQ' || p.kind === 'DYNAMICS' || p.kind === 'GEQ_EDIT' || p.kind === 'EFFECT_EDIT' || p.kind === 'PEQ_EDIT' || p.kind === 'PREMIUM_EDIT' || p.kind === 'DANTE_INPUT_PATCH') p.lib = createLibUi(LIB_RANGE[kind][0])
  })
}

export function closeProcLibrary(): void {
  useStore.getState().editPopup((p) => {
    if (p.kind === 'EQ' || p.kind === 'DYNAMICS' || p.kind === 'GEQ_EDIT' || p.kind === 'EFFECT_EDIT' || p.kind === 'PEQ_EDIT' || p.kind === 'PREMIUM_EDIT' || p.kind === 'DANTE_INPUT_PATCH') p.lib = null
  })
}

/** LIBRARY tab of SELECTED CHANNEL VIEW (RM p48, p57). */
export function openChannelLibrary(): void {
  const { selected } = useStore.getState().surface
  useStore.getState().openPopup({ kind: 'CH_LIBRARY', lib: createLibUi(LIB_RANGE[chLib(selected)][0]) })
}
