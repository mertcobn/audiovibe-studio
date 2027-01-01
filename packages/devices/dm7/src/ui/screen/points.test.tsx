// @vitest-environment jsdom
// Send, Direct Out and insert points on the screens (RM p.117-118, p.161, p.258-259, p.263-264).
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { routeOf } from '../../model/sendPoint'
import { createDm7State, type Dm7State } from '../../model/state'
import { Dm7Front } from '../Front'

afterEach(cleanup)
function mount(f: (s: Dm7State) => void = () => {}) {
  const box: { s: Dm7State } = { s: createDm7State() }
  f(box.s)
  const view = (): React.ReactElement => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const tap = (...ids: string[]) => ids.forEach((id) => {
    const el = r.container.querySelector(`[data-screen-btn="${id}"], [data-touch="${id}"]`)
    if (!el) throw new Error(`no ${id}`)
    fireEvent.click(el)
  })
  return { box, tap, c: r.container }
}
const setup = (s: Dm7State) => { s.ui.screen = 'setup'; s.ui.tab = 2 }

describe('BUS SETUP › Send Point (Input)', () => {
  it('sets a channel\'s pre and post point and what it follows, for the bus in Send To', () => {
    const { box, tap } = mount(setup)
    tap('bus-page-1', 'sp-next', 'sp-pre0-3', 'sp-post0-3', 'sp-on-3', 'sp-fader-3', 'sp-dca-3')
    expect(routeOf(box.s.channels[2].route[1])).toEqual({ pre: 0, post: 0, on: false, fader: true, dca: true })
    expect(routeOf(box.s.channels[2].route[0]).pre).toBe(4)
  })
  it('the All row sets every channel; Send To picks any bus from its list; the list scrolls', () => {
    const { box, tap } = mount(setup)
    tap('bus-page-1', 'sp-list', 'sp-to-50', 'sp-pre2-all')
    expect(box.s.channels.every((c) => routeOf(c.route[49]).pre === 2 && routeOf(c.route[0]).pre === 4)).toBe(true)
    tap('sp-fader-all')
    expect(box.s.channels.every((c) => routeOf(c.route[49]).fader)).toBe(true)
    tap('sp-fader-all')
    expect(box.s.channels.some((c) => routeOf(c.route[49]).fader)).toBe(false)
    tap('sp-down', 'sp-pre1-13')
    expect(routeOf(box.s.channels[12].route[49]).pre).toBe(1)
  })
})
describe('output channels', () => {
  it('BUS SETUP › Send Point (Output): a MIX\'s MATRIX sends', () => {
    const { box, tap } = mount(setup)
    tap('bus-page-2', 'sp-next', 'sp-post0-4', 'sp-on-4')
    expect(routeOf(box.s.mixes[3].route[1])).toMatchObject({ post: 0, on: false })
  })
  it('the OVERVIEW\'s Send key of a MIX opens its MATRIX sends and TO STEREO', () => {
    const { box, tap } = mount((s) => { s.ui.bank = 1 })
    tap('ov-send-2', 'ms-level-3', 'ms-on-3', 'ms-pre-3', 'ms-sta', 'ms-stpt')
    expect(box.s.ui.tt).toBe('f:mixes.1.matrix.2.level')
    expect(box.s.mixes[1].matrix[2]).toMatchObject({ on: false, pre: true })
    expect(box.s.mixes[1]).toMatchObject({ toStereo: true, stPoint: 'PRE FADER' })
  })
})
describe('Direct Out and Insert', () => {
  it('D.OUT: seven points, Follow ON, Fader and DCA', () => {
    const { box, tap } = mount()
    tap('ov-dout-3', 'cw-dout-point-3')
    expect(box.s.channels[2].direct.point).toBe('POST FADER')
    tap('cw-dout-point-3', 'cw-dout-point-3')
    expect(box.s.channels[2].direct.point).toBe('PRE FILTER')
    tap('cw-dout-fon-3', 'cw-dout-ffader-3', 'cw-dout-fdca-3')
    expect(box.s.channels[2].direct.follow).toEqual({ on: true, fader: true, dca: true })
  })
  it('INSERT: the point', () => {
    const { box, tap } = mount((s) => { s.ui.chWin = 'insert' })
    tap('cw-ins-point')
    expect(box.s.channels[0].insPt).toBe('POST ON')
  })
  it('PATCH: points and ON per channel, Set All for every channel', () => {
    const { box, tap } = mount((s) => { s.ui.screen = 'patch' })
    tap('dpt-2', 'don-2', 'ipt-2', 'ion-2')
    expect(box.s.channels[1]).toMatchObject({ direct: { on: true, point: 'POST FADER' }, insPt: 'POST ON', insOn: false })
    tap('dpt-all', 'setall-PRE FILTER')
    expect(box.s.channels.every((c) => c.direct.point === 'PRE FILTER')).toBe(true)
    tap('ipt-all', 'setall-PRE DYN1')
    expect(box.s.channels.every((c) => c.insPt === 'PRE DYN1')).toBe(true)
  })
})
