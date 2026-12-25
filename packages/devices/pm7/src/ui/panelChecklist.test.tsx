// Every control on the PM7's top panel worked once, against what the RIVAGE PM Operation Manual says it does
// (OM p.63-71 and the pages named in each title).
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPm7State, OFF_DB, parsePm7State, type Pm7State } from '../model/state'
import { Front } from './Front'
import { faderDb, faderY } from './geo'

afterEach(() => { cleanup(); vi.useRealTimers() })

/** `frozen`: what a control does lands in box.s, but the panel stays drawn as set up (fast, for going over all of them). */
function live(setup?: (s: Pm7State) => void, frozen = false) {
  const box = { s: createPm7State() }
  setup?.(box.s)
  const view = () => <Front label="PM7" state={box.s} onStateChange={(n) => { box.s = n; if (!frozen) r.rerender(view()) }} />
  const r = render(view())
  const q = (sel: string) => { const e = r.container.querySelector(sel); if (!e) throw new Error(sel); return e }
  let pointer = 1
  const tap = (sel: string, opts = {}) => { const pointerId = ++pointer; fireEvent.pointerDown(q(sel), { button: 0, buttons: 1, pointerId }); fireEvent.pointerUp(window, { pointerId, ...opts }) }
  const key = (id: string, opts = {}) => tap(`[data-key="${id}"]`, opts)
  const btn = (id: string) => tap(`[data-btn="${id}"]`)
  const cls = (id: string) => q(`[data-key="${id}"]`).getAttribute('class')!
  const lit = (id: string) => cls(id).includes('is-on')
  const flash = (id: string) => cls(id).includes('is-flash')
  const wheel = (id: string, n = 1) => { for (let i = 0; i < Math.abs(n); i++) fireEvent.wheel(q(`[data-knob="${id}"]`), { deltaY: n > 0 ? -100 : 100 }) }
  const fader = (id: string, db: number) => {
    const from = Number(/ ([\d.-]+)\)$/.exec(q(`[data-fader="${id}"]`).getAttribute('transform')!)![1])
    const pointerId = ++pointer
    fireEvent.pointerDown(q(`[data-fader="${id}"]`), { button: 0, buttons: 1, pointerId, clientY: from })
    fireEvent.pointerMove(window, { buttons: 1, pointerId, clientY: faderY(db) })
    fireEvent.pointerUp(window, { pointerId })
  }
  const strips = (bay: string) => Array.from({ length: 12 }, (_, i) => q(`[data-fader="${bay}-${i + 1}"]`).parentElement!.getAttribute('data-strip'))
  const hold = (id: string) => {
    vi.useFakeTimers()
    const pointerId = ++pointer
    fireEvent.pointerDown(q(`[data-key="${id}"]`), { button: 0, buttons: 1, pointerId })
    act(() => { vi.advanceTimersByTime(2100) })
    fireEvent.pointerUp(window, { pointerId })
    vi.useRealTimers()
  }
  const popup = () => r.container.querySelector('[data-popup]')?.getAttribute('data-popup') ?? ''
  const screens = () => [...r.container.querySelectorAll('[data-bay-screen]')].map((e) => (e.querySelector('[data-overview]') ? 'overview' : 'selected'))
  return { box, c: r.container, q, key, btn, lit, flash, wheel, fader, strips, hold, popup, screens }
}
const ids = (c: Element, attr: string) => [...c.querySelectorAll(`[${attr}]`)].map((e) => e.getAttribute(attr)!)

