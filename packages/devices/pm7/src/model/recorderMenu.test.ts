import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton, pressKey, turnTouch } from './panel'
import { askedOf } from './recorderMenu'
import { recallScene, storeScene } from './scenes'
import { createPm7State, type Pm7State } from './state'
import { udkLit } from './udk'

const run = (s: Pm7State, ...btns: string[]) => btns.reduce((v, b) => produce(v, (d) => { pressButton(d, b) }), s)
const page = () => run(createPm7State(), 'open|c|rack/rec')
const asked = (s: Pm7State) => askedOf(s.recorder.cmd)
const key = (s: Pm7State, fn: string, ...keys: string[]) => (keys.length ? keys : ['udk-1']).reduce((v, k) => produce(v, (d) => { d.udk.keys[0][0] = fn; pressKey(d, k) }), s)

describe('USB RECORDER page', () => {
  it('asks the transport, each time anew', () => {
    const a = run(page(), 'rec-do|play')
    const b = run(a, 'rec-do|play')
    expect([asked(a), asked(b)]).toEqual(['play', 'play'])
    expect(a.recorder.cmd).not.toBe(b.recorder.cmd)
    expect(asked(produce(a, (d) => turnTouch(d, 'c||rec-file', 2)))).toBe('move 2')
  })
  it('patches its input and its playback', () => {
    const s = run(page(), 'port-rec|0', 'port-pick|4', 'port-usb|1', 'port-pick|2')
    expect(s.patch.rec[0]).toBe('dout 5')
    expect(s.patch.inputs[1]).toBe('USB 2')
  })
  it('CUE hears the input or the playback, never both', () => {
    let s = run(page(), 'rec-cue|in|0', 'rec-cue|in|1')
    expect(s.ui.rk.cue).toEqual(['usb in', 'usb in'])
    s = run(s, 'rec-cue|out|1')
    expect(s.ui.rk.cue).toEqual(['', 'usb out'])
    expect(run(s, 'rec-cue|out|1').ui.rk.cue).toEqual(['', ''])
  })
  it('88.2 and 96 kHz are for WAV only', () => {
    const s = run(page(), 'rec-format|', 'rec-set|rate|96kHz', 'rec-set|format|MP3 320kbps', 'rec-set|ok')
    expect(s.recorder.rate).toBe('48kHz')
    expect(run(s, 'rec-format|', 'rec-set|rate|88.2kHz', 'rec-set|ok').recorder.rate).toBe('48kHz')
  })
  it('a title is typed and entered; × leaves it', () => {
    const s = run(page(), 'rec-edit|title|Son', 'type|g')
    expect(run(s, 'close').recorder.cmd).toBe('')
    const e = run(s, 'type|ENTER')
    expect([asked(e), e.ui.edit]).toEqual(['title Song', ''])
  })
  it('DELETE asks first', () => {
    const s = run(page(), 'rec-delete|')
    expect(s.recorder.cmd).toBe('')
    expect(asked(run(s, 'over-ok|'))).toBe('delete')
  })
  it('USER DEFINED keys: transport, OVERRIDE of the Automixer, TAP TEMPO', () => {
    expect(asked(key(createPm7State(), 'RECORDER|TRANSPORT|AUTO REC'))).toBe('autorec')
    const s = key(createPm7State(), 'AUTOMIXER|GROUP B OVERRIDE ON')
    expect(s.rack.auto.override[1]).toBe(true)
    expect(udkLit(s, 'AUTOMIXER|GROUP B OVERRIDE ON')).toBe(true)
    expect(key(createPm7State(), 'TAP TEMPO|TEMPO 2').ui.rk.taps).toHaveLength(1)
  })
})

describe('PLAYBACK LINK', () => {
  it('a scene keeps its song and offset; its recall asks for it', () => {
    let s = run(createPm7State(), 'open|c|scene', 'scn-tab|play', 'scn-set|play|-1', 'play-song|Intro.wav')
    s = run(produce(s, (d) => turnTouch(d, 'c||scn-offset', 12)), 'play-ok|', 'scn-on|playOn|-1')
    expect(s.scene.set).toMatchObject({ playOn: true, song: 'Intro.wav', offset: 1.2 })
    s = produce(s, (d) => { storeScene(d, 100, 'A'); storeScene(d, 200, 'B'); d.scenes[1].playOn = false; recallScene(d, 200) })
    expect(s.recorder.cmd).toBe('')
    expect(asked(produce(s, (d) => { recallScene(d, 100) }))).toBe('link 1.2 Intro.wav')
  })
})
