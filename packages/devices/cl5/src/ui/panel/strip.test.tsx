// @vitest-environment jsdom
// Name display: highlighted while the channel is muted by a group or its send is off (RM p197); brightness (RM p224).
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { ChannelStrip } from './ChannelStrip'
import { brightnessVars } from './brightness'
import { useStore } from '../store'
import { setDcaOn, setMuteMaster } from '../../model/groups'
import { createSystemSetup } from '../../model/systemSetup'

const s = () => useStore.getState()
const display = (t = 'CH1') => render(<ChannelStrip target={t} knob={null} x={100} />).container.querySelector('.name-display')!
afterEach(cleanup)

describe('name display highlight (RM p197)', () => {
  it('plain by default', () => expect(display().className).not.toContain('nd-inverse'))
  it('a DCA of the channel is off', () => {
    s().editConsole((c) => { c.channels.CH1.dca[0] = true; setDcaOn(c, 0, false) })
    expect(display().className).toContain('nd-inverse')
    s().editConsole((c) => { setDcaOn(c, 0, true); c.channels.CH1.dca[0] = false })
  })
  it('a mute group master is on, until the channel is temporarily unmuted', () => {
    s().editConsole((c) => { c.channels.CH1.mute[2] = true; setMuteMaster(c, 2, true) })
    expect(display().className).toContain('nd-inverse')
    cleanup()
    s().toggleStripOn('CH1')
    expect(display().className).not.toContain('nd-inverse')
    s().editConsole((c) => { setMuteMaster(c, 2, false); c.channels.CH1.mute[2] = false })
  })
  it('the MONITOR strip draws', () => expect(display('MONITOR').textContent).toContain('MONITOR'))
})

describe('brightness (RM p224)', () => {
  const [b] = createSystemSetup().brightness
  it('the factory setting changes nothing', () => expect(brightnessVars(b)).toEqual({}))
  it('each knob has its own part of the panel', () => {
    expect(Object.keys(brightnessVars({ ...b, screen: 1 }))).toEqual(['--b-screen'])
    expect(Object.keys(brightnessVars({ ...b, panel: 1 }))).toEqual(['--b-panel'])
    expect(Object.keys(brightnessVars({ ...b, name: 10 }))).toEqual(['--b-name'])
    expect(Object.keys(brightnessVars({ ...b, contrastName: 1 }))).toEqual(['--b-name'])
    expect(Object.keys(brightnessVars({ ...b, chColor: 3 }))).toEqual(['--b-color'])
    expect(brightnessVars({ ...b, lamp: 1 })).toEqual({})
  })
  it('a lower number is darker', () => {
    const n = (v: number) => Number(/brightness\(([\d.]+)\)/.exec(brightnessVars({ ...b, screen: v })['--b-screen'])![1])
    expect(n(1)).toBeLessThan(n(4))
    expect(n(4)).toBeLessThan(1)
    expect(n(10)).toBeGreaterThan(1)
  })
})
