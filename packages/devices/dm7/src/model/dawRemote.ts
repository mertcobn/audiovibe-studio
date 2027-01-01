// DAW REMOTE (RM p.209-213): the [DCA/DAW] FADER BANK shows DCA 1-12 / 13-24 or DAW 1-12 / 13-24 on a bay, and
// the REC&PLAY › DAW REMOTE screen has the transport, the All buttons, automation and the bank/channel shift.
// A browser cannot reach Nuendo or Cubase, so the DAW here is the console's own copy of its remote state:
// faders, mutes, solos, Rec Arm and automation move on the console and are kept, nothing plays from them.
import type { Draft } from 'immer'
import type { Dm7State } from './state'

/** DAW tracks the remote reaches (the DAW REMOTE screen's bank buttons move in 12s). */
export const DAW_TRACKS = 64
/** Automation write modes for Steinberg (RM p.210 f). */
export const DAW_AUTO_MODES = ['Touch', 'Auto-Latch', 'Cross-Over'] as const

export interface DawTrack { fader: number; mute: boolean; solo: boolean; rec: boolean; read: boolean; write: boolean }
export interface DawRemote {
  tracks: DawTrack[]
  play: boolean; rec: boolean; cycle: boolean; trim: boolean; scrub: boolean
  /** Playback position, seconds. */
  pos: number
  mode: string
}

export const createDaw = (): DawRemote => ({
  tracks: Array.from({ length: DAW_TRACKS }, () => ({ fader: 0, mute: false, solo: false, rec: false, read: false, write: false })),
  play: false, rec: false, cycle: false, trim: false, scrub: false, pos: 0, mode: 'Touch',
})

/** The first DAW track a bay shows, -1 when the bay's DCA/DAW bank is on DCA. */
export const dawOf = (s: Dm7State, bay: 0 | 1) => (bay ? s.ui.dawC : s.ui.dawL)

/** [DCA/DAW] pressed: the bay goes to the bank; pressed again it switches DCA ↔ DAW (DAW 1-12 left, 13-24 centre). */
export function pressDcaDaw(d: Draft<Dm7State>, bay: 0 | 1): void {
  d.ui.roll.dca = -1
  const key = bay ? 'bankC' : 'bank'
  const dk = bay ? 'dawC' : 'dawL'
  if (d.ui[key] !== 2) {
    d.ui[key] = 2
    return
  }
  d.ui[dk] = d.ui[dk] < 0 ? bay * 12 : -1
}

/** Bank (12) and channel (1) shift buttons: both bays' DAW tracks move together, inside 1…DAW_TRACKS. */
export function shiftDaw(d: Draft<Dm7State>, n: number): void {
  for (const dk of ['dawL', 'dawC'] as const) if (d.ui[dk] >= 0) d.ui[dk] = Math.max(0, Math.min(DAW_TRACKS - 12, d.ui[dk] + n))
}

export type DawAll = 'unmute' | 'unsolo' | 'rec' | 'read' | 'write'
/** Unmute All, Deactivate All Solo, Rec Arm All, Automation Read All, Automation Write All (RM p.209 a-e). */
export function dawAll(d: Draft<Dm7State>, what: DawAll): void {
  for (const t of d.daw.tracks) {
    if (what === 'unmute') t.mute = false
    else if (what === 'unsolo') t.solo = false
    else t[what] = true
  }
}

export type DawKey = 'start' | 'prev' | 'next' | 'end' | 'rew' | 'ff' | 'cycle' | 'stop' | 'play' | 'rec'
/** Transport (RM p.210 i-r). Markers are not known here, so Previous/Next Marker step 10 s. */
export function dawKey(d: Draft<Dm7State>, key: DawKey): void {
  const r = d.daw
  if (key === 'start') r.pos = 0
  else if (key === 'prev' || key === 'rew') r.pos = Math.max(0, r.pos - (key === 'prev' ? 10 : 1))
  else if (key === 'next' || key === 'ff') r.pos += key === 'next' ? 10 : 1
  else if (key === 'end') r.pos = Math.max(r.pos, 600)
  else if (key === 'cycle') r.cycle = !r.cycle
  else if (key === 'stop') { r.play = false; r.rec = false }
  else if (key === 'play') r.play = true
  else if (key === 'rec') { r.rec = true; r.play = true }
}

/** Playback position as the screen prints it (h:mm:ss). */
export function dawTime(pos: number): string {
  const s = Math.floor(pos)
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
