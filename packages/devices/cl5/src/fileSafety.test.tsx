// @vitest-environment jsdom
// Güvenlik taraması (13 Aralık 2026): sayıları bozulmuş ya da listelerine null konmuş bir CL5 dosyası
// konsolu çökertiyordu; kayıt projeye yazıldığı için proje bir daha açılmıyordu. Artık aralık dışı
// değer fabrika değerine döner, nesne listelerinde null dosyayı reddeder: konsol her durumda çizilir.

import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { CL5View, factoryState, importState } from './device'
import { processing, useStore } from './ui/store'
import { mixArgs } from './ui/audioBridge'
import { useFrontPanel } from './ui/frontPanelStore'

afterEach(cleanup)

function mutate(v: unknown, f: (n: number) => unknown): unknown {
  if (typeof v === 'number') return f(v)
  if (Array.isArray(v)) return v.map((x) => mutate(x, f))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mutate(x, f)]))
  return v
}

const base = factoryState() as { console: unknown }

describe('a damaged CL5 file never takes the console down', () => {
  for (const x of [-99999, 99999, -1, 0.5, 1e300, '__-Infinity__', '__Infinity__', null]) {
    it(`every number ${x}`, () => {
      importState({ ...base, console: mutate(base.console, () => x) })
      expect(() => processing(useStore.getState())).not.toThrow()
      expect(() => mixArgs(useStore.getState().console, useFrontPanel.getState().panel, 'phones', [])).not.toThrow()
      expect(() => render(<CL5View />)).not.toThrow()
    })
  }

  it('null items in lists of objects: the file is refused, the factory console opens', () => {
    const bad = structuredClone(base) as { console: { users: { admin: { keys: unknown[][] } } } }
    bad.console.users.admin.keys[0][3] = null
    expect(importState(bad)).toBe(false)
    expect(() => render(<CL5View />)).not.toThrow()
  })
})
