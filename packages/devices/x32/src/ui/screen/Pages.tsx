// The X32 display's pages other than HOME's first tab (UM p43-62), drawn in the 800 × 480 screen:
// lists with a cursor row (ROUTING, LIBRARY, SCENES, SETUP config), the effects rack, mute groups,
// utility, meters, and HOME's detail tabs. What they show is the state; the encoders (specs.ts) edit it.

import { useSyncExternalStore } from 'react'
import { useStore } from 'zustand'
import { midiPorts } from '../../audio/midi'
import { x32Meters } from '../../audio/engine'
import { FX_DEFS, FX_INSERT, FX_SEND_SLOTS, formatParam, isGeq } from '../../model/fx'
import { CHAN_SAFE_IDS, CUE_MIDI_TYPES, defaultName, LINK_PREFS, GAIN_MAX, GAIN_MIN, LIB_CH_SCOPE, MIDI_OPTIONS, OFF_DB, PARAM_SAFE, RATIOS, stripId, type X32State } from '../../model/state'
import { CHARSETS, namedOf, targetName } from '../../model/names'
import { oscDestName } from '../../model/osc'
import { targetLabel } from '../../model/assign'
import { clock, usbStore } from '../../audio/usb'
import { OUTPUT_JACKS, jackName } from '../../layout'
import { selection } from '../selection'
import { headAmp } from '../../model/patch'
import { cueNumber } from '../../model/cues'
import { CHAN_COLS, chanSafeName, CUE_MIDI_PARAMS, nameTarget, PARAM_COLS, panText, prefOn, PREF_ROWS, USER_TAB, preampBlock, SCRIBBLE, SETUP_TAB, SOLO_OPTIONS, SNIP_COLS, snipItem, sourceName, talkDestName, USB_ACTIONS } from './specs'
import { Rta } from './Rta'

/** The blue area between the page tabs and the encoder boxes. */
export const BODY = { x: 4, y: 88, w: 792, h: 290 }

function Panel({ children }: { children?: React.ReactNode }) {
  return (
    <g>
      <rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx={8} className="x32d-panel" />
      {children}
    </g>
  )
}

/** A list of rows with the cursor row lit; shows the 13 rows around the cursor. */
function List({ title, count, cursor, cols, row, show: SHOW = 13 }: { title: string; show?: number; count: number; cursor: number; cols: string[]; row: (k: number) => (string | number)[] }) {
  const first = Math.max(0, Math.min(count - SHOW, cursor - Math.floor(SHOW / 2)))
  const widths = cols.length === 2 ? [200, 560] : cols.length === 6 ? [80, 190, 170, 170, 90, 60] : cols.length === 3 ? [120, 320, 320] : [100, 220, 220, 220]
  const xs = widths.map((_, i) => 24 + widths.slice(0, i).reduce((a, b) => a + b, 0))
  return (
    <Panel>
      <text x={20} y={110} className="x32d-boxtitle">{title}</text>
      {cols.map((c, i) => <text key={c} x={xs[i]} y={128} className="x32d-listhead">{c}</text>)}
      {Array.from({ length: Math.min(SHOW, count) }, (_, i) => {
        const k = first + i
        const on = k === cursor
        return (
          <g key={k} transform={`translate(0 ${134 + i * 18})`}>
            <rect x={14} y={0} width={772} height={17} rx={2} className={on ? 'x32d-row is-on' : 'x32d-row'} />
            {row(k).map((v, j) => <text key={j} x={xs[j]} y={13} className={on ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{String(v)}</text>)}
          </g>
        )
      })}
    </Panel>
  )
}

function useLevel(pick: (m: ReturnType<typeof x32Meters.getState>) => number | undefined): number {
  const v = useSyncExternalStore(x32Meters.subscribe, () => Math.round(pick(x32Meters.getState()) ?? -999))
  return v <= -999 ? -Infinity : v
}

function Bar({ x, y, h, w = 14, pick, label }: { x: number; y: number; h: number; w?: number; pick: (m: ReturnType<typeof x32Meters.getState>) => number | undefined; label: string }) {
  const lvl = useLevel(pick)
  const t = lvl === -Infinity ? 0 : Math.max(0, Math.min(1, (lvl + 60) / 60))
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="x32d-graph" />
      <rect x={x} y={y + h * (1 - t)} width={w} height={h * t} className={lvl > -6 ? 'x32d-meter-hot' : 'x32d-meter'} />
      <text x={x + w / 2} y={y + h + 14} className="x32d-tiny">{label}</text>
    </g>
  )
}

/** A gain reduction bar (dB ≤ 0) hanging from the top, as the X32's gate and dynamics meters. */
function GrBar({ x, y, h, w, pick }: { x: number; y: number; h: number; w: number; pick: (m: ReturnType<typeof x32Meters.getState>) => number | undefined }) {
  const gr = useLevel(pick)
  const t = !Number.isFinite(gr) ? 0 : Math.max(0, Math.min(1, -gr / 30))
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="x32d-graph" />
      <rect x={x} y={y} width={w} height={h * t} className="x32d-meter-hot" />
    </g>
  )
}

