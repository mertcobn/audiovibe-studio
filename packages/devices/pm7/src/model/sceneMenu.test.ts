import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { filterOf, paramOn } from './filters'
import { pressButton, pressKey, turnKnob } from './panel'
import { storeScene } from './scenes'
import { createPm7State, type Pm7State } from './state'

const press = (s: Pm7State, ...ids: string[]) => ids.reduce((x, id) => produce(x, (d) => pressButton(d, id)), s)
const start = () => press(produce(createPm7State(), (d) => { for (const n of [100, 200, 300]) storeScene(d, n, `S${n / 100}`, `c${n / 100}`); d.ui.fading.at = 0 }), 'open|c|scene/list')

describe('SCENE LIST (OM p.316-323)', () => {
  it('stores under a number with title and comment typed, and asks first', () => {
    let s = press(start(), 'scn-open|store')
    expect([s.ui.popup, s.ui.popupNum, s.ui.sc.title]).toEqual(['store', 400, 'S3'])
    s = produce(s, (d) => turnKnob(d, 'screen-c-2', 5))
    s = press(s, 'type|CLEAR', 'type|x', 'scn-field|comment', 'type|CLEAR', 'type|y', 'ok')
    expect(s.ui.popup).toBe('store?')
    s = press(s, 'ok')
    expect(s.scenes.at(-1)).toMatchObject({ num: 405, title: 'x', comment: 'y' })
    expect(s.ui.popup).toBe('scene/list')
  })
  it('recall, update and their UNDO ask; the last clears the mix', () => {
    let s = press(start(), 'scn-sel|100', 'scn-do|recall')
    expect(s.ui.over).toMatch(/^SCENE RECALL CONFIRMATION/)
    s = press(s, 'over-ok|')
    expect(s.scene.cur).toBe(100)
    s = produce(s, (d) => { d.channels[0].fader = -3 })
    s = press(s, 'scn-do|update', 'over-ok|', 'scn-do|clear', 'over-ok|')
    expect(s.channels[0].fader).toBe(-138)
    s = press(s, 'scn-do|recall', 'over-ok|')
    expect(s.channels[0].fader).toBe(-3)
    s = press(s, 'scn-do|undo-recall', 'over-ok|')
    expect(s.channels[0].fader).toBe(-138)
  })
  it('protects, renames, duplicates and deletes, several with MULTI SELECT', () => {
    let s = press(start(), 'scn-lock|100', 'scn-open|title|100')
    expect(s.ui.popup).toBe('scene/list')
    s = press(s, 'scn-lock|100', 'scn-open|title|100', 'type|1', 'ok', 'scn-sel|200', 'scn-open|dup')
    expect([s.scenes[0].title, s.ui.popupNum]).toEqual(['S11', 400])
    s = press(s, 'ok')
    expect(s.scenes.map((x) => x.num)).toEqual([100, 200, 300, 400])
    s = press(s, 'scn-sel|200', 'scn-multi|', 'scn-sel|300', 'scn-del|', 'over-ok|')
    expect(s.scenes.map((x) => x.num)).toEqual([100, 400])
  })
  it('[SHIFT] and the number: the current scene button brings the selection back', () => {
    const s = press(start(), 'scn-sel|100', 'scn-cur|')
    expect(s.scene.sel).toBe(300)
  })
  it('FADE and GPI windows keep nothing on CANCEL', () => {
    let s = press(start(), 'scn-set|fade|100', 'fade-pick|ch 1', 'close')
    expect([s.scenes[0].fadeTo, s.ui.popup]).toEqual(['', 'scene/list'])
    s = press(s, 'scn-set|fade|100', 'fade-pick|ch 2')
    s = produce(s, (d) => pressKey(d, 'sel-l-1'))
    s = produce(s, (d) => turnKnob(d, 'screen-c-12', 20))
    s = press(s, 'fade-ok|', 'scn-on|fadeOn|100', 'scn-set|gpi|-1', 'gpi-port|0', 'gpi-port|9', 'gpi-port|9', 'gpi-ok|')
    expect(s.scenes[0].fadeTo.slice(0, 3)).toBe('110')
    expect([s.scenes[0].fade > 0, s.scenes[0].fadeOn, s.scene.set.gpi]).toEqual([true, true, 'T--------Y------'])
  })
  it('FOCUS: a category, one strip of it and one parameter', () => {
    let s = press(start(), 'scn-set|focus|100', 'f-on|mix', 'f-open|ch', 'f-par|ch 2|eq', 'f-par|all|name')
    const f = filterOf(s, 'focus')
    expect([paramOn(f, 'ch 2', 'eq'), paramOn(f, 'ch 1', 'eq'), paramOn(f, 'dca 1', 'name'), f.on[120], f.on[0]]).toEqual([false, true, false, '0', '1'])
    s = press(s, 'f-par|all|all', 'f-par|all|all', 'page|scene/focus/bus', 'f-bus|3', 'close')
    expect(s.ui.popup).toBe('scene/focus')
    expect(filterOf(s, 'focus').bus[3]).toBe('0')
    expect(paramOn(filterOf(s, 'focus'), 'ch 2', 'eq')).toBe(false)
    s = press(s, 'f-par|all|all')
    expect(paramOn(filterOf(s, 'focus'), 'ch 2', 'eq')).toBe(true)
  })
  it('GLOBAL PASTE to scenes chosen with MULTI', () => {
    let s = press(start(), 'scn-paste|', 'scn-scenes|', 'scn-many|MULTI', 'scn-to|100', 'scn-to|300', 'scn-to-ok|', 'f-on|ch')
    expect(s.ui.sc.to).toBe('100|300')
    s = produce(s, (d) => { d.channels[4].fader = -7 })
    s = press(s, 'scn-paste-go|', 'close', 'scn-sel|100', 'scn-do|recall', 'over-ok|')
    expect(s.channels[4].fader).toBe(-7)
  })
  it('OVERLAY: the knob sets the chosen cell, EXCLUDE takes a strip out, CLEAR ALL', () => {
    let s = press(produce(createPm7State(), (d) => { d.channels[0].fader = d.channels[1].fader = -10 }), 'open|c|scene/overlay', 'ov-cell|fader|ch 1')
    s = produce(s, (d) => turnKnob(d, 'screen-c-3', 2))
    s = press(s, 'overlay-on')
    expect(s.channels[0].fader).toBe(-9)
    s = press(s, 'ov-out|ch 1')
    expect(s.channels[0].fader).toBe(-10)
    s = press(s, 'ov-out|ch 1', 'ov-clear|', 'over-ok|')
    expect([s.channels[0].fader, Object.keys(s.overlay.offsets).length]).toEqual([-10, 0])
  })
})
