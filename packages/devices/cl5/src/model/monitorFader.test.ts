// MONITOR fader (RM p104, p106): which faders carry it, and the FADER ASSIGN indicator.
import { describe, expect, it } from 'vitest'
import { centralogicBanks, isMonitor, stripChannels } from './banks'
import { monitorFaderAssign } from './monitorFader'
import { createUserSettings } from './userSetup'
import { createInitialSurface, pressSel } from './surface'

const user = (master: [string, string], custom: [string, number][] = []) => {
  const u = createUserSettings()
  u.master = master
  for (const [bank, i] of custom) u.custom[bank][i] = 'MONITOR'
  return u
}

describe('FADER ASSIGN indicator', () => {
  it.each([
    ['----', user(['ST', 'MONO'])],
    ['MASTER A', user(['MONITOR', 'MONO'])],
    ['MASTER A+', user(['MONITOR', 'MONITOR'])],
    ['MASTER A+', user(['MONITOR', 'MONO'], [['A1', 0]])],
    ['MASTER B', user(['ST', 'MONITOR'])],
    ['MASTER B+', user(['ST', 'MONITOR'], [['C2', 3]])],
    ['CUSTOM', user(['ST', 'MONO'], [['B1', 7]])],
    ['CUSTOMs', user(['ST', 'MONO'], [['A1', 0], ['A1', 1]])],
  ])('%s', (text, u) => expect(monitorFaderAssign(u)).toBe(text))
})

describe('MONITOR strip', () => {
  it('stands third on the Centralogic STEREO bank (RM p106)', () => {
    expect(centralogicBanks('output').find((b) => b.label === 'STEREO')!.strips.slice(0, 4)).toEqual(['ST', 'MONO', 'MONITOR', ''])
  })
  it('is no channel: [SEL] keeps the selected one', () => {
    expect(isMonitor('MONITOR')).toBe(true)
    expect(stripChannels('MONITOR')).toEqual([])
    const s = createInitialSurface()
    const was = s.selected
    pressSel(s, 'MONITOR')
    expect(s.selected).toBe(was)
  })
})
