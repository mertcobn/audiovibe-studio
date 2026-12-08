import { setupStatus } from '../domain/status'
import { sampleWorkspaces } from './sample'

it('sample concert is wired as written and shows a mix of LEDs', () => {
  let n = 0
  const [concert, , festival] = sampleWorkspaces(new Date('2026-12-08T12:00:00.000Z'), () => `s${++n}`)
  expect(concert.cables).toHaveLength(26 + 7)
  expect(concert.devices.find((d) => d.id === 'iem-1')?.label).toBe('Vokal IEM')
  const s = setupStatus(concert)
  expect(s.lines).toContainEqual({ led: 'ok', text: 'Vokal IEM bağlı', deviceId: 'iem-1' })
  expect(s.lines).toContainEqual({ led: 'warn', text: 'Wedge 2: kablo yok', deviceId: 'wedge-2' })
  expect(festival.devices).toHaveLength(5)
})
