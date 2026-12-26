// The common language of audiovibe studio devices (spec §15, docs/device-contract.md). A device exports
// a pure model (no React: the panel's domain reads it) and its views (React: the device tab shows them).

import type { ComponentType } from 'react'

/** One jack of the device as the panel sees it: is a cable in it, and what is on the other end. */
export interface JackState {
  plugged: boolean
  /** Name of the cable's other end, e.g. "Kick In". */
  to?: string
}

export interface Canvas {
  width: number
  height: number
}

/**
 * What every device view takes. The panel owns the cables: the device only draws them and reports
 * clicks. `S` is the device's saved settings; a device without settings leaves it `undefined`.
 */
export interface DeviceViewProps<S = undefined> {
  /** The user's name for this unit, e.g. "Sahne Rio". */
  label: string
  /** Keys are the catalog jack ids. */
  jacks: Record<string, JackState>
  selected?: string | null
  /** Called with the jack id on click (only for jacks that take a cable). */
  onJack?: (jackId: string) => void
  /** Signal level per jack in dBFS. Missing: no signal. */
  levels?: Record<string, number>
  /** The unit's settings. Leave out to let the view keep them itself (starting from factory values). */
  state?: S
  /** Called with the new settings after every change made on the device. */
  onStateChange?: (state: S) => void
}

/** The device's settings as plain JSON saved with the project. */
export interface DeviceSettings<S> {
  /** Factory settings. */
  create(): S
  /** Reads saved data; missing, broken or unknown versions give a valid state (repaired or factory). */
  parse(raw: unknown): S
}

/** Where the device keeps its network id (a Rio's UNIT ID) in its raw saved data. */
export interface UnitIdPlace {
  get(raw: unknown): unknown
  /** The raw data with the id set, everything else kept. */
  set(raw: unknown, unit: number): Record<string, unknown>
}

/** Pure description of a device: no React, no CSS. */
export interface DeviceModel<S = unknown> {
  /** The catalog type, e.g. 'rio3224d2'. */
  type: string
  /** The natural size of its drawings; the tab scales them to fit. */
  canvas: { front: Canvas; rear?: Canvas }
  /** A jack's name as the device prints it, e.g. 'INPUT 5'. */
  jackName(id: string): string
  settings?: DeviceSettings<S>
  unitId?: UnitIdPlace
  /** Its settings carry `power` and the head amps a console shares (`HeadAmpState`). */
  headAmps?: true
  /** The HPF cutoff set on the device for every input, in Hz (a console only shows it). Left out: fixed 80 Hz. */
  haHpfHz?(state: S): number[]
}

/** The device's React views. */
export interface DeviceViews<S = undefined> {
  View: ComponentType<DeviceViewProps<S>>
  /** The rear panel. It takes the same props as the front; a rear without jacks or settings reads only `label`. */
  RearView?: ComponentType<DeviceViewProps<S>>
}

/** The head amp settings a stage box and its console share (gain, +48V, HPF on/off; Gain Compensation where the box has it). */
export interface HeadAmp {
  gain: number
  phantom: boolean
  hpf: boolean
  /** Gain Compensation; left out by a device or console that says nothing of it. */
  gc?: boolean
  /** The gain held since GC was turned on. */
  gcGain?: number
}

/** What the panel reads of a device with `headAmps`: power and one head amp per input. */
export interface HeadAmpState {
  power: boolean
  ha: HeadAmp[]
}

// Signal LEDs: SIG at –40 dBFS, PEAK at –3 dBFS (Rio3224-D2 Owner's Manual p.9, Rio3224-D3 Reference
// Manual p.9). TODO(verify): not checked against the Rio3224-D owner's manual.
export const SIG_DBFS = -40
export const PEAK_DBFS = -3
