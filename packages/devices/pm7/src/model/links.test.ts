import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { groupOf, settle } from './links'
import { pressButton, pressKey } from './panel'
import { createPm7State, parsePm7State, type Pm7State } from './state'

const edit = (s: Pm7State, fn: (d: Draft<Pm7State>) => void) => settle(s, produce(s, (d) => { fn(d) }))
const run = (s: Pm7State, ...btns: string[]) => btns.reduce((x, b) => edit(x, (d) => pressButton(d, b)), s)
const job = (page: string) => run(createPm7State(), `open|c|job/${page}`)

describe('stereo pairs', () => {
  it('both sides of a stereo bus move together, balance and names stay', () => {
    let s = edit(createPm7State(), (d) => { d.buses.stereo[0] = true })
    s = edit(s, (d) => { d.mixes[1].fader = -20 })
    s = edit(s, (d) => { d.mixes[0].eq.bands[2].gain = 6; d.mixes[0].name = 'L' })
    expect([s.mixes[0].fader, s.mixes[1].eq.bands[2].gain, s.mixes[1].name]).toEqual([-20, 6, 'MX 2'])
  })
  it('a recalled scene sets each side for itself', () => {
    const s = edit(createPm7State(), (d) => { d.buses.stereo[0] = true })
    const t = edit(s, (d) => { d.mixes[0].fader = -10; d.scene.cur = 100 })
    expect(t.mixes[1].fader).toBe(0)
  })
})
describe('CH LINK', () => {
  it('links in the window, faders keep their distance, the rest is copied', () => {
    let s = edit(run(job('linkch'), 'job-pick|ch 1', 'job-pick|ch 2', 'job-link|'), (d) => { d.channels[1].fader = -20 })
    expect([groupOf(s, 'ch 1'), groupOf(s, 'ch 2'), groupOf(s, 'ch 3')]).toEqual([0, 0, -1])
    s = run(s, 'job-clear|')
    s = edit(createLinked(-10, -20), (d) => { d.channels[0].fader = -5 })
    expect(s.channels[1].fader).toBe(-15)
    s = edit(s, (d) => { d.channels[1].eq.on = false; d.channels[1].sends.on[3] = false })
    expect([s.channels[0].eq.on, s.channels[0].sends.on[3]]).toEqual([false, false])
  })
  it('links only the parameters and buses that are on', () => {
    let s = run(createLinked(-10, -20), 'job|link', 'link-param|FADER', 'link-bus|3')
    s = edit(s, (d) => { d.channels[0].fader = 0 })
    s = edit(s, (d) => { d.channels[0].sends.on[3] = false })
    s = edit(s, (d) => { d.channels[0].sends.on[4] = false })
    expect([s.channels[1].fader, s.channels[1].sends.on[3], s.channels[1].sends.on[4]]).toEqual([-20, true, false])
  })
  it('a chosen linked channel brings its group; UNLINK, and a group of one ends', () => {
    let s = run(createLinked(0, 0), 'job-pick|ch 1')
    expect(s.ui.job.picks).toBe('ch 1|ch 2')
    s = run(s, 'job-pick|ch 1', 'job-unlink|')
    expect([groupOf(s, 'ch 1'), groupOf(s, 'ch 2')]).toEqual([-1, -1])
  })
  it('[SEL] held and another pressed links them; the linked one again leaves', () => {
    const sel = (s: Pm7State, n: number) => edit(s, (d) => pressKey(d, `sel-l-${n}`, { with: (k) => k === 'sel-l-1' && n !== 1 }))
    let s = sel(job('link'), 2)
    s = sel(s, 3)
    expect([0, 1, 2].map((i) => groupOf(s, `ch ${i + 1}`))).toEqual([0, 0, 0])
    s = sel(s, 2)
    expect([0, 1, 2].map((i) => groupOf(s, `ch ${i + 1}`))).toEqual([0, -1, 0])
  })
  it('[SHIFT]+[SEL] links for now, [SEL] ends it', () => {
    let s = createPm7State()
    for (const n of [1, 2, 3]) s = edit(s, (d) => pressKey(d, `sel-l-${n}`, { shift: true }))
    s = edit(s, (d) => { d.channels[0].on = false })
    expect(s.channels.slice(0, 4).map((c) => c.on)).toEqual([false, false, false, true])
    s = edit(s, (d) => pressKey(d, 'sel-l-1'))
    expect(s.ui.temp).toBe('')
  })
  it('groups are kept with the project', () => {
    const s = parsePm7State(JSON.parse(JSON.stringify(createLinked(0, 0))))
    expect(groupOf(s, 'ch 2')).toBe(0)
  })
})
const createLinked = (a: number, b: number) => edit(run(job('linkch'), 'job-pick|ch 1', 'job-pick|ch 2', 'job-link|', 'job-clear|'), (d) => { d.channels[0].fader = a; d.channels[1].fader = b })

describe('CH JOB', () => {
  it('copies the mix of a channel, not its name or gain', () => {
    const s = edit(job('copy'), (d) => { Object.assign(d.channels[0], { fader: -5, gain: 30, name: 'KICK' }) })
    const t = run(s, 'job-pick|ch 1', 'job-pick|ch 5', 'job-pick|ch 6', 'job-go|')
    expect([4, 5, 6].map((i) => [t.channels[i].fader, t.channels[i].gain, t.channels[i].name])).toEqual([[-5, 0, 'ch 5'], [-5, 0, 'ch 6'], [-138, 0, 'ch 7']].map(([f, , n]) => [f, createPm7State().channels[0].gain, n]))
  })
  it('moves channels as the manual shows, patch and all', () => {
    let s = edit(job('move'), (d) => { d.patch.inputs[1] = 'OMNI 1' })
    s = run(s, 'job-pick|ch 2', 'job-pick|ch 6', 'job-pick|ch 9', 'job-step|to', 'job-pick|ch 7', 'job-go|')
    expect(s.ui.over).toMatch(/^CH MOVE\|Applying/)
    s = run(s, 'over-ok|')
    expect(s.channels.slice(0, 10).map((c) => Number(c.name.slice(2)))).toEqual([1, 3, 4, 5, 7, 2, 6, 9, 8, 10])
    expect(s.patch.inputs[5]).toBe('OMNI 1')
    s = run(job('move'), 'job-pick|ch 4', 'job-pick|ch 7', 'job-pick|ch 9', 'job-step|to', 'job-pick|ch 2', 'job-go|', 'over-ok|')
    expect(s.channels.slice(0, 10).map((c) => Number(c.name.slice(2)))).toEqual([1, 4, 7, 9, 2, 3, 5, 6, 8, 10])
  })
  it('sets the default, after asking', () => {
    let s = edit(job('default'), (d) => { Object.assign(d.channels[0], { fader: -5, name: 'KICK' }); d.mixes[0].on = false })
    s = run(s, 'job-pick|ch 1', 'job-pick|mix 1', 'job-go|', 'over-ok|')
    expect([s.channels[0].fader, s.channels[0].name, s.mixes[0].on]).toEqual([-138, 'KICK', true])
  })
})
