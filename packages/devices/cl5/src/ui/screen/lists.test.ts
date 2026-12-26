import { describe, expect, it } from 'vitest'
import { useStore } from '../store'
import { listDriven, pressMultifunction } from './multifunction'
import { moveLibSel } from './popups/libraryActions'
import { libOrder, premiumLib, createLibraries, type LibKind } from '../../model/library'
import { PREMIUM_TYPES } from '../../model/rack'
import { shownTimeStamp } from '../../model/scene'
import { SOURCE_CATEGORIES } from '../../model/patch'
import { serializeConsole, parseConsole } from '../../model/saveLoad'
import { createLibUi } from '../../model/surface'
import { createFrontPanel } from '../../model/frontPanel'

const s = () => useStore.getState()

describe('lists', () => {
  it('a Centralogic knob on a list moves one row per wheel notch: it knows it drives a list', () => {
    s().closePopup()
    s().editSurface((x) => void (x.screen = 'OVERVIEW'))
    expect(listDriven()).toBe(false)
    s().editSurface((x) => void (x.screen = 'SCENE'))
    expect(listDriven()).toBe(true)
    s().editSurface((x) => void (x.screen = 'OVERVIEW'))
    s().openPopup({ kind: 'CH_LIBRARY', lib: createLibUi(0) })
    expect(listDriven()).toBe(true)
    s().closePopup()
  })
  it('LIST ORDER REVERSE turns the libraries round too (RM p196)', () => {
    expect(libOrder('geq', false).slice(0, 2)).toEqual([0, 1])
    expect(libOrder('geq', true).slice(0, 2)).toEqual([199, 198])
    s().openPopup({ kind: 'CH_LIBRARY', lib: createLibUi(5) })
    const sel = () => (s().surface.popup as { lib: { sel: number } }).lib.sel
    moveLibSel(1)
    expect(sel()).toBe(6)
    s().editUsers((u) => void (u.admin.preference.listOrder = 'REVERSE'))
    moveLibSel(1)
    expect(sel()).toBe(5)
    s().editUsers((u) => void (u.admin.preference.listOrder = 'NORMAL'))
    s().closePopup()
  })
  it('a pressed multifunction knob moves the frame to the next list (OM p19)', () => {
    s().openPopup({ kind: 'USER_SETUP', assign: { what: 'key', index: 0, x: { fn: 'BRIGHTNESS', p1: 'BANK CHANGE', p2: '' }, col: 0 } } as never)
    const col = () => (s().surface.popup as { assign: { col: number } }).assign.col
    pressMultifunction(0)
    expect(col()).toBe(1)
    pressMultifunction(0)
    expect(col()).toBe(0)
    s().closePopup()
  })
})

describe('Premium Rack libraries (RM p153, p213)', () => {
  it('each processor type has its own library', () => {
    const kinds = PREMIUM_TYPES.map(premiumLib)
    expect(new Set(kinds).size).toBe(7)
    const libs = createLibraries()
    for (const k of kinds) expect(libs[k as LibKind][0].readOnly).toBe(true)
  })
  it('an older save: the items go to the library of their type', () => {
    const file = JSON.parse(serializeConsole(s().console, new Date(), createFrontPanel()))
    file.console.libraries.premium = {
      0: { title: 'Initial Data', readOnly: true, data: { type: null, params: {} } },
      4: { title: 'VOX', readOnly: false, data: { type: 'U76', params: { input: 3 } } },
    }
    const r = parseConsole(JSON.stringify(file))
    if (!r.ok) throw new Error(r.error)
    expect(r.console.libraries[premiumLib('U76')][4].title).toBe('VOX')
    expect('premium' in r.console.libraries).toBe(false)
  })
})

it('the scene list shows the time stamp in the DATE format (RM p225)', () => {
  expect(shownTimeStamp('08/01/2014 11:00:13', 'MM/DD/YYYY')).toEqual(['08/01/2014', '11:00:13'])
  expect(shownTimeStamp('08/01/2014 11:00:13', 'DD/MM/YYYY')).toEqual(['01/08/2014', '11:00:13'])
  expect(shownTimeStamp('08/01/2014 11:00:13', 'YYYY/MM/DD')).toEqual(['2014/08/01', '11:00:13'])
  expect(shownTimeStamp('', 'YYYY/MM/DD')).toEqual(['', ''])
})

it('OUTPUT PORT channel select offers the insert outs (RM p20)', () => {
  const cat = (l: string) => SOURCE_CATEGORIES.find((x) => x.label === l)!.ports
  expect(cat('INSERT OUT CH1-32')).toHaveLength(64)
  expect(cat('INSERT OUT CH33-64')).toContain('INS2:CH64')
  expect(cat('INSERT OUT CH65-72')).toHaveLength(16)
  expect(cat('INSERT OUT MIX/MATRIX')).toContain('INS1:MTRX8')
  expect(cat('INSERT OUT ST/MONO')).toEqual(['INS1:STL', 'INS1:STR', 'INS1:MONO', 'INS2:STL', 'INS2:STR', 'INS2:MONO'])
})
