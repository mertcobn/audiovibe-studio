// GEQ EDIT window for 31BandGEQ and Flex15GEQ units (RM p129-131; RM p129 and p131 screenshots)
// and its RACK LINK window. Bands are adjusted with the Centralogic faders under FADER ASSIGN
// (GeqStrips.tsx); the on-screen faders only show the gains.

import { useRta } from '../rtaUi'
import { RtaBars } from '../widgets'
import { useStore } from '../../store'
import { channelLabel } from '../../../model/ids'
import {
  applyGeq,
  availableBands,
  bandsOf,
  canPasteGeq,
  FADER_GROUPS,
  flatGeq,
  GEQ_FREQS,
  GEQ_GAIN_MAX,
  geqName,
  geqSettings,
  isGeqModule,
  isLinked,
  linkGeq,
  linkPair,
  toggleGeqOn,
  unitsOf,
  unlinkGeq,
  type GeqRef,
} from '../../../model/geq'
import { rackIn, rackModule, rackOut, rackOutputDests } from '../../../model/rack'
import { RackChSelect } from '../RackScreen'
import { eqUnits, geqTabs, openEqUnit } from '../rackUi'
import { LibraryWindow } from './LibraryWindow'
import { closeProcLibrary, openProcLibrary } from './libraryActions'
import type { GeqSnapshot } from '../../../model/library'

function patchLabel(src: string | undefined | null): string {
  if (!src) return 'NO ASSIGN'
  const m = /^INS([12]):(.+)$/.exec(src)
  const id = m ? m[2] : src
  return `${m ? `INS${m[1]} ` : ''}${channelLabel(id)}`
}

/** Response line on the graph: band gains joined across the log frequency axis (RM p130 1). */
function GeqGraph({ bands, red, rta }: { bands: number[]; red: boolean; rta?: number[] }) {
  const W = 600
  const H = 60
  const x = (i: number) => 8 + (i / 30) * (W - 16)
  const y = (db: number) => H / 2 - (db / 20) * (H / 2 - 4)
  const pts = bands.map((g, i) => `${x(i)},${y(g)}`).join(' ')
  return (
    <svg className="geq-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {[20, 10, 0, -10, -20].map((db) => (
        <line key={db} x1={0} x2={W} y1={y(db)} y2={y(db)} className={db === 0 ? 'geq-zero' : 'geq-grid'} />
      ))}
      {/* 100 Hz, 1 kHz and 10 kHz lines */}
      {[7, 17, 27].map((i) => (
        <line key={i} x1={x(i)} x2={x(i)} y1={0} y2={H} className={red ? 'geq-dec red' : 'geq-dec'} />
      ))}
      {rta && <RtaBars levels={rta} x={(f) => x(Math.log2(f / 20) * 3)} bottom={H} height={H * 0.6} />}
      <polyline points={pts} className="geq-curve" />
    </svg>
  )
}

