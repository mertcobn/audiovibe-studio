// Console state: every parameter of every channel.
// Kept as plain data so it can be saved as JSON and tested without UI or audio.

import { channelKind, isInput, ALL_CHANNEL_IDS, DCA_COUNT, MUTE_GROUP_COUNT, MIX_COUNT, MATRIX_COUNT } from './ids'
import type { FaderStep } from './fader'
import { SCENE_000 } from './scene000'
import { createFactoryPatch, OMNI_COUNT, type PatchState } from './patch'
import { createHeadAmps, type HeadAmp } from './headamp'
import { createFactoryDante, type DanteState } from './dante'
import { createFactoryBusSetup, type BusSetup } from './buses'
import { createRacks, type RackState } from './rack'
import type { DirectOutPoint, InsertPoint } from './insert'
import { createLinks, type LinkState } from './chlink'
import { createRecallSafe, type RecallSafeState } from './recallSafe'
import { createDelayScale, type DelayScale } from './delay'
import type { LrMono } from './lrMono'
import type { EqType, HpfSlope } from './eq'
import { createDynamics, type DynamicsState } from './dynamics'
import { createLibraries, type Libraries } from './library'
import { createMonitorSection, type MonitorSection } from './monitor'
import { createMeterSettings, type MeterSettings } from './meter'
import { createSceneMemory, snapshotScene, type SceneMemory } from './scene'
import { createUsers, type Users } from './userSetup'
import { createSystemSetup, type SystemSetup } from './systemSetup'
import { createExternalHa, type ExternalHa } from './externalHa'
import type { SurroundPan } from './surroundPan'

/** The eight channel colors plus OFF (RM p28). */
export const CHANNEL_COLORS = ['blue', 'orange', 'yellow', 'purple', 'lightblue', 'pink', 'red', 'green', 'off'] as const
export type ChannelColor = (typeof CHANNEL_COLORS)[number]

export interface SendState {
  on: boolean
  level: FaderStep
  /** PRE when true, POST when false (RM p39). */
  pre: boolean
  /** Pan to a stereo send destination, L63 … R63. */
  pan: number
}

/** Filter type per band (RM p9): HIGH can be LPF/H.SHELF, LOW can be L.SHELF (and HPF on outputs). */
export type EqBandType = 'peak' | 'hshelf' | 'lshelf' | 'lpf' | 'hpf'

export interface EqBand {
  type: EqBandType
  q: number
  freq: number
  gain: number
  /** LPF/HPF switched off with the band's GAIN knob (RM p9 NOTE); missing = on. Other types ignore it. */
  filterOff?: boolean
}

export type { DynamicsState } from './dynamics'

export interface ChannelState {
  name: string
  color: ChannelColor
  icon: string
  on: boolean
  fader: FaderStep
  cue: boolean
  /** TO ST PAN / BALANCE, L63 … R63 (RM p299). */
  pan: number
  toStereo: boolean
  toMono: boolean
  /** TO STEREO/MONO mode of a mono input: LCR instead of ST/MONO (RM p33-34). */
  lcr: boolean
  /** LCR button: STEREO and MONO sends on/off together in LCR mode (RM p35). */
  lcrOn: boolean
  /** CSR, 0-100 %: level ratio between the STEREO (L/R) and MONO (C) sends in LCR mode (RM p35-36). */
  csr: number
  /** Stereo channels (ST IN): TO ST knob works as PAN or BALANCE (RM p34). */
  panMode: 'pan' | 'balance'
  /** ST IN LR-MONO SELECT (RM p42-43); 'LR' on every other channel. */
  lrMono: LrMono
  /**
   * Inputs: MIX1-24 then MATRIX1-8. MIX/STEREO/MONO: MATRIX1-8.
   * MATRIX channels have no sends.
   */
  sends: SendState[]
  /** Ø: phase of the input signal (RM p26, p30). Head amps themselves live on the input ports (headamp.ts). */
  phase: boolean
  /** -96 dB to +24 dB (RM p299) */
  digitalGain: number
  /** Gain Compensation and analog/digital gain link (RM p30). */
  gc: boolean
  /** The head amp gain GC keeps while it is on (gainComp.ts). */
  gcGain?: number
  agDgLink: boolean
  /** Input channels: HPF independent of the EQ (RM p59). */
  hpf: { on: boolean; freq: number; slope: HpfSlope }
  /** ATT: attenuator before the EQ, -96 … 0 dB (RM p58-59, p299). Bands: HIGH, HIGH MID, LOW MID, LOW. */
  eq: { on: boolean; type: EqType; att: number; bands: EqBand[] }
  dynamics: [DynamicsState, DynamicsState]
  delay: { on: boolean; ms: number }
  insertOn: boolean
  /** Insert position (RM p21, p299). */
  insertPoint: InsertPoint
  /** INSERT IN port of insert 1 and 2. Insert outs are output-patch sources "INS1:<id>" (insert.ts). */
  insertIn: [string | null, string | null]
  directOutOn: boolean
  /** Direct out position (RM p24, p299). */
  directOutPoint: DirectOutPoint
  /** DIRECT OUT LEVEL as a fader step ("0.00" at Initial Data, RM p21 screenshot). */
  directOutLevel: FaderStep
  dca: boolean[]
  mute: boolean[]
  /** MUTE SAFE: excluded from every mute group (RM p72). */
  muteSafe: boolean
  /** Unmuted with its [ON] key while a DCA or mute group mutes it (RM p69, p72). */
  tempUnmute: boolean
  /** Surround pan (input channels, Surround mode, RM p44-46); missing = initial values. */
  surround?: SurroundPan
}

