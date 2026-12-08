import { describe, expect, it } from 'vitest'
import { activeUser, canCreateKey, changePassword, columns, createKey, createKeyDraft, createUsers, currentLevel, currentUserName, CUSTOM_BANKS, KEY_FUNCTIONS, KNOB_FUNCTIONS, levelEditable, login, loginPassword, pick, saveKey, setAllLevel, stepAssign, assignmentLines } from './userSetup'
import { ENCODER_FUNCTIONS, encoderLabel, LIST } from './userSetupData'
import { bankStrips, BLOCK_A_BANKS, masterStripTargets, setCustomBanks } from './banks'

describe('USER SETUP (RM p189-210)', () => {
  it('starts logged in as the Administrator with the factory settings of the screenshots', () => {
    const u = createUsers()
    expect(u.current).toBe('admin')
    const a = activeUser(u)
    expect(a.keys).toHaveLength(4)
    expect(a.keys[0][0]).toEqual({ fn: 'SENDS ON FADER', p1: 'MIX ON FADER', p2: 'NORMAL' })
    expect(a.keys[1].every((k) => k.fn === 'NO ASSIGN')).toBe(true)
    expect(a.knobs[3].fn).toBe('TOUCH AND TURN') // RM p204
    expect(a.encoder).toBe('SELECTED SEND') // RM p206 NOTE
    expect(a.master).toEqual(['ST', 'MONO'])
    expect(CUSTOM_BANKS.map((b) => b.label)).toEqual(['A1', 'A2', 'B1', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6'])
    expect(a.preference.storeConfirm).toBe(true)
  })

  it('every factory assignment exists in the function tables', () => {
    const a = activeUser(createUsers())
    for (const x of [...a.keys.flat()]) {
      const [fns, p1, p2] = columns(KEY_FUNCTIONS, x)
      expect(fns).toContain(x.fn)
      if (x.p1) expect(p1).toContain(x.p1)
      if (x.p2) expect(p2).toContain(x.p2)
    }
    for (const x of a.knobs) expect(columns(KNOB_FUNCTIONS, x)[0]).toContain(x.fn)
  })

  it('function tables: key and knob functions, channel lists *1-*5 (RM p199-205)', () => {
    expect(KEY_FUNCTIONS[0].name).toBe('NO ASSIGN')
    expect(KEY_FUNCTIONS.map((f) => f.name)).toContain('SET BY SEL')
    expect(LIST['1']).toHaveLength(72 + 16 + 24 + 8 + 3)
    expect(LIST['4']).toContain('DCA16')
    expect(KNOB_FUNCTIONS.at(-1)!.name).toBe('TOUCH AND TURN')
    expect(ENCODER_FUNCTIONS).toContain('MATRIX8 SEND')
    expect(encoderLabel('MATRIX3 SEND')).toBe('MTRX3')
    expect(encoderLabel('DYNAMICS1 THRESHOLD')).toBe('THRE1')
  })

  it('picking a function selects its first parameters; parameter 1 sets parameter 2 choices', () => {
    let x = pick(KEY_FUNCTIONS, { fn: 'NO ASSIGN', p1: '', p2: '' }, 0, 'SCENE')
    expect(x).toEqual({ fn: 'SCENE', p1: 'INC RECALL', p2: '' })
    x = pick(KEY_FUNCTIONS, x, 1, 'DIRECT RECALL')
    expect(x.p2).toBe('SCENE #000')
    x = stepAssign(KEY_FUNCTIONS, ENCODER_FUNCTIONS, x, 2, 5)
    expect(x.p2).toBe('SCENE #005')
    expect(assignmentLines(x)).toEqual(['SCENE', 'DIRECT RECALL', 'SCENE #005'])
    expect(assignmentLines({ fn: 'NO ASSIGN', p1: '', p2: '' })).toEqual(['---'])
    expect(stepAssign(null, ENCODER_FUNCTIONS, { fn: 'NO ASSIGN', p1: '', p2: '' }, 0, 1).fn).toBe('SELECTED SEND')
  })

  it('USER LEVEL SET ALL / CLEAR ALL (RM p195 8)', () => {
    const l = activeUser(createUsers()).level
    setAllLevel(l, false)
    expect(l.ch.CH1.faderOn).toBe(false)
    expect(l.racks.geq.every((x) => !x)).toBe(true)
    expect(l.system.DANTE).toBe(false)
    setAllLevel(l, true)
    expect(l.sceneList.recall).toBe(true)
  })

  it('custom fader banks and MASTER faders come from USER SETUP (RM p208-209)', () => {
    const custom = Object.fromEntries(CUSTOM_BANKS.map((b) => [b.label, Array(b.size).fill('')]))
    custom.A1[0] = 'MIX3'
    custom.A1[1] = 'DCA2'
    setCustomBanks(custom, ['MIX1', 'MONO'])
    const a1 = bankStrips(BLOCK_A_BANKS.find((b) => b.label === 'CUSTOM A1')!)
    expect(a1).toHaveLength(16)
    expect(a1.slice(0, 3)).toEqual(['MIX3', 'DCA2', ''])
    expect(masterStripTargets()).toEqual(['MIX1', 'MONO'])
    expect(bankStrips(BLOCK_A_BANKS[0])[0]).toBe('CH1')
    setCustomBanks({}, ['ST', 'MONO'])
  })
})

describe('login, passwords and user keys (RM p189-193)', () => {
  it('logs in as Guest and back as Administrator without a password at the factory', () => {
    const u = createUsers()
    expect(login(u, 'guest')).toBe(true)
    expect(u.current).toBe('guest')
    expect(currentLevel(u)).toBe(u.guest.level)
    expect(login(u, 'admin')).toBe(true)
    expect(currentLevel(u)).toBeNull()
  })

  it('the Administrator password must match', () => {
    const u = createUsers()
    expect(changePassword(u, 'abc', 'abd')).toBe(false)
    expect(changePassword(u, 'abc', 'abc')).toBe(true)
    login(u, 'guest')
    expect(changePassword(u, 'x', 'x')).toBe(false) // the Guest has no password
    expect(loginPassword(u, 'admin')).toBe('abc')
    expect(login(u, 'admin', 'wrong')).toBe(false)
    expect(u.current).toBe('guest')
    expect(login(u, 'admin', 'abc')).toBe(true)
  })

  it('creates a key with the current settings and the chosen level, and logs in with it', () => {
    const u = createUsers()
    u.admin.keyBank = 2
    const d = createKeyDraft()
    d.name = 'Mert'
    d.password = 'pw'
    d.level.ch.CH1.faderOn = false
    expect(createKey(u, 3, d)).toBe(true)
    expect(u.keys[3]!.settings.keyBank).toBe(2)
    expect(login(u, 3, '')).toBe(false)
    expect(login(u, 3, 'pw')).toBe(true)
    expect(u.current).toBe('user')
    expect(currentUserName(u)).toBe('Mert')
    expect(currentLevel(u)!.ch.CH1.faderOn).toBe(false)
    // a normal user can neither create keys nor change the level
    expect(canCreateKey(u)).toBe(false)
    expect(levelEditable(u, 'user')).toBe(false)
  })

  it('a User edits a working copy; SAVE KEY writes it back', () => {
    const u = createUsers()
    createKey(u, 0, { ...createKeyDraft(), name: 'A', power: true })
    login(u, 0)
    expect(levelEditable(u, 'user')).toBe(true)
    expect(canCreateKey(u)).toBe(true)
    activeUser(u).preference.listOrder = 'REVERSE'
    expect(u.keys[0]!.settings.preference.listOrder).toBe('NORMAL')
    expect(saveKey(u, 0)).toBe(true)
    expect(u.keys[0]!.settings.preference.listOrder).toBe('REVERSE')
    login(u, 'admin')
    expect(saveKey(u, 0)).toBe(false) // the Administrator has no key
    expect(levelEditable(u, 'guest')).toBe(true)
    expect(levelEditable(u, 'admin')).toBe(false)
  })
})
