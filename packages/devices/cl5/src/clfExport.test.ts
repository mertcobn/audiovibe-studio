import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { clfToState, factoryState, isClf, stateToClf } from './device'

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./model/clf-fixtures/${name}`, import.meta.url)))

it('panel export: a saved state becomes a .CLF, and the .CLF opens again as a saved state', async () => {
  const blank = fixture('01-bos.CLF')
  vi.stubGlobal('fetch', vi.fn(async () => new Response(blank.slice())))
  const state = factoryState('plain')
  const clf = await stateToClf(state)
  expect(clf && isClf(clf)).toBe(true)
  const back = clfToState(clf!, 'plain') as { app: string }
  expect(back.app).toBe((state as { app: string }).app)
  expect(clfToState(new Uint8Array([1, 2, 3]))).toBeNull()
  expect(await stateToClf({ nope: true })).toBeNull()
  vi.unstubAllGlobals()
})

it('a .CLF from CL Editor opens as a saved state', () => {
  const state = clfToState(fixture('10-ch2.CLF'), 'plain') as { console: unknown } | null
  expect(state?.console).toBeTruthy()
})
