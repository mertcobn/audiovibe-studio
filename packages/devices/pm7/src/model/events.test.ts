import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { eventText, stepEvents, tcText } from './events'
import { pressButton, turnKnob } from './panel'
import { storeScene } from './scenes'
import { createPm7State, type Pm7State } from './state'

const press = (s: Pm7State, ...ids: string[]) => ids.reduce((x, id) => produce(x, (d) => pressButton(d, id)), s)
const run = (s: Pm7State, f: (d: Draft<Pm7State>) => void) => produce(s, f)
const start = () => press(run(createPm7State(), (d) => { for (const n of [100, 200]) storeScene(d, n, `S${n / 100}`) }), 'open|c|scene/events')

describe('EVENT LIST (OM p.334-337)', () => {
  it('an event gets a trigger and a scene; DIRECT and NEXT recall them', () => {
    let s = press(start(), 'ev-insert|M', 'ev-edit|')
    expect(s.ui.sub).toBe('event')
    s = press(s, 'ev-word|0|SCENE', 'ev-word|1|1.00 S1', 'ev-edit-ok|', 'ev-insert|I', 'ev-edit|', 'ev-word|0|SCENE INC', 'ev-edit-ok|')
    expect(s.events.list).toEqual([{ trig: 'M', what: 'SCENE|100' }, { trig: 'I600', what: 'SCENE INC' }])
    expect(eventText(s, s.events.list[0])).toBe('[SCENE 1.00] S1')
    s = press(s, 'ev-mode|MANUAL', 'ev-at|0', 'ev-recall|direct')
    expect(s.scene.cur).toBe(100)
    s = press(s, 'ev-recall|next')
    expect(s.scene.cur).toBe(200)
    // disabled, nothing is recalled
    s = press(s, 'ev-mode|DISABLE', 'ev-at|0', 'ev-recall|direct')
    expect(s.scene.cur).toBe(200)
  })
  it('an interval after the last event, and a time of the running time code', () => {
    let s = run(start(), (d) => { d.events.list = [{ trig: 'M', what: 'SCENE|200' }, { trig: 'I5', what: 'SCENE|100' }]; d.events.mode = 'ENABLE' })
    s = press(s, 'ev-at|0', 'ev-recall|direct')
    const at = s.ui.ev.lastAt
    s = run(s, (d) => stepEvents(d, at + 4900))
    expect(s.scene.cur).toBe(200)
    s = run(s, (d) => stepEvents(d, at + 5000))
    expect(s.scene.cur).toBe(100)
    s = run(s, (d) => { d.events.list = [{ trig: 'T60', what: 'SCENE|200' }]; d.events.source = 'INTERNAL' })
    s = press(s, 'ev-play|')
    const from = s.ui.ev.since
    s = run(s, (d) => stepEvents(d, from + 1900))
    expect(s.scene.cur).toBe(100)
    s = run(s, (d) => stepEvents(d, from + 2100))
    expect(s.scene.cur).toBe(200)
    expect(tcText(63, '30')).toBe('00:00:02.03')
  })
  it('the trigger window takes digits, MOVE and UNDO work', () => {
    let s = press(start(), 'ev-insert|M', 'ev-insert|T', 'ev-trig|', 'ev-field|2', 'digit|1', 'digit|2', 'ev-trig-ok|')
    expect(s.events.list[1].trig).toBe('T360')
    s = press(s, 'ev-move|-1')
    expect(s.events.list.map((x) => x.trig)).toEqual(['T360', 'M'])
    s = press(s, 'ev-del|')
    expect(s.events.list).toHaveLength(1)
    s = press(s, 'ev-undo|')
    expect(s.events.list).toHaveLength(2)
    s = run(s, (d) => turnKnob(d, 'screen-c-4', 1))
    expect(s.ui.ev.at).toBe(1)
  })
})
