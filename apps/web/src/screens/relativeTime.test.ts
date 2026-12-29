import { relativeTime } from './useWorkspace'

const now = new Date('2026-12-29T12:00:00Z').getTime()
const ago = (s: number) => new Date(now - s * 1000).toISOString()

it('relative time: minutes, hours, days, then the date after a week', () => {
  expect(relativeTime(ago(10), now)).toBe('az önce')
  expect(relativeTime(ago(3 * 3600), now)).toBe('3 saat önce')
  expect(relativeTime(ago(2 * 86400), now)).toBe('2 gün önce')
  expect(relativeTime('2026-12-12T12:00:00Z', now)).toBe('12 Ara')
  expect(relativeTime('2025-12-12T12:00:00Z', now)).toBe('12 Ara 2025')
})
