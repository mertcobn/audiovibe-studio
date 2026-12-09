// SETUP screen (RM p186-187), laid out after the screenshot on RM p19.

import { produce } from 'immer'
import { useStore } from '../store'
import { ScreenButton, ScreenKnob } from './widgets'
import type { Popup } from '../../model/surface'
import { canCreateKey, createKeyDraft, currentLevel, currentUserName } from '../../model/userSetup'
import { allPermitted } from '../../model/userLevel'
import { BRIGHTNESS_KEYS, BRIGHTNESS_MAX, BRIGHTNESS_MIN, clockFields, consoleNow, turnBrightnessKnob } from '../../model/systemSetup'
import { knobFocus, useKnobFocusSubscription } from './knobFocus'
import { pressConsoleLock } from './consoleLock'
import { surroundOf } from '../../model/buses'
import { openDanteSetup } from './danteSetupUi'
import { BusIcon, CascadeIcon, ClockIcon, DinIcon, KeyIcon, LockIcon, SurroundIcon, UsbIcon, UserIcon, XlrIcon } from './setupIcons'
import type { ReactNode } from 'react'

function SetupButton({ label, onPress, big, disabled, icon }: { label: string; onPress?: () => void; big?: boolean; disabled?: boolean; icon?: ReactNode }) {
  return (
    <ScreenButton popup className={`setup-btn ${big ? 'big' : ''} ${disabled ? 'disabled' : ''}`} onPress={disabled ? undefined : onPress}>
      {label.split('\n').map((l, i) => (
        <div key={i}>{l}</div>
      ))}
      {icon}
    </ScreenButton>
  )
}

const openUserSetup = () =>
  useStore.getState().openPopup({
    kind: 'USER_SETUP',
    tab: 'PREFERENCE',
    forGuest: false,
    assign: null,
    bank: 'A1',
    fader: 0,
    faderSelect: false,
    levelUnit: 'CH1',
    levelSetBySel: false,
    rackWin: false,
    confirm: null,
  })
const openSurround = () => {
  const sr = surroundOf(useStore.getState().console.buses)
  useStore.getState().openPopup({ kind: 'SURROUND_SETUP', on: sr.on, assign: [...sr.assign], confirm: false })
}
const openDateTime = () => {
  const clock = useStore.getState().console.system.clock
  useStore.getState().openPopup({ kind: 'DATE_TIME', f: clockFields(consoleNow(clock)), dateFormat: clock.dateFormat, time24: clock.time24 })
}
const open = (p: Popup) => () => useStore.getState().openPopup(p)