export function MetersPage({ s, tab }: { s: X32State; tab: number }) {
  const nodes = (from: number, n: number, label: (k: number) => string, w = 18, span = 760) =>
    Array.from({ length: n }, (_, k) => <Bar key={k} x={20 + k * (span / n)} y={130} h={210} w={Math.min(w, span / n - 4)} pick={(m) => m.nodes[from + k]} label={label(k)} />)
  const titles = ['Channel 1-32 · Gate · Dynamics', 'Mix Bus 1-16 · Matrix 1-6 · Main', 'Aux In 1-8 · FX Return 1-8 · Aux Out 1-6', 'Inputs · Outputs', `RTA · ${s.rta.source === 'Sel' ? 'Selected' : s.rta.source === 'Mon' ? 'Monitor' : s.rta.source.toUpperCase()}`]
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{titles[tab]}</text>
      {tab === 0 && Array.from({ length: 32 }, (_, k) => (
        <g key={k}>
          <Bar x={20 + k * 23.75} y={160} h={180} w={11} pick={(m) => m.nodes[k]} label={String(k + 1)} />
          <GrBar x={32 + k * 23.75} y={124} h={30} w={4} pick={(m) => m.gate[k]} />
          <GrBar x={37 + k * 23.75} y={124} h={30} w={4} pick={(m) => m.comp[k]} />
        </g>
      ))}
      {tab === 1 && [
        ...Array.from({ length: 16 }, (_, k) => <Bar key={`b${k}`} x={20 + k * 30} y={130} h={210} pick={(m) => m.nodes[48 + k]} label={String(k + 1)} />),
        ...Array.from({ length: 6 }, (_, k) => <Bar key={`m${k}`} x={520 + k * 30} y={130} h={210} pick={(m) => m.nodes[67 + k]} label={`M${k + 1}`} />),
        <Bar key="l" x={720} y={130} h={210} pick={(m) => m.main[0]} label="L" />,
        <Bar key="r" x={746} y={130} h={210} pick={(m) => m.main[1]} label="R" />,
      ]}
      {tab === 2 && [
        ...nodes(32, 16, (k) => (k < 8 ? `A${k + 1}` : `F${Math.ceil((k - 7) / 2)}${k % 2 ? 'R' : 'L'}`), 20, 570),
        ...OUTPUT_JACKS.map((j, k) => [j, k] as const).filter(([j]) => jackName(j).startsWith('AUX')).map(([j, k], i) => <Bar key={j} x={600 + i * 30} y={130} h={210} pick={(m) => m.jacks[k]} label={`AO${i + 1}`} />),
      ]}
      {tab === 3 && [
        ...Array.from({ length: 40 }, (_, k) => <Bar key={`i${k}`} x={20 + k * 9.4} y={130} h={210} w={6} pick={(m) => m.stripIn[k]} label={k % 8 === 0 ? (k < 32 ? String(k + 1) : 'A') : ''} />),
        ...OUTPUT_JACKS.map((j, k) => <Bar key={j} x={404 + k * 15.5} y={130} h={210} w={10} pick={(m) => m.jacks[k]} label={k % 4 === 0 ? jackName(j).replace('AUX OUT ', 'A').replace('OUT ', '').replace('MONITOR ', 'M') : ''} />),
      ]}
      {tab === 4 && (
        <g>
          <rect x={20} y={124} width={760} height={220} className="x32d-graph" />
          <Rta x={20} y={124} w={760} h={220} s={s} spectro={s.rta.spectro} />
          {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].map((f) => {
            const x = 20 + (Math.log10(f / 20) / 3) * 760
            return (
              <g key={f}>
                <line x1={x} x2={x} y1={124} y2={344} className="x32d-grid" />
                <text x={Math.max(28, Math.min(770, x))} y={358} className="x32d-tiny">{f >= 1000 ? `${f / 1000}k` : f}</text>
              </g>
            )
          })}
        </g>
      )}
    </Panel>
  )
}

export function RoutingPage({ s }: { s: X32State }) {
  const { tab, row } = s.ui
  const r = s.routing
  if (tab === 0) {
    return <List title="Channel inputs" count={40} cursor={row} cols={['Channel', 'Name', 'Source']} row={(k) => [stripId(k).toUpperCase(), s.strips[k].name || defaultName(stripId(k)), sourceName(s.strips[k].source)]} />
  }
  if (tab <= 3) {
    const list = tab === 1 ? r.out : tab === 2 ? r.aux : r.p16
    const taps = tab === 1 ? r.outTap : tab === 2 ? r.auxTap : r.p16Tap
    const name = (k: number) => (tab === 1 ? `Out ${k + 1}` : tab === 2 ? `Aux Out ${k + 1}` : `P16 ${k + 1}`)
    return <List title={['', 'Out 1-16', 'Aux Out 1-6', 'P16 Out 1-16'][tab]} count={list.length} cursor={row} cols={['Output', 'Source', 'Tap']} row={(k) => [name(k), sourceName(list[k]), taps[k]]} />
  }
  if (tab === USER_TAB) {
    const list = s.ui.picks[0] ? r.userOut : r.userIn
    return <List title={s.ui.picks[0] ? 'User Out 1-48' : 'User In 1-32'} count={list.length} cursor={row} cols={['Slot', 'Source']} row={(k) => [`${s.ui.picks[0] ? 'User Out' : 'User In'} ${k + 1}`, sourceName(list[k])]} />
  }
  const blocks = tab === 4 ? r.card : tab === 5 ? r.aes50a : tab === 6 ? r.aes50b : r.xlr
  const size = tab === 7 ? 4 : 8
  const title = ['', '', '', '', 'Card Out 1-32', 'AES50-A Out 1-48', 'AES50-B Out 1-48', 'XLR Out 1-16'][tab]
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{title}</text>
      <Fields items={blocks.map((v, b): [string, string] => [`${tab === 7 ? 'Out ' : ''}${b * size + 1}-${b * size + size}`, v])} />
    </Panel>
  )
}

