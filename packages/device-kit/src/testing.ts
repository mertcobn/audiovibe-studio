// The tests every device model passes (spec §15 "Ortak testler"). Call from the device's own test file:
// deviceModelContract(model, catalogJackIds).

import { describe, expect, it } from 'vitest'
import type { DeviceModel, HeadAmpState } from './contract'

// oxlint-disable-next-line no-explicit-any
export function deviceModelContract(model: DeviceModel<any>, jackIds: string[]): void {
  describe(`${model.type} device contract`, () => {
    it('has a canvas', () => {
      expect(model.canvas.front.width).toBeGreaterThan(0)
      expect(model.canvas.front.height).toBeGreaterThan(0)
    })

    it('names every jack', () => {
      for (const id of jackIds) {
        const name = model.jackName(id)
        expect(name, id).toBeTruthy()
        expect(name, id).not.toBe(id)
      }
    })

    if (model.settings) {
      const { create, parse } = model.settings
      it('reads missing or broken saved data as factory settings', () => {
        for (const raw of [undefined, null, 'x', 42, [], {}, { version: 999 }]) expect(parse(raw)).toEqual(create())
      })

      it('keeps its settings through save and load', () => {
        const saved = JSON.parse(JSON.stringify(create()))
        expect(parse(saved)).toEqual(create())
      })
    }

    if (model.unitId) {
      const place = model.unitId
      it('keeps its UNIT ID and the rest of the saved data', () => {
        const raw = model.settings ? JSON.parse(JSON.stringify(model.settings.create())) : { other: 1 }
        const next = place.set(raw, 7)
        expect(place.get(next)).toBe(7)
        for (const key of Object.keys(raw)) expect(key in next, key).toBe(true)
        if (model.settings) expect(place.get(model.settings.parse(next))).toBe(7)
      })
    }

    if (model.headAmps) {
      it('has power and head amps in its settings', () => {
        expect(model.settings).toBeDefined()
        const s = model.settings!.create() as HeadAmpState
        expect(typeof s.power).toBe('boolean')
        expect(s.ha.length).toBeGreaterThan(0)
        for (const h of s.ha) {
          expect(typeof h.gain).toBe('number')
          expect(typeof h.phantom).toBe('boolean')
          expect(typeof h.hpf).toBe('boolean')
        }
      })
    }
  })
}
