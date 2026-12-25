import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton, turnTouch } from './panel'
import { createPm7State, parsePm7State, type Pm7State } from './state'

const run = (s: Pm7State, ...list: string[]) => list.reduce((x, id) => produce(x, (d) => { pressButton(d, id) }), s)

describe('libraries (OM p.93-95)', () => {
  it('stores, recalls and deletes an EQ after a question', () => {
    let s = createPm7State()
    s.channels[0].eq.bands[1].gain = 6
    s = run(s, 'lib|eq|0', 'lib-store|')
    expect(s.ui.over).toContain('STORE CONFIRMATION')
    expect(s.libs.eq).toEqual([])
    s = run(s, 'over-ok|')
    expect(s.libs.eq).toMatchObject([{ no: 1, type: 'INPUT' }])
    s = produce(s, (d) => { d.selected = 'ch 9'; d.ui.sub = 'lib|eq|0' })
    s = run(s, 'lib-recall|')
    expect(s.channels[8].eq.bands[1].gain).toBe(6)
    s = run(s, 'lib-delete|', 'over-ok|')
    expect(s.libs.eq).toEqual([])
  })
  it('keeps what CANCEL leaves alone', () => {
    const s = run(createPm7State(), 'lib|eq|0', 'lib-store|', 'close')
    expect(s.ui.over).toBe('')
    expect(s.ui.sub).toBe('lib|eq|0')
    expect(s.libs.eq).toEqual([])
  })
  it('an input preset does not go into an output', () => {
    let s = createPm7State()
    s.channels[0].dyn[0].threshold = -50
    s = run(s, 'lib|eq|0', 'lib-store|', 'over-ok|')
    s = produce(s, (d) => { d.selected = 'mix 1'; d.ui.sub = 'lib|eq|0' })
    expect(run(s, 'lib-recall|').mixes[0].eq).toEqual(s.mixes[0].eq)
  })
  it('dynamics, names and DCA assignments', () => {
    let s = createPm7State()
    s.channels[0].dyn[1].threshold = -44
    s.channels[3].name = 'Vox'
    s.channels[5].dca[2] = true
    s = run(s, 'lib|dyn|1', 'lib-store|', 'over-ok|', 'lib|name-ch', 'lib-store|', 'over-ok|', 'lib|dca', 'lib-store|', 'over-ok|')
    s = produce(s, (d) => { d.channels[3].name = 'x'; d.channels[5].dca[2] = false })
    s = run(s, 'lib|dyn|0', 'lib-recall|', 'lib|name-ch', 'lib-recall|', 'lib|dca', 'lib-recall|')
    expect(s.channels[0].dyn[0].threshold).toBe(-44)
    expect(s.channels[3].name).toBe('Vox')
    expect(s.channels[5].dca[2]).toBe(true)
  })
  it('the knob chooses a number, and a touch on the title renames', () => {
    let s = run(createPm7State(), 'lib|eq|0', 'lib-store|', 'over-ok|', 'text|lib|1', 'type|CLEAR', 'type|a', 'type|ENTER')
    expect(s.libs.eq[0].title).toBe('a')
    expect(s.ui.edit).toBe('')
    s = produce(s, (d) => { turnTouch(d, 'c||lib-no', 4) })
    s = run(s, 'lib-store|', 'over-ok|')
    expect(s.libs.eq.map((x) => x.no)).toEqual([1, 5])
    expect(parsePm7State(JSON.parse(JSON.stringify(s))).libs.eq).toHaveLength(2)
  })
})