export function SetupPage({ s, clock }: { s: X32State; clock: string }) {
  const tab = s.ui.tab
  const on = (v: boolean) => (v ? 'ON' : 'OFF')
  if (tab === SETUP_TAB.remote) {
    const r = s.setup.remote
    return <Panel><text x={20} y={114} className="x32d-boxtitle">Remote</text><Fields items={[['Remote', on(r.on)], ['Protocol', r.protocol], ['Port', r.port], ...MIDI_OPTIONS.slice(0, 3).map((m, i): [string, string] => [m, on(r.midi[i])])]} /><MidiPorts /></Panel>
  }
  if (tab === SETUP_TAB.network) {
    const n = s.setup.net
    return <Panel><text x={20} y={114} className="x32d-boxtitle">Network</text><Fields items={[['IP Address', n.ip.join('.')], ['Subnet Mask', n.mask.join('.')], ['Gateway', n.gw.join('.')]]} /></Panel>
  }
  if (tab === SETUP_TAB.card) {
    return <Panel><text x={20} y={114} className="x32d-boxtitle">Card · X-USB</text><Fields items={[['Port', s.setup.card.port], ['Configuration', `${s.setup.card.config} ch`]]} /></Panel>
  }
  if (tab === SETUP_TAB.global) {
    return <Panel><text x={20} y={114} className="x32d-boxtitle">Global</text><Fields items={[['Sample Rate', s.setup.rate], ['Clock', clock], ['LCD Brightness', `${Math.round(s.setup.lcd)} %`], ['LED Brightness', `${Math.round(s.setup.led)} %`]]} /></Panel>
  }
  if (tab === SETUP_TAB.config) {
    return (
      <g>
        <List title="Preferences" show={8} count={PREF_ROWS.length} cursor={s.ui.row} cols={['Preference', 'State']} row={(k) => [PREF_ROWS[k], on(prefOn(s, k))]} />
        <text x={20} y={290} className="x32d-boxtitle">Link / Pan</text>
        {LINK_PREFS.map((l, i) => <text key={l} x={24 + i * 128} y={312} className="x32d-rowtext">{`${l}: ${on(s.setup.linkPrefs[i])}`}</text>)}
        <text x={20} y={346} className="x32d-boxtitle">{`Mix Bus: ${s.buses.every((b) => b.tap === 'pre') ? 'All Pre' : s.buses.every((b) => b.tap === 'post') ? 'All Post' : 'Mixed'}`}</text>
      </g>
    )
  }
  return null
}

export function LibraryPage({ s }: { s: X32State }) {
  const recall = LIB_CH_SCOPE.filter((_, i) => s.libScope.ch[i]).join(', ')
  return <List title={`Channel presets · ${s.ui.selected.toUpperCase()} · ${recall || '—'}`} count={s.library.length} cursor={s.ui.row} cols={['#', 'Preset']} row={(k) => [`${k + 1}`, s.library[k]?.name ?? '—']} />
}

/** Check boxes in columns (SCENES param safe / chan safe). */
function Checks({ title, cols, names, flags, picks }: { title: string; cols: [number, number][]; names: (i: number) => string; flags: boolean[]; picks: number[] }) {
  const w = 760 / cols.length
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{title}</text>
      {cols.map(([a, b], c) => (
        <g key={c} transform={`translate(${20 + c * w} 124)`}>
          {Array.from({ length: b - a }, (_, i) => (
            <g key={i} transform={`translate(0 ${i * 15.5})`}>
              <rect width={w - 8} height={14} rx={2} className={i === picks[c] ? 'x32d-row is-on' : 'x32d-row'} />
              <rect x={3} y={2} width={10} height={10} className={flags[a + i] ? 'x32d-check is-on' : 'x32d-check'} />
              <text x={18} y={11} className={i === picks[c] ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{names(a + i)}</text>
            </g>
          ))}
        </g>
      ))}
    </Panel>
  )
}

