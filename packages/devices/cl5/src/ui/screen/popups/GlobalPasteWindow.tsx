// GLOBAL PASTE window (RM p93-94; layout of the RM p93 screenshot): copy-source channels (SET BY
// SEL, SET ALL, CLEAR ALL), PARAMETER SELECT, SEND PARAMETER, destination scenes FROM / TO on
// multifunction knobs 7 and 8, PASTE. Tabs INPUT, OUTPUT, RACK, PATCH/OTHERs, DCA.

import { useStore } from '../../store'
import { DCA_COUNT, MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS, ST_IN_COUNT } from '../../../model/ids'
import { globalPaste, GP_INPUT_PARAMS, GP_OTHERS, GP_OUTPUT_PARAMS, toggleGpParam, type GlobalPasteSel, type GpTab } from '../../../model/globalPaste'
import type { Popup } from '../../../model/surface'
import { pad3 } from '../sceneUi'

type GP = Extract<Popup, { kind: 'GLOBAL_PASTE' }>
const TABS: GpTab[] = ['INPUT', 'OUTPUT', 'RACK', 'PATCH/OTHERs', 'DCA']
const ST_IN_UNITS = Array.from({ length: ST_IN_COUNT }, (_, i) => `STIN${i + 1}`)
const INPUT_BLOCKS = [
  { label: 'CH 1-16', units: MONO_INPUT_IDS.slice(0, 16) },
  { label: 'CH17-32', units: MONO_INPUT_IDS.slice(16, 32) },
  { label: 'CH33-48', units: MONO_INPUT_IDS.slice(32, 48) },
  { label: 'CH49-64', units: MONO_INPUT_IDS.slice(48, 64) },
  { label: 'CH65-72', units: MONO_INPUT_IDS.slice(64) },
  { label: 'ST IN', units: ST_IN_UNITS },
]
const OUTPUT_BLOCKS = [
  { label: 'MIX 1-8', units: MIX_IDS.slice(0, 8) },
  { label: 'MIX 9-16', units: MIX_IDS.slice(8, 16) },
  { label: 'MIX17-24', units: MIX_IDS.slice(16) },
  { label: 'MATRIX', units: MATRIX_IDS },
  { label: 'STEREO/MONO', units: ['ST', 'MONO'] },
]
const DCA_UNITS = Array.from({ length: DCA_COUNT }, (_, i) => `DCA${i + 1}`)
const rackLabels = (count: number) => Array.from({ length: count }, (_, i) => `${Math.floor(i / 2) + 1}${i % 2 ? 'B' : 'A'}`)

const set = (fn: (p: GP) => void) => useStore.getState().editPopup((p) => p.kind === 'GLOBAL_PASTE' && void fn(p))
const sel = (fn: (s: GlobalPasteSel) => void) => set((p) => fn(p.sel))

function ChannelMap({ p }: { p: GP }) {
  const blocks = p.tab === 'OUTPUT' ? OUTPUT_BLOCKS : p.tab === 'DCA' ? [{ label: 'DCA', units: DCA_UNITS }] : INPUT_BLOCKS
  const on = (u: string) => (p.tab === 'DCA' ? p.sel.dca.units.includes(Number(u.slice(3)) - 1) : (p.tab === 'OUTPUT' ? p.sel.output : p.sel.input).units.includes(u))
  const all = blocks.flatMap((b) => b.units)
  const setAll = (v: boolean) =>
    sel((s) => {
      if (p.tab === 'DCA') s.dca.units = v ? all.map((_, i) => i) : []
      else (p.tab === 'OUTPUT' ? s.output : s.input).units = v ? [...all] : []
    })
  return (
    <div className="gp-map">
      <div className="gp-blocks">
        {blocks.map((b) => (
          <div key={b.label} className="cs-block">
            <div className="cs-block-label">{b.label}</div>
            <div className="cs-faders">
              {b.units.flatMap((u) => (u === 'ST' ? ['STL', 'STR'] : [u]).map((f) => <span key={f} className={`cs-fader ${on(u) ? 'rs-all' : ''}`} />))}
            </div>
          </div>
        ))}
      </div>
      <div className="gp-map-btns">
        <button type="button" className={`rs-setbysel gp-setbysel ${p.setBySel ? 'on' : ''}`} onClick={() => set((x) => void (x.setBySel = !x.setBySel))}>
          SET BY SEL
        </button>
        <button type="button" className="win-tool gray" onClick={() => setAll(true)}>
          SET ALL
        </button>
        <button type="button" className="win-tool gray" onClick={() => setAll(false)}>
          CLEAR ALL
        </button>
      </div>
    </div>
  )
}