describe('nothing on the panel is dead', () => {
  /** A state in which no key is at its end or without something to act on. */
  const busy = (s: Pm7State) => {
    s.selected = 'ch 5'
    s.scenes = [{ num: 100, title: 'A', comment: '', protect: false, data: '{}' }, { num: 300, title: 'B', comment: '', protect: false, data: '{}' }]
    Object.assign(s.scene, { cur: 100, sel: 100, title: 'A', undo: { kind: 'recall', num: 100, cur: 300, title: 'B', data: '{"dcas":{"0":{"on":false}}}' } })
    s.clip = JSON.stringify({ kind: 'ch', strip: { fader: -3 } })
    s.udk.keys.forEach((b) => b.fill('MUTE MASTER|MASTER 1'))
    s.udk.knobs.forEach((b) => b.fill('INPUT GAIN|ANALOG GAIN|CH 1'))
    s.ui.bays.forEach((b) => { Object.assign(b, { bank: 'mix', layer: 1, sendBank: 1, enc: 1 }) })
    s.ui.bays.forEach((b) => { b.home.bank = 'dca'; b.home.layer = 0 })
    s.patch.useB[4] = true
    s.ui.sendBank = 1
    s.ui.dynPage = [1, 0]
    s.ui.udkBank = 1
    s.channels.forEach((c) => { c.fader = -20; c.silk.on = true; c.sends.level.fill(-20) })
    s.monitor.talkbackLevel = 0.5
  }
  /** Keys that already are what they choose in `busy`, or need another key or a bus the strip does not feed. */
  const setting = new Set(['layer-f-l', 'layer-f-c', 'layer-f-r',
    'range-mix-l', 'range-mix-c', 'range-mix-sc', 'range-2-l', 'range-2-c', 'range-2-sc', 'sc-input-b', 'udk-bank-b', 'dyn1-next', 'dyn2-prev',
    'sc-eq-1-4', 'sc-eq-5-8', 'shift-l', 'shift-c', 'shift-r'])

  it('every key changes something', () => {
    const all = live(busy, true)
    const keys = ids(all.c, 'data-key')
    expect(keys.length).toBeGreaterThan(250)
    let now = 1e6
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now)
    const quiet = keys.filter((id) => {
      const from = all.box.s
      now += 1000 // not pressed together with the key before
      all.key(id)
      return all.box.s === from
    })
    clock.mockRestore()
    cleanup()
    // one key may have undone what the next one needs: these again, each on a fresh panel
    const dead = [...new Set([...quiet, ...setting])].filter((id) => {
      const t = live(busy, true)
      const from = t.box.s
      t.key(id)
      cleanup()
      return t.box.s === from
    })
    expect(dead.sort()).toEqual([...setting].sort())
  }, 30_000)

  it('every knob turns something', () => {
    const t = live((s) => { busy(s); s.ui.touch = 'fader' }, true)
    const from = t.box.s
    const dead = ids(t.c, 'data-knob').filter((id) => {
      t.box.s = from
      t.wheel(id)
      return t.box.s === from
    })
    // GATE's second page has two parameters; SELECTED CHANNEL VIEW has no knob over the first encoder
    expect(dead).toEqual(['screen-c-1', 'dyn1-3'])
  }, 30_000)

  it('every fader moves by its cap only', () => {
    const t = live()
    for (const id of ids(t.c, 'data-fader')) {
      const strip = t.q(`[data-fader="${id}"]`).parentElement!.getAttribute('data-strip')!
      t.fader(id, -10)
      const [k, n] = strip.split(' ')
      expect(k === 'st' ? t.box.s.stereos[n === 'a' ? 0 : 1].fader : t.box.s.channels[Number(n) - 1].fader).toBe(-10)
    }
    const s = t.box.s
    fireEvent.pointerDown(t.q('svg'), { button: 0, buttons: 1, pointerId: 90, clientX: 200, clientY: 1300 })
    fireEvent.pointerMove(window, { buttons: 1, pointerId: 90, clientX: 200, clientY: 1200 })
    expect(t.box.s).toBe(s)
  })
})