/** SCENES › bits (UM 7.13.3): the snippets on the left, what the next one holds on the right. */
function SnippetsPage({ s }: { s: X32State }) {
  const SHOW = 13
  const from = (cursor: number, count: number) => Math.max(0, Math.min(count - SHOW, cursor - 6))
  const first = from(s.ui.row, s.snippets.length)
  return (
    <Panel>
      <text x={20} y={110} className="x32d-boxtitle">Snippets</text>
      {Array.from({ length: SHOW }, (_, i) => {
        const k = first + i
        const on = k === s.ui.row
        return (
          <g key={k} transform={`translate(14 ${134 + i * 18})`}>
            <rect width={250} height={17} rx={2} className={on ? 'x32d-row is-on' : 'x32d-row'} />
            <text x={10} y={13} className={on ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{`${String(k).padStart(2, '0')}  ${s.snippets[k]?.name ?? '—'}`}</text>
          </g>
        )
      })}
      {SNIP_COLS.map(({ title, key, range: [a, b] }, c) => {
        const cur = Math.max(0, Math.min(b - a - 1, s.ui.picks[2 + c] ?? 0))
        const top = from(cur, b - a)
        return (
          <g key={title} transform={`translate(${272 + c * 129} 134)`}>
            <text x={2} y={-6} className="x32d-listhead">{title}</text>
            {Array.from({ length: Math.min(SHOW, b - a) }, (_, j) => {
              const i = Math.max(0, top) + j
              return (
                <g key={i} transform={`translate(0 ${j * 18})`}>
                  <rect width={125} height={17} rx={2} className={i === cur ? 'x32d-row is-on' : 'x32d-row'} />
                  <rect x={4} y={3} width={11} height={11} className={s.snipFilter[key][a + i] ? 'x32d-check is-on' : 'x32d-check'} />
                  <text x={20} y={13} className={i === cur ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{snipItem(c, i).replace('Console: ', '')}</text>
                </g>
              )
            })}
          </g>
        )
      })}
    </Panel>
  )
}

const midiText = (m: X32State['cues'][number]['midi']): string => {
  const [a, b] = CUE_MIDI_PARAMS[m.type]
  return m.type ? `${CUE_MIDI_TYPES[m.type]}  ${a} ${m.p1 + (m.type === 1 ? 1 : 0)}${b ? `  ${b} ${m.p2}` : ''}` : '—'
}

export function ScenesPage({ s }: { s: X32State }) {
  const tab = s.ui.tab
  if (tab === 2) return <SnippetsPage s={s} />
  if (tab === 3) return <Checks title="Parameter Safe" cols={PARAM_COLS} names={(i) => PARAM_SAFE[i]} flags={s.paramSafe} picks={s.ui.picks} />
  if (tab === 4) return <Checks title="Channel Safe" cols={CHAN_COLS} names={(i) => chanSafeName(CHAN_SAFE_IDS[i])} flags={s.chanSafe} picks={s.ui.picks} />
  if (tab === 5) {
    return <List title="MIDI" count={s.cues.length} cursor={s.ui.cue} cols={['Cue', 'Name', 'Type', 'Channel']}
      row={(k) => [cueNumber(s.cues[k].num), s.cues[k].name || '—', midiText(s.cues[k].midi), s.cues[k].midi.type ? s.cues[k].midi.ch : '']} />
  }
  const name = nameTarget(s)
  if (name) return <NamePopup s={s} title={name.title} name={name.of.name} />
  const slot = (list: ({ name: string } | null)[], k: number) => (k < 0 ? '—' : `${String(k).padStart(2, '0')} ${list[k]?.name ?? '—'}`)
  if (tab === 0 && s.setup.showControl === 'Cues') {
    return <List title="Cues" count={s.cues.length} cursor={s.ui.cue} cols={['Cue', 'Name', 'Scene', 'Snippet', 'MIDI', 'State']}
      row={(k) => {
        const c = s.cues[k]
        return [`${c.num % 100 ? (c.num % 10 ? '    ' : '  ') : ''}${cueNumber(c.num)}`, c.name || '—', slot(s.scenes, c.scene), slot(s.snippets, c.bit), ['—', 'PC', 'CC', 'Note'][c.midi.type], c.skip ? 'skip' : k === s.ui.cueLoaded ? 'loaded' : '']
      }} />
  }
  if (tab === 0 && s.setup.showControl === 'Snippets') return <List title="Snippets" count={s.snippets.length} cursor={s.ui.snip} cols={['#', 'Name']} row={(k) => [String(k).padStart(2, '0'), s.snippets[k]?.name ?? '—']} />
  return <List title={s.ui.sceneLoaded >= 0 ? `Scenes · loaded ${String(s.ui.sceneLoaded).padStart(2, '0')}` : 'Scenes'} count={s.scenes.length} cursor={s.ui.scene} cols={['#', 'Name', 'State']}
    row={(k) => [String(k).padStart(2, '0'), s.scenes[k]?.name ?? '—', [k === s.ui.sceneLoaded ? 'loaded' : '', s.sceneSkip[k] ? 'skip' : ''].filter(Boolean).join(' · ')]} />
}

export function EffectsPage({ s }: { s: X32State }) {
  const k = s.ui.tab > 0 ? s.ui.tab - 1 : s.ui.fxSlot
  const f = s.fx[k]
  if (s.ui.tab > 0) {
    const def = FX_DEFS[f.type]
    const pages = Math.max(1, Math.ceil(def.params.length / 6))
    const page = Math.min(s.ui.layer, pages - 1)
    return (
      <Panel>
        <text x={20} y={114} className="x32d-boxtitle">{`FX ${k + 1} · ${def.name}${pages > 1 ? ` · ${page + 1}/${pages}` : ''}`}</text>
        {isGeq(f.type) && <GraphicEq s={s} params={f.params} />}
        {!isGeq(f.type) && def.params.slice(page * 6, page * 6 + 6).map((p, i) => {
          const v = f.params[page * 6 + i]
          const t = p.log ? Math.log(v / p.min) / Math.log(p.max / p.min) : (v - p.min) / (p.max - p.min || 1)
          return (
            <g key={p.name} transform={`translate(${20 + i * 128} 130)`}>
              <rect width={118} height={230} rx={6} className="x32d-col" />
              <text x={59} y={22} className="x32d-coltitle">{p.name}</text>
              <rect x={44} y={36} width={30} height={150} className="x32d-graph" />
              <rect x={44} y={36 + 150 * (1 - t)} width={30} height={150 * t} className="x32d-send" />
              <rect x={12} y={196} width={94} height={22} className="x32d-field" />
              <text x={59} y={212} className="x32d-fieldtext">{formatParam(p, v)}</text>
            </g>
          )
        })}
      </Panel>
    )
  }
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">Effects rack</text>
      {s.fx.map((x, i) => (
        <g key={i} transform={`translate(${20 + (i % 4) * 192} ${126 + Math.floor(i / 4) * 124})`}>
          <rect width={182} height={114} rx={6} className={i === k ? 'x32d-col is-on' : 'x32d-col'} />
          <text x={12} y={24} className="x32d-fxnum">{`FX ${i + 1}`}</text>
          <text x={91} y={56} className="x32d-coltitle">{FX_DEFS[x.type].name}</text>
          <text x={91} y={84} className="x32d-small" textAnchor="middle">{i < FX_SEND_SLOTS && x.source !== FX_INSERT ? `MixBus ${String(x.source + 1).padStart(2, '0')}/${String(x.sourceR + 1).padStart(2, '0')} → FX Rtn ${i + 1}` : insertedIn(s, i + 1)}</text>
        </g>
      ))}
    </Panel>
  )
}

/** The graphic EQ: 31 bands and the master, the six on the encoders lit; the RTA behind them (UM 7.3). */
function GraphicEq({ s, params: all }: { s: X32State; params: number[] }) {
  const X = 20, Y = 128, W = 700, H = 210
  const names = FX_DEFS.GEQ2.params
  // a dual one shows the side its encoders are on (B begins at the 33rd)
  const side = s.ui.layer > 5 ? 32 : 0
  const params = all.slice(side, side + 32)
  const from = s.ui.layer * 6 - side
  return (
    <g>
      <rect x={X} y={Y} width={W} height={H} className="x32d-graph" />
      <Rta x={X} y={Y} w={W} h={H} s={s} spectro={s.rta.options[2]} opacity={s.rta.overlay / 100} />
      <line x1={X} x2={X + W} y1={Y + H / 2} y2={Y + H / 2} className="x32d-grid" />
      {params.slice(0, 32).map((v, i) => {
        // the bands stand where the RTA has their frequency; the master beside the graph
        const cx = i < 31 ? X + 8 + (i / 30) * (W - 16) : X + W + 34
        const y = Y + H / 2 - (v / 15) * (H / 2 - 10)
        const on = i >= from && i < from + 6
        return (
          <g key={i}>
            <line x1={cx} x2={cx} y1={Y + H / 2} y2={y} className="x32d-curve" />
            <rect x={cx - 7} y={y - 4} width={14} height={8} rx={2} className={on ? 'x32d-num is-on' : 'x32d-num'} />
            {(i % 3 === 0 || i > 30) && <text x={cx} y={Y + H + 16} className="x32d-tiny">{names[i].name}</text>}
          </g>
        )
      })}
    </g>
  )
}

function insertedIn(s: X32State, slot: number): string {
  const k = s.strips.findIndex((c) => c.insert === slot)
  if (k >= 0) return `Insert · ${stripId(k).toUpperCase()}`
  const b = s.buses.findIndex((c) => c.insert === slot)
  return b >= 0 ? `Insert · MixBus ${b + 1}` : 'Insert · —'
}

export function MuteGroupPage({ s }: { s: X32State }) {
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">Mute Groups</text>
      {s.muteGroups.map((on, i) => {
        const members = [
          ...s.strips.map((c, k) => (c.muteGroups[i] ? c.name || defaultName(stripId(k)) : null)),
          ...s.buses.map((c, k) => (c.muteGroups[i] ? c.name || defaultName(`bus${k + 1}`) : null)),
        ].filter(Boolean) as string[]
        return (
          <g key={i} transform={`translate(${20 + (i % 3) * 258} ${126 + Math.floor(i / 3) * 124})`}>
            <rect width={246} height={114} rx={6} className={on ? 'x32d-col is-mute' : 'x32d-col'} />
            <text x={12} y={24} className="x32d-fxnum">{`Group ${i + 1}${on ? ' · MUTED' : ''}`}</text>
            <text x={12} y={50} className="x32d-small">{members.slice(0, 4).join(', ') || '—'}</text>
            <text x={12} y={70} className="x32d-small">{members.slice(4, 8).join(', ')}</text>
            {members.length > 8 && <text x={12} y={90} className="x32d-small">{`+${members.length - 8}`}</text>}
          </g>
        )
      })}
    </Panel>
  )
}

