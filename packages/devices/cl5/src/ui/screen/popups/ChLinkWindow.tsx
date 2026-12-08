// CH LINK MODE window (RM p77, p79) and CH LINK SET window (RM p80).
// Linking by holding one [SEL] key and pressing another needs two hands on the real console;
// with one mouse pointer channels are linked in CH LINK SET, which the manual also provides.

import { groupOf, linkChannels, unlinkChannels, type LinkGroup, type LinkParam } from '../../../model/chlink'
import { channelLabel, MATRIX_IDS, MIX_COUNT, MIX_IDS, MONO_INPUT_IDS, ST_IN_IDS } from '../../../model/ids'
import type { ConsoleState } from '../../../model/console'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'

type CL = Extract<Popup, { kind: 'CH_LINK' }>

/** Each link group gets its own color on the channel display (RM p77). */
const GROUP_COLORS = ['#f07a1a', '#3fbf9f', '#5fb8e8', '#d64fa0', '#e8d23a', '#8f6fe0', '#e0503a', '#6fd06f']
const colorOf = (letter: string) => GROUP_COLORS[(letter.charCodeAt(0) - 65) % GROUP_COLORS.length]

const INPUT_BLOCKS = [
  { label: 'CH 1-16', ids: MONO_INPUT_IDS.slice(0, 16) },
  { label: 'CH17-32', ids: MONO_INPUT_IDS.slice(16, 32) },
  { label: 'CH33-48', ids: MONO_INPUT_IDS.slice(32, 48) },
  { label: 'CH49-64', ids: MONO_INPUT_IDS.slice(48, 64) },
  { label: 'CH65-72', ids: MONO_INPUT_IDS.slice(64) },
  { label: 'ST IN', ids: ST_IN_IDS },
]
const OUTPUT_BLOCKS = [
  { label: 'MIX1-16', ids: MIX_IDS.slice(0, 16) },
  { label: 'MIX17-24', ids: MIX_IDS.slice(16) },
  { label: 'MATRIX', ids: MATRIX_IDS },
]

/** Button rows of the LINK PARAMETER field (RM p77, p79 screenshots). */
const INPUT_ROWS: LinkParam[][] = [
  ['HA', 'HPF', 'EQ', 'DYNAMICS 1', 'DYNAMICS 2', 'MIX SEND', 'MATRIX SEND', 'FADER', 'CH ON', 'TO STEREO'],
  ['DIGITAL GAIN', 'INSERT', 'DIRECT OUT', 'MIX ON', 'MATRIX ON', 'DCA', 'MUTE', 'DELAY'],
]
const OUTPUT_ROWS: LinkParam[][] = [
  ['EQ', 'DYNAMICS', 'MATRIX SEND', 'FADER', 'CH ON', 'TO STEREO'],
  ['INSERT', 'MATRIX ON', 'DCA', 'MUTE'],
]

function setPopup(fn: (p: CL) => void) {
  useStore.getState().editPopup((p) => p.kind === 'CH_LINK' && fn(p))
}

function ChannelMap({ output }: { output: boolean }) {
  const c = useStore((s) => s.console)
  return (
    <button type="button" className={`chl-map ${output ? 'out' : ''}`} onClick={() => setPopup((p) => void (p.set = true))}>
      <span className="sb-popup" />
      {(output ? OUTPUT_BLOCKS : INPUT_BLOCKS).map((b) => (
        <div key={b.label} className="chl-block">
          <div className="chl-block-label">{b.label}</div>
          <div className="chl-faders">
            {b.ids.map((id) => {
              const g = groupOf(c, id)
              return (
                <span key={id} className="chl-fader" style={g ? { background: colorOf(g.letter) } : undefined}>
                  <i>{g?.letter ?? ''}</i>
                </span>
              )
            })}
          </div>
        </div>
      ))}
    </button>
  )
}

function editGroup(letter: string, output: boolean, fn: (g: LinkGroup) => void) {
  useStore.getState().editConsole((c) => {
    const g = c.links[output ? 'output' : 'input'].find((x) => x.letter === letter)
    if (g) fn(g)
  })
}