describe('controls feel (Mert, 10-11 Dec 2026)', () => {
  it('a knob or fader is let go wherever the pointer is released, and on a move with no button down', () => {
    const t = live()
    const drag = (sel: string, end: () => void) => {
      fireEvent.pointerDown(t.q(sel), { button: 0, buttons: 1, pointerId: 7, clientY: 500 })
      fireEvent.pointerMove(window, { buttons: 1, pointerId: 7, clientY: 480 })
      end()
      const s = t.box.s
      fireEvent.pointerMove(window, { buttons: 1, pointerId: 7, clientY: 300 })
      expect(t.box.s).toBe(s)
    }
    for (const sel of ['[data-knob="sc-gain"]', '[data-fader="m-1"]']) {
      drag(sel, () => fireEvent.pointerUp(window, { pointerId: 7 }))
      drag(sel, () => fireEvent.pointerMove(window, { buttons: 0, pointerId: 7, clientY: 470 }))
      drag(sel, () => fireEvent.pointerCancel(window, { pointerId: 7 }))
    }
    expect(t.box.s.channels[0].gain).toBeGreaterThan(-6)
  })

  it('a key dragged off presses nothing; a wheel notch is one detent; SHIFT makes a fader fine', () => {
    const t = live()
    fireEvent.pointerDown(t.q('[data-key="on-l-1"]'), { button: 0, buttons: 1, pointerId: 5, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(window, { buttons: 1, pointerId: 5, clientX: 60, clientY: 0 })
    fireEvent.pointerUp(window, { pointerId: 5 })
    expect(t.box.s.channels[0].on).toBe(true)
    t.wheel('sc-pan')
    expect(t.box.s.channels[0].pan).toBe(1)
    t.fader('m-1', 0)
    const y = faderY(0)
    fireEvent.pointerDown(t.q('[data-fader="m-1"]'), { button: 0, buttons: 1, pointerId: 6, clientY: y })
    fireEvent.pointerMove(window, { buttons: 1, pointerId: 6, clientY: y + 50, shiftKey: true })
    fireEvent.pointerUp(window, { pointerId: 6 })
    expect(t.box.s.stereos[0].fader).toBe(faderDb(y + 10))
  })
})

describe('bays: layers and views (OM p.69-78)', () => {
  it('INPUT, OUTPUT, DCA and [A]-[F] put the layers of the table on each bay by itself', () => {
    const t = live()
    expect([t.strips('l')[0], t.strips('c')[0], t.strips('r')[0]]).toEqual(['ch 1', 'ch 13', 'ch 25'])
    const at = (bank: string, layer: string) => { t.key(`bank-${bank}-l`); t.key(`layer-${layer}-l`); const s = t.strips('l'); return [s[0], s[11]] }
    expect(at('in1', 'f')).toEqual(['ch 61', 'ch 72'])
    expect(at('in2', 'a')).toEqual(['ch 73', 'ch 84'])
    expect(at('in2', 'd')).toEqual(['ch 109', 'ch 120'])
    expect(at('mix', 'e')).toEqual(['mix 49', 'mix 60'])
    expect(at('mtx', 'b')).toEqual(['mtx 13', 'mtx 24'])
    expect(at('dca', 'b')).toEqual(['dca 13', 'dca 24'])
    at('mtx', 'd')
    expect(t.strips('l').filter(Boolean)).toEqual(['st a', 'st b'])
    at('mtx', 'e')
    expect(t.strips('l').filter(Boolean)).toEqual(['cue a', 'cue b', 'mon a', 'mon b'])
    t.fader('l-3', -20)
    t.key('on-l-4')
    expect([t.box.s.monitor.fader[0], t.box.s.monitor.on]).toEqual([-20, [true, false]])
    expect([t.strips('c')[0], t.strips('r')[0]]).toEqual(['ch 13', 'ch 25'])
    expect([t.lit('bank-mtx-l'), t.lit('layer-e-l'), t.lit('bank-in1-c')]).toEqual([true, true, true])
    // a layer the console does not have is not chosen
    t.key('layer-f-l')
    expect(t.lit('layer-e-l')).toBe(true)
  })

  it('CUSTOM [1]/[2] show the assigned strips; choosing a layer selects its last channel ([FADER BANK] > [SEL] LINK, p.355)', () => {
    const t = live((s) => { s.custom[0][1][12] = 'mix 7' })
    t.key('sel-l-4')
    t.key('bank-c2-l')
    t.key('layer-b-l')
    expect(t.strips('l')[0]).toBe('mix 7')
    t.fader('l-1', -5)
    expect(t.box.s.mixes[6].fader).toBe(-5)
    t.key('bank-in1-l')
    t.key('layer-a-l')
    expect(t.box.s.selected).toBe('ch 4')
  })

  it('[VIEW] toggles OVERVIEW and SELECTED CHANNEL VIEW, [MIX]/[MATRIX] and the range keys pick its send buses', () => {
    const t = live()
    expect(t.screens()).toEqual(['overview', 'selected'])
    t.key('view-l')
    t.key('view-c')
    expect(t.screens()).toEqual(['selected', 'overview'])
    t.key('range-mix-c')
    t.key('range-5-c')
    expect(t.c.querySelector('[data-overview]')!.textContent).toContain('MX49')
    t.key('range-mtx-c')
    expect(t.c.querySelector('[data-overview]')!.textContent).toContain('MT 1')
    t.key('range-3-c')
    expect(t.lit('range-1-c')).toBe(true)
  })

  it('[HOME] held keeps screen, selected channel and layer; pressed, it brings them back (p.71, p.83)', () => {
    const t = live()
    t.key('bank-mix-l')
    t.key('sel-l-3')
    t.key('view-l')
    t.hold('home-l')
    t.key('bank-in1-l')
    t.key('view-l')
    t.key('home-l')
    expect([t.strips('l')[0], t.box.s.selected, t.screens()[0]]).toEqual(['mix 1', 'mix 3', 'selected'])
  })
})

describe('channel strips (OM p.70)', () => {
  it('SEL, ON, CUE, and a touched fader selects its channel (p.355)', () => {
    const t = live()
    t.key('sel-c-2')
    expect([t.box.s.selected, t.lit('sel-c-2'), t.lit('sel-l-1')]).toEqual(['ch 14', true, false])
    t.key('on-r-1')
    expect(t.box.s.channels[24].on).toBe(false)
    t.fader('l-7', 0)
    expect(t.box.s.selected).toBe('ch 7')
  })

  it('↑/↓ step the five encoder functions (p.364), the encoder turns it, [Fn] switches it on and off', () => {
    const t = live()
    const c = () => t.box.s.channels[1]
    t.wheel('encoder-l-2')
    expect(c().gain).toBe(-5)
    t.key('enc-down-l')
    t.wheel('encoder-l-2')
    expect(c().hpf.freq).toBeGreaterThan(80)
    t.key('fn-l-2')
    expect(c().hpf.on).toBe(true)
    t.key('enc-down-l')
    t.key('fn-l-2')
    expect(c().dyn[0].on).toBe(true)
    t.key('enc-up-l'); t.key('enc-up-l'); t.key('enc-up-l')
    t.wheel('encoder-l-2', -3)
    expect(c().pan).toBe(-3)
  })

  it('DCA: off makes the members flash, [SEL] rolls them out to the other bays and back (p.233-234)', () => {
    const t = live((s) => { for (const i of [2, 40, 99]) s.channels[i].dca[0] = true })
    t.key('bank-dca-c')
    t.key('layer-a-c')
    t.key('sel-c-1')
    expect(t.strips('l').slice(0, 4)).toEqual(['ch 3', 'ch 41', 'ch 100', ''])
    expect(t.lit('sel-c-1')).toBe(true)
    t.key('on-c-1')
    expect([t.flash('on-l-1'), t.box.s.channels[2].on]).toEqual([true, true])
    t.key('cue-c-1')
    expect([t.lit('cue-c-1'), t.flash('cue-l-2')]).toEqual([true, true])
    t.key('sel-c-1')
    expect(t.strips('l')[0]).toBe('ch 1')
  })

  it('a mute group makes [ON] flash; [ON] defeats it for that channel (p.235, p.237)', () => {
    const t = live((s) => { s.channels[0].muteGroups[3] = s.channels[1].muteGroups[3] = s.channels[1].muteSafe = true; s.udk.keys[0][0] = 'MUTE MASTER|MASTER 4' })
    t.key('udk-1')
    expect([t.flash('on-l-1'), t.flash('on-l-2'), t.lit('udk-1')]).toEqual([true, false, true])
    t.key('on-l-1')
    expect([t.flash('on-l-1'), t.box.s.channels[0].on]).toEqual([false, true])
  })
})

describe('CUE (OM p.170-174)', () => {
  it('LAST CUE keeps one key; an input cue silences an output cue, which comes back', () => {
    const t = live()
    t.key('bank-mix-r')
    t.key('cue-r-2')
    t.key('cue-l-1')
    t.key('cue-l-3')
    expect(['cue-r-2', 'cue-l-1', 'cue-l-3'].map(t.lit)).toEqual([false, false, true])
    t.key('cue-l-3')
    expect(t.lit('cue-r-2')).toBe(true)
  })
  it('[SHIFT] + [CUE]: A, B, A+B', () => {
    const t = live()
    const dest = () => t.box.s.cue.dest[0]
    t.key('cue-l-1')
    const seen = [dest()]
    for (let i = 0; i < 3; i++) { t.key('shift-r'); t.key('cue-l-1'); seen.push(dest()) }
    expect(seen).toEqual([1, 2, 3, 1])
    t.key('cue-l-1')
    expect(t.lit('cue-l-1')).toBe(false)
  })
})

describe('SENDS ON FADER (OM p.71, p.222-223)', () => {
  it('faders and [ON] become the sends to the chosen bus; the bus pressed again is cued; the key ends it', () => {
    const t = live()
    t.key('sof-l')
    expect(t.popup()).toBe('sof')
    t.btn('sof-mix-4')
    t.fader('l-2', -5)
    t.key('on-l-2')
    const c = () => t.box.s.channels[1]
    expect([c().sends.level[3], c().sends.on[3], c().fader, c().on]).toEqual([-5, false, OFF_DB, true])
    t.btn('sof-mix-4')
    expect(t.box.s.cue.on[123]).toBe(true)
    t.btn('sof-tab-mtx')
    t.btn('sof-mtx-2')
    t.fader('l-1', 0)
    expect(t.box.s.channels[0].sends.level[61]).toBe(0)
    t.btn('close')
    expect([t.popup(), t.lit('sof-l')]).toEqual(['', true])
    t.key('sof-l')
    t.fader('l-1', -20)
    expect(t.box.s.channels[0].fader).toBe(-20)
  })
})

describe('Selected Channel (OM p.64-66, p.197)', () => {
  it('switches and knobs of an input channel', () => {
    const t = live()
    const c = () => t.box.s.channels[0]
    for (const k of ['sc-isolate', 'sc-rclsafe', 'sc-mutesafe', 'sc-phantom', 'sc-silk-on', 'sc-silk-color', 'sc-phase', 'sc-delay-on', 'sc-eq-hshelf', 'sc-eq-lshelf', 'sc-lpf-on', 'sc-hpf-on', 'sc-hpf-slope', 'sc-lpf-slope', 'sc-ins1', 'dyn2-on', 'sc-input-b', 'sc-stb']) t.key(k)
    expect(c()).toMatchObject({ isolate: true, recallSafe: true, muteSafe: true, phantom: true, silk: { on: true, color: 'RED' }, invert: true, insert: [true, false], toStereo: [true, true], hpf: { on: true, slope: 18 }, lpf: { on: true, slope: 6 }, eq: { highShelf: true, lowShelf: true } })
    expect([c().delay.on, c().dyn[1].on, t.box.s.patch.useB[0]]).toEqual([true, true, true])
    t.wheel('eq-g-4', 4)
    t.wheel('eq-f-1', 24)
    t.wheel('eq-q-2')
    expect(c().eq.bands[3].gain).toBe(2)
    expect(c().eq.bands[0].freq).toBeCloseTo(250, -1)
    expect(c().eq.bands[1].q).toBeLessThan(1.4)
  })

  it('[1-4] and [(5-8)]: the bands of an output, FLAT when pressed together; [Q] + [FREQUENCY] bypass', () => {
    const t = live((s) => { s.selected = 'mix 1'; s.mixes[0].eq.bands.forEach((b) => { b.gain = 6 }) })
    const bands = () => t.box.s.mixes[0].eq.bands
    vi.spyOn(performance, 'now').mockReturnValue(1e6)
    t.key('sc-eq-5-8')
    t.wheel('eq-g-1', 2)
    expect(bands().map((b) => b.gain)).toEqual([6, 6, 6, 6, 7, 6, 6, 6])
    const push = (id: string) => { fireEvent.pointerDown(t.q(`[data-knob="${id}"]`), { button: 0, buttons: 1, pointerId: 70 }); fireEvent.pointerUp(window, { pointerId: 70 }) }
    push('eq-q-2')
    push('eq-f-2')
    expect(bands().map((b) => b.bypass).indexOf(true)).toBe(5)
    t.key('sc-eq-1-4')
    t.key('sc-eq-5-8')
    expect(bands().every((b) => b.gain === 0)).toBe(true)
    vi.restoreAllMocks()
  })

  it('DYNAMICS [<]/[>] turn the page of the three knobs, by type', () => {
    const t = live()
    const d = () => t.box.s.channels[0].dyn
    t.wheel('dyn1-3')
    t.key('dyn1-next')
    t.wheel('dyn1-1')
    expect([d()[0].range, d()[0].hold > 10]).toEqual([-39, true])
    t.key('dyn2-next')
    t.wheel('dyn2-1')
    expect(d()[1].ratio).toBe(2.5)
  })

  it('SENDS: bank keys, level, [PRE], [ON]; a stereo bus has its pan on the left; a FIXED one no knob (p.222)', () => {
    const t = live((s) => { s.buses.stereo[6] = true; s.buses.fixed[7] = true })
    const { level, on, pre, pan } = { level: () => t.box.s.channels[0].sends.level, on: () => t.box.s.channels[0].sends.on, pre: () => t.box.s.channels[0].sends.pre, pan: () => t.box.s.channels[0].sends.pan }
    t.key('range-2-sc')
    t.wheel('send-1', -5)
    t.wheel('send-2')
    t.wheel('send-3')
    t.key('send-pre-1')
    t.key('send-pre-3')
    t.key('send-on-12')
    expect(pan()[6]).toBe(-5)
    expect(level()[12]).toBe(level()[13])
    expect(level()[13]).toBeGreaterThan(OFF_DB)
    expect(level()[14]).toBe(OFF_DB)
    expect([pre()[12], pre()[13], pre()[14], on()[23]]).toEqual([true, true, false, false])
    t.key('range-mtx-sc')
    t.key('range-1-sc')
    t.wheel('send-5')
    expect(level()[64]).toBeGreaterThan(OFF_DB)
  })

  it('[COPY]/[PASTE] leave name, HA and +48V (p.241); [DEC]/[INC] step the channel', () => {
    const t = live((s) => { Object.assign(s.channels[0], { gain: 30, phantom: true, fader: -7, name: 'Kick' }); s.channels[0].eq.bands[0].gain = 5 })
    t.key('sc-copy')
    t.key('sc-inc')
    t.key('sc-paste')
    expect(t.box.s.channels[1]).toMatchObject({ gain: -6, phantom: false, fader: -7, name: 'ch 2' })
    expect(t.box.s.channels[1].eq.bands[0].gain).toBe(5)
    t.key('sel-m-1')
    t.key('sc-dec')
    expect(t.box.s.selected).toBe('mtx 24')
    const before = t.box.s.matrices[23]
    t.key('sc-paste') // an input does not go into a matrix
    expect(t.box.s.matrices[23]).toBe(before)
  })
})

describe('SCENE MEMORY and OVERLAY (OM p.68, p.312-315, p.338-341)', () => {
  it('STORE, INC/DEC, RECALL, UPDATE and UNDO', () => {
    const t = live()
    t.fader('l-1', -10)
    t.key('scene-store'); t.key('scene-store')
    expect(t.popup()).toBe('store?')
    t.btn('ok')
    t.fader('l-1', 0)
    t.key('scene-store'); t.btn('ok'); t.btn('ok')
    expect(t.box.s.scenes.map((x) => x.num)).toEqual([100, 200])
    t.key('scene-dec')
    expect(t.box.s.channels[0].fader).toBe(0)
    t.key('scene-recall')
    expect(t.popup()).toBe('recall?')
    t.btn('ok')
    expect([t.box.s.channels[0].fader, t.box.s.scene.cur]).toEqual([-10, 100])
    t.key('undo')
    expect([t.box.s.channels[0].fader, t.box.s.scene.cur]).toEqual([0, 200])
    t.key('undo')
    expect(t.box.s.channels[0].fader).toBe(-10)
    t.fader('l-1', 5)
    t.key('scene-update'); t.btn('ok')
    t.fader('l-1', 6)
    t.key('scene-recall'); t.btn('ok')
    expect(t.box.s.channels[0].fader).toBe(5)
    t.key('shift-l'); t.key('scene-store')
    expect(t.box.s.ui.popupNum).toBe(110)
  })

  it('[PREVIEW]: the mix kept comes back when it ends', () => {
    const t = live()
    t.fader('l-1', -10)
    t.key('scene-preview')
    t.fader('l-1', 3)
    t.key('scene-preview')
    expect([t.box.s.channels[0].fader, t.lit('scene-preview')]).toEqual([-10, false])
  })

  it('[SHIFT] + [OVERLAY] switches it, held it is edited with the faders', () => {
    const t = live((s) => { s.channels[0].fader = -20 })
    t.key('overlay')
    expect(t.popup()).toBe('overlay')
    t.key('overlay')
    t.key('overlay', { shiftKey: true })
    t.hold('overlay')
    expect([t.lit('overlay'), t.flash('overlay'), t.flash('on-l-1'), t.flash('on-l-2')]).toEqual([true, true, true, false])
    t.fader('l-1', -5)
    expect([t.box.s.channels[0].fader, t.lit('on-l-1')]).toEqual([-25, true])
    t.hold('overlay')
    t.key('overlay', { shiftKey: true })
    expect(t.box.s.channels[0].fader).toBe(-20)
  })
})

describe('UTILITY and USER DEFINED (OM p.67-68, p.360-370)', () => {
  it('[SYSTEM] shows SYSTEM CONFIG; held it shuts the surface down after a question (p.84)', () => {
    const t = live()
    t.key('system')
    expect(t.popup()).toBe('setup/config')
    t.hold('system')
    expect(t.popup()).toBe('shutdown?')
    t.btn('ok')
    t.key('on-l-1')
    expect([t.q('svg').getAttribute('class')!.includes('is-off'), t.box.s.channels[0].on]).toEqual([true, true])
    t.key('system')
    t.key('on-l-1')
    expect(t.box.s.channels[0].on).toBe(false)
  })
  it('banks [A]-[D]; the factory knobs are the brightness (p.364)', () => {
    const t = live((s) => { s.udk.keys[2][4] = 'TALKBACK|LATCH|CURRENT GROUP' })
    t.wheel('udk-knob-2', -10)
    expect(t.box.s.bright.screen).toBeCloseTo(0.8)
    t.key('udk-bank-c')
    t.key('udk-5')
    expect([t.lit('udk-bank-c'), t.lit('udk-5'), t.lit('talkback-on')]).toEqual([true, true, true])
  })
})

it('everything the panel sets survives saving', () => {
  const t = live()
  for (const k of ['bank-mix-l', 'sof-c', 'cue-l-1', 'sc-copy', 'view-l', 'enc-down-r', 'scene-store']) t.key(k)
  t.btn('ok'); t.btn('ok')
  t.fader('m-2', -12.5)
  t.key('overlay', { shiftKey: true })
  t.hold('overlay')
  t.fader('m-1', -3)
  expect(parsePm7State(JSON.parse(JSON.stringify(t.box.s)))).toEqual(t.box.s)
})