/** UTILITY on the scenes page: copy, paste, load and save scenes (UM 7.9). */
export function UtilityPage({ s }: { s: X32State }) {
  return <List title="Scenes · Utility" count={s.scenes.length} cursor={s.ui.scene} cols={['#', 'Name']} row={(k) => [String(k).padStart(2, '0'), s.scenes[k]?.name ?? '—']} />
}

/** HOME's tabs after the first: the selected channel's section, big. */
export function HomeDetail({ s, tab, graph }: { s: X32State; tab: number; graph: React.ReactNode }) {
  const sel = selection(s)
  const c = sel.c
  const title = ['', 'Config', 'Gate', 'Dynamics', 'Equalizer', 'Sends', 'Main'][tab]
  const sends = sel.kind === 'strip' ? sel.c.sends : 'matrix' in c ? c.matrix : []
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{`${title} · ${c.name || defaultName(s.ui.selected)}`}</text>
      {graph}
      {tab === 1 && sel.kind === 'strip' && (
        <g>
          {[['Gain', `${s.strips[headAmp(s, sel.k)].gain.toFixed(1)} dB${sel.c.link ? ' · Link' : ''}`], ['Lo Cut', sel.c.lowCut.on ? `${Math.round(sel.c.lowCut.freq)} Hz` : 'OFF'], ['Source', sourceName(sel.c.source)], ['Delay', sel.c.delay.on ? `${sel.c.delay.ms.toFixed(1)} ms` : 'OFF'], ['Ins Pos', sel.c.insertPos.toUpperCase()], ['Insert', sel.c.insert ? `FX${sel.c.insert}` : 'OFF']].map(([k, v], i) => (
            <g key={k} transform={`translate(${20 + (i % 3) * 258} ${130 + Math.floor(i / 3) * 110})`}>
              <rect width={246} height={96} rx={6} className="x32d-col" />
              <text x={123} y={30} className="x32d-coltitle">{k}</text>
              <rect x={40} y={48} width={166} height={28} className="x32d-field" />
              <text x={123} y={68} className="x32d-bigfield">{v}</text>
            </g>
          ))}
        </g>
      )}
      {tab === 3 && <text x={560} y={150} className="x32d-boxtitle">{`${c.dyn.mode} · ratio ${RATIOS[c.dyn.ratio]}:1`}</text>}
      {tab === 5 && sends.map((own, i) => {
        // into a linked pair both columns show the odd send: its level and its pan
        const linked = sel.kind === 'strip' && s.buses[i & ~1].link
        const x = linked ? sends[i & ~1] : own
        const pan = linked && i & 1 ? ((x as { pan?: number }).pan ?? (sel.kind === 'strip' ? sel.c.pan : 0)) : null
        const t = pan === null ? lvl(x.level) : (pan + 100) / 200
        return (
        <g key={i} transform={`translate(${20 + (i % 8) * 96} ${130 + Math.floor(i / 8) * 120})`}>
          <rect width={88} height={110} rx={6} className={x.on ? 'x32d-col' : 'x32d-col is-off'} />
          <text x={44} y={20} className="x32d-coltitle">{sel.kind === 'strip' ? (s.buses[i & ~1].link && i & 1 ? 'Pan' : `Bus ${i + 1}`) : `Mtx ${i + 1}`}</text>
          <rect x={30} y={28} width={28} height={60} className="x32d-graph" />
          <rect x={30} y={28 + 60 * (1 - t)} width={28} height={60 * t} className="x32d-send" />
          <text x={44} y={104} className="x32d-small" textAnchor="middle">{pan !== null ? panText(pan) : x.level <= OFF_DB ? '-∞' : x.level.toFixed(1)}</text>
        </g>
        )
      })}
      {tab === 6 && (
        <g>
          {[['Pan', 'pan' in c ? panText(c.pan) : '—'], ['Fader', c.fader <= OFF_DB ? '-∞' : `${c.fader.toFixed(1)} dB`], ['Mute', c.mute ? 'MUTED' : 'ON'], ['LR', 'lr' in c ? (c.lr ? 'ON' : 'OFF') : '—'], ['Mono', 'mono' in c ? (c.mono ? 'ON' : 'OFF') : '—'], ['Mono Level', 'monoLevel' in c ? (c.monoLevel <= OFF_DB ? '-∞' : c.monoLevel.toFixed(1)) : '—']].map(([k, v], i) => (
            <g key={k} transform={`translate(${20 + (i % 3) * 258} ${130 + Math.floor(i / 3) * 110})`}>
              <rect width={246} height={96} rx={6} className="x32d-col" />
              <text x={123} y={30} className="x32d-coltitle">{k}</text>
              <rect x={40} y={48} width={166} height={28} className="x32d-field" />
              <text x={123} y={68} className="x32d-bigfield">{v}</text>
            </g>
          ))}
        </g>
      )}
    </Panel>
  )
}

