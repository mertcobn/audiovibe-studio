// @vitest-environment jsdom
// USER SETUP and I/O DEVICE on the centre screen (RM p.98-99, 112-115, 169-200).
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { produce, type Draft } from 'immer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dm7Live, onDm7Identify, setDm7Devices } from '../../live'
import { mountOnline } from '../../model/danteNet'
import { createDm7State, type Dm7State } from '../../model/state'
import { createLevel, encodeKey, login, newKey, passOf, saveKey, setAll, stripBits } from '../../model/users'
import { Dm7Front } from '../Front'

const NET = [{ unit: 1, model: 'Rio3224-D2' }, { unit: 2, model: 'Rio3224-D' }]
beforeEach(() => setDm7Devices([]))
afterEach(() => { cleanup(); setDm7Devices([]); dm7Live.setState({ aes: [false, false] }) })

function mount(screen: string, tab: number, init?: (d: Draft<Dm7State>) => void) {
  const box = { s: produce(createDm7State(), (d) => { mountOnline(d, dm7Live.getState().online); d.ui.screen = screen as never; d.ui.tab = tab; init?.(d) }) }
  const view = () => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const find = (id: string) => r.container.querySelector(`[data-screen-btn="${id}"], [data-touch="${id}"]`)
  const btn = (...ids: string[]) => { for (const id of ids) { const el = find(id); if (!el) throw new Error(`no ${id}`); fireEvent.click(el) } }
  const type = (text: string) => btn(...[...text].map((k) => `kbd-${k}`), 'kbd-OK')
  return { box, c: r.container, find, btn, type, text: () => r.container.textContent ?? '' }
}
const user = (d: Draft<Dm7State>, allow?: (l: ReturnType<typeof createLevel>) => void, pass = '') => {
  const k = newKey('User1')
  k.pass = pass
  setAll(k.level, false)
  allow?.(k.level)
  saveKey(d, 1, k)
}

describe('USER SETUP', () => {
  it('Create User Key makes a key with its name, rights and place', () => {
    const { box, btn, type } = mount('setup', 1)
    btn('user-create', 'lv-name'); type('FOH')
    btn('lv-comment'); type('MAIN')
    btn('lv-pass'); type('12')
    btn('lv-alloff', 'lv-may-osc', 'lv-group-0', 'lv-next', 'lv-bit-4')
    btn('lv-rack', 'lv-fx-2', 'lv-rack-close', 'lv-create', 'save-slot-3', 'save-ok')
    const k = box.s.users.keys[0]
    expect(k).toMatchObject({ slot: 3, name: 'FOH', comment: 'MAIN', pass: '12', power: false })
    expect([k.level.may.osc, k.level.may.solo, k.level.fx[1], k.level.fx[0]]).toEqual([true, false, true, false])
    expect([k.level.strips[0], k.level.strips[1]]).toEqual([0, stripBits(1)['Fader/ON']])
  })
  it('the SEL keys choose the strip; with Set by SEL they set or clear all of it', () => {
    const { box, c, btn } = mount('setup', 1)
    btn('user-create', 'lv-alloff')
    const sel = (i: number) => fireEvent.click(c.querySelector(`[data-key="sel-l-${i}"], [data-touch="sel-l-${i}"]`) ?? c.querySelectorAll('[data-key^="sel"], [data-touch^="sel"]')[i - 1])
    sel(3)
    expect(c.querySelector('[data-lv-strip]')?.textContent).toBe('CH 3')
    btn('lv-bysel')
    sel(3)
    btn('lv-create', 'save-slot-1', 'save-ok')
    expect(box.s.users.keys[0].level.strips.slice(0, 4)).toEqual([0, 0, 7, 0])
  })
  it('login asks the password; a wrong one keeps the user', async () => {
    const { box, btn, type, text } = mount('setup', 1, (d) => user(d, undefined, 'A1'))
    btn('user-current', 'login-slot-1', 'login-ok'); type('NO')
    expect(box.s.users.at).toBe('admin')
    await act(async () => {}) // the message comes an effect later
    expect(text()).toContain('Permission Denied')
    btn('login-ok'); type('A1')
    expect(box.s.users.at).toBe('1')
  })
  it('a .DM7U from USB logs in without a place in the internal storage', async () => {
    const { box, btn, find } = mount('setup', 1, (d) => { user(d); login(d, '1', '') })
    const real = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation(((t: string) => {
      const el = real(t)
      if (t === 'input') {
        Object.defineProperty(el, 'files', { value: [{ text: () => Promise.resolve(encodeKey({ ...newKey('Guest FOH'), power: true })) }] })
        el.click = () => { (el as HTMLInputElement).onchange?.(new Event('change')) }
      }
      return el
    }) as never)
    btn('user-current', 'login-load')
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    spy.mockRestore()
    btn('login-ok')
    expect([box.s.users.at, box.s.users.keys.map((k) => k.name)]).toEqual(['0', ['Guest FOH', 'User1']])
    btn('user-current', 'login-admin', 'login-ok')
    expect(box.s.users.keys.map((k) => k.name)).toEqual(['User1'])
    expect(find('user-guest')).not.toBeNull()
  })
  it('Change Password wants the same text twice', () => {
    const { box, btn, type } = mount('setup', 1)
    btn('user-password', 'pass-new'); type('AB')
    btn('pass-confirm'); type('AC')
    btn('pass-ok')
    expect(passOf(box.s)).toBe('')
    btn('pass-confirm'); type('AB')
    btn('pass-ok')
    expect(passOf(box.s)).toBe('AB')
  })
  it('Guest User Level is for power users; a restricted user is told Permission Denied', () => {
    const a = mount('setup', 1)
    a.btn('user-guest', 'lv-may-dante', 'guest-close')
    expect(a.box.s.users.guest.may.dante).toBe(false)
    cleanup()
    const b = mount('setup', 1, (d) => { user(d); login(d, '1', '') })
    expect(b.find('user-guest')).toBeNull()
    b.btn('tab-0', 'setup-48-off')
    expect(b.box.s.setup.active48).toBe(true)
    expect(b.text()).toContain('Permission Denied')
  })
  it('Console Lock opens with the password of the user logged in', () => {
    const { box, btn, type } = mount('setup', 0, (d) => { user(d, undefined, 'Z'); login(d, '1', 'Z') })
    btn('setup-lock'); type('Z')
    expect(box.s.setup.locked).toBe(true)
    btn('unlock'); type('Z')
    expect(box.s.setup.locked).toBe(false)
  })
})

