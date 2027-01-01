// @vitest-environment jsdom
// The fields and windows of the SELECTED CHANNEL VIEW and the OVERVIEW, and PATCH › Recording and Sub In: what each touch changes.
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { activeInputs } from '../../model/patch'
import { createDm7State, type Dm7State } from '../../model/state'
import { Dm7Front } from '../Front'

afterEach(cleanup)
function mount() {
  const box: { s: Dm7State } = { s: createDm7State() }
  const view = (): React.ReactElement => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const tap = (...ids: string[]) => ids.forEach((id) => {
    const el = r.container.querySelector(`[data-screen-btn="${id}"], [data-touch="${id}"]`)
    if (!el) throw new Error(`no ${id}`)
    fireEvent.click(el)
  })
  return { box, tap, has: (id: string) => !!r.container.querySelector(id), ch: () => box.s.channels[0] }
}

describe('SELECTED CHANNEL VIEW', () => {
  it('EQ: Bank A / B, HPF and LPF slopes, LPF, EQ ATT, shelves and Bypass', () => {
    const { tap, ch, box } = mount()
    tap('sc-b2-g')
    tap('sc-bankb')
    expect(ch().eq.bank).toBe('B')
    tap('sc-banka', 'sc-slope', 'sc-slope2', 'sc-lpf', 'sc-att', 'sc-loshelf', 'sc-hishelf', 'sc-b3-bypass')
    expect(ch()).toMatchObject({ hpf: { slope: -18 }, lpf: { on: true, slope: -6 }, eq: { bank: 'A' } })
    expect(ch().eq.bands[2].bypass).toBe(true)
    expect(box.s.ui.tt).toBe('f:channels.0.eq.att')
    const f = createDm7State().channels[0].eq
    expect([ch().eq.loShelf, ch().eq.hiShelf]).toEqual([!f.loShelf, !f.hiShelf])
  })
  it('a field touched twice opens its window: gain, dynamics, delay, sends', () => {
    const { tap, box, ch } = mount()
    tap('sc-pan', 'sc-gain')
    expect(box.s.ui.chWin).toBe('')
    tap('sc-gain', 'cw-gc', 'cw-input-b')
    expect(ch().gc).toBe(true)
    expect(box.s.patch.useB[0]).toBe(true)
    tap('cw-input-close', 'sc-dyn2-thumb', 'sc-dyn2-thumb', 'cw-type-7', 'cw-dyn-on', 'cw-release')
    expect(ch().dyn2).toMatchObject({ type: 'FET Limiter', on: true })
    expect(box.s.ui.tt).toBe('d:0.dyn2.release')
    tap('cw-dyn2-close', 'sc-delay', 'sc-delay', 'cw-delay-on-1')
    expect(ch().delay.on).toBe(true)
    tap('cw-delay-close', 'sc-send-13', 'sc-send-13', 'cw-send-pre-mt2', 'cw-send-on-mx5')
    expect(ch().mtx[1].pre).toBe(!createDm7State().channels[0].mtx[1].pre)
    expect(ch().sends[4].on).toBe(!createDm7State().channels[0].sends[4].on)
  })
  it('Insert mounts a free Premium Rack on the channel, ON passes them by', () => {
    const { tap, box, ch } = mount()
    tap('sc-ins-on')
    expect(ch().insOn).toBe(false)
    tap('sc-ins-a', 'cw-ins-a')
    expect(box.s.ui.screen).toBe('rack')
    tap('pr-type-MBC4')
    expect(box.s.rack.premium[0]).toMatchObject({ type: 'MBC4', ch: 0 })
    tap('pr-page-2', 'pr-p-21')
    expect(box.s.ui.tt).toMatch(/^pr0:/)
  })
  it('Safe, DCA/Mute, pairing and the library', () => {
    const { tap, box, ch } = mount()
    tap('sc-safe', 'cw-safe-recall', 'cw-safe-solo', 'cw-safe-mute', 'cw-safe-close')
    expect([box.s.safe.chOn[0], box.s.monitor.soloSafe[0], ch().muteSafe]).toEqual([true, true, true])
    expect(box.s.safe.ch[0]).not.toBe(0)
    tap('sc-assign', 'cw-dca-3', 'cw-mute-12', 'cw-assign-close')
    expect([ch().dca[2], ch().muteGroups[11]]).toEqual([true, true])
    tap('sc-pair', 'cw-pair', 'cw-pair-close')
    expect(box.s.chPair[0]).toBe(true)
    tap('sc-library', 'lib-store', 'kbd-A', 'kbd-OK', 'lib-focus-1')
    expect(box.s.chLib[0]).toMatchObject({ title: 'A', focus: 'EQ' })
    tap('lib-recall', 'lib-clear')
    expect(box.s.chLib).toEqual([])
  })
  it('OVERVIEW: D.Out opens the 12 channels\' direct outs on the centre screen', () => {
    const { tap, box } = mount()
    tap('ov-dout-3', 'cw-dout-on-3', 'cw-dout-point-3', 'cw-dout-point-3')
    expect(box.s.channels[2].direct).toMatchObject({ on: true, point: 'POST ON' })
  })
})

describe('PATCH › Recording and Sub In (RM p.167-168)', () => {
  it('Virtual Sound Check plays the checked channels\' Playback In; Recording Out puts the Direct Out on a port', () => {
    const { tap, box } = mount()
    tap('tool-patch', 'tab-3', 'rec-on-2', 'rec-in-2', 'cat-DANTE', 'port-DANTE 70', 'rec-vsc')
    expect(activeInputs(box.s.patch)[1]).toBe('DANTE 70')
    tap('rec-out-2', 'port-4')
    expect(box.s.patch.outputs[4]).toBe('ch2')
    expect(box.s.channels[1].direct.on).toBe(true)
    tap('rec-all')
    expect(box.s.patch.rec.check.every(Boolean)).toBe(true)
  })
  it('Sub In puts an input port on a bus', () => {
    const { tap, box } = mount()
    tap('tool-patch', 'tab-4', 'sub-in-1', 'cat-OMNI', 'port-OMNI 9', 'sub-att-1')
    expect(box.s.patch.sub.mix1.src).toBe('OMNI 9')
    expect(box.s.ui.tt).toBe('f:patch.sub.mix1.att')
    tap('sub-in-1', 'pick-clear')
    expect(box.s.patch.sub.mix1.src).toBe('')
  })
})
