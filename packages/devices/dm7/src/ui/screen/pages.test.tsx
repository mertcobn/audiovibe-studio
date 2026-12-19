// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createDm7State, type Dm7State } from '../../model/state'
import { Dm7Front } from '../Front'

afterEach(cleanup)

export function mount(init?: (s: Dm7State) => Dm7State) {
  const box: { s: Dm7State } = { s: init ? init(createDm7State()) : createDm7State() }
  const view = (): React.ReactElement => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const btn = (id: string) => {
    const el = r.container.querySelector(`[data-screen-btn="${id}"], [data-touch="${id}"]`)
    if (!el) throw new Error(`no ${id}`)
    fireEvent.click(el)
  }
  return { box, c: r.container, btn }
}

describe('SCENE screen', () => {
  it('Store names a scene, Recall brings the mix back, Recall Undo undoes it', () => {
    const { box, btn } = mount()
    btn('sc-scene')
    btn('scene-row-3')
    expect(box.s.ui.scene).toBe(3)
    btn('scene-store')
    expect(box.s.ui.kbdOn).toBe(true)
    btn('kbd-OK')
    expect(box.s.scenes.map((x) => x.no)).toEqual([3])
    fireEvent.pointerDown(document.querySelector('[data-fader="l-1"]')!, { clientY: 733.5, pointerId: 1 })
    expect(box.s.channels[0].fader).toBeCloseTo(0, 0)
    btn('scene-recall')
    expect(box.s.channels[0].fader).toBe(-138)
    btn('scene-undo')
    expect(box.s.channels[0].fader).toBeCloseTo(0, 0)
  })

  it('Recall Safe, FOCUS and FADE TIME tabs edit the state', () => {
    const { box, btn } = mount()
    btn('sc-scene')
    btn('scene-row-1')
    btn('scene-store')
    btn('kbd-OK')
    btn('tab-4')
    btn('safe-ch-4')
    expect(box.s.safe.ch[3]).toBe(true)
    btn('tab-1')
    btn('focus-on')
    btn('focus-cat-2')
    expect(box.s.scenes[0].focus).toBe(true)
    expect(box.s.scenes[0].focusCats[1]).toBe(false)
    btn('tab-2')
    btn('fade-on')
    btn('fade-up')
    expect(box.s.scenes[0]).toMatchObject({ fadeOn: true, fade: 0.5 })
  })
})

describe('METER screen', () => {
  it('Input shows 120 channel meters, Output the mixes, matrices and stereo, DCA 24', () => {
    const { c, btn } = mount()
    btn('sc-meter-1')
    expect(c.querySelectorAll('[data-meter^="ch"]').length).toBe(120)
    btn('tab-1')
    expect(c.querySelectorAll('[data-meter^="mix"]').length).toBe(48)
    expect(c.querySelectorAll('[data-meter^="mtx"]').length).toBe(12)
    btn('tab-2')
    expect(c.querySelectorAll('[data-meter^="dca"]').length).toBe(24)
  })
})

describe('CH JOB screen', () => {
  it('DCA and MUTE GROUP ASSIGN, CH LINK, COPY, DEFAULT and MOVE', () => {
    const { box, btn } = mount()
    btn('tool-menu')
    btn('menu-chjob')
    btn('job-dca-3')
    btn('job-ch-5')
    expect(box.s.channels[4].dca[2]).toBe(true)
    btn('tab-1')
    btn('job-mg-2')
    btn('job-ch-6')
    expect(box.s.channels[5].muteGroups[1]).toBe(true)
    btn('job-mgmaster-2')
    expect(box.s.muteGroups[1]).toBe(true)
    btn('tab-2')
    btn('job-link-1')
    btn('job-ch-1')
    btn('job-ch-2')
    expect([box.s.channels[0].link, box.s.channels[1].link]).toEqual([1, 1])
    btn('tab-3')
    btn('job-ch-9')
    btn('job-run')
    expect(box.s.channels[8].link).toBe(0)
    btn('tab-4')
    btn('job-ch-1')
    btn('job-run')
    btn('tab-5')
    btn('job-ch-4')
    btn('job-run')
    expect(box.s.channels[3].name).toBe('ch 1')
  })
})

describe('MONITOR screen', () => {
  it('source, PHONES level, CUE, OSCILLATOR and TALKBACK settings', () => {
    const { box, btn } = mount()
    btn('tool-menu')
    btn('menu-monitor')
    btn('mon-src-next')
    expect(box.s.monitor.source).toBe('mix1')
    btn('mon-phones-up')
    expect(box.s.monitor.phones).toBe(-19)
    btn('mon-mono')
    expect(box.s.monitor.mono).toBe(true)
    btn('tab-1')
    btn('cue-post')
    expect(box.s.monitor.cuePost).toBe(true)
    btn('tab-2')
    btn('osc-on')
    btn('osc-pink')
    btn('osc-st')
    btn('osc-mix-3')
    expect(box.s.monitor.osc).toMatchObject({ on: true, type: 'pink', st: true })
    expect(box.s.monitor.osc.mixes[2]).toBe(true)
    btn('tab-3')
    btn('tb-on')
    expect(box.s.ui.talkback).toBe(true)
    btn('tb-mix-1')
    expect(box.s.monitor.talkback.mixes[0]).toBe(true)
  })
})

describe('RACK screen', () => {
  const wheelTT = (n: number) => { for (let k = 0; k < n; k++) fireEvent.wheel(document.querySelector('[data-knob="tt-l"]')!, { deltaY: -100 }) }
  it('FX: pick a rack, its type, MIX input, return and a parameter turned by TOUCH AND TURN', () => {
    const { box, btn } = mount()
    btn('sc-tool-rack')
    btn('tab-1')
    btn('rack-fx-2')
    btn('fx-type-Stereo Delay')
    expect(box.s.rack.fx[1].type).toBe('Stereo Delay')
    btn('fx-in-next')
    expect(box.s.rack.fx[1].src).toBe(0)
    btn('fx-ret-down')
    expect(box.s.rack.fx[1].ret).toBe(-1)
    btn('fx-p-3')
    const v = box.s.rack.fx[1].params[2]
    wheelTT(2)
    expect(box.s.rack.fx[1].params[2]).toBe(v + 2)
  })
  it('Premium: type, channel and a knob', () => {
    const { box, btn } = mount()
    btn('sc-tool-rack')
    btn('rack-pr-1')
    btn('pr-type-U76')
    btn('pr-ch-next')
    expect(box.s.rack.premium[0]).toMatchObject({ type: 'U76', ch: 0 })
    btn('pr-p-1')
    expect(box.s.ui.tt).toBe('pr0:INPUT')
  })
  it('EQ: GEQ target, a band and FLAT', () => {
    const { box, btn } = mount()
    btn('sc-tool-rack')
    btn('tab-2')
    btn('geq-t-next')
    expect(box.s.rack.geq[0].node).toBe(0)
    btn('geq-b-18')
    wheelTT(4)
    expect(box.s.rack.geq[0].bands[17]).toBe(2)
    btn('geq-flat')
    expect(box.s.rack.geq[0].bands[17]).toBe(0)
  })
})
