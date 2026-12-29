import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Workspace } from '../domain/workspace'
import { mixerDownloads, readMixerBytes, readMixerText } from './mixerFiles'

const ws = (type: string, deviceState: Record<string, unknown> = {}): Workspace =>
  ({ id: 'w1', kind: 'project', name: 'Test', notes: '', devices: [{ id: `${type}-1`, type, label: 'FOH: Ana' }], cables: [], sources: ['builtin'], deviceState, createdAt: '', updatedAt: '' }) as unknown as Workspace

describe('mixer file of every mixer', () => {
  it.each(['cl5', 'dm7', 'pm7', 'x32'])('%s: a JSON file named after the mixer, with the shared header, that opens again', async (type) => {
    const w = ws(type)
    const files = await mixerDownloads(w, w.devices[0])
    expect(files[0].name).toBe('FOH  Ana.json')
    const data = JSON.parse((files[0].text as string))
    expect(data).toMatchObject({ app: `audiovibe.${type}`, version: 1, saved: expect.any(String) })
    const back = await readMixerText((files[0].text as string))
    expect(back?.type).toBe(type)
    expect(back?.state).toBeTruthy()
  })

  it('X32: its scene file (.scn) comes beside the JSON', async () => {
    const w = ws('x32')
    const files = await mixerDownloads(w, w.devices[0])
    expect(files.map((f) => f.name)).toEqual(['FOH  Ana.json', 'FOH  Ana.scn'])
    expect((await readMixerText((files[1].text as string)))?.type).toBe('x32')
  })

  it('the project record goes into the file and comes back', async () => {
    const { createDm7State } = await import('@audiovibe/dm7')
    const s = createDm7State()
    s.channels[0].fader = -15
    const w = ws('dm7', { 'dm7-1': { ...s, startup: 'plain' } })
    const [file] = await mixerDownloads(w, w.devices[0])
    expect(JSON.parse((file.text as string)).state).toMatchObject({ startup: 'plain' })
    const back = (await readMixerText((file.text as string)))?.state as { channels: { fader: number }[]; startup?: string }
    expect(back.channels[0].fader).toBe(-15)
    expect(back.startup).toBe('plain')
  })

  it('a CL5 record under the old name comes out under the new one', async () => {
    const cl5 = await import('@audiovibe/cl5')
    const old = { ...(cl5.factoryState() as object), app: 'cl5-demo-learning' }
    const w = ws('cl5', { 'cl5-1': old })
    const [file] = await mixerDownloads(w, w.devices[0])
    expect(JSON.parse((file.text as string)).app).toBe('audiovibe.cl5')
  })

  it('refuses what is not a mixer file', async () => {
    expect(await readMixerText('{')).toBeNull()
    expect(await readMixerText('{"app":"audiovibe-workspace","version":1}')).toBeNull()
    expect(await readMixerText('{"app":"audiovibe.dm7","version":1,"state":{"version":99}}')).toBeNull()
    expect(await readMixerText('{"app":"audiovibe.pm7","version":2,"state":{"version":1}}')).toBeNull()
    expect(await readMixerText('{"app":"audiovibe.rio","version":1,"state":{"version":1}}')).toBeNull()
  })
})

describe('CL5 .CLF from the project page', () => {
  const blank = new Uint8Array(readFileSync(resolve(__dirname, '../../../../packages/devices/cl5/src/model/clf-fixtures/01-bos.CLF')))
  it('without the template the JSON still comes (the first try fails, the next one fetches again)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })))
    const w = ws('cl5')
    const files = await mixerDownloads(w, w.devices[0])
    vi.unstubAllGlobals()
    expect(files.map((f) => f.name)).toEqual(['FOH  Ana.json'])
  })
  it('Dışa aktar gives the .CLF beside the JSON, and the .CLF opens as a CL5', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(blank.slice())))
    const w = ws('cl5')
    const files = await mixerDownloads(w, w.devices[0])
    vi.unstubAllGlobals()
    expect(files.map((f) => f.name)).toEqual(['FOH  Ana.json', 'FOH  Ana.CLF'])
    const back = await readMixerBytes(files[1].text as Uint8Array)
    expect(back?.type).toBe('cl5')
    expect(back?.state).toBeTruthy()
  })
})
