import { describe, expect, it } from 'vitest'
import { safeNext } from './Login'

describe('safeNext', () => {
  it('site içi adresi bırakır', () => expect(safeNext('/panel/p/1?x=1')).toBe('/panel/p/1?x=1'))
  it.each(['//evil.com', '/\\evil.com', '/a\\b', '/ a', 'https://evil.com', null])('%s → /panel', (v) =>
    expect(safeNext(v)).toBe('/panel'))
})