const lvl = (db: number) => (db <= OFF_DB ? 0 : Math.max(0, Math.min(1, (db + 60) / 70)))

/** A grid of six field boxes (title over a value). */
function Fields({ items }: { items: [string, string][] }) {
  return (
    <g>
      {items.map(([k, v], i) => (
        <g key={k} transform={`translate(${20 + (i % 3) * 258} ${130 + Math.floor(i / 3) * 110})`}>
          <rect width={246} height={96} rx={6} className="x32d-col" />
          <text x={123} y={30} className="x32d-coltitle">{k}</text>
          <rect x={40} y={48} width={166} height={28} className="x32d-field" />
          <text x={123} y={68} className="x32d-bigfield">{v}</text>
        </g>
      ))}
    </g>
  )
}

const dbText = (v: number) => (v <= OFF_DB ? '-∞' : `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`)

// ---- SETUP › scribble strip, preamps (UM 7.5.5, 7.5.6) ----

/** The name pop-up: 12 places, the cursor and the keyboard the encoders pick from. */
function NamePopup({ s, title, name }: { s: X32State; title: string; name: string }) {
  const ne = s.ui.nameEdit!
  const set = CHARSETS[ne.set]
  const pick = ne.pick % set.length
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{`Edit name · ${title}`}</text>
      <rect x={150} y={128} width={500} height={44} className="x32d-field" />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i}>
          <text x={176 + i * 38} y={160} className="x32d-bigfield">{name[i] ?? ''}</text>
          {i === ne.cursor && <rect x={158 + i * 38} y={164} width={36} height={4} className="x32d-cursor" />}
        </g>
      ))}
      {ne.cursor === 12 && <rect x={158 + 12 * 38 - 2} y={164} width={4} height={4} className="x32d-cursor" />}
      {[...set].map((ch, i) => (
        <g key={i} transform={`translate(${24 + (i % 18) * 42} ${196 + Math.floor(i / 18) * 46})`}>
          <rect width={38} height={38} rx={4} className={i === pick ? 'x32d-num is-on' : 'x32d-num'} />
          <text x={19} y={26} className="x32d-numtext">{ch === ' ' ? '␣' : ch}</text>
        </g>
      ))}
    </Panel>
  )
}

