// The plug-ins that have a panel of their own (OM p.265-297), by type.

import type { ComponentType } from 'react'
import { PanelContext, type PanelProps } from './panelKit'
import { DynEq, DynEq4, Eq1a, Eq5033, Eq601, Eq773, Eq810 } from './panels/Eq'
import { AnalogDelay, DualPhaser, H3000, Max100, RevX, VintagePhaser } from './panels/Mod'

export const PANELS: Record<string, ComponentType> = {
  'REV-X': RevX, 'Analog Delay': AnalogDelay, Max100, 'Dual Phaser': DualPhaser, 'Vintage Phaser': VintagePhaser, 'H3000 Live': H3000,
  RupertEQ773: Eq773, RupertEQ810: Eq810, Portico5033: Eq5033, 'EQ-1A': Eq1a, Equalizer601: Eq601, DynamicEQ: DynEq, DynamicEQ4: DynEq4,
}
export function Panel(p: PanelProps) {
  const P = PANELS[p.u.type]
  return <PanelContext value={p}><P /></PanelContext>
}
