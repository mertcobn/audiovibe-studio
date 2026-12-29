/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CLF_FIELD, CLF_SCENE_BLOCK, currentScene, fixSceneChecksum, itemData, readBlocks, replaceItems, sceneChecksumOk, setSceneStatus } from './clf'

const load = (n: string) => new Uint8Array(readFileSync(new URL(`./clf-fixtures/${n}`, import.meta.url)))
const u16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1]

describe('CL Editor .CLF file', () => {
  it('reads the 33 blocks of an ALL file', () => {
    const b = load('01-bos.CLF')
    const blocks = readBlocks(b)
    expect(blocks).toHaveLength(33)
    expect(blocks[0]).toMatchObject({ id: 0x51, offset: 0x140 })
  })

  it('finds the current memory and its checksum holds', () => {
    for (const n of ['01-bos.CLF', '14-ch3.CLF', '12-sahne.CLF']) {
      const b = load(n)
      expect(sceneChecksumOk(b, currentScene(b))).toBe(true)
    }
  })

  it('scene 1 is empty until stored; the stored scene is titled TEST', () => {
    expect(itemData(load('01-bos.CLF'), CLF_SCENE_BLOCK, 1)?.size).toBe(0)
    const b = load('12-sahne.CLF')
    const s1 = itemData(b, CLF_SCENE_BLOCK, 1)!
    expect(new TextDecoder().decode(b.subarray(s1.offset + CLF_FIELD.title, s1.offset + CLF_FIELD.title + 4))).toBe('TEST')
    expect(sceneChecksumOk(b, s1.offset)).toBe(true)
  })

  it('CH1 values of the sample files', () => {
    const b = load('14-ch3.CLF')
    const r = currentScene(b)
    expect(u16(b, r + CLF_FIELD.fader)).toBe(423) // CH1 -20 dB
    expect(u16(b, r + CLF_FIELD.fader + 2)).toBe(623) // CH2 -10 dB
    expect(b[r + CLF_FIELD.on] & 1).toBe(0) // CH1 OFF
    expect(b[r + CLF_FIELD.pan]).toBe(63) // R63
    expect(u16(b, r + CLF_FIELD.eqGain + 396)).toBe(60) // +6.0 dB
    expect(u16(b, r + CLF_FIELD.send + 24)).toBe(623) // -10 dB
    expect(new TextDecoder().decode(b.subarray(r + CLF_FIELD.nameA, r + CLF_FIELD.nameA + 8))).toBe('ABCDch 2')
    expect(b[r + CLF_FIELD.extHaGain]).toBe(36) // +30 dB, DANTE 1
    expect(b[r + CLF_FIELD.extPhantom]).toBe(1)
  })

  it('fixes the checksum after a change', () => {
    const b = load('01-bos.CLF')
    const r = currentScene(b)
    b[r + CLF_FIELD.pan] = 0xc1 // L63
    expect(sceneChecksumOk(b, r)).toBe(false)
    fixSceneChecksum(b, r)
    expect(sceneChecksumOk(b, r)).toBe(true)
  })

  it('a scene written into 10-ch2 gives the file CL Editor wrote when it stored scene 1 (12-sahne)', () => {
    const before = load('10-ch2.CLF')
    const after = load('12-sahne.CLF')
    const s1 = itemData(after, CLF_SCENE_BLOCK, 1)!
    const b = replaceItems(before, CLF_SCENE_BLOCK, new Map([[1, after.slice(s1.offset, s1.offset + s1.size)]]))
    setSceneStatus(b, 1, 1)
    expect(b.length).toBe(after.length)
    const cur = currentScene(after)
    const differ = [...b.keys()].filter((i) => b[i] !== after[i])
    // only the current memory's store stamp (record 108-113) and its checksum differ
    expect(differ.every((i) => (i >= cur + 108 && i < cur + 114) || (i >= cur + 39468 && i < cur + 39472))).toBe(true)
  })
})
