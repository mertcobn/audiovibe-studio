import { expect, it } from 'vitest'
import { REAR_PORTS } from '../model/jacks'
import { jackLevels } from './jackLevels'

const rear = (over: Record<string, number> = {}) => REAR_PORTS.map((p) => over[p] ?? -Infinity)

it('a Rio jack has the level of the console that drives it, the rear jacks of the other consoles carry their name', () => {
  const j = jackLevels([
    { rio: { 'Y1.OUT1': -20, 'Y1.OUT2': -Infinity }, rear: rear({ OMNIOUT1: -10 }) },
    { id: 'cl5-2', rio: { 'Y1.OUT1': -Infinity, 'Y1.OUT2': -30 }, rear: rear({ OMNIOUT1: -40 }) },
  ])
  expect(j).toMatchObject({ 'Y1.OUT1': -20, 'Y1.OUT2': -30, OMNIOUT1: -10, 'cl5-2:OMNIOUT1': -40 })
})

it('DIGITAL OUT is one jack with two channels: the louder one', () => {
  expect(jackLevels([{ rio: {}, rear: rear({ DIGOUTR: -12 }) }]).DIGOUT).toBe(-12)
})
