// @vitest-environment jsdom
// SELECTED CHANNEL VIEW: FADER and DCA/MUTE fields (RM p11); SCENE field in PREVIEW (OM p20).
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { SelectedChannelView } from './SelectedChannelView'
import { FunctionAccessArea } from './FunctionAccessArea'
import { useStore } from '../store'
import { setMuteMaster } from '../../model/groups'
import { touchAndTurn } from './multifunction'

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
