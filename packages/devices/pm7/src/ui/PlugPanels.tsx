// The plug-ins that have a panel of their own (OM p.265-297), by type.

import type { ComponentType } from 'react'
import { PanelContext, type PanelProps } from './panelKit'
import { Comp276, Comp369, Comp754, Comp830, Mbc4, OpenDeck, Opt2a, P5043, P5045, U76 } from './panels/Dyn'
import { DynEq, DynEq4, Eq1a, Eq5033, Eq601, Eq773, Eq810 } from './panels/Eq'
import { AnalogDelay, DualPhaser, H3000, Max100, RevX, VintagePhaser } from './panels/Mod'

export const PANELS: Record<string, ComponentType> = {
  'REV-X': RevX, 'Analog Delay': AnalogDelay, Max100, 'Dual Phaser': DualPhaser, 'Vintage Phaser': VintagePhaser, 'H3000 Live': H3000,
  RupertEQ773: Eq773, RupertEQ810: Eq810, Portico5033: Eq5033, 'EQ-1A': Eq1a, Equalizer601: Eq601, DynamicEQ: DynEq, DynamicEQ4: DynEq4,
  RupertComp754: Comp754, RupertComp830: Comp830, Portico5043: P5043, Portico5045: P5045, U76, 'Opt-2A': Opt2a, Comp276, BussComp369: Comp369, MBC4: Mbc4, OpenDeck,
}
export function Panel(p: PanelProps) {
  const P = PANELS[p.u.type]
  return <PanelContext value={p}><P /></PanelContext>
}
