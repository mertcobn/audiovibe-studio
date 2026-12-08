// DCA/MUTE GROUP ASSIGN MODE window (RM p66, p71). While it is open, a [SEL] key assigns or
// removes its channel (store.ts sel).

import { useState } from 'react'
import { DCA_COUNT, MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS, MUTE_GROUP_COUNT, ST_IN_IDS } from '../../../model/ids'
import { clearGroup, setMuteMaster } from '../../../model/groups'
import type { ConsoleState } from '../../../model/console'
import type { Popup } from '../../../model/surface'
import { formatDb } from '../../../model/fader'
import { useStore } from '../../store'
import { applyKey, type TextEdit } from '../../textEdit'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { ScreenButton, ScreenKnob } from '../widgets'
import { knobAngle } from '../../params'
import { DIMMER_MIN_DB } from '../../../model/groups'
import { Keyboard } from './Keyboard'

type GA = Extract<Popup, { kind: 'GROUP_ASSIGN' }>

/** Group name length. TODO(verify): the manuals do not give it; channel names allow 8. */
const GROUP_NAME_MAX = 8

const BLOCKS: { label: string; ids: string[]; area: string }[] = [
  { label: 'CH 1-16', ids: MONO_INPUT_IDS.slice(0, 16), area: 'a' },
  { label: 'CH17-32', ids: MONO_INPUT_IDS.slice(16, 32), area: 'b' },
  { label: 'CH33-48', ids: MONO_INPUT_IDS.slice(32, 48), area: 'c' },
  { label: 'CH49-64', ids: MONO_INPUT_IDS.slice(48, 64), area: 'd' },
  { label: 'CH65-72', ids: MONO_INPUT_IDS.slice(64), area: 'e' },
  { label: 'ST IN', ids: ST_IN_IDS, area: 'f' },
  { label: 'MIX 1-8', ids: MIX_IDS.slice(0, 8), area: 'g' },
  { label: 'MIX 9-16', ids: MIX_IDS.slice(8, 16), area: 'h' },
  { label: 'MIX17-24', ids: MIX_IDS.slice(16), area: 'i' },
  { label: 'MATRIX', ids: MATRIX_IDS, area: 'j' },
  { label: 'STEREO\n/MONO', ids: ['STL', 'STR', 'MONO'], area: 'k' },
]

/** On-screen fader color of a channel: yellow for DCA members, red for mute members, green for mute safe (RM p66, p71). */
function memberClass(c: ConsoleState, id: string, p: GA): string {
  const ch = c.channels[id]
  if (p.tab === 'dca') return ch.dca[p.group] ? 'dca' : ''
  if (p.muteSafe) return ch.muteSafe ? 'safe' : ''
  return ch.mute[p.group] ? 'mute' : ''
}