describe('DANTE SETUP and Device Mount', () => {
  it('Apply asks; Control ID OFF gives the patch to DANTE Controller', () => {
    const { box, btn } = mount('iodevice', 0)
    btn('dante-id-0', 'dante-apply')
    expect(box.s.dante.consoleId).toBe(1)
    btn('dante-ask-ok')
    expect(box.s.dante).toMatchObject({ consoleId: 0, patchBy: 'DANTE Controller' })
  })
  it('lists the network, mounts, unmounts and refreshes', () => {
    setDm7Devices(NET)
    const { box, btn, find, text } = mount('iodevice', 0)
    btn('dante-page-1')
    expect(text()).toContain('Rio3224-D2')
    btn('mount-recall-1')
    expect(box.s.dante.rack[0].recall).toBe(false)
    btn('mount-2', 'dsel-none', 'dsel-ok')
    expect([box.s.dante.rack[1].model, box.s.dante.off]).toEqual(['', [2]])
    btn('mount-5', 'dsel-list', 'dsel-row-1', 'dsel-ok')
    expect(box.s.dante.rack[4].model).toBe('') // UNIT ID 1 is mounted in #1: OK is disabled
    btn('dsel-row-2', 'dsel-ok')
    expect(box.s.dante.rack[4]).toMatchObject({ model: 'Rio3224-D', unit: 2 })
    btn('mount-clear', 'mount-ask-ok')
    expect(box.s.dante.rack.some((x) => x.model)).toBe(false)
    btn('mount-refresh')
    expect(box.s.dante.rack.filter((x) => x.model).length).toBe(2)
    expect(find('mount-24')).not.toBeNull()
  })
  it('DEVICE IDENTIFY, an offline device and a DVS', () => {
    setDm7Devices(NET)
    const hits: number[] = []
    const off = onDm7Identify((u) => hits.push(u))
    const { box, btn, type, text } = mount('iodevice', 0)
    btn('dante-page-1', 'mount-3', 'dsel-list', 'dsel-row-2', 'dsel-identify')
    off()
    expect(hits).toEqual([2])
    btn('dsel-supported')
    for (const m of ['Ri8-D', 'Ro8-D', 'Rio1608-D', 'QL1']) expect(text()).not.toContain(m)
    btn('dsel-type-Rio3224-D3', 'dsel-unit-up', 'dsel-ok')
    expect(box.s.dante.rack[2]).toMatchObject({ model: '', unit: 0 }) // UNIT ID 2 is taken
    btn('dsel-unit-up', 'dsel-ok')
    expect(box.s.dante.rack[2]).toMatchObject({ model: 'Rio3224-D3', unit: 3 })
    expect(text()).toContain('Virtual')
    btn('mount-4', 'dsel-dvs', 'dsel-label'); type('PC')
    btn('dsel-ins'); type('8')
    btn('dsel-outs'); type('99')
    btn('dsel-ok')
    expect(box.s.dante.rack[3]).toMatchObject({ model: 'DVS', label: 'PC', ins: 8, outs: 64 })
  })
})

