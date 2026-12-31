import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { portGains, listenJacks } from '../audio/params'
import { logLine, logName, logPage, logText, outputTrims, shownLog } from './maint'
import { param } from './params'
import { pressButton } from './panel'
import { createPm7State, type Pm7State } from './state'

const run = (s: Pm7State, ...btns: string[]) => produce(s, (d) => { for (const b of btns) pressButton(d, b) })
const page = (p: string) => run(createPm7State(), 'open|c|setup', `page|setup/${p}`)

describe('MAINTENANCE (OM p.387-394)', () => {
  it('PORT TRIM: an OMNI IN trim moves its head amp by 0.1 dB steps; an OMNI OUT trim scales its jack', () => {
    let s = produce(page('trim'), (d) => { d.patch.inputs[0] = 'OMNI 1' })
    s = produce(s, (d) => { param(d, '', 'tr-0')!.set(1.26) })
    expect(s.setup.trim['in:OMNI 1']).toBe(1.3)
    const base = portGains('pm7-1', createPm7State(), [])['pm7-1:IN1'] ?? 0
    const g = portGains('pm7-1', produce(s, (d) => { d.channels[0].gain = base }), [])['pm7-1:IN1']
    expect(g).toBeCloseTo(base + 1.3)
    s = run(s, 'trim-card|CS1:OMNIOUT')
    s = produce(s, (d) => { param(d, '', 'tr-2')!.set(-1.204) })
    expect(outputTrims(s)).toEqual({ 2: -1.2 })
    expect(listenJacks([], [], outputTrims(s)).OMNIOUT3?.[2] ?? Object.values(listenJacks([], [], outputTrims(s)))[2][2]).toBeCloseTo(0.871, 2)
  })
  it('FADER CALIB: POSITIONING goes −∞, −20, 0, +10 with NEXT, then FINISH; the tabs wait while it runs', () => {
    let s = run(page('fcal'), 'cal-tab|1', 'cal-go|')
    expect(s.ui.setup.cal).toEqual([1, 1, -1])
    s = run(s, 'cal-tab|0', 'cal-next|', 'cal-next|', 'cal-next|')
    expect(s.ui.setup.cal).toEqual([1, 4, -1])
    s = run(s, 'cal-next|', 'cal-finish|')
    expect(s.ui.setup.cal).toEqual([1, -1, -1])
    expect(s.log.map((x) => x.text)).toContain('Fader calibration finished')
  })
  it('SYSTEM LOG: eighteen rows, the newest at the bottom; the knob scrolls back', () => {
    let s = produce(page('log'), (d) => { for (let i = 1; i <= 30; i++) logLine(d, 'INFO', String(i), i) })
    expect([logPage(s).length, logPage(s).at(-1)!.text]).toEqual([18, '30'])
    s = produce(s, (d) => { param(d, '', 'logtop')!.set(0) })
    expect(logPage(s).map((x) => x.text)[0]).toBe('1')
    expect(logPage(s)).toHaveLength(18)
  })
  it('SYSTEM LOG: message types show or hide; INITIALIZE with SYSTEM LOG clears it', () => {
    let s = produce(page('log'), (d) => { logLine(d, 'INFO', 'a', 1); logLine(d, 'CAUTION', 'b', 2) })
    expect(shownLog(s).map((x) => x.text)).toEqual(['a', 'b'])
    s = run(s, 'log-type|INFO')
    expect(shownLog(s).map((x) => x.text)).toEqual(['b'])
    expect(logText(s)).toContain('CSD-R7\t1\tCAUTION\tb')
    expect(logName(new Date(2016, 1, 10, 8, 20, 55).getTime())).toBe('rivage_systemlog_20160210082055_user.txt')
    s = run(s, 'page|setup/init', 'init|1', 'init|2', 'init|3', 'init-go|', 'over-ok|')
    expect(s.log).toHaveLength(0)
  })
})
