// Surround pan on the screen (RM p44-46 screenshots): the graph, the SELECTED CHANNEL VIEW block,
// the OVERVIEW cell and the SURROUND PAN window (1ch, CH 1-48, CH 49-72/ST IN).

import { useStore } from '../store'
import { ScreenKnob } from './widgets'
import { knobFocus, useKnobFocusSubscription } from './knobFocus'
import { channelLabel, INPUT_IDS, MONO_INPUT_IDS, ST_IN_IDS } from '../../model/ids'
import { formatStep, FADER_TOP_STEP } from '../../model/fader'
import type { SurroundCh } from '../../model/buses'
import { createSurroundPan, frText, hardPan, lrText, surroundPanOf, turnSurround, type SurroundPan, type SurroundParam } from '../../model/surroundPan'
import type { Popup } from '../../model/surface'
import { withPartner } from './popups/procChannels'
import { openSurroundPan } from './surroundUi'

const editPan = (id: string, fn: (p: SurroundPan) => void) => useStore.getState().editChannels(withPartner(id), (ch) => void fn((ch.surround ??= createSurroundPan())))

/** The square with the L C R / Ls LFE Rs corners and the ball (red for a hard pan, RM p45 6). */
export function SurroundGraph({ p, size, onPress }: { p: SurroundPan; size: number; onPress?: () => void }) {
  const x = ((p.lr + 63) / 126) * 100
  const y = ((63 - p.fr) / 126) * 100
  return (
    <button type="button" className="sur-graph" style={{ width: size, height: size }} onClick={onPress}>
      <span className="sur-cross h" />
      <span className="sur-cross v" />
      <span className={`sur-ball ${hardPan(p) ? 'hard' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} />
    </button>
  )
}

const ANG = (v: number, lo: number, hi: number) => -135 + ((v - lo) / (hi - lo)) * 270
const KNOB: Record<SurroundParam, { caption: string; lo: number; hi: number; text: (p: SurroundPan) => string }> = {
  lr: { caption: 'LR', lo: -63, hi: 63, text: (p) => lrText(p.lr) },
  fr: { caption: 'FR', lo: -63, hi: 63, text: (p) => frText(p.fr) },
  div: { caption: 'DIV', lo: 0, hi: 100, text: (p) => String(p.div) },
  lfe: { caption: 'LFE', lo: 0, hi: FADER_TOP_STEP, text: (p) => formatStep(p.lfe) },
}

/** A surround knob: touched, it follows TOUCH AND TURN and the multifunction knobs. */
function SurKnob({ id, k, p, row, col, size = 34 }: { id: string; k: SurroundParam; p: SurroundPan; row: string; col: number; size?: number }) {
  const f = knobFocus(row, `${row}@${col}`, undefined, (d, fine) => editPan(id, (x) => turnSurround(x, k, d, fine)))
  const m = KNOB[k]
  return <ScreenKnob color={k === 'lr' || k === 'fr' ? 'pink' : 'blue'} size={size} angle={ANG(p[k], m.lo, m.hi)} value={m.text(p)} caption={m.caption} selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
}

function AssignButtons({ id, p, chs }: { id: string; p: SurroundPan; chs: SurroundCh[] }) {
  return (
    <>
      {chs.map((c) => (
        <button key={c} type="button" className={`sur-assign ${p.on[c] ? 'on' : ''}`} onClick={() => editPan(id, (x) => void (x.on[c] = !x.on[c]))}>
          {c}
        </button>
      ))}
    </>
  )
}

/** SELECTED CHANNEL VIEW in Surround mode: replaces the MIX1-6 sends (RM p44 screenshot). */
export function ScvSurround({ id }: { id: string }) {
  useKnobFocusSubscription()
  const p = surroundPanOf({ surround: useStore((s) => s.console.channels[id]?.surround) })
  return (
    <div className="scv-sur">
      <div className="scv-sur-top">
        <AssignButtons id={id} p={p} chs={['L', 'C', 'R']} />
      </div>
      <div className="scv-sur-mid">
        <div className="scv-sur-knobs">
          <SurKnob id={id} k="lr" p={p} row="scvsur" col={0} />
          <SurKnob id={id} k="fr" p={p} row="scvsur" col={1} />
        </div>
        <SurroundGraph p={p} size={84} onPress={() => openSurroundPan(id)} />
      </div>
      <div className="scv-sur-top">
        <AssignButtons id={id} p={p} chs={['Ls', 'LFE', 'Rs']} />
      </div>
      <div className="scv-sur-knobs row">
        <SurKnob id={id} k="div" p={p} row="scvsur" col={2} />
        <SurKnob id={id} k="lfe" p={p} row="scvsur" col={3} />
      </div>
    </div>
  )
}

/** OVERVIEW in Surround mode: the graph with the L/R and F/R positions (RM p45 screenshot). */
export function OverviewSurround({ id }: { id: string }) {
  const p = surroundPanOf({ surround: useStore((s) => s.console.channels[id]?.surround) })
  return (
    <div className="ov-sur">
      <div className="ov-sur-txt">
        {lrText(p.lr)}
        <br />
        {frText(p.fr)}
      </div>
      <SurroundGraph p={p} size={34} onPress={() => openSurroundPan(id)} />
    </div>
  )
}

type SP = Extract<Popup, { kind: 'SURROUND_PAN' }>

/** SURROUND PAN window (RM p46): 1ch with the big graph and knobs; CH 1-48 and CH 49-72/ST IN grids. */
export function SurroundPanWindow({ p }: { p: SP }) {
  useKnobFocusSubscription()
  const selected = useStore((s) => s.surface.selected)
  const channels = useStore((s) => s.console.channels)
  const { closePopup, editPopup } = useStore.getState()
  const id = INPUT_IDS.includes(selected) ? selected : 'CH1'
  const pan = surroundPanOf(channels[id])
  const set = (fn: (x: SP) => void) => editPopup((x) => x.kind === 'SURROUND_PAN' && void fn(x))
  const grid = p.tab === 'ch48' ? MONO_INPUT_IDS.slice(0, 48) : [...MONO_INPUT_IDS.slice(48), ...ST_IN_IDS]
  return (
    <div className="window window-blue sur-win">
      <div className="win-title">
        <span>SURROUND PAN</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-tool gray" onClick={() => editPan(id, (x) => Object.assign(x, createSurroundPan()))}>
          DEFAULT
        </button>
        <button type="button" className="win-tool gray" onClick={() => set((x) => void (x.clip = structuredClone(pan)))}>
          COPY
        </button>
        {/* PASTE does nothing without a copied setting (RM p46 0) */}
        <button type="button" className="win-tool gray" disabled={!p.clip} onClick={() => p.clip && editPan(id, (x) => Object.assign(x, structuredClone(p.clip!)))}>
          PASTE
        </button>
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      {p.tab === 'ch1' ? (
        <div className="sur-1ch">
          <div className="sur-name">{channelLabel(id)}</div>
          <div className="sur-big">
            <div className="sur-row">
              <AssignButtons id={id} p={pan} chs={['L', 'C', 'R']} />
            </div>
            <SurroundGraph p={pan} size={200} />
            <div className="sur-row">
              <AssignButtons id={id} p={pan} chs={['Ls', 'LFE', 'Rs']} />
            </div>
          </div>
          <div className="sur-knobs">
            {(['lr', 'fr', 'div', 'lfe'] as const).map((k, i) => (
              <SurKnob key={k} id={id} k={k} p={pan} row="surpan" col={i} size={40} />
            ))}
          </div>
        </div>
      ) : (
        <div className="sur-grid">
          {grid.map((cid) => {
            const cp = surroundPanOf(channels[cid])
            return (
              <button key={cid} type="button" className={`sur-cell ${cid === id ? 'on' : ''}`} onClick={() => useStore.getState().editSurface((s) => void (s.selected = cid))}>
                <span className="sur-cellname">{channelLabel(cid)}</span>
                <span className="sur-celltxt">
                  {lrText(cp.lr)}
                  <br />
                  {frText(cp.fr)}
                </span>
                <SurroundGraph p={cp} size={30} />
              </button>
            )
          })}
        </div>
      )}
      <div className="win-tabs" data-pages="window">
        {(
          [
            ['ch1', '1ch'],
            ['ch48', 'CH 1-48'],
            ['ch72', 'CH 49-72\nST IN'],
          ] as const
        ).map(([t, l]) => (
          <button key={t} type="button" className={`win-tab ${p.tab === t ? 'on' : ''}`} onClick={() => set((x) => void (x.tab = t))}>
            {l}
          </button>
        ))}
      </div>
    </div>
  )
}
