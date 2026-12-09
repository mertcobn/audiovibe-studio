// PEQ EDIT window for 8BandPEQ units (RM p132-134; RM p132 and p134 screenshots): the 8PEQ page
// with eight bands and the HPF/LPF NOTCH page. Knobs follow TOUCH AND TURN and the multifunction
// knobs of their row (RM p134 3).

import { useRta } from '../rtaUi'
import { RtaBars } from '../widgets'
import { useStore } from '../../store'
import { channelLabel } from '../../../model/ids'
import { geqName, isLinked, toggleGeqOn, linkGeq, linkPair, unitsOf, unlinkGeq, type GeqRef } from '../../../model/geq'
import { applyPeq, defaultPeq, editPeq, flatPeq, peqOf, peqResponse, PEQ_LIMITS, PEQ_SLOPES, turnNotch, turnPeqBand, turnPeqFilter, type PeqKnob, type PeqUnit } from '../../../model/peq'
import { rackIn, rackModule, rackOut, rackOutputDests } from '../../../model/rack'
import { deepCopy } from '../../../model/clone'
import { formatFreq, knobAngle } from '../../params'
import { ScreenKnob } from '../widgets'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { RackChSelect } from '../RackScreen'
import { eqUnits, geqTabs, openEqUnit } from '../rackUi'
import { LibraryWindow } from './LibraryWindow'
import { ConfirmDialog } from './Window'
import { closeProcLibrary, openProcLibrary } from './libraryActions'

function patchLabel(src: string | undefined | null): string {
  if (!src) return 'NO ASSIGN'
  const m = /^INS([12]):(.+)$/.exec(src)
  return `${m ? `INS${m[1]} ` : ''}${channelLabel(m ? m[2] : src)}`
}

const W = 470
const H = 120
const fx = (f: number) => (Math.log10(f / 20) / 3) * W
const fy = (db: number) => H / 2 - (db / 20) * (H / 2 - 4)