function Params({ g, output }: { g: LinkGroup | undefined; output: boolean }) {
  const rows = output ? OUTPUT_ROWS : INPUT_ROWS
  const mixOn = !!g && !output && (g.params['MIX SEND'] || g.params['MIX ON'])
  const mtrxOn = !!g && (g.params['MATRIX SEND'] || g.params['MATRIX ON'])
  const c = useStore((s) => s.console)
  return (
    <div className="chl-params">
      <div className="chl-line">LINK PARAMETER</div>
      {rows.map((row, i) => (
        <div key={i} className="chl-row">
          {row.map((p) => (
            <button
              key={p}
              type="button"
              className={`chl-p ${g?.params[p] ? 'on' : ''}`}
              disabled={!g}
              onClick={() => g && editGroup(g.letter, output, (x) => void (x.params[p] = !x.params[p]))}
            >
              {p}
            </button>
          ))}
        </div>
      ))}
      <div className="chl-line">SEND PARAMETER</div>
      {mixOn && (
        <>
          <div className="chl-sub">MIX</div>
          <div className="chl-sends">
            {MIX_IDS.map((id, i) => (
              <button key={id} type="button" className={`chl-bus ${g!.sends[i] ? 'on' : ''}`} onClick={() => editGroup(g!.letter, output, (x) => void (x.sends[i] = !x.sends[i]))}>
                <small>{id}</small>
                {c.channels[id].name}
              </button>
            ))}
          </div>
        </>
      )}
      {mtrxOn && (
        <>
          <div className="chl-sub">MATRIX</div>
          <div className="chl-sends">
            {MATRIX_IDS.map((id, i) => (
              <button key={id} type="button" className={`chl-bus ${g!.sends[MIX_COUNT + i] ? 'on' : ''}`} onClick={() => editGroup(g!.letter, output, (x) => void (x.sends[MIX_COUNT + i] = !x.sends[MIX_COUNT + i]))}>
                <small>{id}</small>
                {c.channels[id].name}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/** CH LINK SET (RM p80): pick channels, then LINK or UNLINK. */
function LinkSet({ p }: { p: CL }) {
  const c = useStore((s) => s.console)
  const ids = p.output ? [...MIX_IDS, ...MATRIX_IDS] : [...MONO_INPUT_IDS, ...ST_IN_IDS.filter((id) => id.endsWith('L'))]
  const pick = (id: string) => setPopup((x) => void (x.picked = x.picked.includes(id) ? x.picked.filter((y) => y !== id) : [...x.picked, id]))
  return (
    <div className="chl-set">
      <div className="ga-title">
        <span>CH LINK SET</span>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Hold down &apos;SEL&apos; of Defining CH and press &apos;SEL&apos; of additional CHs after choosing PARAMETERs to link.
      </div>
      <div className="chl-grid">
        {ids.map((id) => {
          const g = groupOf(c, id)
          const on = p.picked.includes(id)
          return (
            <button key={id} type="button" className={`chl-ch ${on ? (p.output ? 'pick-out' : 'pick-in') : ''}`} onClick={() => pick(id)}>
              <small>{id.startsWith('STIN') ? `ST IN ${id.slice(4)}` : channelLabel(id)}</small>
              <span>{c.channels[id].name}</span>
              {g && <b style={{ color: colorOf(g.letter) }}>{g.letter}</b>}
            </button>
          )
        })}
      </div>
      <div className="chl-set-btns">
        <button type="button" className="chl-act" onClick={() => {
          useStore.getState().editConsole((x) => linkChannels(x, p.picked))
          setPopup((x) => void (x.picked = []))
        }}>
          LINK
        </button>
        <button type="button" className="chl-act" onClick={() => {
          useStore.getState().editConsole((x) => unlinkChannels(x, p.picked))
          setPopup((x) => void (x.picked = []))
        }}>
          UNLINK
        </button>
        <button type="button" className="chl-act wide" onClick={() => setPopup((x) => void ((x.set = false), (x.picked = [])))}>
          CLOSE
        </button>
        <button type="button" className="chl-act" onClick={() => setPopup((x) => void (x.picked = []))}>
          UNSELECT
          <br />
          ALL
        </button>
      </div>
    </div>
  )
}

/** The link group shown: the selected channel's group on this side, else the first group (RM p77 link indicator). */
function shownGroup(c: ConsoleState, selected: string, output: boolean): LinkGroup | undefined {
  const g = groupOf(c, selected)
  const list = c.links[output ? 'output' : 'input']
  return g && list.includes(g) ? g : list[0]
}

export function ChLinkWindow() {
  const p = useStore((s) => s.surface.popup) as CL
  const c = useStore((s) => s.console)
  const selected = useStore((s) => s.surface.selected)
  const g = shownGroup(c, selected, p.output)
  return (
    <div className="ga chl">
      <div className="ga-title">
        <span>CH LINK MODE</span>
        <button type="button" className="ga-x" onClick={() => useStore.getState().closePopup()}>
          ✕
        </button>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Hold down &apos;SEL&apos; of Defining CH and press &apos;SEL&apos; of additional CHs. Then choose PARAMETERs to link.
      </div>
      <div className="chl-top">
        <div className="chl-io">
          <button type="button" className={`chl-io-btn ${!p.output ? 'on' : ''}`} onClick={() => setPopup((x) => void ((x.output = false), (x.picked = [])))}>
            INPUT
          </button>
          <button type="button" className={`chl-io-btn ${p.output ? 'on' : ''}`} onClick={() => setPopup((x) => void ((x.output = true), (x.picked = [])))}>
            OUTPUT
          </button>
        </div>
        <ChannelMap output={p.output} />
      </div>
      <div className="chl-ind">{g && <span style={{ color: colorOf(g.letter) }}>{g.letter}</span>}</div>
      <Params g={g} output={p.output} />
      <button type="button" className="chs-close ga-close" onClick={() => useStore.getState().closePopup()}>
        CLOSE
      </button>
      {p.set && <LinkSet p={p} />}
    </div>
  )
}