export interface ConsoleState {
  channels: Record<string, ChannelState>
  patch: PatchState
  dante: DanteState
  /** BUS SETUP (RM p223). */
  buses: BusSetup
  /** Channel Link groups (RM p76). */
  links: LinkState
  /** Recall Safe (RM p73-76). Applies to all scenes, so a scene recall never changes it. */
  recallSafe: RecallSafeState
  /** VIRTUAL RACK modules (RM p124-153); part of the scene (RM p125 NOTE). */
  racks: RackState
  /** METER screen settings (RM p119-121); not part of a scene. */
  meter: MeterSettings
  /** MONITOR, CUE, OSCILLATOR and TALKBACK settings (RM p102-118); not part of a scene. */
  monitor: MonitorSection
  /** Library items (OM p23-26). Kept in console memory; scenes do not change them. */
  libraries: Libraries
  /** SETUP screen system settings (RM p186). */
  setup: { phantomMaster: boolean; delayScale: DelayScale }
  /** Head amps of the OMNI IN jacks 1-8 (OM p16). */
  omniHa: HeadAmp[]
  dcas: { name: string; on: boolean; fader: FaderStep; cue: boolean; muteTarget: 'post' | 'prepost' }[]
  /** Mute groups 1-8: MUTE GROUP MASTER and DIMMER level in dB (RM p71). */
  muteGroups: { name: string; on: boolean; dimmer: number }[]
  /** Scene memory 000-300 (RM p86-101): console memory, not part of a scene. */
  scenes: SceneMemory
  /** USER SETUP of the Administrator and the Guest (RM p189-210): console memory, not part of a scene. */
  users: Users
  /** External head amps (RM p160-164): scene data. */
  exHa: ExternalHa
  /** DATE/TIME, NETWORK and brightness (console memory, not part of a scene). */
  system: SystemSetup
}

export function sendCount(id: string): number {
  const kind = channelKind(id)
  if (isInput(id)) return MIX_COUNT + MATRIX_COUNT
  if (kind === 'matrix') return 0
  return MATRIX_COUNT
}

/** A channel at its Scene 000 values (also used by CH DEFAULT MODE). */
export function createChannel(id: string): ChannelState {
  const d = SCENE_000
  const input = isInput(id)
  return {
    name: d.channelName(id),
    color: d.channelColor(id),
    icon: d.channelIcon(id),
    on: d.channelOn,
    fader: d.faderStep,
    cue: false,
    pan: 0,
    toStereo: d.toStereo(id),
    toMono: d.toMono,
    lcr: false, // ST/MONO lit on the RM p34 screenshot
    lcrOn: d.lcrOn,
    csr: d.csr,
    panMode: d.stereoPanMode,
    lrMono: 'LR', // LR lit on the RM p43 screenshot
    sends: Array.from({ length: sendCount(id) }, (_, i) => ({
      on: d.sendOn,
      level: d.sendLevel,
      pre: d.sendPre(id, i),
      pan: 0,
    })),
    phase: false,
    digitalGain: 0,
    gc: false, // RM p31: Gain compensation off
    agDgLink: false,
    hpf: { on: false, freq: d.hpfFreq, slope: -12 }, // -12dB/oct lit on the RM p58 screenshot
    eq: { on: true, type: 'I', att: 0, bands: (input ? d.inputEq : d.outputEq).map((b) => ({ ...b })) }, // TYPE I, ATT 0.0 on RM p58
    // Input: GATE and COMPRESSOR (RM p53, p61-62); output: COMPRESSOR (RM p53). Outputs have one processor (RM p61).
    dynamics: [createDynamics(input ? 'GATE' : 'COMPRESSOR'), createDynamics('COMPRESSOR')],
    delay: { on: false, ms: 0 },
    insertOn: false,
    insertPoint: d.insertPoint,
    insertIn: [null, null],
    directOutOn: false,
    directOutPoint: d.directOutPoint,
    directOutLevel: d.directOutLevel,
    dca: Array(DCA_COUNT).fill(false),
    mute: Array(MUTE_GROUP_COUNT).fill(false),
    muteSafe: false,
    tempUnmute: false,
  }
}

/** Factory state: Scene 000 "Initial Data" (OM p20, p51). */
export function createInitialConsole(): ConsoleState {
  const channels: Record<string, ChannelState> = {}
  for (const id of ALL_CHANNEL_IDS) channels[id] = createChannel(id)
  const c: Omit<ConsoleState, 'scenes'> = {
    users: createUsers(),
    system: createSystemSetup(),
    exHa: createExternalHa(),
    channels,
    patch: createFactoryPatch(),
    dante: createFactoryDante(),
    buses: createFactoryBusSetup(),
    links: createLinks(),
    recallSafe: createRecallSafe(),
    racks: createRacks(),
    libraries: createLibraries(),
    monitor: createMonitorSection(),
    meter: createMeterSettings(),
    // +48V MASTER ON on the RM p19 SETUP screenshot. TODO(verify) factory value
    setup: { phantomMaster: true, delayScale: createDelayScale() },
    omniHa: createHeadAmps(OMNI_COUNT),
    dcas: Array.from({ length: DCA_COUNT }, (_, i) => ({
      name: SCENE_000.dcaName(i + 1),
      on: true,
      fader: SCENE_000.faderStep,
      cue: false,
      muteTarget: 'post' as const, // DCA MUTE TARGET: POST ONLY lit on the RM p66 screenshot
    })),
    muteGroups: Array.from({ length: MUTE_GROUP_COUNT }, (_, i) => ({
      name: SCENE_000.muteGroupName(i + 1),
      on: false,
      dimmer: -Infinity, // DIMMER knobs at -∞ on the RM p71 screenshot
    })),
  }
  return { ...c, scenes: createSceneMemory(snapshotScene(c as ConsoleState)) }
}
