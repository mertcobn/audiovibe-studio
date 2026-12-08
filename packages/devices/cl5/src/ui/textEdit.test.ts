import { describe, expect, it } from 'vitest'
import { applyKey, type TextEdit } from './textEdit'

const at = (text: string, cursor = text.length): TextEdit => ({ text, cursor, sel: null })

describe('keyboard window editing (OM p21-22)', () => {
  it('types at the cursor and respects the length limit', () => {
    expect(applyKey(at('ch '), '1', 8).text).toBe('ch 1')
    expect(applyKey(at('12345678'), 'x', 8).text).toBe('12345678')
  })
  it('BS deletes left, DEL deletes right, CLEAR empties', () => {
    expect(applyKey(at('abc'), 'BS', 8).text).toBe('ab')
    expect(applyKey(at('abc', 0), 'DEL', 8).text).toBe('bc')
    expect(applyKey(at('abc'), 'CLEAR', 8)).toEqual({ text: '', cursor: 0, sel: null })
  })
  it('INS inserts a space at the cursor', () => {
    expect(applyKey(at('ab', 1), 'INS', 8).text).toBe('a b')
  })
  it('a typed character replaces the selected range', () => {
    expect(applyKey({ text: 'Vocal', cursor: 0, sel: [0, 3] }, 'X', 8).text).toBe('Xal')
  })
  it('CUT then PASTE moves text', () => {
    const cut = applyKey({ text: 'abcd', cursor: 0, sel: [1, 3] }, 'CUT', 8)
    expect(cut.text).toBe('ad')
    expect(applyKey({ ...cut, cursor: 2 }, 'PASTE', 8).text).toBe('adbc')
  })
})
