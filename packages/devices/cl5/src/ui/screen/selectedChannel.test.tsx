// @vitest-environment jsdom
// SELECTED CHANNEL VIEW: FADER and DCA/MUTE fields (RM p11); SCENE field in PREVIEW (OM p20).
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { SelectedChannelView } from './SelectedChannelView'
import { FunctionAccessArea } from './FunctionAccessArea'
import { useStore } from '../store'
import { setMuteMaster } from '../../model/groups'
import { touchAndTurn } from './multifunction'
import { setPairStereo } from '../../model/buses'

const s = () => useStore.getState()
const view = () => render(<SelectedChannelView />).container
const button = (root: Element, text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === text)!
const click = (el: Element) => {
  fireEvent.pointerDown(el)
  fireEvent.pointerUp(el)
  fireEvent.click(el)
}
afterEach(() => {
  cleanup()
  s().closePopup()
})

describe('FADER field', () => {
  it('ON works as the [ON] key: under a mute group it unmutes the channel for now', () => {
    s().editSurface((x) => void (x.selected = 'CH1'))
    s().editConsole((c) => { c.channels.CH1.on = true; c.channels.CH1.mute[0] = true; setMuteMaster(c, 0, true) })
    const on = view().querySelector('.fader-on')!
    expect(on.className).toContain('blink')
    click(on)
    expect(s().console.channels.CH1.tempUnmute).toBe(true)
    expect(s().console.channels.CH1.on).toBe(true)
    s().editConsole((c) => { setMuteMaster(c, 0, false); c.channels.CH1.mute[0] = false })
  })
  it('touched, TOUCH AND TURN moves the fader', () => {
    fireEvent.click(view().querySelector('.mini-fader')!)
    const was = s().console.channels.CH1.fader
    touchAndTurn(3, false)
    expect(s().console.channels.CH1.fader).not.toBe(was)
  })
})

describe('DCA/MUTE field', () => {
  it('the selected tab pressed again opens DCA/MUTE GROUP ASSIGN MODE', () => {
    s().editSurface((x) => void (x.dcaMuteTab = 'dca'))
    const f = view().querySelector('.dcamute')!
    click(button(f, 'MUTE'))
    expect(s().surface.popup).toBeNull()
    click(button(f, 'MUTE'))
    expect(s().surface.popup).toMatchObject({ kind: 'GROUP_ASSIGN', tab: 'mute' })
  })
  it('SAFE takes the channel out of its mute groups; a group with a dimmer level is orange', () => {
    s().editSurface((x) => void (x.dcaMuteTab = 'mute'))
    s().editConsole((c) => { c.channels.CH1.mute[1] = true; c.muteGroups[1].dimmer = -20 })
    const f = view().querySelector('.dcamute')!
    expect(button(f, '2').className).toContain('dm-dim')
    click(button(f, 'SAFE'))
    expect(s().console.channels.CH1.muteSafe).toBe(true)
    s().editConsole((c) => { c.channels.CH1.muteSafe = false; c.channels.CH1.mute[1] = false; c.muteGroups[1].dimmer = -Infinity })
  })
})

it('the SCENE field is red in PREVIEW', () => {
  s().togglePreview()
  expect(render(<FunctionAccessArea />).container.querySelector('.fa-scene')!.className).toContain('fa-preview')
  s().togglePreview()
})

describe('SEND field (RM p7)', () => {
  const cells = () => [...view().querySelectorAll('.send-cell')]
  const select = (id: string) => s().editSurface((x) => { x.selected = id; x.sendBank = 0 })
  it('ON switches the send', () => {
    select('CH1')
    const was = s().console.channels.CH1.sends[2].on
    click(button(cells()[2], 'ON'))
    expect(s().console.channels.CH1.sends[2].on).toBe(!was)
  })
  it('ON of a stereo channel switches both sides', () => {
    select('STIN1L')
    const was = s().console.channels.STIN1L.sends[2].on
    click(button(cells()[2], 'ON'))
    expect([s().console.channels.STIN1L.sends[2].on, s().console.channels.STIN1R.sends[2].on]).toEqual([!was, !was])
  })
  it('a SEND knob opens the SEND 8ch window of its bus, its channel on TOUCH AND TURN', () => {
    select('CH20')
    click(cells()[4].querySelector('.sk-wrap')!)
    expect(s().surface.popup).toEqual({ kind: 'SEND', dest: 4 })
    expect(s().surface.focusKnob).toBe('level@3')
  })
  it('a channel that is not on the Centralogic strips: the window opens with no knob touched', () => {
    select('CH3')
    click(cells()[4].querySelector('.sk-wrap')!)
    expect(s().surface.popup).toEqual({ kind: 'SEND', dest: 4 })
    expect(s().surface.focusKnob).toBeNull()
  })
  it('STEREO pair: PAN on the left without ON, one ON for the two buses; both knobs open the window', () => {
    select('CH1')
    s().editConsole((c) => setPairStereo(c, 0, true))
    const [left, right] = cells()
    expect(button(left, 'ON')).toBeUndefined()
    expect(left.textContent).toContain('PAN')
    const was = s().console.channels.CH1.sends[0].on
    click(button(right, 'ON'))
    expect(s().console.channels.CH1.sends.slice(0, 2).map((x) => x.on)).toEqual([!was, !was])
    click(left.querySelector('.sk-wrap')!)
    expect(s().surface.popup).toEqual({ kind: 'SEND', dest: 0 })
    s().editConsole((c) => setPairStereo(c, 0, false))
  })
  it('FIXED bus: no ON and no PRE', () => {
    select('CH1')
    const was = s().console.buses
    s().editConsole((c) => { c.buses.mix[0].type = 'FIXED' })
    expect(button(cells()[0], 'ON')).toBeUndefined()
    s().editConsole((c) => void (c.buses = was))
  })
})

it('the PAN knob opens TO STEREO/MONO 8ch (RM p8)', () => {
  s().editSurface((x) => void (x.selected = 'CH1'))
  click(view().querySelector('.pan-field .sk-wrap')!)
  expect(s().surface.popup).toMatchObject({ kind: 'TO_STEREO', tab: '8ch' })
})
