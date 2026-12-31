import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { csvFiles, importCsv, portWord, readPort } from './csv'
import { askedFile, canLoad, decodeFile, encodeFile, encodeJson, loadInto, loadPicked, loadTabs, openLoad, overwritten, picked, sortedFiles, targets } from './files'
import { param } from './params'
import { pressButton } from './panel'
import { createPm7State, newScene, type Pm7State } from './state'

const run = (s: Pm7State, ...btns: string[]) => produce(s, (d) => { for (const b of btns) pressButton(d, b) })
const open = () => run(createPm7State(), 'open|c|setup', 'page|setup/save')

describe('SAVE/LOAD and CSV (OM p.344-353)', () => {
  it('SAVE SELECT: a file name on the keyboard, SAVE asks the drive and lists the file; the same name again asks first', () => {
    let s = run(open(), 'sl-save|', 'sl-go|', 'type|CLEAR', 'type|S', 'type|H', 'type|O', 'type|W', 'type|TAB', 'type|x', 'sl-write|')
    expect(askedFile(s.ui.file)).toBe('save|ALL|SHOW|x')
    expect(s.usbFiles[0]).toMatchObject({ name: 'SHOW.PM7ALL', type: 'ALL', comment: 'x' })
    expect(s.ui.sub).toBe('')
    const before = s.ui.file
    s = run(s, 'sl-save|', 'sl-go|', 'sl-write|')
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
  })
  const pick = (from: Pm7State, type: string, to = open()) => { const file = decodeFile(encodeFile(from, type, ''))!; return { file, s: produce(to, (d) => openLoad(d, 'A.PM7PART', file)) } }
  it('LOAD SELECT: a scene file shows its scenes; MULTI SELECT takes some, to the numbers chosen', () => {
    const saved = produce(createPm7State(), (d) => { d.channels[0].name = 'Kick'; d.scenes = [newScene(100, 'Intro'), newScene(200, 'Verse'), newScene(300, 'End')] })
    const { file, s } = pick(saved, 'SCENE', produce(open(), (d) => { d.scenes = [newScene(200, 'Old'), newScene(900, 'Mine')] }))
    expect(loadTabs(s)).toEqual(['SCENE'])
    expect(picked(s)).toEqual([{ from: 100, to: 100 }])
    expect(targets(s).map((x) => x.no)).toEqual([100, 200, 900])
    const all = run(s, 'll-all|')
    expect([picked(all).length, overwritten(all)]).toEqual([3, 1])
    let two = run(s, 'll-check|1', 'll-check|2', 'll-by|direct')
    two = produce(two, (d) => { param(d, '', 'fl-to')!.set(500) })
    expect(picked(two)).toEqual([{ from: 200, to: 500 }, { from: 300, to: 600 }])
    two = run(two, 'll-load|')
    expect(two.ui.over).toContain('Load A.PM7PART?')
    two = run(two, 'over-ok|')
    expect(askedFile(two.ui.file)).toBe('apply')
    const done = produce(two, (d) => loadPicked(d, file))
    expect(done.scenes.map((x) => [x.num, x.title])).toEqual([[200, 'Old'], [500, 'Verse'], [600, 'End'], [900, 'Mine']])
    expect(done.channels[0].name).toBe(createPm7State().channels[0].name)
  })
  it('each data button is a file type of its own: IN EQ holds the EQ presets of inputs, P REVX those of one plug-in', () => {
    const saved = produce(createPm7State(), (d) => {
      d.libs.eq.push({ no: 2, title: 'Vox', type: 'INPUT', data: '{}' }, { no: 3, title: 'PA', type: 'OUTPUT', data: '{}' })
      d.libs.plug.push({ no: 1, title: 'Big', type: 'REV-X', data: '{}' }, { no: 2, title: 'Warm', type: 'U76', data: '{}' })
    })
    let s = pick(saved, 'IN EQ').s
    expect([s.ui.fs.tab, s.ui.fs.data, s.ui.fs.load?.has]).toEqual(['INPUT/OUTPUT', 'IN EQ', { 'IN EQ': [{ no: 2, title: 'Vox' }] }])
    const rev = pick(saved, 'P REVX')
    expect(rev.s.ui.fs.load?.has).toEqual({ 'P REVX': [{ no: 1, title: 'Big' }] })
    expect(produce(rev.s, (d) => loadPicked(d, rev.file)).libs.plug.map((x) => x.title)).toEqual(['Big'])
    // SAVE is there only where there is something to save
    s = run({ ...saved, ui: open().ui }, 'sl-save|', 'sl-tab|PLUG-IN/GEQ')
    expect(s.ui.fs.data).toBe('P REVX')
    s = run(s, 'sl-data|P U76', 'sl-go|', 'sl-write|')
    expect(s.usbFiles[0].type).toBe('P U76')
    s = run(s, 'sl-save|', 'sl-tab|OVERLAY', 'sl-go|')
    expect(s.ui.sub).toBe('sl-select')
  })
  it('MONITOR SETUP and an ALL file load without a list; an ALL file gives its parts too', () => {
    const saved = produce(createPm7State(), (d) => { d.monitor.dimLevel = -40; d.scenes = [newScene(100, 'Intro')]; d.channels[0].name = 'Kick' })
    const m = pick(saved, 'MONITOR')
    expect(canLoad(m.s)).toBe(true)
    expect(produce(m.s, (d) => loadPicked(d, m.file)).monitor.dimLevel).toBe(-40)
    const all = pick(saved, 'ALL')
    expect(loadTabs(all.s)).toEqual(['ALL', 'SCENE', 'SETUP'])
    const scenes = produce(run(all.s, 'sl-tab|SCENE'), (d) => loadPicked(d, all.file))
    expect([scenes.scenes.length, scenes.channels[0].name === 'Kick']).toEqual([1, false])
    expect(produce(all.s, (d) => loadPicked(d, all.file)).channels[0].name).toBe('Kick')
  })
  it('a file of a whole tab from before opens with its libraries', () => {
    const old = JSON.stringify({ format: 'audiovibe-pm7all', version: 1, type: 'NAME/ASSIGN', comment: '', data: { libs: { 'name-ch': [{ no: 5, title: 'Band', type: '', data: '{}' }] } } })
    const s = produce(open(), (d) => openLoad(d, 'x', decodeFile(old)!))
    expect([s.ui.fs.tab, s.ui.fs.data]).toEqual(['NAME/ASSIGN', 'IN NAM'])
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
  it('CSV words are those of the Data List (p.57-59), and its other spellings are read', () => {
    expect(['OMNI 3', 'AES 2', 'DANTE 17', 'RPIO 81', 'RPIO 80', 'USB 1', ''].map(portWord)).toEqual(['CS1 OMNI [3]', 'CS1 AES/EBU [2]', 'DSP HY SLOT2 [17]', 'M2 RY SLOT1 [1]', 'M1 RY SLOT6 [16]', 'CS1 PB L', 'NONE'])
    for (const p of ['OMNI 3', 'AES 2', 'DANTE 17', 'RPIO 81', 'RPIO 80', 'USB 2', '']) expect(readPort(portWord(p))).toBe(p)
    expect(['Console1 omni 3', 'Main1 RY SLOT1 Input Channel [4]', 'no assign', 'OMNI 5', 'CS1 OMNI [9]', 'nothing'].map(readPort)).toEqual(['OMNI 3', 'RPIO 4', '', 'OMNI 5', undefined, undefined])
    const s = createPm7State()
    expect(csvFiles(produce(s, (d) => { d.channels[0].color = 'CYAN' }))[0][1].split('\n')[1]).toMatch(/^CH1,[^,]*,SkyBlue,Dynamic$/)
    const back = produce(s, (d) => { importCsv(d, 'InName.csv', 'No,Name,Color,Icon\nCH1,A,pk,e.gt\nCH2,B,,') })
    expect(back.channels.slice(0, 2).map((x) => [x.color, x.icon])).toEqual([['MAGENTA', 'E.Guitar'], ['OFF', 'Blank']])
  })
  it('CSV FILE EXPORT / IMPORT lists the CSV files, SAVE / LOAD the others', () => {
    const s = produce(open(), (d) => { d.usbFiles = [{ name: 'A.PM7ALL', comment: '', type: 'ALL', stamp: '', lock: false }, { name: 'InName.csv', comment: '', type: 'CSV', stamp: '', lock: false }] })
    expect(sortedFiles(s).map((f) => f.name)).toEqual(['A.PM7ALL'])
    expect(sortedFiles(run(s, 'page|setup/csv')).map((f) => f.name)).toEqual(['InName.csv'])
  })
  it('DELETE asks, a READ ONLY file stays', () => {
    let s = run(open(), 'sl-save|', 'sl-go|', 'sl-write|')
    s = run(s, 'sl-lock|0', 'sl-delete|')
    expect(s.usbFiles).toHaveLength(1)
    s = run(s, 'sl-lock|0', 'sl-delete|', 'over-ok|')
    expect(s.usbFiles).toHaveLength(0)
  })
})
