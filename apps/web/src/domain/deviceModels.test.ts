import { describe, expect, it } from 'vitest'
import { CATALOG } from './catalog'
import { deviceModel } from './deviceModels'

describe('device models', () => {
  it('every stage box of the catalog has a model with the same canvas', () => {
    for (const t of CATALOG.filter((c) => c.category === 'stagebox')) {
      const m = deviceModel(t.type)
      expect(m?.type, t.type).toBe(t.type)
      expect(t.view).toEqual(m!.canvas.front)
      expect(t.rear).toEqual(m!.canvas.rear)
    }
  })

  it('names every catalog jack of a modelled device', () => {
    for (const t of CATALOG) {
      const m = deviceModel(t.type)
      if (m) for (const j of t.jacks) expect(m.jackName(j.id), `${t.type} ${j.id}`).not.toBe(j.id)
    }
  })

  it('an unknown type has no model', () => {
    expect(deviceModel('ghost')).toBeUndefined()
    expect(deviceModel('iem')).toBeUndefined()
  })
})