function FaderMap({ p }: { p: GA }) {
  const c = useStore((s) => s.console)
  return (
    <div className="ga-map">
      {BLOCKS.map((b) => (
        <div key={b.label} className={`ga-block ga-${b.area}`}>
          <div className="ga-block-label">{b.label}</div>
          <div className="ga-faders">
            {b.ids.map((id) => (
              <span key={id} className={`ga-fader ${memberClass(c, id, p)}`} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function NameEdit({ p }: { p: GA }) {
  const name = useStore((s) => (p.tab === 'dca' ? s.console.dcas[p.group].name : s.console.muteGroups[p.group].name))
  const [edit, setEdit] = useState<TextEdit>({ text: name, cursor: name.length, sel: null })
  const done = () => useStore.getState().editPopup((x) => x.kind === 'GROUP_ASSIGN' && void (x.nameEdit = false))
  const onKey = (key: string) => {
    const next = applyKey(edit, key, GROUP_NAME_MAX)
    setEdit(next)
    if (next.text !== edit.text)
      useStore.getState().editConsole((c) => {
        if (p.tab === 'dca') c.dcas[p.group].name = next.text
        else c.muteGroups[p.group].name = next.text
      })
  }
  return (
    <div className="ga-name">
      <div className="ga-name-field">{edit.text}</div>
      <Keyboard onKey={onKey} onEnter={done} />
    </div>
  )
}

export function GroupAssignWindow() {
  const p = useStore((s) => s.surface.popup) as GA
  const c = useStore((s) => s.console)
  useKnobFocusSubscription()
  const { editPopup, editConsole, closePopup } = useStore.getState()
  const set = (fn: (x: GA) => void) => editPopup((x) => x.kind === 'GROUP_ASSIGN' && fn(x))
  const dca = p.tab === 'dca'
  return (
    <div className="ga">
      <div className="ga-title">
        <span>DCA / MUTE GROUP ASSIGN MODE</span>
        <button type="button" className="ga-tool" onClick={() => editConsole((x) => clearGroup(x, p.tab, p.group))}>
          CLEAR ALL
        </button>
        <button type="button" className="ga-x" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Choose {dca ? 'DCA GROUP' : 'MUTE GROUP'} number and press &apos;SEL&apos; of member CHs.
      </div>
      <div className="ga-body">
        <div className="ga-tabs" data-pages="window">
          <ScreenButton variant="tab" on={dca} onPress={() => set((x) => void ((x.tab = 'dca'), (x.group = 0)))}>
            DCA GROUP
            <br />
            ASSIGN
          </ScreenButton>
          <ScreenButton variant="tab" on={!dca} onPress={() => set((x) => void ((x.tab = 'mute'), (x.group = 0)))}>
            MUTE GROUP
            <br />
            ASSIGN
          </ScreenButton>
        </div>
        <FaderMap p={p} />
        <div className="ga-side">
          {dca ? (
            <ScreenButton popup onPress={() => useStore.getState().openPopup({ kind: 'DCA_ROLL_OUT' })}>
              DCA
              <br />
              ROLL-OUT
            </ScreenButton>
          ) : (
            <ScreenButton variant="on" on={p.muteSafe} className="ga-safe" onPress={() => set((x) => void (x.muteSafe = !x.muteSafe))}>
              MUTE
              <br />
              SAFE
            </ScreenButton>
          )}
        </div>
        <ScreenButton popup className="ga-nameedit" onPress={() => set((x) => void (x.nameEdit = true))}>
          NAME EDIT
        </ScreenButton>
        <div className="ga-groups">
          {Array.from({ length: dca ? DCA_COUNT : MUTE_GROUP_COUNT }, (_, g) => (
            <button key={g} type="button" className={`ga-group ${p.group === g ? 'on' : ''}`} onClick={() => set((x) => void (x.group = g))}>
              {dca ? `DCA ${g + 1}` : `MUTE ${g + 1}`}
              <br />
              {dca ? c.dcas[g].name : c.muteGroups[g].name}
            </button>
          ))}
        </div>
        {dca ? (
          <div className="ga-target">
            <span>
              DCA MUTE
              <br />
              TARGET
            </span>
            <ScreenButton variant="on" on={c.dcas[p.group].muteTarget === 'post'} onPress={() => editConsole((x) => void (x.dcas[p.group].muteTarget = 'post'))}>
              POST ONLY
            </ScreenButton>
            <ScreenButton variant="on" on={c.dcas[p.group].muteTarget === 'prepost'} onPress={() => editConsole((x) => void (x.dcas[p.group].muteTarget = 'prepost'))}>
              PRE &amp; POST
            </ScreenButton>
          </div>
        ) : (
          <div className="ga-masters">
            <div className="ga-line">MUTE GROUP MASTER</div>
            <div className="ga-row8">
              {c.muteGroups.map((g, i) => (
                // Lights orange when muted with a dimmer level above -∞ (RM p71 NOTE)
                <button key={i} type="button" className={`ga-master ${g.on ? (g.dimmer > -Infinity ? 'dim' : 'on') : ''}`} onClick={() => editConsole((x) => setMuteMaster(x, i, !g.on))}>
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="ga-line">MUTE GROUP DIMMER</div>
            <div className="ga-row8">
              {c.muteGroups.map((g, i) => (
                <ScreenKnob
                  key={i}
                  color="white"
                  size={30}
                  angle={knobAngle(g.dimmer === -Infinity ? DIMMER_MIN_DB - 1 : g.dimmer, DIMMER_MIN_DB - 1, 0)}
                  value={formatDb(g.dimmer).replace(/\.0+$/, '')}
                  {...knobFocus('mg:dim', `dim@${i}`)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      <button type="button" className="chs-close ga-close" onClick={closePopup}>
        CLOSE
      </button>
      {p.nameEdit && <NameEdit p={p} />}
    </div>
  )
}