export function ScribblePage({ s }: { s: X32State }) {
  const target = nameTarget(s)
  if (target) return <NamePopup s={s} title={target.title} name={target.of.name || ''} />
  return (
    <List title="Scribble strip" count={SCRIBBLE.length} cursor={s.ui.row} cols={['Channel', 'Name', 'Color']}
      row={(k) => [SCRIBBLE[k].toUpperCase(), targetName(s, SCRIBBLE[k]), namedOf(s, SCRIBBLE[k])?.color ?? '']} />
  )
}

export function PreampsPage({ s }: { s: X32State }) {
  const block = preampBlock(s.ui.row).slice(s.ui.layer * 4, s.ui.layer * 4 + 4)
  const inputs = Array.from({ length: 32 }, (_, k) => k)
  const p = s.setup.preamp
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{`Preamps · Local${p.lock ? ' · Lock Stagebox' : ''}${p.split ? ' · HA Gain Split' : ''}${p.remote ? ' · HA Remote' : ''}`}</text>
      {inputs.map((k, i) => {
        const c = s.strips[k]
        const on = block.includes(k)
        const t = (c.gain - GAIN_MIN) / (GAIN_MAX - GAIN_MIN)
        return (
          <g key={k} transform={`translate(${20 + (i % 16) * 47} ${126 + Math.floor(i / 16) * 124})`}>
            <rect width={36} height={116} rx={4} className={on ? 'x32d-col is-on' : 'x32d-col'} />
            <text x={18} y={16} className="x32d-tiny">{stripId(k).replace('ch', '').replace('aux', 'A')}</text>
            <rect x={12} y={22} width={12} height={60} className="x32d-graph" />
            <rect x={12} y={22 + 60 * (1 - t)} width={12} height={60 * t} className="x32d-send" />
            <text x={18} y={96} className="x32d-tiny">{c.gain.toFixed(0)}</text>
            <text x={18} y={110} className={c.phantom ? 'x32d-tiny is-hot' : 'x32d-tiny'}>{c.phantom ? '48V' : ''}</text>
          </g>
        )
      })}
    </Panel>
  )
}

// ---- LIBRARY › effects, routing (UM 7.6) ----

export function LibraryTabs({ s }: { s: X32State }) {
  if (s.ui.tab === 1) return <List title={`Effects presets · FX ${s.ui.fxSlot + 1}`} count={s.libFx.length} cursor={s.ui.row} cols={['#', 'Preset']} row={(k) => [`${k + 1}`, s.libFx[k]?.name ?? '—']} />
  return <List title="Routing presets" count={s.libRoute.length} cursor={s.ui.row} cols={['#', 'Preset']} row={(k) => [`${k + 1}`, s.libRoute[k]?.name ?? '—']} />
}

// ---- MONITOR (UM 7.10) ----

export function MonitorPage({ s }: { s: X32State }) {
  const { tab, row } = s.ui
  if (tab === 1 || tab === 2) {
    const dest = tab === 1 ? s.talk.destA : s.talk.destB
    const on = tab === 1 ? s.talk.a : s.talk.b
    return (
      <Panel>
        <text x={20} y={114} className="x32d-boxtitle">{`Talkback ${tab === 1 ? 'A' : 'B'}${on ? ' · ON' : ''}`}</text>
        {dest.map((d, i) => (
          <g key={i} transform={`translate(${20 + (i % 6) * 128} ${130 + Math.floor(i / 6) * 74})`}>
            <rect width={120} height={64} rx={6} className={i === row ? 'x32d-col is-on' : 'x32d-col'} />
            <text x={60} y={26} className="x32d-coltitle">{talkDestName(i)}</text>
            <rect x={30} y={36} width={60} height={18} rx={2} className={d ? 'x32d-tag is-on' : 'x32d-tag'} />
            <text x={60} y={50} className={d ? 'x32d-tagtext is-on' : 'x32d-tagtext'}>{d ? 'ON' : 'OFF'}</text>
          </g>
        ))}
      </Panel>
    )
  }
  if (tab === 3) {
    const o = s.osc
    return (
      <Panel>
        <text x={20} y={114} className="x32d-boxtitle">{`Oscillator${o.on ? ' · ON' : ''}`}</text>
        <Fields items={[['Level', dbText(o.level)], ['Freq 1', `${Math.round(o.f1)} Hz`], ['Freq 2', `${Math.round(o.f2)} Hz`], ['Playing', o.alt ? 'Freq 2' : 'Freq 1'], ['Type', o.type], ['Destination', oscDestName(o.dest)]]} />
      </Panel>
    )
  }
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">Monitor</text>
      <Fields items={[['Monitor Level', dbText(s.monitor.level)], ['Solo', SOLO_OPTIONS.filter(([, k]) => s.setup[k]).map(([n]) => n).join(', ') || '—'], ['Delay', s.monitor.delay.on ? `${s.monitor.delay.ms.toFixed(1)} ms` : 'OFF'], ['Dim', `${s.setup.dim} dB${s.monitor.dim ? ' · ON' : ''}`], ['Trim', `${s.monitor.trim.toFixed(1)} dB${s.monitor.mono ? ' · Mono' : ''}`], ['Source', s.monitor.source]]} />
    </Panel>
  )
}

