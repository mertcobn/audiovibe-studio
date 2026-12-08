// MIDI/GPI screen, MIDI SETUP page (RM p165-167): ports, channels and which MIDI messages are
// transmitted and received. No MIDI device is connected (decision 22): settings are kept only.

import { ccFixed, defaultCc, defaultPc, pcKey, type CcEvent, type PcEvent } from './midiTables'

export type MidiTerminal = 'NONE' | 'MIDI' | 'SLOT1'
export const MIDI_TERMINALS: MidiTerminal[] = ['NONE', 'MIDI', 'SLOT1'] // RM p167 1
export const SLOT_PORT_COUNT = 8 // RM p167 2
export const MIDI_CH_COUNT = 16

export interface MidiPort {
  terminal: MidiTerminal
  /** 1-8 when the terminal is SLOT1. */
  portNo: number
  /** MIDI channel 1-16. */
  ch: number
}

export interface MidiTxRx {
  tx: boolean
  rx: boolean
  echo: boolean
}

export interface MidiSetup {
  tx: MidiPort
  rx: MidiPort
  programChange: MidiTxRx
  controlChange: MidiTxRx
  parameterChange: MidiTxRx
  otherEcho: boolean
  /** PROGRAM CHANGE MODE (RM p166 3): OMNI and BANK belong to SINGLE. */
  pcMode: 'SINGLE' | 'MULTI'
  omni: boolean
  bank: boolean
  /** CONTROL CHANGE MODE (RM p166 5). */
  ccMode: 'NRPN' | 'TABLE'
  /**
   * PROGRAM CHANGE and CONTROL CHANGE lists (RM p168-172): rows changed from the base, which is the
   * default list (INITIALIZE ALL) or the empty one (CLEAR ALL). System settings, not scene data.
   */
  pc: { base: 'default' | 'clear'; rows: Record<string, PcEvent> }
  cc: { base: 'default' | 'clear'; rows: Record<number, CcEvent> }
}

/** As on the RM p166 screenshot. TODO(verify): whether it shows the factory setting */
export function createMidiSetup(): MidiSetup {
  return {
    tx: { terminal: 'MIDI', portNo: 1, ch: 1 },
    rx: { terminal: 'MIDI', portNo: 1, ch: 1 },
    programChange: { tx: false, rx: true, echo: false },
    controlChange: { tx: true, rx: false, echo: false },
    parameterChange: { tx: false, rx: false, echo: false },
    otherEcho: false,
    pcMode: 'SINGLE',
    omni: false,
    bank: true,
    ccMode: 'NRPN',
    pc: { base: 'default', rows: {} },
    cc: { base: 'default', rows: {} },
  }
}

/** Text of a port select button: "MIDI", "SLOT1-1" or "----". TODO(verify) the SLOT1 and NONE texts */
export function portLabel(p: MidiPort): string {
  return p.terminal === 'NONE' ? '----' : p.terminal === 'SLOT1' ? `SLOT1-${p.portNo}` : 'MIDI'
}

/**
 * OMNI receives Program Changes on all channels in Single mode; Multi mode and Single mode
 * transmission are then disabled (RM p166 3).
 */
export function pcTxDisabled(m: MidiSetup): boolean {
  return m.pcMode === 'SINGLE' && m.omni
}

export function pcEvent(m: MidiSetup, ch: number, no: number): PcEvent {
  return m.pc.rows[pcKey(ch, no)] ?? (m.pc.base === 'default' ? defaultPc(ch, no) : { type: 'NO ASSIGN', dest: 0, lib: 0 })
}

export function setPc(m: MidiSetup, ch: number, no: number, e: PcEvent): void {
  m.pc.rows[pcKey(ch, no)] = { ...e }
}

/** CLEAR ALL / INITIALIZE ALL of a list (RM p169 5-6, p171 4-5). */
export function resetList(l: MidiSetup['pc'] | MidiSetup['cc'], base: 'default' | 'clear'): void {
  l.base = base
  l.rows = {}
}

export function ccEvent(m: MidiSetup, no: number): CcEvent {
  return m.cc.rows[no] ?? (m.cc.base === 'default' ? defaultCc(no) : { fn: 'NO ASSIGN', p1: '', p2: '' })
}

/** Fixed rows (Bank Select, NRPN) cannot be changed. */
export function setCc(m: MidiSetup, no: number, e: CcEvent): boolean {
  if (ccFixed(no)) return false
  m.cc.rows[no] = { ...e }
  return true
}

/** Rows of the PROGRAM CHANGE list: 16 channels, or 128 banks with BANK in Single mode (RM p169 3). */
export function pcBanked(m: MidiSetup): boolean {
  return m.pcMode === 'SINGLE' && m.bank
}
export function pcRowCount(m: MidiSetup): number {
  return (pcBanked(m) ? 128 : 16) * 128
}