function ParamSelect({ p }: { p: GP }) {
  if (p.tab === 'INPUT' || p.tab === 'OUTPUT') {
    const t = p.tab === 'INPUT' ? p.sel.input : p.sel.output
    const rows = p.tab === 'INPUT' ? GP_INPUT_PARAMS : GP_OUTPUT_PARAMS
    const k = p.tab === 'INPUT' ? 'input' : 'output'
    return (
      <div className="gp-params">
        <div className="gp-ptop">
          <button type="button" className={`rs-p ${t.all ? 'on' : ''}`} onClick={() => sel((s) => toggleGpParam(s[k], 'ALL'))}>
            ALL
          </button>
          <span className="gp-ptitle">PARAMETER SELECT</span>
        </div>
        {rows.map((r, i) => (
          <div key={i} className="rs-prow">
            {r.map((x) => (
              <button key={x} type="button" className={`rs-p ${t.params.includes(x) ? 'on' : ''}`} onClick={() => sel((s) => toggleGpParam(s[k], x))}>
                {x.replace(' ', '\n')}
              </button>
            ))}
          </div>
        ))}
        <div className="gp-send" onClick={() => set((x) => void (x.sendWin = !x.sendWin))}>
          <span className="gp-ptitle">SEND PARAMETER</span>
          <div className="gp-send-row">
            <div>
              <small>MIX</small>
              <div className="gp-buses">
                {Array.from({ length: 24 }, (_, i) => (
                  <span key={i} className={p.sel.buses.includes(i) ? 'on' : ''}>
                    {i + 1}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <small>MATRIX</small>
              <div className="gp-buses">
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} className={p.sel.buses.includes(24 + i) ? 'on' : ''}>
                    {i + 1}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <span className="sb-popup" />
        </div>
      </div>
    )
  }
  if (p.tab === 'DCA') {
    const d = p.sel.dca
    const b = (key: 'all' | 'levelOn' | 'name', label: string) => (
      <button
        type="button"
        className={`rs-p ${d[key] ? 'on' : ''}`}
        onClick={() =>
          sel((s) => {
            // LEVEL/ON and NAME can both be on; ALL turns them off (RM p94 DCA tab)
            s.dca[key] = !s.dca[key]
            if (key === 'all' && s.dca.all) s.dca.levelOn = s.dca.name = false
            if (key !== 'all' && s.dca[key]) s.dca.all = false
          })
        }
      >
        {label}
      </button>
    )
    return (
      <div className="gp-params">
        <span className="gp-ptitle">PARAMETER SELECT</span>
        <div className="rs-prow">
          {b('all', 'ALL')}
          {b('levelOn', 'LEVEL\nON')}
          {b('name', 'NAME')}
        </div>
      </div>
    )
  }
  if (p.tab === 'RACK') {
    const racks = (title: string, k: 'geq' | 'effect' | 'premium', count: number) => (
      <>
        <div className="rs-gline">{title}</div>
        <div className="rs-grack">
          {rackLabels(count).map((l, i) => (
            <button key={l} type="button" className={`rs-g ${p.sel.rack[k][i] ? 'on' : ''}`} onClick={() => sel((s) => void (s.rack[k][i] = !s.rack[k][i]))}>
              {l}
            </button>
          ))}
        </div>
      </>
    )
    return (
      <div className="gp-params gp-racks rs-global big">
        {racks('GEQ RACK', 'geq', 32)}
        {racks('EFFECT RACK', 'effect', 16)}
        {racks('PREMIUM RACK', 'premium', 16)}
      </div>
    )
  }
  return (
    <div className="gp-params">
      <span className="gp-ptitle">PARAMETER SELECT</span>
      <div className="gp-others">
        {GP_OTHERS.map((o) => (
          <button key={o} type="button" className={`rs-p ${p.sel.others.includes(o) ? 'on' : ''}`} onClick={() => sel((s) => void (s.others = s.others.includes(o) ? s.others.filter((x) => x !== o) : [...s.others, o]))}>
            {o.replace(' ', '\n')}
          </button>
        ))}
      </div>
    </div>
  )
}

function DestList({ title, n }: { title: string; n: number }) {
  const m = useStore((s) => s.console.scenes)
  return (
    <div className="gp-dest">
      <div className="gp-dest-title">{title}</div>
      <div className="scl-head">
        <span className="scl-h scl-no">NO.</span>
        <span className="scl-h scl-titlecol">TITLE</span>
        <span className="scl-h gp-lock">🔒</span>
      </div>
      {[-2, -1, 0, 1, 2].map((d) => {
        const k = n + d
        const s = k >= 0 && k <= 300 ? m.scenes[k] : undefined
        return (
          <div key={d} className={`scl-row ${d === 0 ? 'sel' : ''}`}>
            <span className={`scl-num ${d === 0 ? 'cur' : ''}`}>{k >= 0 && k <= 300 ? pad3(k) : ''}</span>
            <span className="scl-name">{s?.title ?? ''}</span>
            <span className="gp-lock">{s?.readOnly ? 'R' : s?.protect ? '🔒' : ''}</span>
          </div>
        )
      })}
    </div>
  )
}

export function GlobalPasteWindow() {
  const p = useStore((s) => s.surface.popup)
  if (p?.kind !== 'GLOBAL_PASTE') return null
  const { closePopup, editScenes } = useStore.getState()
  const paste = () => {
    let done: number[] = []
    editScenes((c) => void (done = globalPaste(c, c.scenes, p.sel, p.tab, p.from, p.to)))
    set((x) => void (x.pasted = done))
  }
  return (
    <div className="window window-yellow gp-win">
      <div className="win-title">
        <span>GLOBAL PASTE</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="gp-body">
        <div className="gp-left">
          {p.tab !== 'RACK' && p.tab !== 'PATCH/OTHERs' && <ChannelMap p={p} />}
          <ParamSelect p={p} />
        </div>
        <div className="gp-right">
          <span className="gp-ptitle">DESTINATION SCENE</span>
          <DestList title="FROM" n={p.from} />
          <span className="gp-arrow">⬇</span>
          <DestList title="TO" n={p.to} />
          <div className="gp-knobs">
            <div className="scf-knob">
              <span>FROM</span>
              <div className="scl-knob" />
              <span>{pad3(p.from)}</span>
            </div>
            <span>➡</span>
            <div className="scf-knob gp-to">
              <span>TO</span>
              <div className="scl-knob" />
              <span>{pad3(p.to)}</span>
            </div>
          </div>
          <button type="button" className="sb gp-paste" onClick={paste}>
            PASTE
          </button>
          {/* the console shows a progress bar while pasting (RM p93 NOTE); the paste here is instant */}
          {p.pasted && <span className="gp-done">{p.pasted.length ? `Pasted to ${p.pasted.length} scene(s)` : 'No scene to paste to'}</span>}
        </div>
      </div>
      <div className="win-tabs" data-pages="window">
        {TABS.map((t) => (
          <button key={t} type="button" className={`win-tab ${p.tab === t ? 'on' : ''}`} onClick={() => set((x) => void ((x.tab = t), (x.pasted = null)))}>
            {t}
          </button>
        ))}
      </div>
      {p.sendWin && (
        <div className="window window-yellow gp-sendwin">
          <div className="win-title">
            <span>SEND PARAMETER</span>
            <span className="geq-title-gap" />
            <button type="button" className="win-close" onClick={() => set((x) => void (x.sendWin = false))}>
              ✕
            </button>
          </div>
          <div className="gp-sendbody">
            {[
              ['MIX', 0, 24],
              ['MATRIX', 24, 8],
            ].map(([label, off, n]) => (
              <div key={label as string}>
                <span className="gp-ptitle">{label}</span>
                <div className="gp-busbtns">
                  {Array.from({ length: n as number }, (_, i) => {
                    const b = (off as number) + i
                    return (
                      <button key={b} type="button" className={`rs-p ${p.sel.buses.includes(b) ? 'on' : ''}`} onClick={() => sel((s) => void (s.buses = s.buses.includes(b) ? s.buses.filter((x) => x !== b) : [...s.buses, b]))}>
                        {i + 1}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
