import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { csvFiles, importCsv } from './csv'
import { outWord, rackWord, readOut, readRack, readSource, sourceWord } from './csvPatch'
import { blockOf, mountBoard, mountGeq, mountPlug } from './rack'
import { createPm7State, type Pm7State } from './state'

const files = (s: Pm7State) => Object.fromEntries(csvFiles(s))
const load = (s: Pm7State, name: string, text: string) => produce(s, (d) => { expect(importCsv(d, name, text)).toBe(true) })
/** A plug-in, a GEQ and an OUTBOARD in INSERTs, one plug-in fed by a bus, the recorder patched. */
const made = () => produce(createPm7State(), (d) => {
  mountPlug(d, 0, 'REV-X', 'STEREO', 'ins 0 1 ch 5')
  mountPlug(d, 16, 'REV-X', 'STEREO')
  d.rack.units[16].src = ['mix 3', 'mix 4']
  mountGeq(d, 40, '31BandGEQ', 'ins 0 0 mix 7')
  mountBoard(d, 1, 3, 'ch 9')
  d.rack.boards[0].in = ['OMNI 4', '']
  d.patch.outputs[6] = 'iout 1 3 ch 9'
  d.patch.rec = ['dout 12', 'st a r']
})

describe('the CSV files of the INSERT, PORT-RACK and RECORDING patches (OM p.352)', () => {
  it('writes the words of the Data List (p.58-59) and reads its longer ones', () => {
    expect(['mix 3', 'mtx 2', 'st b r', 'dout 7', 'ins 0 1 ch 5', 'ins 1 3 mtx 2', 'ins 1 0 st a l', 'mon a c', 'ins 0 0 cue a l', ''].map(sourceWord)).toEqual(['MIX [3]', 'MATRIX [2]', 'STEREO B R', 'DIR OUT [7]', 'INS1B [5]', 'INS2D MATRIX [2]', 'INS2A STEREO A L', 'MONITOR A C', 'INS CUE A L', 'NONE'])
    for (const x of ['mix 3', 'mtx 2', 'st b r', 'dout 7', 'ins 0 1 ch 5', 'ins 1 3 mtx 2', 'ins 1 0 st a l', 'mon a c', 'ins 0 0 cue a l', '']) expect(readSource(sourceWord(x))).toBe(x)
    expect(['Mix Channel [3]', 'Stereo Output A Left', 'Insert1B Input Channel [5]', 'input channel direct output 7', 'No Assign', 'OSC L', 'MIX [99]'].map(readSource)).toEqual(['mix 3', 'st a l', 'ins 0 1 ch 5', 'dout 7', '', undefined, undefined])
    expect(['PLUG 18 R', 'GEQ 3'].map(rackWord)).toEqual(['PLUGIN B[2] R', 'GEQ [2] A'])
    expect(['PLUGIN B[2] R', 'Plugin Rack B[2] Right', 'GEQ Rack [2] A', 'PLUGIN B[17] R', 'MIX [1]'].map(readRack)).toEqual(['PLUG 18 R', 'PLUG 18 R', 'GEQ 3', undefined, undefined])
    for (const at of [0, 7, 8, 11, 12, 155, 156, 171, 172, 179, 347]) expect(readOut(outWord(at))).toBe(at)
  })
  it('the four files bring the patches back', () => {
    const s = made()
    const f = files(s)
    expect(f['InInsPatch.csv'].split('\n')[5].split(',').slice(0, 5)).toEqual(['CH5', 'NONE', 'NONE', 'PLUGIN A[1] L', 'PLUGIN A[1] L'])
    expect(f['InInsPatch.csv'].split('\n')[9].split(',').slice(-2)).toEqual(['CS1 OMNI [7]', 'CS1 OMNI [4]'])
    expect(f['RecordingPatch.csv']).toBe('No,INPUT\nL,DIR OUT [12]\nR,STEREO A R')
    // the same plug-ins and GEQs, none of them patched
    let b = produce(s, (d) => { for (const u of Object.values(d.rack.units)) u.src = ['', '']; for (const g of Object.values(d.rack.geq)) g.src = ''; d.rack.boards = {}; d.patch.outputs[6] = ''; d.patch.rec = ['', ''] })
    for (const n of ['InInsPatch.csv', 'OutInsPatch.csv', 'PortRackPatch.csv', 'RecordingPatch.csv']) b = load(b, n, f[n])
    expect(b.rack).toEqual(s.rack)
    expect(b.patch).toEqual(s.patch)
    // and read over itself a file changes nothing
    for (const n of ['InInsPatch.csv', 'OutInsPatch.csv', 'PortRackPatch.csv', 'RecordingPatch.csv']) expect(load(s, n, f[n])).toEqual(s)
  })
  it('NONE empties a block; a place where nothing is mounted is passed over', () => {
    const s = made()
    expect(blockOf(load(s, 'InInsPatch.csv', 'No\nCH5,NONE,NONE,NONE,NONE').rack, 0, 1, 'ch 5')).toBeUndefined()
    expect(load(s, 'InInsPatch.csv', 'No\nCH5,,,PLUGIN X[1] L,PLUGIN X[1] L')).toEqual(s)
  })
})