function GeqFaders({ bands, group }: { bands: number[]; group: number | null }) {
  const first = group === null ? -1 : FADER_GROUPS[group].first
  return (
    <div className="geq-faders">
      <div className="geq-scale">
        {['+15', '+12', '+6', '0', '-6', '-12', '-15'].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      {bands.map((g, i) => {
        const assigned = i >= first && i < first + 8
        return (
          <div key={i} className={`geq-col ${assigned ? 'assigned' : ''}`}>
            <span className={`geq-freq ${i % 2 ? 'low' : ''}`}>{GEQ_FREQS[i]}</span>
            <div className="geq-track">
              <span className="geq-cap" style={{ top: `${((GEQ_GAIN_MAX - g) / (2 * GEQ_GAIN_MAX)) * 100}%` }} />
              {assigned && <span className="geq-num">{i - first + 1}</span>}
            </div>
            <span className={`geq-val ${i % 2 ? 'low' : ''}`}>{g.toFixed(1)}</span>
          </div>
        )
      })}
      <div className="geq-scale right">
        {['+15', '+12', '+6', '0', '-6', '-12', '-15'].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </div>
  )
}

export function GeqEditWindow() {
  const p = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  const buffer = useStore((s) => s.surface.geqBuffer)
  const rackSelect = useStore((s) => s.surface.rackSelect)
  // the rack's output, overlaid on its EQ (RM p130 1, p133 D)
  const rtaOn = p?.kind === 'GEQ_EDIT' && p.rta
  const rta = useRta(rtaOn ? { rackPort: rackOut(p.ref.kind, p.ref.n, p.ref.u === 0 ? 'L' : 'R') } : null, { hold: rtaOn && p.hold })
  if (p?.kind !== 'GEQ_EDIT') return null
  const { editPopup, editConsole, editSurface, closePopup } = useStore.getState()
  const r = p.ref
  const units = unitsOf(c, r)
  const bands = bandsOf(c, r)
  const flex = units.module === 'Flex15GEQ'
  const name = geqName(c, r)
  const side = r.u === 0 ? 'L' : 'R'
  const pair = linkPair(c, r)
  const tabs = geqTabs(c, r)
  const step = (d: number) => {
    const all = eqUnits(c, r.kind)
    const i = all.findIndex((t) => t.n === r.n && t.u === r.u)
    if (all.length) openEqUnit(all[(i + d + all.length) % all.length])
  }
  const set = (fn: (x: Extract<typeof p, { kind: 'GEQ_EDIT' }>) => void) => editPopup((x) => x.kind === 'GEQ_EDIT' && void fn(x))
  const canPaste = !!buffer && canPasteGeq(c, r, buffer)
  return (
    <div className="window window-yellow geq-win">
      <div className="win-title geq-title">
        <button type="button" className="sb step" onClick={() => step(-1)}>
          –
        </button>
        <div className="geq-title-name">{name}</div>
        <button type="button" className="sb step" onClick={() => step(1)}>
          +
        </button>
        <span className="geq-title-gap" />
        <button type="button" className="win-tool gray proc-tool" onClick={() => openProcLibrary('geq')}>
          <span className="proc-tool-icon">▭</span>LIBRARY
        </button>
        <span className="geq-title-gap" />
        <button type="button" className="win-tool gray proc-tool" onClick={() => editSurface((s) => void (s.geqBuffer = geqSettings(c, r)))}>
          <span className="proc-tool-icon">▤</span>COPY
        </button>
        <button type="button" className="win-tool gray proc-tool" disabled={!canPaste} onClick={() => buffer && editConsole((x) => applyGeq(x, r, buffer))}>
          <span className="proc-tool-icon">▥</span>PASTE
        </button>
        <button
          type="button"
          className="win-tool gray proc-tool"
          disabled={!canPaste}
          onClick={() => {
            if (!buffer) return
            const current = geqSettings(c, r)
            editConsole((x) => applyGeq(x, r, buffer))
            editSurface((s) => void (s.geqBuffer = current))
          }}
        >
          <span className="proc-tool-icon">⚖</span>COMPARE
        </button>
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="win-body geq-body">
        <div className="geq-top">
          <div className="geq-name">
            <b>{name}</b>
            <span>{units.module}</span>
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
            <button type="button" className="sb geq-flat" onClick={() => editConsole((x) => flatGeq(x, r))}>
              FLAT
            </button>
          </div>
          <button type="button" className={`sb geq-on ${units.on[r.u] ? 'lit' : ''}`} onClick={() => editConsole((x) => toggleGeqOn(x, r))}>
            ON
          </button>
        </div>
        <GeqGraph bands={bands} red={!flex} rta={p.rta ? rta : undefined} />
        <GeqFaders bands={bands} group={p.assign} />
        <div className="geq-assign">
          <span className="geq-assign-title">FADER ASSIGN</span>
          {FADER_GROUPS.map((g, i) => (
            <button
              key={g.label}
              type="button"
              className={`sb geq-group ${p.assign === i ? 'sb-lit' : ''}`}
              style={{ left: 30 + i * 92, top: 46 - i * 7 }}
              onClick={() =>
                set((x) => {
                  x.assign = x.assign === i ? null : i
                  if (x.assign === null) delete x.memory[name]
                  else x.memory[name] = i
                })
              }
            >
              {g.label}
            </button>
          ))}
          {flex && (
            <span className="geq-avail">
              AVAILABLE BANDS <b>{availableBands(bands)}</b>
            </span>
          )}
        </div>
      </div>
      <div className="win-tabs geq-tabs" data-pages="window">
        {tabs.shown.map((t) => (
          <button
            key={`${t.n}${t.u}`}
            type="button"
            className={`win-tab ${t.n === r.n && t.u === r.u ? 'on' : ''} ${t.split ? 'split' : ''}`}
            disabled={!isGeqModule(rackModule(c, r.kind, t.n)) && rackModule(c, r.kind, t.n) !== '8BandPEQ'}
            onClick={() => openEqUnit({ kind: r.kind, n: t.n, u: t.u })}
          >
            {t.label}
          </button>
        ))}
      </div>
      {rackSelect && <RackChSelect />}
      {p.rackLink && pair && <RackLinkWindow pair={pair} r={r} />}
      {p.lib && (
        <LibraryWindow
          kind="geq"
          ui={p.lib}
          id=""
          targets={[]}
          single
          snapshot={() => ({ module: units.module as '31BandGEQ' | 'Flex15GEQ', bands: geqSettings(useStore.getState().console, r) })}
          canRecall={(e) => canPasteGeq(c, r, (e.data as GeqSnapshot).bands)}
          recall={(e) => editConsole((x) => applyGeq(x, r, (e.data as GeqSnapshot).bands))}
          onClose={closeProcLibrary}
        />
      )}
    </div>
  )
}

/** RACK LINK window (RM p129 screenshot). */
function RackLinkWindow({ pair, r }: { pair: [GeqRef, GeqRef]; r: GeqRef }) {
  const c = useStore((s) => s.console)
  const { editConsole, editPopup } = useStore.getState()
  const close = () => editPopup((x) => x.kind === 'GEQ_EDIT' && void (x.rackLink = false))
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