describe('DANTE I/O DEVICE and DANTE PATCH', () => {
  it('a Rio\'s head amps, HPF and REMOTE ONLY', () => {
    setDm7Devices(NET)
    const { box, btn, find } = mount('iodevice', 1)
    btn('dio-only')
    expect(box.s.dante.rack[0].only).toBe(false)
    btn('dio-ha-1', 'rha-48-2', 'rha-hpf-2')
    expect(box.s.channels[33].phantom).toBe(true) // DANTE 2 plays CH 34
    expect(box.s.dante.rio['Y1.2'].on).toBe(true)
    btn('rha-gain-2')
    expect(box.s.ui.tt).toBe('io:rgain:Y1.2')
    btn('rha-close', 'dio-2')
    expect(find('dio-only')).toBeNull() // a D has none
    btn('dio-out-1')
    expect(box.s.ui.tab).toBe(3)
    expect(find('dp-out-1')).not.toBeNull()
  })
  it('Input: another source, Auto Setup, Clear All', () => {
    setDm7Devices(NET)
    const { box, btn, text } = mount('iodevice', 3)
    btn('dp-in-1', 'dp-dev-2', 'dp-port-5')
    expect(box.s.dante.ins[0]).toBe('Y2.5')
    expect(text()).toContain('Y002-005')
    btn('dp-auto')
    expect(box.s.dante.ins[0]).toBe('')
    btn('dp-clear', 'dp-ask-ok')
    expect(box.s.dante.ins.every((x) => x === 'NONE')).toBe(true)
  })
  it('Output: what an output of a device plays', () => {
    setDm7Devices(NET)
    const { box, btn } = mount('iodevice', 3)
    btn('dp-page-1', 'dp-device-2', 'dp-out-3', 'dp-dante-40')
    expect(box.s.dante.outs['Y2.3']).toBe(40)
    btn('dp-out-3', 'dp-dante-0')
    expect(box.s.dante.outs['Y2.3']).toBe(0)
  })
})

describe('CONSOLE I/O', () => {
  it('OMNI IN: +48V, GC, phase, HPF, M/S and the knob', () => {
    const { box, btn } = mount('iodevice', 2)
    btn('cio-in-2', 'oin-48-9', 'oin-gc-9', 'oin-inv-9', 'oin-hpf-9', 'oin-ms-9')
    expect(box.s.channels[8]).toMatchObject({ phantom: true, gc: true })
    expect(box.s.io.in[8]).toMatchObject({ inv: true, hpf: true, ms: true })
    btn('oin-gain-9'); expect(box.s.ui.tt).toBe('io:gain:8')
    btn('oin-freq-9'); expect(box.s.ui.tt).toBe('io:freq:8')
    btn('oin-side-9'); expect(box.s.ui.tt).toBe('io:side:8')
    btn('oin-close')
  })
  it('OMNI OUT: Delay Assign, the scale, View Assign and the load', () => {
    const { box, btn, text } = mount('iodevice', 2)
    btn('cio-out-1', 'out-assign-1', 'out-delay-1', 'out-inv-1', 'out-ms-1')
    expect(box.s.io.out[0]).toMatchObject({ assign: true, on: true, inv: true })
    expect(box.s.ui.tt).toBe('io:ms:0')
    expect(text()).toContain('1 / 20')
    btn('out-gain-1'); expect(box.s.ui.tt).toBe('io:ogain:0')
    btn('out-view'); expect(text()).toContain('OMNI OUT 1'); btn('view-close')
    btn('out-scale', 'delay-scale-feet', 'delay-scale-close', 'out-load')
    expect([box.s.setup.delayScale.unit, box.s.io.load600]).toEqual(['feet', true])
  })
  it('AES/EBU IN and OUT, DANTE OUT only with its assign', () => {
    const { box, btn, text, find } = mount('iodevice', 2)
    btn('cio-aes', 'aes-inv-3', 'aes-src-1')
    expect([box.s.io.aesInv[2], box.s.io.aesSrc[0]]).toEqual([true, true])
    expect(text()).toContain('Unlocked')
    act(() => dm7Live.setState({ aes: [true, false] }))
    expect(text()).toContain('Locked')
    btn('aes-page-1', 'out-src-1', 'out-fs-1', 'out-assign-17')
    expect([box.s.io.aesOutSrc[0], box.s.io.aesFs[0]]).toEqual([true, '44.1k'])
    expect(text()).toContain('2 / 20')
    btn('aes-close', 'cio-dante')
    expect(find('out-gain-19')).toBeNull()
    btn('out-assign-19')
    expect(find('out-gain-19')).not.toBeNull()
    btn('out-page-8')
    expect(find('out-assign-75')).not.toBeNull()
  })
})
