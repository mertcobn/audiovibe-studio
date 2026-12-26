import { describe, expect, it } from 'vitest'
import { stripFader, stripName, stripOn, useStore } from './store'
import { stripLabel } from './labels'

const s = () => useStore.getState()

describe('MONITOR fader (RM p106)', () => {
  it('the fader moves MONITOR FADER LEVEL and [ON] switches the monitor output', () => {
    s().setStripFader('MONITOR', 500)
    expect(s().console.monitor.monitor.fader).toBe(500)
    expect(stripFader(s().console, 'MONITOR')).toBe(500)
    expect(stripOn(s().console, 'MONITOR')).toBe(true)
    s().toggleStripOn('MONITOR')
    expect(s().console.monitor.monitor.output).toBe(false)
    s().toggleStripOn('MONITOR')
  })
  it('has a name; [CUE] and [SEL] leave everything as it is', () => {
    expect(stripName(s().console, 'MONITOR')).toBe('MONITOR')
    expect(stripLabel('MONITOR')).toBe('MONITOR')
    const { console: c, surface } = s()
    s().toggleStripCue('MONITOR')
    s().sel('MONITOR')
    expect(s().console).toBe(c)
    expect(s().surface.selected).toBe(surface.selected)
  })
  it('works in SENDS ON FADER too', () => {
    s().editSurface((x) => void (x.sof.active = true))
    s().setStripFader('MONITOR', 400)
    expect(s().console.monitor.monitor.fader).toBe(400)
    s().editSurface((x) => void (x.sof.active = false))
  })
})
