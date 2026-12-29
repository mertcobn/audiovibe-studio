import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { askedFile, csvFiles, decodeFile, encodeFile, encodeJson, importCsv, loadInto } from './files'
import { pressButton } from './panel'
import { createPm7State, newScene, type Pm7State } from './state'

const run = (s: Pm7State, ...btns: string[]) => produce(s, (d) => { for (const b of btns) pressButton(d, b) })
const open = () => run(createPm7State(), 'open|c|setup', 'page|setup/save')

describe('SAVE/LOAD and CSV (OM p.344-353)', () => {
  it('SAVE SELECT: a file name on the keyboard, SAVE asks the drive and lists the file; the same name again asks first', () => {
    let s = run(open(), 'sl-save|', 'sl-name|', 'type|CLEAR', 'type|S', 'type|H', 'type|O', 'type|W', 'type|ENTER', 'sl-write|')
    expect(askedFile(s.ui.file)).toBe('save|ALL|SHOW|')
    expect(s.usbFiles[0]).toMatchObject({ name: 'SHOW.PM7ALL', type: 'ALL' })
    expect(s.ui.sub).toBe('')
    const before = s.ui.file
    s = run(s, 'sl-save|', 'sl-write|')
    expect(s.ui.over).toContain('Overwrite SHOW.PM7ALL')
    s = run(s, 'over-ok|')
    expect(s.ui.file).not.toBe(before)
    expect(s.usbFiles).toHaveLength(1)
  })
  it('a .PM7ALL loads everything back but the screens, the network and the drive; a SCENE file only the scenes', () => {
    const saved = produce(createPm7State(), (d) => { d.channels[0].name = 'Kick'; d.scenes = [newScene(100, 'Intro')] })
    const all = decodeFile(encodeFile(saved, 'ALL', 'show'))!
    expect(all).toMatchObject({ type: 'ALL', comment: 'show' })
    const now = produce(createPm7State(), (d) => { d.online = [{ unit: 1, model: 'Rio3224-D3' }]; d.ui.popup = 'setup/save' })
    const loaded = produce(now, (d) => loadInto(d, all))
    expect(loaded.channels[0].name).toBe('Kick')
    expect(loaded.scenes.map((x) => x.title)).toEqual(['Intro'])
    expect(loaded.online).toEqual(now.online)
    expect(loaded.ui.popup).toBe('setup/save')
    const part = decodeFile(encodeFile(saved, 'SCENE', ''))!
    const scenesOnly = produce(createPm7State(), (d) => loadInto(d, part))
    expect(scenesOnly.scenes).toHaveLength(1)
    expect(scenesOnly.channels[0].name).toBe(createPm7State().channels[0].name)
  })
  it('a library tab saves and loads only its libraries (NAME/ASSIGN: the name libraries)', () => {
    const saved = produce(createPm7State(), (d) => { d.libs['name-ch'].push({ no: 5, title: 'Band', type: 'IN NAM', data: '{}' }); d.libs.eq.push({ no: 2, title: 'Vox', type: 'IN EQ', data: '{}' }) })
    const part = decodeFile(encodeFile(saved, 'NAME/ASSIGN', ''))!
    expect(part.type).toBe('NAME/ASSIGN')
    const back = produce(createPm7State(), (d) => loadInto(d, part))
    expect(back.libs['name-ch'].map((x) => x.title)).toEqual(['Band'])
    expect(back.libs.eq).toHaveLength(0)
  })
  it("opens audiovibe's JSON file too, and refuses what is not this site's", () => {
    const s = produce(createPm7State(), (d) => { d.channels[3].name = 'Snare' })
    expect(decodeFile(encodeJson(s))?.data.channels?.[3].name).toBe('Snare')
    expect(decodeFile('PK\u0003\u0004 binary')).toBeNull()
    expect(decodeFile(JSON.stringify({ app: 'audiovibe.dm7', version: 1, state: {} }))).toBeNull()
  })
  it('CSV: names and the input patch go out and come back', () => {
    const s = produce(createPm7State(), (d) => { d.channels[0].name = 'Kick, In'; d.channels[0].color = 'RED'; d.patch.inputs[1] = 'OMNI 3'; d.muteNames[2] = 'Band' })
    const files = Object.fromEntries(csvFiles(s))
    expect(Object.keys(files)).toEqual(['InName.csv', 'MixName.csv', 'MtxName.csv', 'StName.csv', 'MuteDCAName.csv', 'InPatch.csv'])
    const back = produce(createPm7State(), (d) => { for (const [n, text] of Object.entries(files)) expect(importCsv(d, n, text)).toBe(true) })
    expect(back.channels[0]).toMatchObject({ name: 'Kick, In', color: 'RED' })
    expect(back.patch.inputs[1]).toBe('OMNI 3')
    expect(back.muteNames[2]).toBe('Band')
    expect(produce(createPm7State(), (d) => { expect(importCsv(d, 'other.csv', 'a,b')).toBe(false) })).toBeTruthy()
  })
  it('DELETE asks, a READ ONLY file stays', () => {
    let s = run(open(), 'sl-save|', 'sl-name|', 'sl-write|')
    s = run(s, 'sl-lock|0', 'sl-delete|')
    expect(s.usbFiles).toHaveLength(1)
    s = run(s, 'sl-lock|0', 'sl-delete|', 'over-ok|')
    expect(s.usbFiles).toHaveLength(0)
  })
})