// ---- USB recorder (UM 7.11) ----

function UsbMeter({ x, side, kind }: { x: number; side: 0 | 1; kind: 'rec' | 'play' }) {
  return <Bar x={x} y={140} h={200} w={16} pick={(m) => m[kind]?.[side]} label={side ? 'R' : 'L'} />
}

export function UsbPage({ s }: { s: X32State }) {
  const u = useSyncExternalStore(usbStore.subscribe, usbStore.getState)
  if (s.ui.tab === 1) {
    return (
      <Panel>
        <text x={20} y={114} className="x32d-boxtitle">USB Recorder · Config</text>
        <UsbMeter x={24} side={0} kind="rec" />
        <UsbMeter x={46} side={1} kind="rec" />
        <g transform="translate(60 9) scale(0.92)">
          <Fields items={[['Folder', USB_ACTIONS[s.ui.row] ?? ''], ['Input Trim', `${s.usb.trim.toFixed(1)} dB`], ['Source L', `${sourceName(s.usb.src[0])} · ${s.usb.tap[0]}`], ['Source R', `${sourceName(s.usb.src[1])} · ${s.usb.tap[1]}`], ['Playback Folder', s.usb.folder ? 'ON' : 'OFF']]} />
        </g>
      </Panel>
    )
  }
  const status = { stop: 'STOP', play: 'PLAY', pause: 'PAUSE', rec: 'RECORDING' }[u.status]
  const playing = u.loaded >= 0 ? u.files[u.loaded] : null
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{`USB Recorder · ${status}`}</text>
      {/* the tape deck */}
      <rect x={90} y={128} width={360} height={150} rx={10} className="x32d-col" />
      {[180, 360].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={192} r={44} className="x32d-reel" />
          <circle cx={cx} cy={192} r={12} className="x32d-reelhub" />
        </g>
      ))}
      <text x={270} y={150} className="x32d-coltitle">{u.status === 'rec' ? 'REC' : playing?.name.slice(0, 24) ?? '—'}</text>
      <text x={270} y={266} className="x32d-bigfield">{u.status === 'rec' ? clock(u.recSeconds) : `${clock(u.pos)} / -${clock(Math.max(0, u.length - u.pos))}`}</text>
      <UsbMeter x={24} side={0} kind="rec" />
      <UsbMeter x={46} side={1} kind="rec" />
      <UsbMeter x={460} side={0} kind="play" />
      <UsbMeter x={482} side={1} kind="play" />
      <text x={520} y={130} className="x32d-listhead">Files</text>
      {u.files.slice(Math.max(0, u.pick - 5), Math.max(0, u.pick - 5) + 12).map((f, i) => {
        const k = Math.max(0, u.pick - 5) + i
        return (
          <g key={f.id} transform={`translate(0 ${136 + i * 18})`}>
            <rect x={514} y={0} width={272} height={17} rx={2} className={k === u.pick ? 'x32d-row is-on' : 'x32d-row'} />
            <text x={520} y={13} className={k === u.pick ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{`${k === u.loaded ? '▶ ' : ''}${f.name.slice(0, 26)}`}</text>
            <text x={780} y={13} textAnchor="end" className={k === u.pick ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{f.seconds ? clock(f.seconds) : ''}</text>
          </g>
        )
      })}
      {!u.files.length && <text x={520} y={150} className="x32d-rowtext">—</text>}
    </Panel>
  )
}

// ---- ASSIGN (UM 7.12) ----

/** SETUP › remote: the computer's MIDI ports the console plays through. */
function MidiPorts() {
  const p = useStore(midiPorts)
  if (p.status === 'off') return null
  const names = (list: string[]) => list.join(', ').slice(0, 40) || '—'
  return <text x={20} y={364} className="x32d-rowtext">{p.status === 'none' ? 'MIDI Ports  —' : `MIDI Ports  In: ${names(p.ins)}  ·  Out: ${names(p.outs)}`}</text>
}

export function AssignPage({ s }: { s: X32State }) {
  const { tab, row } = s.ui
  const sets = tab === 0 ? [0, 1, 2] : [tab - 1]
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{tab === 0 ? 'Assign · Sets A B C' : `Assign · Set ${'ABC'[tab - 1]}`}</text>
      {sets.map((set, j) => (
        <g key={set} transform={`translate(${20 + j * 258} 124)`}>
          {tab === 0 && <text x={0} y={14} className={set === s.ui.assignSet ? 'x32d-coltitle is-on' : 'x32d-coltitle'} textAnchor="start">{`Set ${'ABC'[set]}`}</text>}
          {Array.from({ length: 12 }, (_, i) => {
            const isKnob = i < 4
            const t = isKnob ? s.assign.knobs[set * 4 + i] : s.assign.buttons[set * 8 + i - 4]
            const on = tab > 0 && i === row
            const w = tab === 0 ? 246 : 760
            return (
              <g key={i} transform={`translate(0 ${22 + i * 18.5})`}>
                <rect width={w} height={17} rx={2} className={on ? 'x32d-row is-on' : 'x32d-row'} />
                <text x={6} y={13} className={on ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{`${i + 1}`}</text>
                <text x={36} y={13} className={on ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{targetLabel(s, t, isKnob)}</text>
              </g>
            )
          })}
        </g>
      ))}
    </Panel>
  )
}