export function SetupScreen() {
  const phantom = useStore((s) => s.console.setup.phantomMaster)
  const users = useStore((s) => s.console.users)
  const bankB = useStore((s) => s.surface.userKeys.brightnessB)
  const bright = useStore((s) => s.console.system.brightness[bankB ? 1 : 0])
  useKnobFocusSubscription()
  const setBank = (b: boolean) => useStore.getState().editSurface((s) => void (s.userKeys.brightnessB = b))
  // multifunction knob n turns knob n (RM p224 step 3); console memory, so the scene does not become edited
  const brightKnob = (i: number, caption: string) => {
    const k = BRIGHTNESS_KEYS[i]
    const f = knobFocus('bright', `bright@${i}`, undefined, (d) => useStore.getState().editMonitor((c) => turnBrightnessKnob(c.system.brightness[bankB ? 1 : 0], k, d)))
    const v = bright[k]
    // the name sits above the knob (RM p186 screenshot)
    return (
      <div key={k} className="bright-knob">
        <div className="bright-cap">{caption}</div>
        <ScreenKnob color="white" size={34} angle={-135 + ((v - BRIGHTNESS_MIN) / (BRIGHTNESS_MAX - BRIGHTNESS_MIN)) * 270} selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
      </div>
    )
  }
  const isUser = users.current === 'user'
  const { openPopup } = useStore.getState()
  // System setting, not scene data: does not mark the scene as edited
  const setPhantom = (on: boolean) => useStore.setState((st) => ({ console: produce(st.console, (c) => void (c.setup.phantomMaster = on)) }))
  return (
    <div className="setup">
      <div className="setup-title">SETUP</div>

      <div className="setup-box user">
        <div className="setup-box-title">CURRENT USER</div>
        <div className="setup-row">
          <SetupButton label={'USER\nSETUP'} big icon={<UserIcon />} onPress={openUserSetup} />
          <div className="setup-user">
            <button type="button" className="setup-username" onClick={open({ kind: 'LOGIN', sel: null, password: false })}>
              {currentUserName(users)}
            </button>
            <div className="setup-row small">
              {/* COMMENT EDIT and SAVE KEY belong to a User's key (grayed for the Administrator, RM p193 screenshot); the Guest has no password (RM p192) */}
              <SetupButton label={'COMMENT\nEDIT'} disabled={!isUser} onPress={open({ kind: 'COMMENT_EDIT' })} />
              <SetupButton label={'PASSWORD\nCHANGE'} disabled={users.current === 'guest'} onPress={open({ kind: 'PASSWORD_CHANGE', checked: false })} />
              <SetupButton label={'SAVE\nKEY'} disabled={!isUser} onPress={open({ kind: 'SAVE_KEY', slot: users.userSlot, confirm: false })} />
            </div>
          </div>
        </div>
        {/* TODO(verify): the text when some operations are restricted */}
        <div className="setup-note">{allPermitted(currentLevel(users)) ? 'Now, all operations are permitted.' : 'Now, some operations are restricted.'}</div>
      </div>

      <div className="setup-box storage">
        <div className="setup-box-title">STORAGE</div>
        <div className="setup-row">
          <SetupButton
            label={'CREATE\nUSER KEY'}
            big
            icon={<KeyIcon />}
            disabled={!canCreateKey(users)}
            onPress={open({ kind: 'CREATE_USER_KEY', draft: createKeyDraft(), field: null, levelUnit: 'CH1', levelSetBySel: false, rackWin: false, dest: false, slot: null, confirm: false })}
          />
          <SetupButton label="SAVE/LOAD" big icon={<UsbIcon />} onPress={() => useStore.getState().openPopup({ kind: 'SAVE_LOAD', message: null })} />
        </div>
      </div>

      <div className="setup-box system">
        <div className="setup-box-title">SYSTEM SETUP</div>
        <div className="phantom">
          <div className="phantom-title">+48V MASTER</div>
          <div className="setup-row tight">
            <ScreenButton variant="red" on={!phantom} className="ph-btn" onPress={() => setPhantom(false)}>
              OFF
            </ScreenButton>
            <ScreenButton variant="red" on={phantom} className="ph-btn" onPress={() => setPhantom(true)}>
              ON
            </ScreenButton>
          </div>
        </div>
        <div className="setup-sub">— MIXER SETUP —</div>
        <div className="setup-row">
          <SetupButton label={'WORD CLOCK\n/SLOT'} big icon={<ClockIcon />} onPress={open({ kind: 'WORD_CLOCK' })} />
          <SetupButton label="CASCADE" big icon={<CascadeIcon />} onPress={open({ kind: 'CASCADE', tab: 'in', bus: null, category: -1 })} />
          <SetupButton label={'OUTPUT\nPORT'} big icon={<XlrIcon />} onPress={() => openPopup({ kind: 'OUTPUT_PORT', page: 0 })} />
          <SetupButton label="MIDI/GPI" big icon={<DinIcon />} onPress={open({ kind: 'MIDI_GPI', tab: 'MIDI SETUP', select: null, gpiAssign: null, fsPort: 0, pcScroll: 0, ccScroll: 0, pcEdit: null, ccEdit: null })} />
        </div>
      </div>

      <div className="setup-box bus">
        <div className="setup-box-title">BUS SETUP</div>
        <SetupButton label={'SURROUND\nSETUP'} icon={<SurroundIcon />} onPress={openSurround} />
        <SetupButton label={'BUS\nSETUP'} big icon={<BusIcon />} onPress={() => useStore.getState().openPopup({ kind: 'BUS_SETUP', tab: 0 })} />
      </div>

      <div className="setup-box dante">
        <div className="setup-sub">— DANTE —</div>
        <SetupButton label={'DANTE\nSETUP'} onPress={openDanteSetup} />
      </div>

      <div className="setup-box misc">
        <SetupButton label={'DATE\n/TIME'} onPress={openDateTime} />
        <SetupButton label="NETWORK" onPress={() => openPopup({ kind: 'NETWORK', net: structuredClone(useStore.getState().console.system.network) })} />
        <div className="setup-status">
          <div>
            BATTERY: <span className="tag ok">OK</span>
          </div>
          <div>MAIN :</div>
          <div>
            POWER SUPPLY: <span className="tag">INT</span>
          </div>
          <div>SUB :</div>
          <div className="wide">DANTE:</div>
        </div>
      </div>

      <div className="setup-bottom">
        <button type="button" className="setup-lock" onClick={pressConsoleLock}>
          CONSOLE
          <br />
          LOCK
          <LockIcon />
        </button>
        <div className="setup-bright">
          <div className="bank-ab">
            {/* BANK A/B (RM p224 1): the same setting as the USER DEFINED key BRIGHTNESS */}
            <ScreenButton variant="on" on={!bankB} onPress={() => setBank(false)}>
              BANK A
            </ScreenButton>
            <ScreenButton variant="on" on={bankB} onPress={() => setBank(true)}>
              BANK B
            </ScreenButton>
          </div>
          <div className="bright-group">
            <div className="bright-title">CONTRAST</div>
            {brightKnob(0, 'NAME')}
          </div>
          <div className="bright-group wide">
            <div className="bright-title">BRIGHTNESS</div>
            <div className="setup-row tight bright-row">
              {/* the line: NAME also moves CH COLOR (RM p225 3) */}
              {brightKnob(1, 'NAME')}
              <span className="bright-link" />
              {['CH COLOR', 'SCREEN', 'PANEL', 'LAMP'].map((n, i) => brightKnob(i + 2, n))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