/** PEQ graph with the band, HPF (H) and LPF (L) points (RM p132 1). */
function PeqGraph({ u, on, rta }: { u: PeqUnit; on: boolean; rta?: number[] }) {
  const pts: string[] = []
  for (let i = 0; i <= 160; i++) {
    const f = 20 * Math.pow(1000, i / 160)
    const db = on ? Math.max(-20, Math.min(20, peqResponse(u, f))) : 0
    pts.push(`${fx(f).toFixed(1)},${fy(db).toFixed(1)}`)
  }
  return (
    <svg className="peq-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {[20, 10, 0, -10, -20].map((db) => (
        <line key={db} x1={0} x2={W} y1={fy(db)} y2={fy(db)} className={db === 0 ? 'geq-zero' : 'geq-grid'} />
      ))}
      {[50, 100, 200, 500, 1000, 2000, 5000, 10000].map((f) => (
        <line key={f} x1={fx(f)} x2={fx(f)} y1={0} y2={H} className="geq-grid" />
      ))}
      {rta && <RtaBars levels={rta} x={fx} bottom={H} height={H * 0.6} />}
      <polyline points={pts.join(' ')} className="geq-curve" />
      <g className="peq-pt peq-pt-h">
        <circle cx={fx(u.hpf.freq)} cy={fy(0)} r={5} />
        <text x={fx(u.hpf.freq)} y={fy(0) + 3}>
          H
        </text>
      </g>
      <g className="peq-pt peq-pt-l">
        <circle cx={fx(u.lpf.freq)} cy={fy(0)} r={5} />
        <text x={fx(u.lpf.freq)} y={fy(0) + 3}>
          L
        </text>
      </g>
      {u.bands.map((b, i) => (
        <g key={i} className="peq-pt">
          <circle cx={fx(b.freq)} cy={fy(b.bypass ? 0 : b.gain)} r={5} />
          <text x={fx(b.freq)} y={fy(b.bypass ? 0 : b.gain) + 3}>
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  )
}

function Knob(props: { row: string; col: number; value: string; caption?: string; angle: number; turn: (d: number, fine: boolean) => void; big?: boolean }) {
  const f = knobFocus(props.row, `${props.row}@${props.col}`, undefined, props.turn)
  return <ScreenKnob color="green" angle={props.angle} size={props.big ? 34 : 28} selected={f.selected} assigned={f.assigned} value={props.value} caption={props.caption} onPress={f.onPress} />
}

const qAngle = (q: number) => knobAngle(Math.log(q), Math.log(PEQ_LIMITS.qMin), Math.log(PEQ_LIMITS.qMax))
const fAngle = (f: number) => knobAngle(Math.log(f), Math.log(PEQ_LIMITS.freqMin), Math.log(PEQ_LIMITS.freqMax))
const gAngle = (g: number) => knobAngle(g, -PEQ_LIMITS.gain, PEQ_LIMITS.gain)

/** Columns of the multifunction knobs: left band Q/FREQ/GAIN on 1-3, right band on 5-7. TODO(verify) */
const BAND_COLS = [0, 4]

export function PeqEditWindow() {
  const p = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  const buffer = useStore((s) => s.surface.peqBuffer)
  const rackSelect = useStore((s) => s.surface.rackSelect)
  useKnobFocusSubscription()
  // the rack's output, overlaid on its EQ (RM p130 1, p133 D)
  const rtaOn = p?.kind === 'PEQ_EDIT' && p.rta
  const rta = useRta(rtaOn ? { rackPort: rackOut(p.ref.kind, p.ref.n, p.ref.u === 0 ? 'L' : 'R') } : null, { hold: rtaOn && p.hold })
  if (p?.kind !== 'PEQ_EDIT') return null
  const { editPopup, editConsole, editSurface, closePopup } = useStore.getState()
  const r = p.ref
  if (rackModule(c, r.kind, r.n) !== '8BandPEQ') return null
  const units = unitsOf(c, r)
  const u = peqOf(c, r)
  const name = geqName(c, r)
  const side = r.u === 0 ? 'L' : 'R'
  const pair = linkPair(c, r)
  const tabs = geqTabs(c, r)
  const set = (fn: (x: Extract<typeof p, { kind: 'PEQ_EDIT' }>) => void) => editPopup((x) => x.kind === 'PEQ_EDIT' && void fn(x))
  const edit = (fn: (x: PeqUnit) => void) => editConsole((s) => editPeq(s, r, fn))
  const step = (d: number) => {
    const all = eqUnits(c, r.kind)
    const i = all.findIndex((t) => t.n === r.n && t.u === r.u)
    if (all.length) openEqUnit(all[(i + d + all.length) % all.length])
  }
  const bandTurn = (band: number, knob: PeqKnob) => (d: number, fine: boolean) => edit((x) => turnPeqBand(x, band, knob, d, fine))

  return (
    <div className="window window-yellow geq-win peq-win">
      <div className="win-title geq-title">
        <button type="button" className="sb step" onClick={() => step(-1)}>
          –
        </button>
        <div className="geq-title-name">{name}</div>
        <button type="button" className="sb step" onClick={() => step(1)}>
          +
        </button>
        <span className="geq-title-gap" />
        <button type="button" className="win-tool gray proc-tool" onClick={() => openProcLibrary('peq')}>
          <span className="proc-tool-icon">▭</span>LIBRARY
        </button>
        <button type="button" className="win-tool gray proc-tool" onClick={() => set((x) => void (x.confirm = true))}>
          <span className="proc-tool-icon">▯</span>DEFAULT
        </button>
        <button type="button" className="win-tool gray proc-tool" onClick={() => editSurface((s) => void (s.peqBuffer = deepCopy(u)))}>
          <span className="proc-tool-icon">▤</span>COPY
        </button>
        <button type="button" className="win-tool gray proc-tool" disabled={!buffer} onClick={() => buffer && editConsole((s) => applyPeq(s, r, buffer))}>
          <span className="proc-tool-icon">▥</span>PASTE
        </button>
        <button
          type="button"
          className="win-tool gray proc-tool"
          disabled={!buffer}
          onClick={() => {
            if (!buffer) return
            const current = deepCopy(u)
            editConsole((s) => applyPeq(s, r, buffer))
            editSurface((s) => void (s.peqBuffer = current))
          }}
        >
          <span className="proc-tool-icon">⚖</span>COMPARE
        </button>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="win-body geq-body">
        <div className="geq-top">
          <div className="geq-name">
            <b>{name}</b>
            <span>8BandPEQ</span>
          </div>
          <div className="geq-box geq-rta">
            <span>RTA</span>
            <button type="button" className={`sb ${p.rta ? 'sb-lit' : ''}`} onClick={() => set((x) => void (x.rta = !x.rta))}>
              ON
            </button>
            <button type="button" className={`sb ${p.hold ? 'sb-lit' : ''}`} onClick={() => set((x) => void (x.hold = !x.hold))}>
              HOLD
            </button>
          </div>
          <div className="geq-box geq-io">
            <div>
              <span>INPUT</span>
              <button type="button" className="vr-patch geq-patch" onClick={() => editSurface((s) => void (s.rackSelect = { port: rackIn(r.kind, r.n, side), category: -1 }))}>
                {patchLabel(c.patch.output[rackIn(r.kind, r.n, side)])}
                <span className="sb-popup" />
              </button>
            </div>
            <div>
              <span>OUTPUT</span>
              <button type="button" className="vr-patch geq-patch" onClick={() => editSurface((s) => void (s.rackSelect = { port: rackOut(r.kind, r.n, side), category: -1 }))}>
                {patchLabel(rackOutputDests(c, rackOut(r.kind, r.n, side))[0])}
                <span className="sb-popup" />
              </button>
            </div>
          </div>
          <div className="geq-right">
            {pair && (
              <div className="geq-box geq-link">
                <span className="geq-link-names">
                  {geqName(c, pair[0])}
                  <br />⇅<br />
                  {geqName(c, pair[1])}
                </span>
                <button type="button" className={`sb ${isLinked(c, r) ? 'sb-lit' : ''}`} onClick={() => (isLinked(c, r) ? editConsole((x) => unlinkGeq(x, r)) : set((x) => void (x.rackLink = true)))}>
                  LINK
                </button>
              </div>
            )}
            <button type="button" className="sb geq-flat" onClick={() => edit(flatPeq)}>
              FLAT
            </button>
          </div>
          <button type="button" className={`sb geq-on ${units.on[r.u] ? 'lit' : ''}`} onClick={() => editConsole((s) => toggleGeqOn(s, r))}>
            ON
          </button>
        </div>
        <div className="peq-graph-row">
          <PeqGraph u={u} on={units.on[r.u]} rta={p.rta ? rta : undefined} />
          <div className="vr-meters peq-meters">
            <div className="vr-meter-head">
              <span>IN</span>
              <span>OUT</span>
            </div>
            <div className="vr-meter-dots">
              <span />
              <span />
            </div>
          </div>
        </div>
        {p.page === 'peq' ? (
          <div className="peq-bands">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="peq-row">
                {[0, 1].map((side2) => {
                  const band = row * 2 + side2
                  const b = u.bands[band]
                  const rowKey = `peq:r${row}`
                  const col = BAND_COLS[side2]
                  return (
                    <div key={side2} className="peq-band">
                      <Knob row={rowKey} col={col} value={b.q.toFixed(1)} angle={qAngle(b.q)} turn={bandTurn(band, 'q')} />
                      <div className="peq-mid">
                        <span className="peq-band-name">BAND{band + 1}</span>
                        <Knob row={rowKey} col={col + 1} value={formatFreq(b.freq)} angle={fAngle(b.freq)} turn={bandTurn(band, 'freq')} big />
                      </div>
                      <Knob row={rowKey} col={col + 2} value={b.gain.toFixed(1)} angle={gAngle(b.gain)} turn={bandTurn(band, 'gain')} />
                      <button type="button" className={`sb peq-bypass ${b.bypass ? 'lit' : ''}`} onClick={() => edit((x) => void (x.bands[band].bypass = !x.bands[band].bypass))}>
                        BYPASS
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
            <div className="peq-captions">
              <span>Q</span>
              <span>FREQUENCY</span>
              <span>GAIN</span>
              <span />
              <span>Q</span>
              <span>FREQUENCY</span>
              <span>GAIN</span>
            </div>
            <button type="button" className="sb peq-page" onClick={() => set((x) => void (x.page = 'filter'))}>
              HPF/LPF
              <br />
              NOTCH ▸
            </button>
          </div>
        ) : (
          <div className="peq-filters">
            <div className="peq-filter-row">
              {(['hpf', 'lpf'] as const).map((k, i) => {
                const f = u[k]
                return (
                  <div key={k} className="peq-filter">
                    <span className="peq-title">{k.toUpperCase()}</span>
                    <div className="peq-filter-top">
                      <Knob row="peq:f" col={i === 0 ? 1 : 5} value={formatFreq(f.freq)} caption="FREQUENCY" angle={fAngle(f.freq)} turn={(d, fine) => edit((x) => turnPeqFilter(x[k], d, fine))} big />
                      <button type="button" className={`sb peq-on ${f.on ? 'sb-lit' : ''}`} onClick={() => edit((x) => void (x[k].on = !x[k].on))}>
                        ON
                      </button>
                    </div>
                    <div className="peq-slopes">
                      {PEQ_SLOPES.map((sl) => (
                        <button key={sl} type="button" className={`sb ${f.slope === sl ? 'sb-lit' : ''}`} onClick={() => edit((x) => void (x[k].slope = sl))}>
                          {sl}dB
                          <br />
                          /oct
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="peq-filter-row">
              {u.notch.map((n, i) => (
                <div key={i} className="peq-filter peq-notch">
                  <span className="peq-title">NOTCH {'ABC'[i]}</span>
                  <div className="peq-filter-top">
                    <Knob row="peq:n" col={i * 3} value={n.q.toFixed(1)} caption="Q" angle={qAngle(n.q)} turn={(d, fine) => edit((x) => turnNotch(x.notch[i], 'q', d, fine))} />
                    <Knob row="peq:n" col={i * 3 + 1} value={formatFreq(n.freq)} caption="FREQUENCY" angle={fAngle(n.freq)} turn={(d, fine) => edit((x) => turnNotch(x.notch[i], 'freq', d, fine))} />
                  </div>
                  <button type="button" className={`sb peq-on ${n.on ? 'sb-lit' : ''}`} onClick={() => edit((x) => void (x.notch[i].on = !x.notch[i].on))}>
                    ON
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="sb peq-page peq-page-back" onClick={() => set((x) => void (x.page = 'peq'))}>
              ◂ 8PEQ
            </button>
          </div>
        )}
      </div>
      <div className="win-tabs geq-tabs" data-pages="window">
        {tabs.shown.map((t) => {
          const m = rackModule(c, r.kind, t.n)
          return (
            <button
              key={`${t.n}${t.u}`}
              type="button"
              className={`win-tab ${t.n === r.n && t.u === r.u ? 'on' : ''} ${t.split ? 'split' : ''}`}
              disabled={m !== '8BandPEQ' && m !== '31BandGEQ' && m !== 'Flex15GEQ'}
              onClick={() => openEqUnit({ kind: r.kind, n: t.n, u: t.u })}
            >
              {t.label}
            </button>
          )
        })}
      </div>
      {rackSelect && <RackChSelect />}
      {p.rackLink && pair && <PeqLinkWindow pair={pair} r={r} />}
      {p.lib && (
        <LibraryWindow
          kind="peq"
          ui={p.lib}
          id=""
          targets={[]}
          single
          snapshot={() => deepCopy(peqOf(useStore.getState().console, r))}
          canRecall={() => true}
          recall={(e) => editConsole((s) => applyPeq(s, r, e.data as PeqUnit))}
          onClose={closeProcLibrary}
        />
      )}
      {p.confirm && (
        // DEFAULT asks for confirmation (OM p26). TODO(verify): dialog text
        <ConfirmDialog
          message="Initialize PEQ parameters?"
          onOk={() => {
            editConsole((s) => defaultPeq(s, r))
            set((x) => void (x.confirm = false))
          }}
          onCancel={() => set((x) => void (x.confirm = false))}
        />
      )}
    </div>
  )
}

/** RACK LINK window of an 8BandPEQ: A and B of the rack (RM p133 9). */
function PeqLinkWindow({ pair, r }: { pair: [GeqRef, GeqRef]; r: GeqRef }) {
  const c = useStore((s) => s.console)
  const { editConsole, editPopup } = useStore.getState()
  const close = () => editPopup((x) => x.kind === 'PEQ_EDIT' && void (x.rackLink = false))
  const [x, y] = pair.map((t) => geqName(c, t).replace(/^(GEQ|FX) /, ''))
  const kindName = r.kind === 'geq' ? 'GEQ' : 'FX'
  const act = (how: 'xy' | 'yx' | 'reset') => {
    editConsole((s) => linkGeq(s, r, how))
    close()
  }
  return (
    <div className="ch-select geq-link-win">
      <div className="chs-title">RACK LINK</div>
      <div className="chs-help">
        <span className="chs-q">?</span> Make Link?
      </div>
      <button type="button" className="sb" onClick={() => act('xy')}>
        {kindName} {x} ➡ {y}
      </button>
      <button type="button" className="sb" onClick={() => act('yx')}>
        {kindName} {y} ➡ {x}
      </button>
      <button type="button" className="sb" onClick={() => act('reset')}>
        RESET BOTH
      </button>
      <button type="button" className="chs-close" onClick={close}>
        CANCEL
      </button>
    </div>
  )
}
