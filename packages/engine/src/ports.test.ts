import { describe, expect, it } from 'vitest'
import { OwnedValues } from './ports'

describe('owned port gains', () => {
  it("keeps the CL5's ports when an X32 sets its own, and drops an owner's on empty", () => {
    const g = new OwnedValues()
    g.set('default', { 'Y1.1': 30 })
    expect(g.set('x32', { 'x32-1:IN1': 20 })).toEqual({ 'Y1.1': 30, 'x32-1:IN1': 20 })
    expect(g.set('default', { 'Y1.1': 10 })).toEqual({ 'Y1.1': 10, 'x32-1:IN1': 20 })
    expect(g.set('x32', {})).toEqual({ 'Y1.1': 10 })
  })
})
