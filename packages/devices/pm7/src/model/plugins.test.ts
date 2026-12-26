import { describe, expect, it } from 'vitest'
import { EFFECT_TYPES, formatParam, turnParam } from '@audiovibe/cl5/model/effect'
import { effectOf, PLUGINS, plugDefaults, plugParams, plugType, PREMIUM_OF, PLUG_TABS } from './plugins'

describe('the plug-ins of the PM7 (OM p.41-43)', () => {
  it('has 48 that run on the CSD-R7 and shows the two TC reverbs that do not', () => {
    expect(PLUGINS.filter((p) => !p.off)).toHaveLength(48)
    expect(PLUGINS.filter((p) => p.off).map((p) => p.name)).toEqual(['VSS4HD', 'NonLin2'])
    for (const t of PLUG_TABS) expect(PLUGINS.some((p) => p.tab === t)).toBe(true)
  })
  it('sizes and versions are those of the list', () => {
    expect(['REV-X', 'Reverb', 'Early Ref.', 'H3000 Live', 'RupertEQ810', 'Opt-2A', 'Max100'].map((n) => plugType(n)!.size)).toEqual([6, 5, 7, 12, 3, 4, 1])
    expect(PLUGINS.filter((p) => p.versions)).toHaveLength(15)
  })
  it('every starting value is one its knob can reach', () => {
    for (const t of PLUGINS) for (const version of t.versions ? ['STEREO', 'DUAL'] : ['']) for (const p of plugParams(t, version)) {
      if (p.spec.kind === 'list') expect(p.spec.values, `${t.name} ${p.name}`).toContain(p.def)
      else if (typeof p.def === 'number') {
        expect(p.def, `${t.name} ${p.name}`).toBeGreaterThanOrEqual(Math.min(p.spec.from, p.spec.to))
        expect(p.def, `${t.name} ${p.name}`).toBeLessThanOrEqual(Math.max(p.spec.from, p.spec.to))
      } else expect([...p.spec.pre, ...p.spec.post], `${t.name} ${p.name}`).toContain(p.def)
      expect(formatParam(p.spec, p.def)).not.toBe('')
      expect(turnParam(p.spec, turnParam(p.spec, p.def, 400, false), -400, false)).toBeDefined()
    }
  })
  it('those the CL5 plays name one of its effects or premium processors', () => {
    const known = new Set(EFFECT_TYPES.map((t) => t.type))
    for (const t of PLUGINS) {
      if (t.dsp === 'fx') expect(known.has(effectOf(t, plugDefaults(t, 'DUAL'), 'DUAL')), t.name).toBe(true)
      if (t.dsp === 'premium') expect(PREMIUM_OF[t.name], t.name).toBeDefined()
    }
  })
})
